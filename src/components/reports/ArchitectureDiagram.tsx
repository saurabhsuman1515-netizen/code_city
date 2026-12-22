import React, { useMemo } from 'react';
import type { CityAnalysis } from '@/lib/types';
import { healthColor } from '@/lib/scoring';

interface DistrictNode {
  id: string;
  name: string;
  x: number;
  y: number;
  health: number | null;
  files: number;
}

interface DistrictEdge {
  from: string;
  to: string;
  count: number;
}

export function ArchitectureDiagram({ analysis }: { analysis: CityAnalysis }) {
  const { nodes, edges } = useMemo(() => {
    const minX = Math.min(...analysis.districts.map((district) => district.center[0]));
    const maxX = Math.max(...analysis.districts.map((district) => district.center[0]));
    const minZ = Math.min(...analysis.districts.map((district) => district.center[1]));
    const maxZ = Math.max(...analysis.districts.map((district) => district.center[1]));
    const xSpan = maxX - minX || 1;
    const zSpan = maxZ - minZ || 1;

    const nodes: DistrictNode[] = analysis.districts.map((district) => ({
      id: district.id,
      name: district.name,
      x: 110 + ((district.center[0] - minX) / xSpan) * 740,
      y: 120 + ((district.center[1] - minZ) / zSpan) * 260,
      health: district.healthScore,
      files: district.fileCount,
    }));

    const edgeCounts = new Map<string, DistrictEdge>();
    for (const road of analysis.roads) {
      if (road.fromDistrictId === road.toDistrictId) continue;
      const key = `${road.fromDistrictId}:${road.toDistrictId}`;
      const edge = edgeCounts.get(key);
      if (edge) edge.count += 1;
      else {
        edgeCounts.set(key, {
          from: road.fromDistrictId,
          to: road.toDistrictId,
          count: 1,
        });
      }
    }

    return {
      nodes,
      edges: [...edgeCounts.values()].slice(0, 40),
    };
  }, [analysis.districts, analysis.roads]);

  const byId = new Map(nodes.map((node) => [node.id, node]));

  return (
    <figure className="architecture-diagram mt-4 rounded-lg border border-white/10 bg-[#080E0B] p-3 sm:p-5">
      <svg
        viewBox="0 0 960 500"
        role="img"
        aria-labelledby="architecture-diagram-title architecture-diagram-description"
        className="h-auto w-full"
      >
        <title id="architecture-diagram-title">
          Module and dependency architecture for {analysis.repository.fullName}
        </title>
        <desc id="architecture-diagram-description">
          Each box represents a directory district. Arrows represent sampled dependencies between districts.
          Border color indicates district health; the number inside each box is its file count.
        </desc>
        <defs>
          <marker
            id="architecture-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#4BA6A8" />
          </marker>
        </defs>
        <rect width="960" height="500" rx="14" fill="#080E0B" />
        <text x="30" y="38" fill="#9BAE9F" fontSize="13" fontFamily="sans-serif">
          DIRECTORIES · SAMPLED CROSS-DISTRICT DEPENDENCIES
        </text>
        {edges.map((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#4BA6A8"
              strokeOpacity={Math.min(0.7, 0.26 + edge.count * 0.04)}
              strokeWidth={Math.min(4, 1 + edge.count * 0.35)}
              markerEnd="url(#architecture-arrow)"
            />
          );
        })}
        {nodes.map((node) => (
          <g key={node.id}>
            <rect
              x={node.x - 70}
              y={node.y - 34}
              width="140"
              height="68"
              rx="12"
              fill="#101914"
              stroke={healthColor(node.health)}
              strokeWidth="2"
            />
            <text
              x={node.x}
              y={node.y - 4}
              fill="#F3F7F4"
              fontSize="13"
              fontWeight="600"
              textAnchor="middle"
              fontFamily="sans-serif"
            >
              {node.name.length > 19 ? `${node.name.slice(0, 18)}…` : node.name}
            </text>
            <text
              x={node.x}
              y={node.y + 17}
              fill="#9BAE9F"
              fontSize="11"
              textAnchor="middle"
              fontFamily="monospace"
            >
              {node.files} files · health {node.health ?? '—'}
            </text>
          </g>
        ))}
        <g transform="translate(30 465)">
          <line x1="0" y1="0" x2="30" y2="0" stroke="#4BA6A8" strokeWidth="2" markerEnd="url(#architecture-arrow)" />
          <text x="40" y="4" fill="#9BAE9F" fontSize="11" fontFamily="sans-serif">
            sampled dependency direction
          </text>
          <circle cx="265" cy="0" r="6" fill="none" stroke="#34C785" strokeWidth="2" />
          <text x="278" y="4" fill="#9BAE9F" fontSize="11" fontFamily="sans-serif">
            district border = health signal
          </text>
        </g>
      </svg>
      <figcaption className="mt-2 text-[11px] leading-relaxed text-[#8FA395]">
        District positions follow the deterministic city layout. Arrows aggregate the sampled file dependencies
        between districts; they are not a complete build-system dependency graph.
      </figcaption>
    </figure>
  );
}
