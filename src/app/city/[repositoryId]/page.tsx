'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  BarChart3,
  FileText,
  GitFork,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { CityLegend } from '@/components/city/CityLegend';
import { FileInsightPanel } from '@/components/city/FileInsightPanel';
import { healthColor } from '@/lib/scoring';
import { loadCityAnalysis } from '@/lib/storage';
import type {
  CityAnalysis,
  CityBuilding,
  CityDistrict,
  RiskLevel,
} from '@/lib/types';

const CodeCityViewport = dynamic(
  () =>
    import('@/components/city/CodeCityViewport').then((m) => m.CodeCityViewport),
  { ssr: false }
);

const RISK_FILTERS: Array<{ value: RiskLevel | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'healthy', label: 'Healthy' },
];

export default function CityPage() {
  const params = useParams<{ repositoryId: string }>();
  const repositoryId = params?.repositoryId ?? 'demo--living-arch';

  const [analysis, setAnalysis] = useState<CityAnalysis | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState<CityBuilding | null>(
    null
  );
  const [focusedDistrictId, setFocusedDistrictId] = useState<string | null>(null);
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'all'>('all');
  const [showRoads, setShowRoads] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [search, setSearch] = useState('');
  const [resetTrigger, setResetTrigger] = useState(0);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setLoadError('');
    void loadCityAnalysis(repositoryId)
      .then((found) => {
        if (!active) return;
        setAnalysis(found);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Could not load this city.');
        setAnalysis(null);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [repositoryId]);

  const searchResults = useMemo(() => {
    if (!analysis || !search.trim()) return [];
    const q = search.toLowerCase();
    return analysis.buildings
      .filter(
        (b) =>
          b.name.toLowerCase().includes(q) || b.path.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [analysis, search]);

  if (!loaded) {
    return (
      <AppShell activeRepoId={repositoryId} pageTitle="3D City" fullBleed>
        <div className="flex flex-1 items-center justify-center text-sm text-[#7E9284]">
          Loading 3D ecosystem…
        </div>
      </AppShell>
    );
  }

  if (!analysis) {
    return (
      <AppShell activeRepoId={repositoryId} pageTitle="3D City">
        <div className="mx-auto max-w-lg rounded-xl border border-white/10 bg-[#0B110E] p-8 text-center">
          <h1 className="font-display text-xl font-semibold text-[#F3F7F4]">
            City snapshot not found locally
          </h1>
          <p className="mt-2 text-sm text-[#8FA395]">
            {loadError || 'This city is not in this browser or your signed-in account. Run a live scan to rebuild its deterministic 3D city.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/analyze"
              className="rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08]"
            >
              Analyze Repository
            </Link>
            <Link
              href="/city/demo--living-arch"
              className="rounded-md border border-white/15 px-4 py-2 text-xs text-[#DCE9E0]"
            >
              Open Sample City
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const selectedDistrict = selectedBuilding
    ? analysis.districts.find((d) => d.id === selectedBuilding.districtId)
    : undefined;

  const handleSelectBuilding = (b: CityBuilding) => {
    setSelectedBuilding(b);
    setMobilePanelOpen(true);
    setSearch('');
  };

  return (
    <AppShell activeRepoId={analysis.id} pageTitle={analysis.repository.name} fullBleed>
      {/* Compact toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#080D0A] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate font-display text-sm font-semibold text-[#F3F7F4] sm:text-base">
            {analysis.repository.fullName}
          </h1>
          {analysis.repository.isDemo && (
            <span className="rounded border border-[#D4A853]/35 bg-[#D4A853]/10 px-1.5 py-0.5 text-[10px] text-[#E5C989]">
              Demo
            </span>
          )}
          <span className="hidden font-mono text-xs tabular-nums text-[#7E9284] md:inline">
            Health{' '}
            <strong style={{ color: healthColor(analysis.summary.overallHealth) }}>
              {analysis.summary.overallHealth ?? '—'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* File Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#637569]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find file…"
              className="w-36 rounded border border-white/10 bg-[#060A08] py-1 pl-8 pr-2 text-xs text-[#F3F7F4] placeholder-[#5F7366] focus:border-[#1F9D68]/60 focus:outline-none sm:w-48"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 top-full z-40 mt-1 w-64 rounded-lg border border-white/12 bg-[#0B110E] p-1 shadow-2xl">
                {searchResults.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBuilding(b)}
                    className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs hover:bg-white/5"
                  >
                    <span className="truncate text-[#DCE9E0]">{b.name}</span>
                    <span className="ml-2 shrink-0 font-mono text-[10px] text-[#6E8274]">
                      {b.metrics.loc} LOC
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowRoads((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition ${
              showRoads
                ? 'border-[#4BA6A8]/45 bg-[#0D2123] text-[#8CD6D8]'
                : 'border-white/10 text-[#7E9284]'
            }`}
            title="Toggle dependency roads"
          >
            <Route className="h-3 w-3" />
            <span className="hidden sm:inline">Roads</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition ${
              showLabels
                ? 'border-[#1F9D68]/45 bg-[#0D2117] text-[#8FE0B6]'
                : 'border-white/10 text-[#7E9284]'
            }`}
            title="Toggle district labels"
          >
            <Tag className="h-3 w-3" />
            <span className="hidden sm:inline">Labels</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFocusedDistrictId(null);
              setSelectedBuilding(null);
              setRiskFilter('all');
              setResetTrigger((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[11px] text-[#9BAE9F] hover:text-white"
            title="Reset overview camera"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <span className="hidden h-4 w-px bg-white/10 lg:block" />

          <Link
            href={`/analytics/${analysis.id}`}
            className="hidden rounded border border-white/10 p-1.5 text-[#8FA395] hover:text-white lg:inline-flex"
            title="Analytics"
          >
            <BarChart3 className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/assistant/${analysis.id}`}
            className="hidden rounded border border-white/10 p-1.5 text-[#8FA395] hover:text-[#34C785] lg:inline-flex"
            title="AI City Architect"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/reports/${analysis.id}`}
            className="hidden rounded border border-white/10 p-1.5 text-[#8FA395] hover:text-white lg:inline-flex"
            title="Report"
          >
            <FileText className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left District Strip on Desktop */}
        <div className="hidden w-52 shrink-0 flex-col border-r border-white/[0.07] bg-[#080D0A] md:flex">
          <div className="border-b border-white/[0.07] px-3 py-2 text-[10.5px] font-medium uppercase tracking-wider text-[#6E8274]">
            Districts ({analysis.districts.length})
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <button
              type="button"
              onClick={() => {
                setFocusedDistrictId(null);
                setResetTrigger((n) => n + 1);
              }}
              className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs transition ${
                focusedDistrictId === null
                  ? 'bg-[#102018] text-[#F3F7F4]'
                  : 'text-[#8FA395] hover:bg-white/[0.03]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <GitFork className="h-3 w-3 text-[#34C785]" />
                All districts
              </span>
              <span className="font-mono text-[10px] text-[#6E8274]">
                {analysis.buildings.length}
              </span>
            </button>
            {analysis.districts.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() =>
                  setFocusedDistrictId((prev) => (prev === d.id ? null : d.id))
                }
                className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs transition ${
                  focusedDistrictId === d.id
                    ? 'bg-[#102018] text-[#F3F7F4]'
                    : 'text-[#8FA395] hover:bg-white/[0.03]'
                }`}
              >
                <span className="truncate">{d.name}</span>
                <span
                  className="ml-2 shrink-0 font-mono text-[10.5px] tabular-nums"
                  style={{ color: healthColor(d.healthScore) }}
                >
                  {d.healthScore ?? '—'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 3D Viewport */}
        <div className="relative min-h-[540px] flex-1">
          <CodeCityViewport
            analysis={analysis}
            selectedBuildingId={selectedBuilding?.id ?? null}
            focusedDistrictId={focusedDistrictId}
            riskFilter={riskFilter}
            showRoads={showRoads}
            showLabels={showLabels}
            onSelectBuilding={handleSelectBuilding}
            onSelectDistrict={(d: CityDistrict) =>
              setFocusedDistrictId((prev) => (prev === d.id ? null : d.id))
            }
            resetTrigger={resetTrigger}
          />

          {/* Risk Filter Pills */}
          <div className="absolute left-3 right-auto top-14 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1 rounded-lg border border-white/10 bg-[#080E0B]/88 p-1 backdrop-blur-md sm:left-auto sm:right-3 sm:top-3">
            {RISK_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setRiskFilter(f.value)}
                className={`rounded px-2 py-1 text-[10.5px] font-medium transition ${
                  riskFilter === f.value
                    ? 'bg-[#1F9D68] text-[#060A08]'
                    : 'text-[#8FA395] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* City Legend */}
          <div className="absolute bottom-3 left-3 right-3 z-20">
            <CityLegend collapsible />
          </div>
        </div>

        {/* Desktop Right Inspector */}
        <aside className="hidden w-80 shrink-0 border-l border-white/[0.08] bg-[#0B110E] lg:block">
          <FileInsightPanel
            building={selectedBuilding}
            district={selectedDistrict}
            repositoryId={analysis.id}
            onClose={() => setSelectedBuilding(null)}
          />
        </aside>

        {/* Mobile Bottom Drawer for Building Details */}
        {mobilePanelOpen && selectedBuilding && (
          <div className="fixed inset-x-0 bottom-0 z-40 h-[62vh] overflow-hidden rounded-t-2xl border-t border-white/15 bg-[#0B110E] shadow-2xl lg:hidden">
            <FileInsightPanel
              building={selectedBuilding}
              district={selectedDistrict}
              repositoryId={analysis.id}
              onClose={() => setMobilePanelOpen(false)}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
