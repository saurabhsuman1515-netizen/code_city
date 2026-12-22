'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Download, LogOut, RotateCcw, Shield } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { INTRO_PLAYED_SESSION_KEY } from '@/components/intro/IntroStory';
import { SubscriptionSettings } from '@/components/billing/SubscriptionControls';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePwa } from '@/components/pwa/PwaProvider';
import { DEFAULT_RISK_WEIGHTS, normalizeWeights } from '@/lib/scoring';
import { getStoredWeights, saveStoredWeights } from '@/lib/storage';
import type { RiskWeights } from '@/lib/types';

interface ServerIntegrations {
  githubServerToken: boolean;
  geminiAi: boolean;
  supabaseAuth: boolean;
  stripeBilling: boolean;
}

export default function SettingsPage() {
  const router = useRouter();
  const {
    user,
    signOut,
    supabaseEnabled,
    connectPrivateRepositories,
    githubProviderTokenAvailable,
  } = useAuth();
  const { canInstall, isStandalone, promptInstall, isIos } = usePwa();
  const [weights, setWeights] = useState<RiskWeights>(DEFAULT_RISK_WEIGHTS);
  const [savedNotice, setSavedNotice] = useState(false);
  const [integrations, setIntegrations] = useState<ServerIntegrations | null>(null);
  const [githubConnectError, setGithubConnectError] = useState('');
  const [connectingGitHub, setConnectingGitHub] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [githubConnected, setGithubConnected] = useState(false);

  useEffect(() => {
    setWeights(getStoredWeights());
    setGithubConnected(new URLSearchParams(window.location.search).get('github') === 'connected');
    fetch('/api/repositories')
      .then((r) => r.json())
      .then((data) => {
        if (data?.integrations) setIntegrations(data.integrations);
      })
      .catch(() => {});
  }, []);

  const norm = normalizeWeights(weights);

  const handleSaveWeights = () => {
    saveStoredWeights(norm);
    setWeights(norm);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleResetIntro = () => {
    window.sessionStorage.removeItem(INTRO_PLAYED_SESSION_KEY);
    router.push('/');
  };

  const handleConnectPrivateRepositories = async () => {
    setGithubConnectError('');
    setConnectingGitHub(true);
    try {
      const result = await connectPrivateRepositories();
      if (result.error) setGithubConnectError(result.error);
    } catch (cause) {
      setGithubConnectError(
        cause instanceof Error ? cause.message : 'GitHub authorization could not be started.'
      );
    } finally {
      setConnectingGitHub(false);
    }
  };

  const handleSignOut = async () => {
    setSignOutError('');
    try {
      await signOut();
    } catch (cause) {
      setSignOutError(cause instanceof Error ? cause.message : 'Sign out failed. Please try again.');
    }
  };

  return (
    <AppShell pageTitle="Settings">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="border-b border-white/[0.08] pb-5">
          <p className="font-mono text-xs uppercase tracking-wider text-[#34C785]">
            Workspace Settings
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#F3F7F4]">
            Scoring Model, Integrations & Account
          </h1>
        </div>

        {/* Account Section */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-6">
          <h2 className="font-display text-base font-medium text-[#F3F7F4]">Account</h2>
          {user ? (
            <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[#F3F7F4]">{user.name}</div>
                <div className="text-xs text-[#7E9284]">
                  {user.email} · Provider: {user.provider}
                </div>
                {user.provider === 'github' && (
                  <p className="mt-2 text-xs text-[#8FA395]">
                    {githubProviderTokenAvailable
                      ? 'GitHub access is available in this browser session.'
                      : 'GitHub access token is unavailable. Reconnect before scanning private repositories.'}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleConnectPrivateRepositories()}
                  disabled={!supabaseEnabled || connectingGitHub}
                  className="rounded-md border border-[#34C785]/35 px-3.5 py-2 text-xs text-[#AEE8CA] hover:border-[#34C785]/60 disabled:opacity-50"
                >
                  {connectingGitHub
                    ? 'Connecting…'
                    : githubProviderTokenAvailable
                      ? 'Reconnect GitHub private access'
                      : 'Connect private repositories'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-2 rounded-md border border-white/12 px-3.5 py-2 text-xs text-[#DCE9E0] hover:border-white/25"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          {githubConnected && (
            <p role="status" className="mt-3 text-xs text-[#AEE8CA]">
              GitHub authorization completed. Private access is available while GitHub provides a session token; reconnect if it expires.
            </p>
          )}
          {githubConnectError && <p role="alert" className="mt-3 text-xs text-[#F0B5B5]">{githubConnectError}</p>}
          {signOutError && <p role="alert" className="mt-3 text-xs text-[#F0B5B5]">{signOutError}</p>}
          {user && (
            <p className="mt-2 text-xs leading-relaxed text-[#8FA395]">
              Connecting private repositories requests GitHub&apos;s broad <code className="text-[#CFE0D5]">repo</code> scope. Public scans do not require it.
            </p>
          )}
            </>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#8FA395]">
                {supabaseEnabled
                  ? 'Sign in to connect your account and manage authorized repository access.'
                  : 'Sign-in is not configured. Public repository scans remain available without an account.'}
              </p>
              <Link
                href="/login"
                className="rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08]"
              >
                Sign in
              </Link>
            </div>
          )}
        </section>

        <SubscriptionSettings />

        {/* Server Integration Status */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-6">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#34C785]" />
            <h2 className="font-display text-base font-medium text-[#F3F7F4]">
              Integration Status
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#7E9284]">
            Secrets stay strictly server-side in environment variables.
          </p>
          <div className="mt-4 divide-y divide-white/[0.06] text-xs">
            {[
              {
                name: 'GitHub REST API (Server Token)',
                active: integrations?.githubServerToken,
                offLabel: 'Public anonymous quota (60 req/hr)',
                onLabel: 'Configured (5,000 req/hr)',
              },
              {
                name: 'Gemini AI City Architect',
                active: integrations?.geminiAi,
                offLabel: 'Using deterministic local analysis engine',
                onLabel: 'Connected',
              },
              {
                name: 'Supabase Auth & Postgres',
                active: integrations?.supabaseAuth,
                offLabel: 'Sign-in not configured',
                onLabel: 'Connected',
              },
              {
                name: 'Existing Stripe subscriptions',
                active: integrations?.stripeBilling,
                offLabel: 'No existing billing connection',
                onLabel: 'Existing subscription management enabled',
              },
            ].map((item) => (
              <div key={item.name} className="flex items-center justify-between py-3">
                <span className="text-[#DCE9E0]">{item.name}</span>
                <span
                  className={
                    item.active ? 'font-mono text-[#34C785]' : 'font-mono text-[#8FA395]'
                  }
                >
                  {item.active ? item.onLabel : item.offLabel}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Configurable Risk Scoring Weights */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-medium text-[#F3F7F4]">
                Risk Scoring Weights
              </h2>
              <p className="mt-1 text-xs text-[#7E9284]">
                Values normalize automatically to 100% on every new repository scan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWeights({ ...DEFAULT_RISK_WEIGHTS })}
              className="text-xs text-[#8FA395] hover:text-white"
            >
              Reset defaults
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {(
              [
                ['complexity', 'Code Complexity'],
                ['churn', 'Code Churn'],
                ['size', 'File Size (LOC)'],
                ['bugHistory', 'Bug-Related Change History'],
                ['dependency', 'Dependency Coupling'],
              ] as Array<[keyof RiskWeights, string]>
            ).map(([key, label]) => (
              <div key={key}>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-[#CFE0D5]">{label}</span>
                  <span className="font-mono tabular-nums text-[#34C785]">
                    {Math.round(norm[key] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={Math.round(weights[key] * 100)}
                  onChange={(e) =>
                    setWeights((prev) => ({
                      ...prev,
                      [key]: Number(e.target.value) / 100,
                    }))
                  }
                  className="w-full accent-[#1F9D68]"
                />
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={handleSaveWeights}
              className="inline-flex items-center gap-2 rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08] hover:bg-[#34C785]"
            >
              {savedNotice && <Check className="h-3.5 w-3.5" />}
              {savedNotice ? 'Weights saved' : 'Save Scoring Weights'}
            </button>
          </div>
        </section>

        {/* PWA & Experience */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-6">
          <h2 className="font-display text-base font-medium text-[#F3F7F4]">
            App Experience & PWA
          </h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {isStandalone ? (
              <span className="inline-flex items-center gap-2 rounded-md border border-[#1F9D68]/35 bg-[#0E261B] px-3.5 py-2 text-xs text-[#AEE8CA]">
                <Check className="h-3.5 w-3.5" /> Installed as standalone app
              </span>
            ) : canInstall || isIos ? (
              <button
                type="button"
                onClick={promptInstall}
                className="inline-flex items-center gap-2 rounded-md border border-[#1F9D68]/45 bg-[#0E261B] px-4 py-2 text-xs font-medium text-[#B8F0D2] hover:bg-[#143726]"
              >
                <Download className="h-3.5 w-3.5" />
                Install CodeCity
              </button>
            ) : (
              <span className="text-xs text-[#7E9284]">
                Install prompt appears when supported by your browser over HTTPS / production build.
              </span>
            )}

            <button
              type="button"
              onClick={handleResetIntro}
              className="inline-flex items-center gap-2 rounded-md border border-white/12 px-4 py-2 text-xs text-[#DCE9E0] hover:border-white/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay landing intro
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
