'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  Compass,
  FolderTree,
  Maximize2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { CityLegend } from '@/components/city/CityLegend';
import { FileInsightPanel } from '@/components/city/FileInsightPanel';
import { createDemoCityAnalysis, DEMO_REPO_ID } from '@/lib/demo-data';
import { healthColor, healthLabel } from '@/lib/scoring';
import {
  deleteSavedCity,
  getCityAnalysis,
  listSavedCities,
  saveCityAnalysis,
} from '@/lib/storage';
import type {
  CityAnalysis,
  CityBuilding,
  CityDistrict,
  CitySummary,
  SavedCityRecord,
} from '@/lib/types';
import { formatCompact, formatNumber, formatRelativeDate } from '@/lib/utils';

const CodeCityViewport = dynamic(
  () =>
    import('@/components/city/CodeCityViewport').then((m) => m.CodeCityViewport),
  { ssr: false }
);

interface CloudRepositoryRecord {
  id: string;
  full_name: string;
  url: string;
  description: string | null;
  is_private: boolean;
  overall_health: number | null;
  total_files: number;
  total_loc: number;
  updated_at: string;
}

interface CloudSnapshot {
  id: string;
  scannedAt: string;
  summary: CitySummary | null;
}

export default function DashboardPage() {
  const [saved, setSaved] = useState<SavedCityRecord[]>([]);
  const [cloudSaved, setCloudSaved] = useState<CloudRepositoryRecord[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<CityAnalysis>(() =>
    createDemoCityAnalysis()
  );
  const [selectedBuilding, setSelectedBuilding] = useState<CityBuilding | null>(
    null
  );
  const [focusedDistrictId, setFocusedDistrictId] = useState<string | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [cloudError, setCloudError] = useState('');
  const [cloudBusyId, setCloudBusyId] = useState<string | null>(null);
  const [comparisonRepository, setComparisonRepository] = useState<string | null>(null);
  const [comparisonSnapshots, setComparisonSnapshots] = useState<CloudSnapshot[]>([]);
  const [olderSnapshotId, setOlderSnapshotId] = useState('');
  const [newerSnapshotId, setNewerSnapshotId] = useState('');

  useEffect(() => {
    const records = listSavedCities();
    setSaved(records);
    let active = true;
    void fetch('/api/repositories')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load cloud-saved repositories.');
        return data;
      })
      .then((data) => {
        if (active) setCloudSaved(data.savedRepositories ?? []);
      })
      .catch((cause) => {
        if (active) {
          setCloudError(
            cause instanceof Error ? cause.message : 'Could not load cloud-saved repositories.'
          );
        }
      });
    if (records.length > 0) {
      const latest = getCityAnalysis(records[0].id);
      if (latest) {
        setActiveAnalysis(latest);
        const topHotspot = [...latest.buildings]
          .filter((b) => b.riskScore !== null)
          .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))[0];
        if (topHotspot) setSelectedBuilding(topHotspot);
      }
    }
    if (records.length === 0) {
      const demo = createDemoCityAnalysis();
      setActiveAnalysis(demo);
      setSelectedBuilding(demo.buildings[0] ?? null);
    }
    return () => {
      active = false;
    };
  }, []);

  const handleLoadCity = (id: string) => {
    const found = getCityAnalysis(id);
    if (found) {
      setActiveAnalysis(found);
      setFocusedDistrictId(null);
      setSelectedBuilding(
        [...found.buildings].sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))[0] ??
          null
      );
      setResetTrigger((n) => n + 1);
    }
  };

  const handleRemoveSaved = (id: string) => {
    deleteSavedCity(id);
    const updated = listSavedCities();
    setSaved(updated);
    if (activeAnalysis.id === id) {
      handleLoadCity(DEMO_REPO_ID);
    }
  };

  const handleLoadCloudCity = async (repository: CloudRepositoryRecord) => {
    setCloudError('');
    setCloudBusyId(repository.id);
    try {
      const response = await fetch(`/api/repositories/${encodeURIComponent(repository.id)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load this saved city.');
      const analysis = data.analysis as CityAnalysis;
      if (!analysis?.repository?.fullName || !Array.isArray(analysis.buildings)) {
        throw new Error('The saved scan is incomplete. Run a fresh analysis to rebuild it.');
      }
      saveCityAnalysis(analysis);
      setActiveAnalysis(analysis);
      setFocusedDistrictId(null);
      setSelectedBuilding(
        [...analysis.buildings].sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))[0] ??
          null
      );
      setResetTrigger((n) => n + 1);
    } catch (cause) {
      setCloudError(cause instanceof Error ? cause.message : 'Could not load this saved city.');
    } finally {
      setCloudBusyId(null);
    }
  };

  const handleRemoveCloudCity = async (repository: CloudRepositoryRecord) => {
    setCloudError('');
    try {
      const response = await fetch(`/api/repositories/${encodeURIComponent(repository.id)}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete this saved city.');
      setCloudSaved((previous) => previous.filter((item) => item.id !== repository.id));
      if (activeAnalysis.repository.fullName === repository.full_name) {
        const demo = createDemoCityAnalysis();
        setActiveAnalysis(demo);
        setSelectedBuilding(demo.buildings[0] ?? null);
      }
    } catch (cause) {
      setCloudError(cause instanceof Error ? cause.message : 'Could not delete this saved city.');
    }
  };

  const handleCompareSnapshots = async (repository: CloudRepositoryRecord) => {
    setCloudError('');
    try {
      const response = await fetch(`/api/repositories/${encodeURIComponent(repository.id)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load snapshot history.');
      const snapshots = (data.snapshots ?? []) as CloudSnapshot[];
      setComparisonRepository(repository.full_name);
      setComparisonSnapshots(snapshots);
      setNewerSnapshotId(snapshots[0]?.id ?? '');
      setOlderSnapshotId(snapshots[1]?.id ?? snapshots[0]?.id ?? '');
    } catch (cause) {
      setCloudError(cause instanceof Error ? cause.message : 'Could not load snapshot history.');
    }
  };

  const olderSnapshot = comparisonSnapshots.find((item) => item.id === olderSnapshotId);
  const newerSnapshot = comparisonSnapshots.find((item) => item.id === newerSnapshotId);
  const comparisonRows = olderSnapshot?.summary && newerSnapshot?.summary
    ? [
        ['City health', olderSnapshot.summary.overallHealth, newerSnapshot.summary.overallHealth],
        ['Files', olderSnapshot.summary.totalFiles, newerSnapshot.summary.totalFiles],
        ['Lines of code', olderSnapshot.summary.totalLoc, newerSnapshot.summary.totalLoc],
        [
          'High/critical risk files',
          olderSnapshot.summary.highRiskFiles + olderSnapshot.summary.criticalFiles,
          newerSnapshot.summary.highRiskFiles + newerSnapshot.summary.criticalFiles,
        ],
      ] as const
    : [];

  const selectedDistrict = selectedBuilding
    ? activeAnalysis.districts.find((d) => d.id === selectedBuilding.districtId)
    : undefined;

  const overallColor = healthColor(activeAnalysis.summary.overallHealth);

  return (
    <AppShell activeRepoId={activeAnalysis.id} pageTitle="Overview">
      <div className="space-y-6">
        {/* Repository Overview Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 md:flex-row md:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs text-[#7E9284]">
                {activeAnalysis.repository.isDemo ? 'SAMPLE ARCHITECTURE' : 'LIVE REPOSITORY'}
              </span>
              {activeAnalysis.repository.isDemo && (
                <span className="rounded border border-[#D4A853]/35 bg-[#D4A853]/10 px-2 py-0.5 text-[10px] font-medium text-[#E5C989]">
                  Demo Data
                </span>
              )}
            </div>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F3F7F4] sm:text-3xl">
              {activeAnalysis.repository.fullName}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#8FA395]">
              {activeAnalysis.repository.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/city/${activeAnalysis.id}`}
              className="inline-flex items-center gap-2 rounded-md border border-white/12 px-3.5 py-2 text-xs font-medium text-[#DCE9E0] transition hover:border-[#34C785]/45 hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Full 3D View
            </Link>
            <Link
              href="/analyze"
              className="inline-flex items-center gap-2 rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08] transition hover:bg-[#34C785]"
            >
              <Compass className="h-3.5 w-3.5" />
              Analyze Repository
            </Link>
          </div>
        </div>

        {/* Key Metrics Strip — clean typographic hierarchy without heavy card clutter */}
        <div className="grid grid-cols-2 gap-4 border-b border-white/[0.08] pb-6 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6E8274]">
              City Health
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className="font-display text-3xl font-semibold tabular-nums"
                style={{ color: overallColor }}
              >
                {activeAnalysis.summary.overallHealth ?? '—'}
              </span>
              <span className="text-xs text-[#7E9284]">
                {healthLabel(activeAnalysis.summary.overallHealth)}
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6E8274]">
              Total Files
            </div>
            <div className="mt-1.5 font-display text-3xl font-semibold tabular-nums text-[#F3F7F4]">
              {formatNumber(activeAnalysis.summary.totalFiles)}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6E8274]">
              Directories
            </div>
            <div className="mt-1.5 font-display text-3xl font-semibold tabular-nums text-[#F3F7F4]">
              {formatNumber(activeAnalysis.summary.totalDirectories)}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6E8274]">
              Lines of Code
            </div>
            <div className="mt-1.5 font-display text-3xl font-semibold tabular-nums text-[#F3F7F4]">
              {formatCompact(activeAnalysis.summary.totalLoc)}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6E8274]">
              High-Risk Files
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-display text-3xl font-semibold tabular-nums text-[#D4743B]">
                {activeAnalysis.summary.highRiskFiles +
                  activeAnalysis.summary.criticalFiles}
              </span>
              <span className="text-xs text-[#7E9284]">
                {activeAnalysis.summary.criticalFiles} critical
              </span>
            </div>
          </div>
        </div>

        {/* Central Interactive 3D City + Right Inspector Sidebar */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#080D0A] xl:col-span-8">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#9BAE9F]">
                <FolderTree className="h-3.5 w-3.5 text-[#34C785]" />
                <span>
                  {focusedDistrictId
                    ? `District: ${
                        activeAnalysis.districts.find((d) => d.id === focusedDistrictId)
                          ?.name ?? ''
                      }`
                    : 'Interactive Ecosystem View'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFocusedDistrictId(null);
                  setSelectedBuilding(null);
                  setResetTrigger((n) => n + 1);
                }}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#8FA395] hover:bg-white/5 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset camera
              </button>
            </div>

            <div className="relative h-[430px] w-full sm:h-[490px]">
              <CodeCityViewport
                analysis={activeAnalysis}
                selectedBuildingId={selectedBuilding?.id ?? null}
                focusedDistrictId={focusedDistrictId}
                riskFilter="all"
                onSelectBuilding={(b) => setSelectedBuilding(b)}
                onSelectDistrict={(d: CityDistrict) =>
                  setFocusedDistrictId((prev) => (prev === d.id ? null : d.id))
                }
                resetTrigger={resetTrigger}
              />
              <div className="pointer-events-none absolute bottom-3 left-3 right-3">
                <CityLegend compact />
              </div>
            </div>
          </div>

          {/* Right Sidebar: Selected Building Details & Insights */}
          <div className="h-[490px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B110E] xl:col-span-4 xl:h-[534px]">
            <FileInsightPanel
              building={selectedBuilding}
              district={selectedDistrict}
              repositoryId={activeAnalysis.id}
              onClose={() => setSelectedBuilding(null)}
            />
          </div>
        </div>

        {/* Districts Health Strip & Saved Repositories */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-medium text-[#F3F7F4]">
                District Health
              </h2>
              <Link
                href={`/analytics/${activeAnalysis.id}`}
                className="inline-flex items-center gap-1 text-xs text-[#34C785] hover:text-[#66DDA3]"
              >
                Full analytics <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0B110E]">
              {[...activeAnalysis.districts]
                .sort((a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100))
                .slice(0, 6)
                .map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setFocusedDistrictId(d.id);
                      setSelectedBuilding(null);
                    }}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-white/[0.025]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#DCE9E0]">
                        {d.name}
                      </div>
                      <div className="text-[11px] text-[#6E8274]">
                        {d.fileCount} files · {formatCompact(d.totalLoc)} LOC
                        {d.riskyFileCount > 0 && ` · ${d.riskyFileCount} risky`}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.07] sm:block">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${d.healthScore ?? 0}%`,
                            backgroundColor: healthColor(d.healthScore),
                          }}
                        />
                      </div>
                      <span
                        className="w-10 text-right font-mono text-sm font-medium tabular-nums"
                        style={{ color: healthColor(d.healthScore) }}
                      >
                        {d.healthScore ?? '—'}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </div>

          {/* Saved Repositories */}
          <div className="lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-medium text-[#F3F7F4]">
                My Code Cities
              </h2>
              <Link
                href="/analyze"
                className="text-xs text-[#9BAE9F] hover:text-[#F3F7F4]"
              >
                + Scan new
              </Link>
            </div>
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0B110E]">
              <button
                type="button"
                onClick={() => handleLoadCity(DEMO_REPO_ID)}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-white/[0.025]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-[#DCE9E0]">
                      codecity-sample/living-arch
                    </span>
                    <span className="rounded bg-[#D4A853]/15 px-1.5 py-0.5 text-[10px] text-[#E5C989]">
                      Demo
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6E8274]">
                    Built-in architectural showcase
                  </div>
                </div>
                <span className="font-mono text-xs text-[#34C785]">Load</span>
              </button>

              {saved.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.025]"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadCity(rec.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium text-[#DCE9E0]">
                      {rec.repository.fullName}
                    </div>
                    <div className="text-[11px] text-[#6E8274]">
                      Health {rec.summary.overallHealth ?? '—'} ·{' '}
                      {rec.summary.totalFiles} files ·{' '}
                      {formatRelativeDate(rec.scannedAt)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSaved(rec.id)}
                    className="rounded p-1.5 text-[#637569] hover:bg-white/5 hover:text-[#E68A8A]"
                    aria-label={`Remove ${rec.repository.fullName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {cloudSaved.map((repository) => (
                <div
                  key={repository.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.025]"
                >
                  <button
                    type="button"
                    onClick={() => void handleLoadCloudCity(repository)}
                    disabled={cloudBusyId === repository.id}
                    className="min-w-0 flex-1 text-left disabled:opacity-60"
                  >
                    <div className="truncate text-sm font-medium text-[#DCE9E0]">
                      {repository.full_name}
                    </div>
                    <div className="text-[11px] text-[#6E8274]">
                      Cloud saved · Health {repository.overall_health ?? '—'} ·{' '}
                      {repository.total_files} files · {formatRelativeDate(repository.updated_at)}
                      {repository.is_private ? ' · Private' : ''}
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCompareSnapshots(repository)}
                      className="text-[11px] text-[#8FA395] hover:text-[#AEE8CA]"
                      aria-label={`Compare snapshots for ${repository.full_name}`}
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveCloudCity(repository)}
                      className="rounded p-1.5 text-[#637569] hover:bg-white/5 hover:text-[#E68A8A]"
                      aria-label={`Delete cloud-saved ${repository.full_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {cloudError && <p role="alert" className="mt-3 text-xs text-[#F0B5B5]">{cloudError}</p>}
            {comparisonRepository && (
              <section className="mt-4 rounded-lg border border-white/[0.08] bg-[#080D0A] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xs font-medium text-[#DCE9E0]">
                    Snapshot comparison · {comparisonRepository}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setComparisonRepository(null)}
                    className="text-[11px] text-[#8FA395] hover:text-white"
                  >
                    Close
                  </button>
                </div>
                {comparisonSnapshots.length < 2 ? (
                  <p className="mt-3 text-xs text-[#8FA395]">
                    A second scan is needed before snapshots can be compared.
                  </p>
                ) : (
                  <>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] text-[#8FA395]">
                        Earlier snapshot
                        <select
                          value={olderSnapshotId}
                          onChange={(event) => setOlderSnapshotId(event.target.value)}
                          className="mt-1 block w-full rounded border border-white/10 bg-[#060A08] px-2 py-1.5 text-xs text-[#DCE9E0]"
                        >
                          {comparisonSnapshots.map((snapshot) => (
                            <option key={snapshot.id} value={snapshot.id}>
                              {new Date(snapshot.scannedAt).toLocaleString()}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[11px] text-[#8FA395]">
                        Later snapshot
                        <select
                          value={newerSnapshotId}
                          onChange={(event) => setNewerSnapshotId(event.target.value)}
                          className="mt-1 block w-full rounded border border-white/10 bg-[#060A08] px-2 py-1.5 text-xs text-[#DCE9E0]"
                        >
                          {comparisonSnapshots.map((snapshot) => (
                            <option key={snapshot.id} value={snapshot.id}>
                              {new Date(snapshot.scannedAt).toLocaleString()}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="mt-3 space-y-2">
                      {comparisonRows.map(([label, before, after]) => (
                        <div key={label} className="flex items-center justify-between text-xs">
                          <span className="text-[#8FA395]">{label}</span>
                          <span className="font-mono text-[#DCE9E0]">
                            {before ?? '—'} → {after ?? '—'}
                            {before !== null && after !== null && ` (${after - before >= 0 ? '+' : ''}${after - before})`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
