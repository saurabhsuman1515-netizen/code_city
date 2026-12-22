'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';

export type PaidPlan = 'pro' | 'team';

export function SubscriptionButton({
  plan,
  price,
  featured = false,
}: {
  plan: PaidPlan;
  price: string;
  featured?: boolean;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = plan === 'pro' ? 'Pro' : 'Team';

  const startCheckout = async () => {
    if (!user) {
      router.push('/login');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json();
      if (!response.ok || !data.url) {
        setError(data.error || 'Checkout could not be started. Please try again.');
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError('Could not reach secure checkout. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 space-y-2.5">
      <button
        type="button"
        onClick={startCheckout}
        disabled={busy || loading}
        className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-center text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
          featured
            ? 'bg-[#1F9D68] text-[#060A08] hover:bg-[#34C785]'
            : 'border border-white/15 text-[#DCE9E0] hover:border-white/30 hover:bg-white/[0.03]'
        }`}
      >
        {busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
        {busy ? 'Opening secure checkout…' : user ? `Subscribe to ${label}` : `Sign in for ${label}`}
      </button>
      {error && (
        <p role="alert" className="text-xs leading-relaxed text-[#F0B5B5]">
          {error}
        </p>
      )}
      {!user && !loading && (
        <p className="text-center text-[11px] text-[#8FA395]">
          Account sign-in is required before checkout.
        </p>
      )}
      <p className="text-center text-[11px] text-[#8FA395]">
        {price}/month · Secure checkout powered by Stripe
      </p>
    </div>
  );
}

interface SubscriptionStatus {
  plan: PaidPlan | 'free';
  status: string;
  currentPeriodEnd: string | null;
  canManage: boolean;
}

export function SubscriptionSettings() {
  const { user, supabaseEnabled } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [billingComplete, setBillingComplete] = useState(false);

  useEffect(() => {
    const checkoutSucceeded =
      new URLSearchParams(window.location.search).get('billing') === 'success';
    setBillingComplete(checkoutSucceeded);
    if (!user || !supabaseEnabled) return;
    let active = true;
    let retryTimer: number | undefined;
    let retries = 0;

    const loadSubscription = async () => {
      try {
        const response = await fetch('/api/billing/subscription');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load subscription details.');
        if (!active) return;
        setSubscription(data as SubscriptionStatus);
        if (checkoutSucceeded && data.plan === 'free' && retries < 5) {
          retries += 1;
          retryTimer = window.setTimeout(loadSubscription, 1500);
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load subscription details.');
        }
      }
    };

    setError('');
    setSubscription(null);
    void loadSubscription();
    return () => {
      active = false;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [user, supabaseEnabled]);

  const openPortal = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/billing/portal', { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.url) {
        setError(data.error || 'Could not open billing management.');
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError('Could not reach billing management. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-6">
      <h2 className="font-display text-base font-medium text-[#F3F7F4]">Plan & billing</h2>
      {billingComplete && (
        <p role="status" className="mt-3 rounded-md border border-[#34C785]/25 bg-[#0E261B] p-3 text-xs text-[#AEE8CA]">
          Checkout completed. Your plan will appear here after Stripe confirms the subscription.
        </p>
      )}
      {!user ? (
        <p className="mt-2 text-xs text-[#8FA395]">
          <Link href="/login" className="text-[#8BE1B0] underline underline-offset-2">Sign in</Link> to view or manage a subscription.
        </p>
      ) : !supabaseEnabled ? (
        <p className="mt-2 text-xs text-[#8FA395]">
          Configure Supabase Auth and Stripe to enable account billing.
        </p>
      ) : error ? (
        <p role="alert" className="mt-3 text-xs text-[#F0B5B5]">{error}</p>
      ) : subscription ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium capitalize text-[#F3F7F4]">
              {subscription.plan} plan
              <span className="ml-2 text-xs font-normal text-[#8FA395]">
                · {subscription.status}
              </span>
            </p>
            {subscription.currentPeriodEnd && (
              <p className="mt-1 text-xs text-[#8FA395]">
                Current period ends {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
              </p>
            )}
          </div>
          {subscription.canManage && (
            <button
              type="button"
              onClick={openPortal}
              disabled={busy}
              className="rounded-md border border-white/15 px-3.5 py-2 text-xs text-[#DCE9E0] hover:border-white/30 disabled:opacity-60"
            >
              {busy ? 'Opening…' : 'Manage subscription'}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-2 text-xs text-[#8FA395]">Loading your billing status…</p>
      )}
    </section>
  );
}
