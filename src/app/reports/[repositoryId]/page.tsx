'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Download, Printer } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { ArchitectureDiagram } from '@/components/reports/ArchitectureDiagram';
import { healthColor, riskColor } from '@/lib/scoring';
import { loadCityAnalysis } from '@/lib/storage';
import type { CityAnalysis } from '@/lib/types';
import { formatCompact, formatNumber } from '@/lib/utils';

export default function ReportsPage() {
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
        setLoadError(error instanceof Error ? error.message : 'Could not load report data.');
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [repositoryId]);

  if (!loaded) {
    return (
      <AppShell activeRepoId={repositoryId} pageTitle="Reports">
        <div className="py-16 text-center text-sm text-[#7E9284]">Preparing report…</div>
      </AppShell>
    );
  }

  if (!analysis) {
    return (
      <AppShell activeRepoId={repositoryId} pageTitle="Reports">
        <div className="mx-auto max-w-md rounded-xl border border-white/10 bg-[#0B110E] p-8 text-center">
          <h1 className="font-display text-lg font-semibold">Report unavailable</h1>
          <p className="mt-2 text-xs text-[#8FA395]">
            {loadError || 'Analyze a repository first to generate an architectural report.'}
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

  const worstDistricts = [...analysis.districts]
    .sort((a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100))
    .slice(0, 5);
  const hotspots = [...analysis.buildings]
    .filter((b) => b.riskScore !== null)
    .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
    .slice(0, 6);
  const onboarding = [...analysis.buildings]
    .filter((b) => b.isImportant || b.metrics.inboundDependencies > 0)
    .sort((a, b) => b.metrics.inboundDependencies - a.metrics.inboundDependencies)
    .slice(0, 5);
  const elevatedRiskFiles =
    analysis.summary.highRiskFiles + analysis.summary.criticalFiles;
  const elevatedRiskPercent = analysis.summary.totalFiles
    ? Math.round((elevatedRiskFiles / analysis.summary.totalFiles) * 100)
    : 0;
  const priorityDistrict = worstDistricts[0];
  const dependencyHub = analysis.buildings.reduce<CityAnalysis['buildings'][number] | null>(
    (hub, building) =>
      !hub || building.metrics.dependencyCount > hub.metrics.dependencyCount
        ? building
        : hub,
    null
  );

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(analysis, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codecity-report-${analysis.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell activeRepoId={analysis.id} pageTitle="Reports">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-[#34C785]">
              Codebase Report
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#F3F7F4]">
              Exportable Architectural Brief
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3.5 py-2 text-xs text-[#DCE9E0] hover:border-white/30"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08] hover:bg-[#34C785]"
            >
              <Printer className="h-3.5 w-3.5" />
              Download PDF
            </button>
          </div>
          <p className="w-full text-right text-[11px] text-[#8FA395]">
            Choose “Save as PDF” in the print dialog.
          </p>
        </div>

        {/* Printable Report Document */}
        <article className="print-surface space-y-8 rounded-xl border border-white/10 bg-[#0B110E] p-8">
          <header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-start">
            <div>
              <CodeCityLogo size="sm" />
              <h2 className="mt-4 font-display text-2xl font-semibold">
                {analysis.repository.fullName}
              </h2>
              <p className="mt-1 text-xs text-[#8FA395]">
                Generated {new Date(analysis.scannedAt).toLocaleString()}
                {analysis.repository.isDemo ? ' · Sample Demo Dataset' : ''}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-[11px] uppercase tracking-wider text-[#7E9284]">
                Overall Health
              </div>
              <div
                className="font-display text-4xl font-semibold tabular-nums"
                style={{ color: healthColor(analysis.summary.overallHealth) }}
              >
                {analysis.summary.overallHealth ?? '—'}
                <span className="text-base text-[#7E9284]">/100</span>
              </div>
            </div>
          </header>

          {/* 1. Overview */}
          <section>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              1. Repository Overview
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#B6C8BC]">
              {analysis.repository.description}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <span className="text-xs text-[#7E9284]">Files Scanned</span>
                <div className="font-mono text-lg tabular-nums">
                  {formatNumber(analysis.summary.totalFiles)}
                </div>
              </div>
              <div>
                <span className="text-xs text-[#7E9284]">Directories</span>
                <div className="font-mono text-lg tabular-nums">
                  {formatNumber(analysis.summary.totalDirectories)}
                </div>
              </div>
              <div>
                <span className="text-xs text-[#7E9284]">Lines of Code</span>
                <div className="font-mono text-lg tabular-nums">
                  {formatCompact(analysis.summary.totalLoc)}
                </div>
              </div>
              <div>
                <span className="text-xs text-[#7E9284]">Dependencies</span>
                <div className="font-mono text-lg tabular-nums">
                  {formatNumber(analysis.summary.totalDependencies)}
                </div>
              </div>
            </div>
          </section>

          {/* 2. Architecture Map */}
          <section className="report-section">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              2. Architecture & Dependency Map
            </h3>
            <ArchitectureDiagram analysis={analysis} />
          </section>

          {/* 3. Evidence-Based Insights */}
          <section className="report-section">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              3. Insights & Suggested First Actions
            </h3>
            <p className="mt-1 text-xs text-[#8FA395]">
              Findings below are derived from this scan’s measured signals; they are not AI-generated or runtime guarantees.
            </p>
            <ul className="mt-3 space-y-3 text-xs leading-relaxed text-[#B6C8BC]">
              <li className="rounded-md border border-white/10 p-3">
                <strong className="text-[#F3F7F4]">Risk concentration: </strong>
                {elevatedRiskFiles} of {formatNumber(analysis.summary.totalFiles)} scanned files
                ({elevatedRiskPercent}%) are high or critical risk. Start by reviewing the top-ranked hotspots below.
              </li>
              {priorityDistrict && (
                <li className="rounded-md border border-white/10 p-3">
                  <strong className="text-[#F3F7F4]">District to review: </strong>
                  {priorityDistrict.name} has the lowest measured health
                  ({priorityDistrict.healthScore !== null
                    ? `${priorityDistrict.healthScore}/100`
                    : 'Insufficient Data'}) across{' '}
                  {priorityDistrict.fileCount} files.
                </li>
              )}
              {dependencyHub && dependencyHub.metrics.dependencyCount > 0 && (
                <li className="rounded-md border border-white/10 p-3">
                  <strong className="text-[#F3F7F4]">Dependency hub: </strong>
                  {dependencyHub.path} has the most measured relationships
                  ({dependencyHub.metrics.inboundDependencies} inbound,{' '}
                  {dependencyHub.metrics.outboundDependencies} outbound). Changes here may affect multiple modules.
                </li>
              )}
              <li className="rounded-md border border-white/10 p-3">
                <strong className="text-[#F3F7F4]">Evidence coverage: </strong>
                {analysis.scanLimits.sourceFilesFetched} source files were sampled and{' '}
                {analysis.scanLimits.commitsSampled} commits were inspected.
                {analysis.scanLimits.truncated
                  ? ' The scan was capped, so treat findings as a sample rather than a complete inventory.'
                  : ' Interpret findings in the context of the sampled files and repository history.'}
              </li>
            </ul>
          </section>

          {/* 4. Languages */}
          <section>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              4. Language Distribution
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              {analysis.languages.map((lang) => (
                <div key={lang.name} className="rounded border border-white/10 p-2.5">
                  <div className="font-medium">{lang.name}</div>
                  <div className="mt-0.5 font-mono text-[#8FA395]">
                    {lang.percentage}% · {lang.files} files
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. District Health */}
          <section>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              5. District Health Summary
            </h3>
            <div className="mt-3 divide-y divide-white/[0.07] border-y border-white/[0.07] text-xs">
              {worstDistricts.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-medium">{d.name}</span>
                    <span className="ml-2 font-mono text-[#7E9284]">{d.path}</span>
                  </div>
                  <div className="font-mono tabular-nums">
                    <span style={{ color: healthColor(d.healthScore) }}>
                      {d.healthScore ?? '—'}/100
                    </span>
                    <span className="ml-3 text-[#7E9284]">{d.fileCount} files</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 6. Hotspots & Refactoring Recommendations */}
          <section>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              6. Critical Hotspots & Refactoring Priorities
            </h3>
            <div className="mt-3 space-y-3 text-xs">
              {hotspots.map((b, i) => (
                <div key={b.id} className="rounded-md border border-white/10 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-medium">
                      {i + 1}. {b.path}
                    </span>
                    <span
                      className="font-mono font-semibold"
                      style={{ color: riskColor(b.riskLevel) }}
                    >
                      Risk {b.riskScore}/100
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#9BAE9F]">
                    {b.riskReasons[0] ?? 'Elevated combined score across complexity and commit churn.'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 7. Onboarding */}
          <section>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#34C785]">
              7. Onboarding Recommendations
            </h3>
            <ul className="mt-3 space-y-1.5 text-xs text-[#B6C8BC]">
              {onboarding.map((b) => (
                <li key={b.id}>
                  <span className="font-mono text-[#F3F7F4]">{b.path}</span> —{' '}
                  {b.metrics.inboundDependencies} inbound references · {b.metrics.loc} LOC
                </li>
              ))}
            </ul>
          </section>

          <footer className="border-t border-white/10 pt-4 text-[11px] text-[#6E8274]">
            Note: Risk scores represent potential technical debt derived from static structure and git history signals, not confirmed runtime defects.
          </footer>
        </article>
      </div>
    </AppShell>
  );
}
