'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { useAuth } from '@/components/auth/AuthProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { updatePassword, supabaseEnabled } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmedPassword, setConfirmedPassword] = useState('');
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setChecking(false);
      return;
    }
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      setReady(Boolean(data.session) && !sessionError);
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmedPassword) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await updatePassword(password);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.replace('/login?passwordReset=success');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Password update failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#060A08] px-5 py-12">
      <Link href="/" className="mb-8"><CodeCityLogo size="md" /></Link>
      <section className="w-full max-w-sm rounded-xl border border-white/[0.09] bg-[#0B110E] p-7">
        <h1 className="font-display text-xl font-semibold text-[#F3F7F4]">Choose a new password</h1>
        {checking ? (
          <p role="status" className="mt-4 flex items-center gap-2 text-xs text-[#8FA395]">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your reset link…
          </p>
        ) : !supabaseEnabled ? (
          <p className="mt-3 text-xs text-[#8FA395]">Sign-in is not configured.</p>
        ) : !ready ? (
          <div className="mt-3 space-y-3">
            <p role="alert" className="text-xs leading-relaxed text-[#F0B5B5]">
              This reset link is invalid or has expired. Request a new one to continue.
            </p>
            <Link href="/auth/forgot-password" className="inline-block text-xs text-[#8BE1B0] hover:underline">
              Request another reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-xs text-[#9BAE9F]">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                disabled={busy}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4]"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-xs text-[#9BAE9F]">Confirm password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                disabled={busy}
                value={confirmedPassword}
                onChange={(event) => setConfirmedPassword(event.target.value)}
                className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4]"
              />
            </div>
            {error && <p role="alert" className="text-xs text-[#F0B5B5]">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1F9D68] py-2.5 text-sm font-medium text-[#060A08] disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Update password
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
