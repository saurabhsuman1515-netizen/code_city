'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { useAuth } from '@/components/auth/AuthProvider';

export default function ForgotPasswordPage() {
  const { requestPasswordReset, supabaseEnabled } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSent(false);
    try {
      const result = await requestPasswordReset(email);
      if (result.error) setError(result.error);
      else setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#060A08] px-5 py-12">
      <Link href="/" className="mb-8"><CodeCityLogo size="md" /></Link>
      <section className="w-full max-w-sm rounded-xl border border-white/[0.09] bg-[#0B110E] p-7">
        <h1 className="font-display text-xl font-semibold text-[#F3F7F4]">Reset your password</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#8FA395]">
          {supabaseEnabled
            ? 'We’ll email you a secure link to choose a new password.'
            : 'Sign-in is not configured. Configure Supabase Auth to reset an account password.'}
        </p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label htmlFor="reset-email" className="block text-xs text-[#9BAE9F]">Email</label>
          <input
            id="reset-email"
            type="email"
            autoComplete="email"
            required
            disabled={!supabaseEnabled || busy}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] disabled:opacity-50"
          />
          {error && <p role="alert" className="text-xs text-[#F0B5B5]">{error}</p>}
          {sent && (
            <p role="status" className="text-xs leading-relaxed text-[#AEE8CA]">
              If an account exists for this address, a reset link is on its way. Check your inbox and spam folder.
            </p>
          )}
          <button
            type="submit"
            disabled={!supabaseEnabled || busy}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1F9D68] py-2.5 text-sm font-medium text-[#060A08] disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Send reset link
          </button>
        </form>
        <Link href="/login" className="mt-5 block text-center text-xs text-[#8BE1B0] hover:underline">
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
