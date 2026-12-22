'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';

export type PaidPlan = 'pro' | 'team';

export function WaitlistForm({
  plan,
  featured = false,
}: {
  plan: PaidPlan;
  featured?: boolean;
}) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  const label = plan === 'pro' ? 'Pro' : 'Team';

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setJoined(false);
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, plan }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not join the waitlist.');
      setJoined(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not reach the waitlist. Check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-2.5">
      <label htmlFor={`waitlist-${plan}`} className="sr-only">
        Email address for the {label} waitlist
      </label>
      <input
        id={`waitlist-${plan}`}
        type="email"
        autoComplete="email"
        maxLength={254}
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={submitting || joined}
        placeholder="you@company.com"
        className="w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2.5 text-sm text-[#F3F7F4] placeholder-[#65786B] focus:border-[#1F9D68]/70 focus:outline-none disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={submitting || joined}
        className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-center text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
          featured
            ? 'bg-[#1F9D68] text-[#060A08] hover:bg-[#34C785]'
            : 'border border-white/15 text-[#DCE9E0] hover:border-white/30 hover:bg-white/[0.03]'
        }`}
      >
        {submitting ? 'Joining…' : joined ? 'Joined' : 'Join waitlist'}
      </button>
      {error && (
        <p role="alert" className="text-xs leading-relaxed text-[#F0B5B5]">
          {error}
        </p>
      )}
      {joined && (
        <p role="status" className="text-center text-[11px] text-[#AEE8CA]">
          Thanks — you&apos;re on the {label} waitlist.
        </p>
      )}
    </form>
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

  useEffect(() => {
    if (!user || !supabaseEnabled) return;
    let active = true;

    const loadSubscription = async () => {
      try {
        const response = await fetch('/api/billing/subscription');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load subscription details.');
        if (!active) return;
        setSubscription(data as SubscriptionStatus);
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
      {!user ? (
        <p className="mt-2 text-xs text-[#8FA395]">
          <Link href="/login" className="text-[#8BE1B0] underline underline-offset-2">Sign in</Link> to view or manage a subscription.
        </p>
      ) : !supabaseEnabled ? (
        <p className="mt-2 text-xs text-[#8FA395]">
          Existing subscription management requires Supabase and Stripe. New paid plans are currently unavailable.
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
            {subscription.plan === 'free' && (
              <p className="mt-2 text-xs text-[#8FA395]">
                Pro and Team are coming soon.{' '}
                <Link href="/#pricing" className="text-[#8BE1B0] underline underline-offset-2">
                  Join the waitlist
                </Link>
                .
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
