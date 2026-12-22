import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getStripeClient } from '@/lib/stripe';

async function saveSubscription(subscription: Stripe.Subscription) {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error('Stripe webhook storage is not configured.');

  const userId = subscription.metadata.user_id;
  if (!userId) throw new Error('Stripe subscription is missing its CodeCity user ID.');

  const requestedPlan = subscription.metadata.plan;
  const plan = requestedPlan === 'pro' || requestedPlan === 'team' ? requestedPlan : 'free';
  const isEntitled = subscription.status === 'active' || subscription.status === 'trialing';
  const priceId = subscription.items.data[0]?.price.id ?? null;
  const periodEnd = subscription.items.data.reduce(
    (latest, item) => Math.max(latest, item.current_period_end),
    0
  );
  const customerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;

  const { error } = await admin.from('user_subscriptions').upsert(
    {
      user_id: userId,
      plan: isEntitled ? plan : 'free',
      status: subscription.status,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
      stripe_price_id: priceId,
      current_period_end: periodEnd
        ? new Date(periodEnd * 1000).toISOString()
        : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw new Error(`Could not sync subscription: ${error.message}`);
}

export async function POST(request: NextRequest) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: 'Stripe webhook is not configured.' }, { status: 503 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe signature.' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: 'Invalid Stripe webhook signature.' }, { status: 400 });
  }

  try {
    if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      await saveSubscription(event.data.object as Stripe.Subscription);
    } else if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (typeof session.subscription === 'string') {
        const subscription = await stripe.subscriptions.retrieve(session.subscription);
        await saveSubscription(subscription);
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: 'Subscription update could not be saved; Stripe may retry this event.' },
      { status: 500 }
    );
  }
}
