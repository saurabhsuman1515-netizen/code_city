'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ExternalLink,
  GitCommitHorizontal,
  Layers,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { riskColor, riskLabel } from '@/lib/scoring';
import type { CityBuilding, CityDistrict } from '@/lib/types';
import { formatRelativeDate } from '@/lib/utils';

interface FileInsightPanelProps {
  building: CityBuilding | null;
  district?: CityDistrict;
  repositoryId: string;
  onClose?: () => void;
}

export function FileInsightPanel({
  building,
  district,
  repositoryId,
  onClose,
}: FileInsightPanelProps) {
  if (!building) {
    return (
      <div className="flex h-full flex-col justify-center p-6 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#0F1813] text-[#34C785]">
          <Layers className="h-4 w-4" />
        </div>
        <h3 className="font-display text-sm font-medium text-[#F3F7F4]">
          Select a building
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#7E9284]">
          Click any structure in the 3D city to inspect its lines of code,
          complexity, churn history, and dependency coupling.
        </p>
      </div>
    );
  }

  const color = riskColor(building.riskLevel);

  return (
    <div className="flex h-full flex-col overflow-y-auto p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#8FA395]">
              {riskLabel(building.riskLevel)}
            </span>
          </div>
          <h2 className="mt-1 truncate font-display text-lg font-semibold text-[#F3F7F4]">
            {building.name}
          </h2>
          <p className="mt-0.5 break-all font-mono text-[11px] text-[#6E8274]">
            {building.path}
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded p-1 text-[#7E9284] hover:bg-white/5 hover:text-white"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Risk & Health Score */}
      <div className="mt-4 flex items-end justify-between rounded-lg border border-white/[0.08] bg-[#0F1813] p-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-[#7E9284]">
            Technical Risk Signal
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className="font-display text-3xl font-semibold tabular-nums"
              style={{ color }}
            >
              {building.riskScore ?? '—'}
            </span>
            <span className="text-xs text-[#6E8274]">/ 100</span>
          </div>
        </div>
        <div className="text-right text-xs text-[#9BAE9F]">
          <div>{building.language}</div>
          <div className="mt-0.5 font-mono text-[#F3F7F4] tabular-nums">
            {building.metrics.loc} LOC
          </div>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
        <MetricCell
          label="Complexity"
          value={
            building.metrics.complexity !== null
              ? `${building.metrics.complexity}/100`
              : 'Insufficient'
          }
          sub={
            building.metrics.cyclomaticEstimate !== null
              ? `Cyclomatic ~${building.metrics.cyclomaticEstimate}`
              : undefined
          }
        />
        <MetricCell
          label="Churn"
          value={
            building.metrics.churn !== null
              ? `${building.metrics.churn}/100`
              : 'Insufficient'
          }
          sub={
            building.metrics.commitCount !== null
              ? `${building.metrics.commitCount} commits`
              : undefined
          }
        />
        <MetricCell
          label="Maintainability"
          value={
            building.metrics.maintainability !== null
              ? `${building.metrics.maintainability}/100`
              : '—'
          }
          sub={
            building.metrics.maxNestingDepth !== null
              ? `Nesting ${building.metrics.maxNestingDepth} lvl`
              : undefined
          }
        />
        <MetricCell
          label="Dependencies"
          value={`${building.metrics.dependencyCount}`}
          sub={`${building.metrics.inboundDependencies} in · ${building.metrics.outboundDependencies} out`}
        />
      </div>

      {/* Context */}
      <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-4 text-xs text-[#9BAE9F]">
        <div className="flex justify-between">
          <span className="text-[#6E8274]">District</span>
          <span className="text-[#F3F7F4]">{district?.name ?? building.directory}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#6E8274]">Last modified</span>
          <span className="text-[#F3F7F4]">{formatRelativeDate(building.lastModified)}</span>
        </div>
        {building.contributors.length > 0 && (
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[#6E8274]">
              <Users className="h-3 w-3" /> Contributors
            </span>
            <span className="text-right text-[#CFE0D5]">
              {building.contributors.join(', ')}
            </span>
          </div>
        )}
      </div>

      {/* Insights / Risk Evidence */}
      <div className="mt-4 border-t border-white/[0.08] pt-4">
        <h3 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#8FA395]">
          <AlertTriangle className="h-3.5 w-3.5 text-[#D4A853]" />
          Analysis Signals
        </h3>
        <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#B6C8BC]">
          {building.riskReasons.map((reason, idx) => (
            <li key={idx} className="rounded-md border border-white/[0.06] bg-[#0C1410] p-2.5">
              {reason}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10.5px] leading-snug text-[#637569]">
          Risk scores reflect potential technical debt based on static complexity
          and history signals — not confirmed bugs.
        </p>
      </div>

      {/* Recent commits */}
      {building.recentCommits.length > 0 && (
        <div className="mt-4 border-t border-white/[0.08] pt-4">
          <h3 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#8FA395]">
            <GitCommitHorizontal className="h-3.5 w-3.5 text-[#34C785]" />
            Recent Activity
          </h3>
          <div className="mt-2.5 space-y-2">
            {building.recentCommits.map((c) => (
              <div key={c.sha} className="text-xs">
                <p className="truncate text-[#DCE9E0]">{c.message}</p>
                <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-[#637569]">
                  <span>{c.sha}</span>
                  <span>{c.author}</span>
                  {c.isBugFix && (
                    <span className="rounded bg-[#C94A4A]/20 px-1 text-[#E68A8A]">fix</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-auto space-y-2 pt-5">
        <a
          href={building.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1F9D68] px-3.5 py-2 text-xs font-medium text-[#060A08] transition hover:bg-[#34C785]"
        >
          Open on GitHub
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <Link
          href={`/assistant/${repositoryId}?q=${encodeURIComponent(
            `Explain why ${building.path} has its current risk score and how to refactor it safely.`
          )}`}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-transparent px-3.5 py-2 text-xs font-medium text-[#CFE0D5] transition hover:border-[#34C785]/40 hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#34C785]" />
          Ask AI City Architect
        </Link>
      </div>
    </div>
  );
}

function MetricCell({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-md border border-white/[0.07] bg-[#0B110E] p-2.5">
      <div className="text-[10.5px] text-[#6E8274]">{label}</div>
      <div className="mt-1 font-mono text-sm font-medium text-[#F3F7F4] tabular-nums">
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[10px] text-[#637569]">{sub}</div>}
    </div>
  );
}
