import type { CityBuilding, CityDistrict } from './types';
import { deterministicHash } from './utils';

const ARCHITECTURAL_STYLES: CityDistrict['architecturalStyle'][] = [
  'canopy',
  'terrace',
  'pavilion',
  'citadel',
  'grove',
];

const DISTRICT_ACCENTS = [
  '#2BA870', // deep emerald
  '#4BA6A8', // calm cyan
  '#6DA87E', // sage green
  '#D4A853', // warm botanical gold
  '#4E9E8B', // eucalyptus
  '#7A9E65', // moss
];

interface RawDistrictGroup {
  id: string;
  name: string;
  path: string;
  buildings: CityBuilding[];
}

/**
 * Deterministic grid-packed district layout engine.
 * Guarantees the same repository always produces the same city layout.
 */
export function layoutCity(
  rawDistricts: RawDistrictGroup[]
): { districts: CityDistrict[]; buildings: CityBuilding[] } {
  // Sort deterministically: largest districts near the central living core
  const sorted = [...rawDistricts].sort((a, b) => {
    if (b.buildings.length !== a.buildings.length) {
      return b.buildings.length - a.buildings.length;
    }
    return a.path.localeCompare(b.path);
  });

  const districtBlocks = sorted.map((group, idx) => {
    const count = Math.max(1, group.buildings.length);
    const cols = Math.ceil(Math.sqrt(count * 1.25));
    const rows = Math.ceil(count / cols);

    const cellSpacing = 3.1;
    const padding = 2.6;
    const width = Math.max(8.5, cols * cellSpacing + padding * 2);
    const depth = Math.max(8.5, rows * cellSpacing + padding * 2);

    const hash = deterministicHash(group.path || 'root');
    return {
      group,
      idx,
      cols,
      rows,
      cellSpacing,
      padding,
      width,
      depth,
      hash,
    };
  });

  // Pack districts into balanced rows around the origin (0,0)
  const totalArea = districtBlocks.reduce(
    (sum, b) => sum + (b.width + 4) * (b.depth + 4),
    0
  );
  const targetRowWidth = Math.max(36, Math.sqrt(totalArea) * 1.28);

  const rowGap = 4.6;
  const colGap = 4.6;
  const placedRows: Array<{ items: typeof districtBlocks; width: number; depth: number }> = [];

  let currentRow: typeof districtBlocks = [];
  let currentWidth = 0;
  let currentDepth = 0;

  for (const block of districtBlocks) {
    const nextWidth = currentRow.length === 0 ? block.width : currentWidth + colGap + block.width;
    if (currentRow.length > 0 && nextWidth > targetRowWidth) {
      placedRows.push({ items: currentRow, width: currentWidth, depth: currentDepth });
      currentRow = [block];
      currentWidth = block.width;
      currentDepth = block.depth;
    } else {
      currentRow.push(block);
      currentWidth = nextWidth;
      currentDepth = Math.max(currentDepth, block.depth);
    }
  }
  if (currentRow.length > 0) {
    placedRows.push({ items: currentRow, width: currentWidth, depth: currentDepth });
  }

  const totalDepth =
    placedRows.reduce((s, r) => s + r.depth, 0) +
    Math.max(0, placedRows.length - 1) * rowGap;

  const finalDistricts: CityDistrict[] = [];
  const finalBuildings: CityBuilding[] = [];

  let cursorZ = -totalDepth / 2;

  for (const row of placedRows) {
    let cursorX = -row.width / 2;
    const centerZ = cursorZ + row.depth / 2;

    for (const block of row.items) {
      const centerX = cursorX + block.width / 2;

      // Sort buildings deterministically inside the district: taller/more complex closer to center
      const sortedBuildings = [...block.group.buildings].sort((a, b) => {
        if (b.metrics.loc !== a.metrics.loc) return b.metrics.loc - a.metrics.loc;
        return a.path.localeCompare(b.path);
      });

      const startX = centerX - ((block.cols - 1) * block.cellSpacing) / 2;
      const startZ = centerZ - ((block.rows - 1) * block.cellSpacing) / 2;

      const langCounts = new Map<string, number>();
      let locSum = 0;
      let riskSum = 0;
      let riskCount = 0;
      let complexSum = 0;
      let complexCount = 0;
      let churnSum = 0;
      let churnCount = 0;
      let riskyFileCount = 0;
      let criticalFileCount = 0;

      const placedInDistrict: CityBuilding[] = sortedBuildings.map((b, i) => {
        const col = i % block.cols;
        const r = Math.floor(i / block.cols);

        const posX = startX + col * block.cellSpacing;
        const posZ = startZ + r * block.cellSpacing;

        // Height strictly driven by lines of code (log-scaled so 50 LOC vs 3,000 LOC are both legible)
        const loc = Math.max(10, b.metrics.loc);
        const height = Math.min(20, Math.max(1.2, Math.pow(loc, 0.48) * 0.58));

        // Footprint driven by complexity & dependency centrality
        const complexityFactor = (b.metrics.complexity ?? 25) / 100;
        const depBoost = Math.min(0.45, b.metrics.dependencyCount * 0.06);
        const width = Math.min(2.35, Math.max(1.15, 1.15 + complexityFactor * 0.8 + depBoost));
        const depth = Math.min(2.35, Math.max(1.15, 1.15 + complexityFactor * 0.7 + depBoost * 0.8));

        langCounts.set(b.language, (langCounts.get(b.language) ?? 0) + 1);
        locSum += b.metrics.loc;
        if (b.riskScore !== null) {
          riskSum += b.riskScore;
          riskCount += 1;
        }
        if (b.metrics.complexity !== null) {
          complexSum += b.metrics.complexity;
          complexCount += 1;
        }
        if (b.metrics.churn !== null) {
          churnSum += b.metrics.churn;
          churnCount += 1;
        }
        if (b.riskLevel === 'high' || b.riskLevel === 'critical') riskyFileCount += 1;
        if (b.riskLevel === 'critical') criticalFileCount += 1;

        return {
          ...b,
          position: [posX, 0, posZ],
          width,
          depth,
          height,
        };
      });

      let dominantLanguage = 'Mixed';
      let topCount = 0;
      for (const [lang, cnt] of langCounts.entries()) {
        if (cnt > topCount && lang !== 'Other') {
          dominantLanguage = lang;
          topCount = cnt;
        }
      }

      const hotspotFileIds = [...placedInDistrict]
        .filter((b) => b.riskScore !== null)
        .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
        .slice(0, 3)
        .map((b) => b.id);

      const healthScore =
        riskCount > 0
          ? Math.round(Math.max(0, Math.min(100, 100 - riskSum / riskCount)))
          : null;

      finalDistricts.push({
        id: block.group.id,
        name: block.group.name,
        path: block.group.path,
        healthScore,
        fileCount: placedInDistrict.length,
        riskyFileCount,
        criticalFileCount,
        totalLoc: locSum,
        averageComplexity: complexCount > 0 ? Math.round(complexSum / complexCount) : null,
        recentChurn: churnCount > 0 ? Math.round(churnSum / churnCount) : null,
        dominantLanguage,
        architecturalStyle: ARCHITECTURAL_STYLES[block.hash % ARCHITECTURAL_STYLES.length],
        hotspotFileIds,
        center: [centerX, centerZ],
        width: block.width,
        depth: block.depth,
        accentColor: DISTRICT_ACCENTS[block.idx % DISTRICT_ACCENTS.length],
      });

      finalBuildings.push(...placedInDistrict);
      cursorX += block.width + colGap;
    }

    cursorZ += row.depth + rowGap;
  }

  return { districts: finalDistricts, buildings: finalBuildings };
}
