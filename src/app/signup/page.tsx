'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Github, Loader2 } from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { useAuth } from '@/components/auth/AuthProvider';
import { getSafeNextPath } from '@/lib/auth-redirect';

export default function SignupPage() {
  const router = useRouter();
  const {
    signUpWithEmail,
    signInWithGitHub,
    signInWithGoogle,
    resendSignupConfirmation,
    supabaseEnabled,
    loading: authLoading,
  } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [confirmationRequired, setConfirmationRequired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nextPath, setNextPath] = useState('/dashboard');

  useEffect(() => {
    setNextPath(getSafeNextPath(new URLSearchParams(window.location.search).get('next')));
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice('');
    setSubmitting(true);
    try {
      const result = await signUpWithEmail(email, password, name);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.requiresEmailConfirmation) {
        setConfirmationRequired(true);
        return;
      }
      router.replace(nextPath);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Account creation failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const startOAuth = async (provider: 'github' | 'google') => {
    setError(null);
    setSubmitting(true);
    try {
      const result =
        provider === 'github'
          ? await signInWithGitHub(nextPath)
          : await signInWithGoogle(nextPath);
      if (result.error) setError(result.error);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in could not be started.');
    } finally {
      setSubmitting(false);
    }
  };

  const resendConfirmation = async () => {
    setError(null);
    setNotice('');
    setSubmitting(true);
    try {
      const result = await resendSignupConfirmation(email);
      if (result.error) setError(result.error);
      else setNotice('Confirmation email sent. Check your inbox and spam folder.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not resend confirmation email.');
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = !supabaseEnabled || submitting || authLoading;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#060A08] px-5 py-12">
      <Link href="/" className="mb-8">
        <CodeCityLogo size="md" />
      </Link>

      <div className="w-full max-w-sm rounded-xl border border-white/[0.09] bg-[#0B110E] p-7">
        <h1 className="font-display text-xl font-semibold text-[#F3F7F4]">
          {confirmationRequired ? 'Check your email' : 'Create your workspace'}
        </h1>
        <p className="mt-1 text-xs text-[#8FA395]">
          {!supabaseEnabled
            ? 'Sign-in is not configured. Public repository scans are available without an account.'
            : confirmationRequired
              ? `Check your email to confirm your account. We sent a link to ${email}.`
              : 'Create an account to access your CodeCity workspace.'}
        </p>

        {confirmationRequired ? (
          <div className="mt-5 space-y-3">
            {notice && <p role="status" className="text-xs text-[#AEE8CA]">{notice}</p>}
            {error && <p role="alert" className="text-xs text-[#F0B5B5]">{error}</p>}
            <button
              type="button"
              onClick={() => void resendConfirmation()}
              disabled={submitting}
              className="w-full rounded-md border border-white/15 py-2.5 text-sm text-[#DCE9E0] hover:border-[#34C785]/45 disabled:opacity-50"
            >
              {submitting ? 'Sending…' : 'Resend confirmation email'}
            </button>
            <Link href="/login" className="block text-center text-xs text-[#8BE1B0] hover:underline">
              Return to sign in
            </Link>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void startOAuth('github')}
              disabled={disabled}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-[#101914] py-2.5 text-xs font-medium text-[#F3F7F4] transition hover:border-[#34C785]/45 disabled:opacity-50"
            >
              <Github className="h-4 w-4 text-[#34C785]" />
              Continue with GitHub
            </button>
            <button
              type="button"
              onClick={() => void startOAuth('google')}
              disabled={disabled}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-[#101914] py-2.5 text-xs font-medium text-[#F3F7F4] transition hover:border-[#34C785]/45 disabled:opacity-50"
            >
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] text-[#8FA395]">
              <span className="h-px flex-1 bg-white/[0.08]" />
              <span>or email</span>
              <span className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="name" className="block text-xs text-[#9BAE9F]">Name</label>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  required
                  disabled={!supabaseEnabled || submitting}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] focus:border-[#1F9D68]/70 focus:outline-none disabled:opacity-50"
                />
              </div>
              <div>
                <label htmlFor="email" className="block text-xs text-[#9BAE9F]">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={!supabaseEnabled || submitting}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] focus:border-[#1F9D68]/70 focus:outline-none disabled:opacity-50"
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-xs text-[#9BAE9F]">Password</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  disabled={!supabaseEnabled || submitting}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] focus:border-[#1F9D68]/70 focus:outline-none disabled:opacity-50"
                />
              </div>
              {error && (
                <p role="alert" className="rounded-md border border-[#C94A4A]/35 bg-[#1B0F0F] px-3 py-2 text-xs text-[#EFA9A9]">
                  {error}
                </p>
              )}
              {notice && <p role="status" className="text-xs text-[#AEE8CA]">{notice}</p>}
              <button
                type="submit"
                disabled={disabled}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1F9D68] py-2.5 text-sm font-medium text-[#060A08] transition hover:bg-[#34C785] disabled:opacity-50"
              >
                {(submitting || authLoading) && <Loader2 className="h-4 w-4 animate-spin" />}
                Create account
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#8FA395]">
              Already registered? <Link href="/login" className="text-[#8BE1B0] hover:underline">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
