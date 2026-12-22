import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getBillingOrigin, getStripeClient } from '@/lib/stripe';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const bodySchema = z.object({
  plan: z.enum(['pro', 'team']),
});

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Billing requires Supabase Auth. Configure Supabase before subscribing.' },
      { status: 503 }
    );
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in before starting a subscription.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Choose a valid subscription plan.' }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Choose a valid subscription plan.' }, { status: 400 });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return NextResponse.json(
      { error: 'Checkout is not configured yet. Add the Stripe secret key and plan Price IDs.' },
      { status: 503 }
    );
  }

  const priceId =
    parsed.data.plan === 'pro'
      ? process.env.STRIPE_PRO_PRICE_ID
      : process.env.STRIPE_TEAM_PRICE_ID;
  if (!priceId) {
    return NextResponse.json(
      { error: `The ${parsed.data.plan} plan is not configured in Stripe yet.` },
      { status: 503 }
    );
  }

  const { data: currentSubscription, error: subscriptionError } = await supabase
    .from('user_subscriptions')
    .select('plan,status,stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (subscriptionError) {
    return NextResponse.json(
      { error: 'Billing storage is unavailable. Run the subscription schema in Supabase.' },
      { status: 503 }
    );
  }
  if (
    currentSubscription &&
    (
      currentSubscription.plan !== 'free' ||
      ['active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused'].includes(
        currentSubscription.status
      )
    )
  ) {
    return NextResponse.json(
      { error: 'An existing subscription needs attention. Manage it from Settings → Plan & billing before starting another.' },
      { status: 409 }
    );
  }

  try {
    const origin = getBillingOrigin(request.nextUrl.origin);
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      ...(currentSubscription?.stripe_customer_id
        ? { customer: currentSubscription.stripe_customer_id }
        : { customer_email: user.email }),
      client_reference_id: user.id,
      allow_promotion_codes: true,
      metadata: { user_id: user.id, plan: parsed.data.plan },
      subscription_data: {
        metadata: { user_id: user.id, plan: parsed.data.plan },
      },
      success_url: new URL('/settings?billing=success', origin).toString(),
      cancel_url: new URL('/?billing=cancelled#pricing', origin).toString(),
    });

    if (!session.url) {
      return NextResponse.json({ error: 'Stripe did not return a checkout link.' }, { status: 502 });
    }
    return NextResponse.json({ url: session.url });
  } catch {
    return NextResponse.json(
      { error: 'Could not start secure checkout. Please try again or contact support.' },
      { status: 502 }
    );
  }
}
