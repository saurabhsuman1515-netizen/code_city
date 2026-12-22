import Stripe from 'stripe';

let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;
  if (!stripeClient) stripeClient = new Stripe(secretKey);
  return stripeClient;
}

export function getBillingOrigin(requestOrigin: string): string {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL || requestOrigin;
  return new URL(configuredOrigin).origin;
}
