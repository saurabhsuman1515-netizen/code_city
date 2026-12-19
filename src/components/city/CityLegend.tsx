'use client';

import React from 'react';
import { riskColor } from '@/lib/scoring';
import type { RiskLevel } from '@/lib/types';

export function CityLegend({ compact = false }: { compact?: boolean }) {
  const items: Array<{ level: RiskLevel; label: string }> = [
    { level: 'healthy', label: 'Healthy' },
    { level: 'moderate', label: 'Moderate' },
    { level: 'high', label: 'High risk' },
    { level: 'critical', label: 'Critical' },
    { level: 'insufficient', label: 'Insufficient data' },
  ];

  return (
    <div
      className={`rounded-lg border border-white/10 bg-[#080E0B]/88 backdrop-blur-md ${
        compact ? 'px-3 py-2 text-[10.5px]' : 'px-3.5 py-2.5 text-[11px]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[#9BAE9F]">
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
              <span>Important hub</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 bg-[#4BA6A8]" />
              <span>Dependency road</span>
            </span>
            <span className="text-[#6E8274]">Height = LOC</span>
          </>
        )}
      </div>
    </div>
  );
}
