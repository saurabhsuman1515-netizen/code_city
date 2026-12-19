'use client';

import React, { useState } from 'react';
import { riskColor } from '@/lib/scoring';
import type { RiskLevel } from '@/lib/types';

export function CityLegend({
  compact = false,
  collapsible = false,
}: {
  compact?: boolean;
  collapsible?: boolean;
}) {
  const [open, setOpen] = useState(!collapsible);
  const items: Array<{ level: RiskLevel; label: string }> = [
    { level: 'healthy', label: 'Healthy' },
    { level: 'moderate', label: 'Moderate' },
    { level: 'high', label: 'High risk' },
    { level: 'critical', label: 'Critical' },
    { level: 'insufficient', label: 'Insufficient data' },
  ];

  return (
    <div
      className={`rounded-lg border border-white/10 bg-[#080E0B]/90 backdrop-blur-md ${
        compact ? 'px-3 py-2 text-[10.5px]' : 'px-3.5 py-2.5 text-[11px]'
      }`}
    >
      {collapsible && (
        <button
          type="button"
          className="mb-2 inline-flex items-center gap-1.5 font-medium text-[#DCE9E0]"
          aria-expanded={open}
          aria-controls="city-legend-panel"
          onClick={() => setOpen((value) => !value)}
        >
          City legend
          <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      )}
      <div
        id="city-legend-panel"
        hidden={!open}
        className={`${open ? 'flex' : 'hidden'} flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[#CFE0D5]`}
      >
        {items.map((item) => (
          <span key={item.level} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: riskColor(item.level) }}
            />
            <span>{item.label}</span>
          </span>
        ))}
        {!compact && (
          <>
            <span className="h-3 w-px bg-white/10" />
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D4A853]" />
              <span>Gold crown = important hub</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 bg-[#4BA6A8]" />
              <span>Cyan road = cross-district dependency</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 bg-[#1F9D68]" />
              <span>Emerald road = local dependency</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8BE1DF]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#6BE6A4]" />
              <span>Moving lights = dependency traffic</span>
            </span>
            <span>Building height = lines of code</span>
          </>
        )}
      </div>
    </div>
  );
}
