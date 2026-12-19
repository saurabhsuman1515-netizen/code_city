'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { useAuth } from '@/components/auth/AuthProvider';

export default function SignupPage() {
  const router = useRouter();
  const { signUpWithEmail, supabaseEnabled } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await signUpWithEmail(email, password, name);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.push('/dashboard');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#060A08] px-5 py-12">
      <Link href="/" className="mb-8">
        <CodeCityLogo size="md" />
      </Link>

      <div className="w-full max-w-sm rounded-xl border border-white/[0.09] bg-[#0B110E] p-7">
        <h1 className="font-display text-xl font-semibold text-[#F3F7F4]">
          Create your workspace
        </h1>
        <p className="mt-1 text-xs text-[#7E9284]">
          {supabaseEnabled
            ? 'Save analyzed cities and track architectural health over time.'
            : 'Creates a local profile until Supabase is configured.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="name" className="block text-xs text-[#9BAE9F]">
              Name
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] focus:border-[#1F9D68]/70 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-xs text-[#9BAE9F]">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] focus:border-[#1F9D68]/70 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-xs text-[#9BAE9F]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-white/12 bg-[#060A08] px-3 py-2 text-sm text-[#F3F7F4] focus:border-[#1F9D68]/70 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-md border border-[#C94A4A]/35 bg-[#1B0F0F] px-3 py-2 text-xs text-[#EFA9A9]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1F9D68] py-2.5 text-sm font-medium text-[#060A08] transition hover:bg-[#34C785] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Create account
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#7E9284]">
          Already registered?{' '}
          <Link href="/login" className="text-[#34C785] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
