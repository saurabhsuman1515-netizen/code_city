'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Loader2,
  WifiOff,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { usePwa } from '@/components/pwa/PwaProvider';
import { getStoredWeights, saveCityAnalysis } from '@/lib/storage';
import type { CityAnalysis } from '@/lib/types';

const SCAN_STAGES = [
  { key: 'connecting', label: 'Connecting to GitHub' },
  { key: 'structure', label: 'Reading repository structure' },
  { key: 'source', label: 'Analysing source files' },
  { key: 'complexity', label: 'Calculating code complexity' },
  { key: 'churn', label: 'Detecting code churn' },
  { key: 'generating', label: 'Generating city' },
  { key: 'ready', label: 'City ready' },
];

const EXAMPLE_REPOS = [
  'https://github.com/vercel/swr',
  'https://github.com/sindresorhus/ky',
  'https://github.com/pmndrs/zustand',
  'https://github.com/colinhacks/zod',
];

function AnalyzeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { online } = usePwa();

  const [url, setUrl] = useState(searchParams.get('repo') ?? '');
  const [scanning, setScanning] = useState(false);
  const [stageIdx, setStageIdx] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CityAnalysis | null>(null);

  const runScan = useCallback(
    async (targetUrl: string) => {
      const trimmed = targetUrl.trim();
      if (!trimmed) {
        setError('Enter a valid GitHub repository URL or owner/repo.');
        return;
      }
      if (!online) {
        setError(
          'You are currently offline. Live GitHub scanning requires an internet connection.'
        );
        return;
      }

      setError(null);
      setResult(null);
      setScanning(true);
      setStageIdx(0);

      // Advance visual stage progression while server performs real multi-step analysis
      const timers = [
        window.setTimeout(() => setStageIdx(1), 650),
        window.setTimeout(() => setStageIdx(2), 1450),
        window.setTimeout(() => setStageIdx(3), 2600),
        window.setTimeout(() => setStageIdx(4), 3900),
        window.setTimeout(() => setStageIdx(5), 5200),
      ];

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: trimmed,
            weights: getStoredWeights(),
          }),
        });

        timers.forEach((t) => window.clearTimeout(t));
        const data = await res.json();

        if (!res.ok) {
          setError(data?.error || 'Could not analyze that repository.');
          setScanning(false);
          setStageIdx(-1);
          return;
        }

        const analysis = data as CityAnalysis;
        saveCityAnalysis(analysis);
        setStageIdx(6);
        setResult(analysis);
        setScanning(false);

        window.setTimeout(() => {
          router.push(`/city/${analysis.id}`);
        }, 900);
      } catch {
        timers.forEach((t) => window.clearTimeout(t));
        setError(
          'Network error while reaching the analysis endpoint. Check your connection and try again.'
        );
        setScanning(false);
        setStageIdx(-1);
      }
    },
    [online, router]
  );

  useEffect(() => {
    const prefill = searchParams.get('repo');
    if (prefill) {
      setUrl(prefill);
    }
  }, [searchParams]);

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <div>
        <p className="font-mono text-xs uppercase tracking-wider text-[#34C785]">
          GitHub Repository Scanner
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#F3F7F4]">
          Transform any repository into a living 3D city.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#8FA395]">
          CodeCity connects directly to the GitHub REST API, computes static complexity
          and commit churn metrics, resolves relative imports, and builds a deterministic
          architectural map. No fabricated data.
        </p>
      </div>

      {!online && (
        <div className="flex items-center gap-3 rounded-lg border border-[#D4A853]/35 bg-[#151A13] p-4 text-xs text-[#E8D29D]">
          <WifiOff className="h-4 w-4 shrink-0 text-[#D4A853]" />
          <span>
            Offline mode detected. Reconnect to scan new GitHub repositories, or explore
            your saved cities from the Dashboard.
          </span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runScan(url);
        }}
        className="rounded-xl border border-white/[0.09] bg-[#0B110E] p-6"
      >
        <label
          htmlFor="repo-url"
          className="block text-xs font-medium text-[#CFE0D5]"
        >
          Public GitHub Repository URL
        </label>
        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <GitBranch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#637569]" />
            <input
              id="repo-url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={scanning}
              placeholder="https://github.com/vercel/swr"
              className="w-full rounded-md border border-white/12 bg-[#060A08] py-2.5 pl-10 pr-3 font-mono text-sm text-[#F3F7F4] placeholder-[#56685B] focus:border-[#1F9D68]/70 focus:outline-none disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={scanning || !online}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1F9D68] px-5 py-2.5 text-sm font-medium text-[#060A08] transition hover:bg-[#34C785] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Scanning
              </>
            ) : (
              <>
                Generate City
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#6E8274]">
          <span>Examples:</span>
          {EXAMPLE_REPOS.map((repo) => (
            <button
              key={repo}
              type="button"
              disabled={scanning}
              onClick={() => {
                setUrl(repo);
                runScan(repo);
              }}
              className="rounded border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 font-mono text-[11px] text-[#9BAE9F] transition hover:border-[#1F9D68]/40 hover:text-white"
            >
              {repo.replace('https://github.com/', '')}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-[#C94A4A]/40 bg-[#1B0F0F] p-4 text-sm text-[#F0B5B5]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E06C6C]" />
          <div>
            <p className="font-medium text-[#F5D2D2]">Scan could not complete</p>
            <p className="mt-1 text-xs leading-relaxed text-[#DCA4A4]">{error}</p>
          </div>
        </div>
      )}

      {/* Multi-stage live progress */}
      {stageIdx >= 0 && (
        <div className="rounded-xl border border-white/[0.09] bg-[#0B110E] p-6">
          <div className="mb-4 flex items-center justify-between text-xs">
            <span className="font-medium uppercase tracking-wider text-[#9BAE9F]">
              Analysis Pipeline
            </span>
            <span className="font-mono text-[#34C785]">
              {Math.min(100, Math.round(((stageIdx + 1) / SCAN_STAGES.length) * 100))}%
            </span>
          </div>
          <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-[#34C785] transition-all duration-500"
              style={{
                width: `${((stageIdx + 1) / SCAN_STAGES.length) * 100}%`,
              }}
            />
          </div>
          <ul className="space-y-2.5 text-sm">
            {SCAN_STAGES.map((stage, i) => {
              const done = i < stageIdx || (!scanning && stageIdx === 6);
              const active = i === stageIdx && scanning;
              return (
                <li key={stage.key} className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-[#34C785]" />
                  ) : active ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#D4A853]" />
                  ) : (
                    <span className="h-4 w-4 rounded-full border border-white/15" />
                  )}
                  <span
                    className={
                      done || active ? 'text-[#F3F7F4]' : 'text-[#5C7062]'
                    }
                  >
                    {stage.label}
                  </span>
                </li>
              );
            })}
          </ul>

          {result && (
            <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
              <span className="text-[#9BAE9F]">
                Mapped {result.summary.totalFiles} files across {result.districts.length} districts. Opening city…
              </span>
              <Link
                href={`/city/${result.id}`}
                className="font-medium text-[#34C785] hover:text-[#66DDA3]"
              >
                Open now →
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Transparency note */}
      <div className="grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-6 text-xs text-[#7E9284] sm:grid-cols-3">
        <div>
          <span className="block font-medium text-[#CFE0D5]">Rate-Limit Aware</span>
          <p className="mt-1 leading-relaxed">
            Anonymous public scans respect GitHub&apos;s hourly quota. Set a server-side GITHUB_TOKEN for 5,000 req/hr.
          </p>
        </div>
        <div>
          <span className="block font-medium text-[#CFE0D5]">Large Repositories</span>
          <p className="mt-1 leading-relaxed">
            Filters out build artifacts and binary assets, capping the 3D scene smoothly at the top 160 modules.
          </p>
        </div>
        <div>
          <span className="block font-medium text-[#CFE0D5]">Private Repos</span>
          <p className="mt-1 leading-relaxed">
            Require authenticated GitHub OAuth configured with Supabase. Tokens are never exposed to the browser.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <AppShell pageTitle="Analyze">
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center text-sm text-[#7E9284]">
            Loading scanner…
          </div>
        }
      >
        <AnalyzeContent />
      </Suspense>
    </AppShell>
  );
}
