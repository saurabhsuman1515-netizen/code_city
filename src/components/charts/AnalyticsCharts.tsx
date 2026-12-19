'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { healthColor } from '@/lib/scoring';
import type { CityAnalysis } from '@/lib/types';

const TOOLTIP_STYLE = {
  backgroundColor: '#0B110E',
  border: '1px solid rgba(186,214,198,0.16)',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#F3F7F4',
};

export function AnalyticsCharts({ analysis }: { analysis: CityAnalysis }) {
  const riskDist = [
    { name: 'Healthy', value: analysis.summary.healthyFiles, color: '#2BA870' },
    { name: 'Moderate', value: analysis.summary.moderateFiles, color: '#C9A441' },
    { name: 'High', value: analysis.summary.highRiskFiles, color: '#D4743B' },
    { name: 'Critical', value: analysis.summary.criticalFiles, color: '#C94A4A' },
    { name: 'Unscored', value: analysis.summary.insufficientDataFiles, color: '#5A6660' },
  ].filter((x) => x.value > 0);

  const districtData = [...analysis.districts]
    .sort((a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100))
    .slice(0, 10)
    .map((d) => ({
      name: d.name.length > 14 ? `${d.name.slice(0, 12)}…` : d.name,
      health: d.healthScore ?? 0,
      files: d.fileCount,
    }));

  const debtByDistrict = [...analysis.districts]
    .sort((a, b) => b.riskyFileCount - a.riskyFileCount)
    .slice(0, 8)
    .map((d) => ({
      name: d.name.length > 14 ? `${d.name.slice(0, 12)}…` : d.name,
      risky: d.riskyFileCount,
      healthy: Math.max(0, d.fileCount - d.riskyFileCount),
    }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* District Health Comparison */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-5">
        <div className="mb-4">
          <h3 className="font-display text-sm font-semibold text-[#F3F7F4]">
            District Health Comparison
          </h3>
          <p className="text-xs text-[#7E9284]">Lower scores mark folders needing attention first.</p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={districtData} layout="vertical" margin={{ left: 10, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} stroke="#637569" fontSize={11} />
              <YAxis type="category" dataKey="name" width={92} stroke="#9BAE9F" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="health" radius={[0, 4, 4, 0]}>
                {districtData.map((entry, idx) => (
                  <Cell key={idx} fill={healthColor(entry.health)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* File Risk Distribution */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-5">
        <div className="mb-4">
          <h3 className="font-display text-sm font-semibold text-[#F3F7F4]">
            File Risk Distribution
          </h3>
          <p className="text-xs text-[#7E9284]">
            Breakdown of {analysis.summary.totalFiles} scanned modules by risk band.
          </p>
        </div>
        <div className="flex h-64 flex-col items-center justify-center gap-4 sm:flex-row">
          <div className="h-52 w-52 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={riskDist}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {riskDist.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} stroke="#0B110E" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 text-xs">
            {riskDist.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-6">
                <span className="inline-flex items-center gap-2 text-[#B6C8BC]">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono tabular-nums text-[#F3F7F4]">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Commit Activity Timeline */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-5">
        <div className="mb-4">
          <h3 className="font-display text-sm font-semibold text-[#F3F7F4]">
            Commit Activity Timeline
          </h3>
          <p className="text-xs text-[#7E9284]">
            Weekly commit cadence and bug-fix related changes in the sampled history.
          </p>
        </div>
        <div className="h-64 w-full">
          {analysis.commitActivity.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analysis.commitActivity} margin={{ left: -12, right: 8 }}>
                <defs>
                  <linearGradient id="emeraldFade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1F9D68" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#1F9D68" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="label" stroke="#637569" fontSize={11} />
                <YAxis stroke="#637569" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="commits"
                  name="Commits"
                  stroke="#34C785"
                  strokeWidth={2}
                  fill="url(#emeraldFade)"
                />
                <Area
                  type="monotone"
                  dataKey="bugFixes"
                  name="Bug-fix signals"
                  stroke="#D4743B"
                  strokeWidth={1.6}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-[#6E8274]">
              No commit history timeline was returned for this repository sample.
            </div>
          )}
        </div>
      </div>

      {/* Language Distribution */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0B110E] p-5">
        <div className="mb-4">
          <h3 className="font-display text-sm font-semibold text-[#F3F7F4]">
            Language & Debt Distribution
          </h3>
          <p className="text-xs text-[#7E9284]">Share of analyzed lines of code by language.</p>
        </div>
        <div className="space-y-3.5">
          {analysis.languages.map((lang) => (
            <div key={lang.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#DCE9E0]">{lang.name}</span>
                <span className="font-mono tabular-nums text-[#8FA395]">
                  {lang.percentage}% · {lang.files} files
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(2, lang.percentage)}%`, backgroundColor: lang.color }}
                />
              </div>
            </div>
          ))}
        </div>
        {debtByDistrict.length > 0 && (
          <div className="mt-5 border-t border-white/[0.07] pt-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#7E9284]">
              <span>Highest debt concentration</span>
              <span className="font-mono text-[#D4743B]">
                {debtByDistrict[0].name} ({debtByDistrict[0].risky} risky)
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
