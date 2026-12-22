'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Building2, FileText } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { AnalyticsCharts } from '@/components/charts/AnalyticsCharts';
import { healthColor, riskColor, riskLabel } from '@/lib/scoring';
import { loadCityAnalysis } from '@/lib/storage';
import type { CityAnalysis } from '@/lib/types';
import { formatCompact, formatNumber } from '@/lib/utils';

export default function AnalyticsPage() {
  const params = useParams<{ repositoryId: string }>();
  const repositoryId = params?.repositoryId ?? 'demo--living-arch';
  const [analysis, setAnalysis] = useState<CityAnalysis | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    setLoaded(false);
    void loadCityAnalysis(repositoryId)
      .then((found) => {
        if (!active) return;
        setAnalysis(found);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Could not load analytics.');
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [repositoryId]);

  if (!loaded) {
    return (
      <AppShell activeRepoId={repositoryId} pageTitle="Analytics">
        <div className="py-16 text-center text-sm text-[#7E9284]">Loading analytics…</div>
      </AppShell>
    );
  }

  if (!analysis) {
    return (
      <AppShell activeRepoId={repositoryId} pageTitle="Analytics">
        <div className="mx-auto max-w-md rounded-xl border border-white/10 bg-[#0B110E] p-8 text-center">
          <h1 className="font-display text-xl font-semibold">Analysis unavailable</h1>
          <p className="mt-2 text-sm text-[#8FA395]">
            {loadError || 'Scan this repository first to generate charts from actual source data.'}
          </p>
          <Link
            href="/analyze"
            className="mt-5 inline-block rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08]"
          >
            Analyze Repository
          </Link>
        </div>
      </AppShell>
    );
  }

  const hotspots = [...analysis.buildings]
    .filter((b) => b.riskScore !== null)
    .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
    .slice(0, 10);

  return (
    <AppShell activeRepoId={analysis.id} pageTitle="Analytics">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-[#34C785]">
              City Analytics
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#F3F7F4] sm:text-3xl">
              {analysis.repository.fullName}
            </h1>
            <p className="mt-1 text-xs text-[#7E9284]">
              {analysis.scanLimits.sourceFilesFetched} source files statically analyzed ·{' '}
              {analysis.scanLimits.commitsSampled} commits sampled
              {analysis.repository.isDemo ? ' · Clearly labeled demo dataset' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href={`/city/${analysis.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3.5 py-2 text-xs text-[#DCE9E0] hover:border-white/25"
            >
              <Building2 className="h-3.5 w-3.5" />
              3D City
            </Link>
            <Link
              href={`/reports/${analysis.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F9D68] px-3.5 py-2 text-xs font-medium text-[#060A08] hover:bg-[#34C785]"
            >
              <FileText className="h-3.5 w-3.5" />
              Export Report
            </Link>
          </div>
        </div>

        {/* Metrics Summary */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: 'Overall Health',
              value: analysis.summary.overallHealth ?? '—',
              color: healthColor(analysis.summary.overallHealth),
            },
            { label: 'Total Files', value: formatNumber(analysis.summary.totalFiles) },
            { label: 'Directories', value: formatNumber(analysis.summary.totalDirectories) },
            { label: 'Lines of Code', value: formatCompact(analysis.summary.totalLoc) },
            {
              label: 'Avg Complexity',
              value:
                analysis.summary.averageComplexity !== null
                  ? `${analysis.summary.averageComplexity}`
                  : '—',
            },
            {
              label: 'Bug-Fix Ratio',
              value: `${analysis.summary.bugFixCommitRatio}%`,
              color: analysis.summary.bugFixCommitRatio > 30 ? '#D4743B' : '#9BAE9F',
            },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-lg border border-white/[0.08] bg-[#0B110E] p-4"
            >
              <div className="text-[11px] text-[#6E8274]">{m.label}</div>
              <div
                className="mt-1 font-display text-2xl font-semibold tabular-nums text-[#F3F7F4]"
                style={m.color ? { color: m.color } : undefined}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>

        {/* Charts */}
        <AnalyticsCharts analysis={analysis} />

        {/* Technical Debt Hotspots Table */}
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B110E]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
            <div>
              <h2 className="font-display text-base font-medium text-[#F3F7F4]">
                Top Potential Risk Hotspots
              </h2>
              <p className="text-xs text-[#7E9284]">
                Files ranked by normalized complexity, churn, size, bug history, and coupling.
              </p>
            </div>
            <Link
              href={`/assistant/${analysis.id}?q=${encodeURIComponent(
                'Which five files should I refactor first?'
              )}`}
              className="hidden items-center gap-1 text-xs text-[#34C785] hover:text-[#66DDA3] sm:inline-flex"
            >
              Ask AI Architect <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-[#6E8274]">
                <tr>
                  <th className="px-5 py-3 font-medium">File</th>
                  <th className="px-4 py-3 font-medium">Language</th>
                  <th className="px-4 py-3 text-right font-medium">LOC</th>
                  <th className="px-4 py-3 text-right font-medium">Complexity</th>
                  <th className="px-4 py-3 text-right font-medium">Churn</th>
                  <th className="px-5 py-3 text-right font-medium">Risk Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {hotspots.map((b) => (
                  <tr key={b.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#E5EFE8]">{b.name}</div>
                      <div className="font-mono text-[10.5px] text-[#637569]">{b.path}</div>
                    </td>
                    <td className="px-4 py-3 text-[#9BAE9F]">{b.language}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#DCE9E0]">
                      {b.metrics.loc}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#DCE9E0]">
                      {b.metrics.complexity ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#DCE9E0]">
                      {b.metrics.churn ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span
                        className="inline-flex items-center gap-1.5 font-mono font-medium tabular-nums"
                        style={{ color: riskColor(b.riskLevel) }}
                      >
                        {b.riskScore} · {riskLabel(b.riskLevel)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
