import { NextRequest, NextResponse } from 'next/server';
import { getBillingOrigin, getStripeClient } from '@/lib/stripe';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Billing requires Supabase Auth.' }, { status: 503 });
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in to manage your subscription.' }, { status: 401 });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return NextResponse.json({ error: 'Stripe billing is not configured.' }, { status: 503 });
  }

  const { data: subscription, error } = await supabase
    .from('user_subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Could not read billing details. Verify the subscription schema is installed.' },
      { status: 503 }
    );
  }
  if (!subscription?.stripe_customer_id) {
    return NextResponse.json({ error: 'No Stripe customer is linked to this account yet.' }, { status: 404 });
  }

  try {
    const origin = getBillingOrigin(request.nextUrl.origin);
    const portal = await stripe.billingPortal.sessions.create({
      customer: subscription.stripe_customer_id,
      return_url: new URL('/settings', origin).toString(),
    });
    return NextResponse.json({ url: portal.url });
  } catch {
    return NextResponse.json(
      { error: 'Could not open the billing portal. Please try again later.' },
      { status: 502 }
    );
  }
}
