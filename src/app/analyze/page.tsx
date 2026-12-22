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
import { normalizeGitHubRepoInput } from '@/lib/utils';
import type { CityAnalysis } from '@/lib/types';

const SCAN_STAGES = [
  { key: 'connecting', label: 'Connecting to GitHub' },
  { key: 'tree', label: 'Reading tree' },
  { key: 'sampling', label: 'Sampling files' },
  { key: 'scoring', label: 'Scoring' },
  { key: 'city', label: 'Building city' },
];

const EXAMPLE_REPOS = [
  { label: 'React', url: 'https://github.com/facebook/react' },
  { label: 'Express', url: 'https://github.com/expressjs/express' },
  { label: 'Django', url: 'https://github.com/django/django' },
  { label: 'Zod', url: 'https://github.com/colinhacks/zod' },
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
      const normalizedUrl = normalizeGitHubRepoInput(targetUrl);
      if (!normalizedUrl) {
        setError('Enter a GitHub repository URL like github.com/facebook/react, or owner/repo.');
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

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({
            url: normalizedUrl,
            weights: getStoredWeights(),
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          setError(data?.error || 'Could not analyze that repository.');
          setScanning(false);
          setStageIdx(-1);
          return;
        }

        if (!res.body) throw new Error('The scan stream was unavailable. Please try again.');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const scanState: { analysis?: CityAnalysis; error?: string } = {};
        const stageIndexes: Record<string, number> = {
          connecting: 0,
          tree: 1,
          sampling: 2,
          scoring: 3,
          city: 4,
        };

        const processEvents = (chunk: string) => {
          buffer += chunk;
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';
          for (const rawEvent of events) {
            const eventName = rawEvent.match(/^event:\s*(.+)$/m)?.[1];
            const dataLine = rawEvent.match(/^data:\s*(.+)$/m)?.[1];
            if (!eventName || !dataLine) continue;
            const payload = JSON.parse(dataLine);
            if (eventName === 'progress') {
              const nextStage = stageIndexes[payload.stage];
              if (nextStage !== undefined) setStageIdx(nextStage);
            } else if (eventName === 'complete') {
              scanState.analysis = payload as CityAnalysis;
            } else if (eventName === 'error') {
              scanState.error = payload.error || 'Could not analyze that repository.';
            }
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          processEvents(decoder.decode(value, { stream: true }));
        }
        processEvents(decoder.decode());
        if (scanState.error) throw new Error(scanState.error);
        if (!scanState.analysis) throw new Error('The scan ended before a city was generated. Please retry.');

        saveCityAnalysis(scanState.analysis);
        setStageIdx(4);
        setResult(scanState.analysis);
        setScanning(false);

        window.setTimeout(() => {
          router.push(`/city/${scanState.analysis?.id}`);
        }, 900);
      } catch (err) {
        setError(err instanceof Error
          ? err.message
          : 'The scan could not finish. Check your connection, GitHub access, and rate limits, then try again.');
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
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              disabled={scanning}
              placeholder="github.com/facebook/react"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'scan-error' : undefined}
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
              key={repo.label}
              type="button"
              disabled={scanning}
              onClick={() => {
                setUrl(repo.url);
                runScan(repo.url);
              }}
              className="rounded border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 font-mono text-[11px] text-[#9BAE9F] transition hover:border-[#1F9D68]/40 hover:text-white"
            >
              {repo.label}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div id="scan-error" role="alert" className="flex items-start gap-3 rounded-lg border border-[#C94A4A]/40 bg-[#1B0F0F] p-4 text-sm text-[#F0B5B5]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E06C6C]" />
          <div>
            <p className="font-medium text-[#F5D2D2]">Scan could not complete</p>
            <p className="mt-1 text-xs leading-relaxed text-[#DCA4A4]">{error}</p>
            {/(private|oauth|access denied)/i.test(error) && (
              <Link
                href="/login"
                className="mt-2 inline-flex text-xs font-medium text-[#F0B5B5] underline underline-offset-4"
              >
                Sign in with GitHub to authorize this repository
              </Link>
            )}
            {/rate limit|too many scan requests/i.test(error) && (
              <p className="mt-2 text-xs text-[#DCA4A4]">
                Wait for the stated reset time, then submit the scan again.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Server-reported analysis stages */}
      {stageIdx >= 0 && (
        <div aria-busy={scanning} className="rounded-xl border border-white/[0.09] bg-[#0B110E] p-6">
          <div className="mb-4 flex items-center justify-between text-xs">
            <span className="font-medium uppercase tracking-wider text-[#9BAE9F]">
              Analysis Pipeline
            </span>
            <span className="font-mono text-[#34C785]">
              {Math.min(100, Math.round(((stageIdx + (scanning ? 0.5 : 1)) / SCAN_STAGES.length) * 100))}%
            </span>
          </div>
          <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-[#34C785] transition-all duration-500"
              style={{
                width: `${((stageIdx + (scanning ? 0.5 : 1)) / SCAN_STAGES.length) * 100}%`,
              }}
            />
          </div>
          <ul className="space-y-2.5 text-sm" aria-live="polite">
            {SCAN_STAGES.map((stage, i) => {
              const done = i < stageIdx || (!scanning && stageIdx === 4);
              const active = i === stageIdx && scanning;
              return (
                <li key={stage.key} aria-current={active ? 'step' : undefined} className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-[#34C785]" />
                  ) : active ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#D4A853]" />
                  ) : (
                    <span className="h-4 w-4 rounded-full border border-white/15" />
                  )}
                  <span
                    className={
                      done || active ? 'text-[#F3F7F4]' : 'text-[#7E9284]'
                    }
                  >
                    {stage.label}
                  </span>
                </li>
              );
            })}
          </ul>

          {scanning && (
            <div className="mt-5 rounded-lg border border-white/[0.06] bg-[#080D0A] p-4" aria-hidden="true">
              <div className="flex h-24 items-end justify-center gap-2">
                {[32, 54, 41, 76, 48, 65, 36].map((height, i) => (
                  <span
                    key={i}
                    className="w-5 animate-pulse rounded-t-sm bg-[#1F9D68]/35"
                    style={{ height: `${height}%`, animationDelay: `${i * 80}ms` }}
                  />
                ))}
              </div>
              <p className="mt-2 text-center text-[11px] text-[#7E9284]">
                Building your repository map…
              </p>
            </div>
          )}

          {result && (
            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#9BAE9F]">
                  Mapped {result.summary.totalFiles} files across {result.districts.length} districts. Opening city…
                </span>
                <Link
                  href={`/city/${result.id}`}
                  className="shrink-0 font-medium text-[#34C785] hover:text-[#66DDA3]"
                >
                  Open now →
                </Link>
              </div>
              {result.warnings.length > 0 && (
                <ul aria-label="Scan notes" className="mt-3 space-y-1 text-[11px] text-[#E5C989]">
                  {result.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
                </ul>
              )}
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
          <div className="mx-auto max-w-3xl space-y-4 py-4" aria-label="Loading repository scanner">
            <div className="h-7 w-2/3 animate-pulse rounded bg-white/[0.07]" />
            <div className="h-4 w-full animate-pulse rounded bg-white/[0.05]" />
            <div className="h-24 animate-pulse rounded-xl border border-white/[0.08] bg-[#0B110E]" />
          </div>
        }
      >
        <AnalyzeContent />
      </Suspense>
    </AppShell>
  );
}
