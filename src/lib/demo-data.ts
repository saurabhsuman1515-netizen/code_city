import { layoutCity } from './layout-engine';
import { classifyRisk, computeWeightedRisk, DEFAULT_RISK_WEIGHTS } from './scoring';
import type {
  CityAnalysis,
  CityBuilding,
  DependencyRoad,
  LanguageSlice,
} from './types';
import { languageColor } from './utils';

export const DEMO_REPO_ID = 'demo--living-arch';

interface SeedFile {
  path: string;
  districtId: string;
  districtName: string;
  districtPath: string;
  loc: number;
  language: string;
  ext: string;
  complexity: number;
  cyclomatic: number;
  maxFn: number;
  nesting: number;
  churn: number;
  commits: number;
  bugFixes: number;
  important?: boolean;
  imports?: string[];
  reason: string;
}

const SEED_FILES: SeedFile[] = [
  // Authentication District (lower health: realistic hotspots)
  {
    path: 'src/auth/session-manager.ts',
    districtId: 'd-auth',
    districtName: 'auth',
    districtPath: 'src/auth',
    loc: 684,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 84,
    cyclomatic: 49,
    maxFn: 138,
    nesting: 7,
    churn: 92,
    commits: 18,
    bugFixes: 4,
    important: true,
    imports: ['src/database/client.ts', 'src/auth/token-service.ts'],
    reason: 'Handles OAuth refresh, revocation, and cookie signing in a single module with 7 levels of nesting.',
  },
  {
    path: 'src/auth/oauth-callback.ts',
    districtId: 'd-auth',
    districtName: 'auth',
    districtPath: 'src/auth',
    loc: 412,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 71,
    cyclomatic: 32,
    maxFn: 86,
    nesting: 5,
    churn: 76,
    commits: 11,
    bugFixes: 2,
    imports: ['src/auth/session-manager.ts', 'src/database/users-repo.ts'],
    reason: 'Repeatedly modified during provider edge-case fixes and redirect validation.',
  },
  {
    path: 'src/auth/token-service.ts',
    districtId: 'd-auth',
    districtName: 'auth',
    districtPath: 'src/auth',
    loc: 238,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 42,
    cyclomatic: 14,
    maxFn: 44,
    nesting: 3,
    churn: 38,
    commits: 5,
    bugFixes: 1,
    reason: 'Focused JWT signing utility with clean unit boundary.',
  },
  {
    path: 'src/auth/rbac-policy.ts',
    districtId: 'd-auth',
    districtName: 'auth',
    districtPath: 'src/auth',
    loc: 295,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 58,
    cyclomatic: 26,
    maxFn: 62,
    nesting: 4,
    churn: 44,
    commits: 6,
    bugFixes: 1,
    imports: ['src/auth/session-manager.ts'],
    reason: 'Role matrix grew organically; consider table-driven permission lookup.',
  },
  {
    path: 'src/auth/middleware.ts',
    districtId: 'd-auth',
    districtName: 'auth',
    districtPath: 'src/auth',
    loc: 164,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 36,
    cyclomatic: 12,
    maxFn: 42,
    nesting: 3,
    churn: 52,
    commits: 8,
    bugFixes: 0,
    imports: ['src/auth/session-manager.ts', 'src/auth/rbac-policy.ts'],
    reason: 'Clean route guard orchestrating session and role checks.',
  },

  // Payments District (healthy)
  {
    path: 'src/payments/stripe-client.ts',
    districtId: 'd-payments',
    districtName: 'payments',
    districtPath: 'src/payments',
    loc: 186,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 22,
    cyclomatic: 8,
    maxFn: 31,
    nesting: 2,
    churn: 18,
    commits: 3,
    bugFixes: 0,
    important: true,
    reason: 'Well-isolated payment gateway adapter with strict typing.',
  },
  {
    path: 'src/payments/webhook-handler.ts',
    districtId: 'd-payments',
    districtName: 'payments',
    districtPath: 'src/payments',
    loc: 318,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 46,
    cyclomatic: 19,
    maxFn: 58,
    nesting: 3,
    churn: 34,
    commits: 6,
    bugFixes: 0,
    imports: ['src/payments/stripe-client.ts', 'src/database/client.ts'],
    reason: 'Signature-verified webhook dispatcher with idempotent handlers.',
  },
  {
    path: 'src/payments/invoice-formatter.ts',
    districtId: 'd-payments',
    districtName: 'payments',
    districtPath: 'src/payments',
    loc: 142,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 18,
    cyclomatic: 6,
    maxFn: 28,
    nesting: 2,
    churn: 12,
    commits: 2,
    bugFixes: 0,
    reason: 'Pure formatting helpers with low coupling.',
  },
  {
    path: 'src/payments/plan-limits.ts',
    districtId: 'd-payments',
    districtName: 'payments',
    districtPath: 'src/payments',
    loc: 118,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 16,
    cyclomatic: 5,
    maxFn: 22,
    nesting: 2,
    churn: 14,
    commits: 2,
    bugFixes: 0,
    reason: 'Single source of truth for subscription tier quotas.',
  },

  // Database District (mixed / hotspot query builder)
  {
    path: 'src/database/client.ts',
    districtId: 'd-database',
    districtName: 'database',
    districtPath: 'src/database',
    loc: 152,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 26,
    cyclomatic: 9,
    maxFn: 35,
    nesting: 2,
    churn: 22,
    commits: 4,
    bugFixes: 0,
    important: true,
    reason: 'Central database pool heavily imported across districts.',
  },
  {
    path: 'src/database/query-builder.ts',
    districtId: 'd-database',
    districtName: 'database',
    districtPath: 'src/database',
    loc: 790,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 88,
    cyclomatic: 56,
    maxFn: 154,
    nesting: 7,
    churn: 78,
    commits: 14,
    bugFixes: 3,
    imports: ['src/database/client.ts'],
    reason: 'Monolithic query composition engine combining filters, pagination, and raw joins.',
  },
  {
    path: 'src/database/users-repo.ts',
    districtId: 'd-database',
    districtName: 'database',
    districtPath: 'src/database',
    loc: 284,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 41,
    cyclomatic: 16,
    maxFn: 48,
    nesting: 3,
    churn: 48,
    commits: 7,
    bugFixes: 1,
    imports: ['src/database/client.ts', 'src/database/query-builder.ts'],
    reason: 'Standard repository layer with occasional churn from profile fields.',
  },
  {
    path: 'src/database/migrations.sql',
    districtId: 'd-database',
    districtName: 'database',
    districtPath: 'src/database',
    loc: 340,
    language: 'SQL',
    ext: 'sql',
    complexity: 28,
    cyclomatic: 8,
    maxFn: 40,
    nesting: 1,
    churn: 30,
    commits: 4,
    bugFixes: 0,
    reason: 'Schema definitions and RLS policies.',
  },

  // Visualization / Engine District
  {
    path: 'src/engine/scene-renderer.tsx',
    districtId: 'd-engine',
    districtName: 'engine',
    districtPath: 'src/engine',
    loc: 520,
    language: 'TypeScript',
    ext: 'tsx',
    complexity: 64,
    cyclomatic: 29,
    maxFn: 102,
    nesting: 4,
    churn: 84,
    commits: 15,
    bugFixes: 2,
    important: true,
    imports: ['src/engine/layout-grid.ts', 'src/engine/camera-rig.ts'],
    reason: 'Active 3D viewport driving building geometry and hover highlights.',
  },
  {
    path: 'src/engine/layout-grid.ts',
    districtId: 'd-engine',
    districtName: 'engine',
    districtPath: 'src/engine',
    loc: 276,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 38,
    cyclomatic: 14,
    maxFn: 64,
    nesting: 3,
    churn: 28,
    commits: 4,
    bugFixes: 0,
    reason: 'Deterministic district packer producing stable city coordinates.',
  },
  {
    path: 'src/engine/camera-rig.ts',
    districtId: 'd-engine',
    districtName: 'engine',
    districtPath: 'src/engine',
    loc: 162,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 29,
    cyclomatic: 10,
    maxFn: 38,
    nesting: 2,
    churn: 32,
    commits: 5,
    bugFixes: 0,
    reason: 'Smooth cubic easing camera transitions between overview and districts.',
  },
  {
    path: 'src/engine/shader-utils.ts',
    districtId: 'd-engine',
    districtName: 'engine',
    districtPath: 'src/engine',
    loc: 194,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 31,
    cyclomatic: 9,
    maxFn: 45,
    nesting: 2,
    churn: 16,
    commits: 2,
    bugFixes: 0,
    reason: 'Restrained emissive materials for activity lights and district boundaries.',
  },
  {
    path: 'src/engine/instancing-pool.ts',
    districtId: 'd-engine',
    districtName: 'engine',
    districtPath: 'src/engine',
    loc: 215,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 44,
    cyclomatic: 17,
    maxFn: 52,
    nesting: 3,
    churn: 26,
    commits: 4,
    bugFixes: 0,
    reason: 'Reduces WebGL draw calls on repositories with 100+ modules.',
  },

  // Dashboard / UI District
  {
    path: 'src/dashboard/overview-panel.tsx',
    districtId: 'd-dashboard',
    districtName: 'dashboard',
    districtPath: 'src/dashboard',
    loc: 348,
    language: 'TypeScript',
    ext: 'tsx',
    complexity: 44,
    cyclomatic: 18,
    maxFn: 74,
    nesting: 3,
    churn: 66,
    commits: 10,
    bugFixes: 1,
    important: true,
    imports: ['src/dashboard/metrics-bar.tsx', 'src/engine/scene-renderer.tsx'],
    reason: 'Primary workspace shell composing health KPIs and viewport.',
  },
  {
    path: 'src/dashboard/metrics-bar.tsx',
    districtId: 'd-dashboard',
    districtName: 'dashboard',
    districtPath: 'src/dashboard',
    loc: 146,
    language: 'TypeScript',
    ext: 'tsx',
    complexity: 21,
    cyclomatic: 7,
    maxFn: 38,
    nesting: 2,
    churn: 30,
    commits: 4,
    bugFixes: 0,
    reason: 'Tabular numeral summary bar for repository health metrics.',
  },
  {
    path: 'src/dashboard/sidebar-nav.tsx',
    districtId: 'd-dashboard',
    districtName: 'dashboard',
    districtPath: 'src/dashboard',
    loc: 192,
    language: 'TypeScript',
    ext: 'tsx',
    complexity: 24,
    cyclomatic: 9,
    maxFn: 48,
    nesting: 2,
    churn: 24,
    commits: 3,
    bugFixes: 0,
    reason: 'Primary navigation rail with mobile drawer adaptation.',
  },
  {
    path: 'src/dashboard/insight-drawer.tsx',
    districtId: 'd-dashboard',
    districtName: 'dashboard',
    districtPath: 'src/dashboard',
    loc: 288,
    language: 'TypeScript',
    ext: 'tsx',
    complexity: 38,
    cyclomatic: 15,
    maxFn: 68,
    nesting: 3,
    churn: 54,
    commits: 9,
    bugFixes: 1,
    imports: ['src/dashboard/metrics-bar.tsx'],
    reason: 'Right-hand building inspector displaying complexity and git history.',
  },
  {
    path: 'src/dashboard/theme-tokens.css',
    districtId: 'd-dashboard',
    districtName: 'dashboard',
    districtPath: 'src/dashboard',
    loc: 124,
    language: 'CSS',
    ext: 'css',
    complexity: 12,
    cyclomatic: 2,
    maxFn: 0,
    nesting: 1,
    churn: 20,
    commits: 3,
    bugFixes: 0,
    reason: 'Forest-black design tokens and typography scale.',
  },

  // API / Integration District
  {
    path: 'src/api/github-adapter.ts',
    districtId: 'd-api',
    districtName: 'api',
    districtPath: 'src/api',
    loc: 382,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 54,
    cyclomatic: 24,
    maxFn: 78,
    nesting: 4,
    churn: 62,
    commits: 9,
    bugFixes: 1,
    important: true,
    imports: ['src/database/client.ts'],
    reason: 'Coordinates GitHub tree traversal and rate-limit backoffs.',
  },
  {
    path: 'src/api/analyze-worker.py',
    districtId: 'd-api',
    districtName: 'api',
    districtPath: 'src/api',
    loc: 290,
    language: 'Python',
    ext: 'py',
    complexity: 49,
    cyclomatic: 21,
    maxFn: 66,
    nesting: 4,
    churn: 40,
    commits: 6,
    bugFixes: 0,
    reason: 'Optional AST extraction worker for deeper Python metrics.',
  },
  {
    path: 'src/api/report-export.ts',
    districtId: 'd-api',
    districtName: 'api',
    districtPath: 'src/api',
    loc: 206,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 28,
    cyclomatic: 11,
    maxFn: 44,
    nesting: 2,
    churn: 22,
    commits: 3,
    bugFixes: 0,
    imports: ['src/api/github-adapter.ts'],
    reason: 'Serializes analysis snapshots into structured architectural briefs.',
  },
  {
    path: 'src/api/health-route.ts',
    districtId: 'd-api',
    districtName: 'api',
    districtPath: 'src/api',
    loc: 68,
    language: 'TypeScript',
    ext: 'ts',
    complexity: 10,
    cyclomatic: 3,
    maxFn: 20,
    nesting: 1,
    churn: 8,
    commits: 1,
    bugFixes: 0,
    reason: 'Lightweight service readiness endpoint.',
  },
];

export function createDemoCityAnalysis(): CityAnalysis {
  const pathToId = new Map<string, string>();
  SEED_FILES.forEach((f, idx) => pathToId.set(f.path, `demo-b-${idx}`));

  const inbound = new Map<string, number>();
  const outbound = new Map<string, number>();
  const roads: DependencyRoad[] = [];

  SEED_FILES.forEach((f, idx) => {
    const fromId = `demo-b-${idx}`;
    for (const target of f.imports ?? []) {
      const toId = pathToId.get(target);
      if (toId && toId !== fromId) {
        const toFile = SEED_FILES.find((x) => x.path === target)!;
        roads.push({
          id: `demo-road-${roads.length}`,
          fromBuildingId: fromId,
          toBuildingId: toId,
          fromDistrictId: f.districtId,
          toDistrictId: toFile.districtId,
          crossDistrict: f.districtId !== toFile.districtId,
          weight: 1,
        });
        outbound.set(fromId, (outbound.get(fromId) ?? 0) + 1);
        inbound.set(toId, (inbound.get(toId) ?? 0) + 1);
      }
    }
  });

  const districtGroups = new Map<
    string,
    { id: string; name: string; path: string; buildings: CityBuilding[] }
  >();
  const langBuckets = new Map<string, { files: number; loc: number }>();

  const maxLoc = Math.max(...SEED_FILES.map((f) => f.loc));

  SEED_FILES.forEach((f, idx) => {
    const id = `demo-b-${idx}`;
    const name = f.path.split('/').pop()!;
    const directory = f.path.slice(0, f.path.lastIndexOf('/'));
    const inCount = inbound.get(id) ?? 0;
    const outCount = outbound.get(id) ?? 0;
    const depCount = inCount + outCount;

    const sizeScore = Math.round((Math.log(f.loc + 1) / Math.log(maxLoc + 1)) * 100);
    const bugRisk = Math.min(100, f.bugFixes * 28 + (f.commits >= 10 ? 14 : 0));
    const dependencyRisk = Math.min(100, depCount * 15);

    const riskScore = computeWeightedRisk(
      {
        complexity: f.complexity,
        churn: f.churn,
        size: sizeScore,
        bugHistory: bugRisk,
        dependency: dependencyRisk,
      },
      DEFAULT_RISK_WEIGHTS
    );
    const riskLevel = classifyRisk(riskScore);

    const daysAgo = Math.max(1, 22 - Math.floor(f.churn / 5));
    const lastModified = new Date(Date.now() - daysAgo * 86400_000).toISOString();

    const building: CityBuilding = {
      id,
      name,
      path: f.path,
      extension: f.ext,
      language: f.language,
      directory,
      districtId: f.districtId,
      metrics: {
        loc: f.loc,
        fileSizeBytes: f.loc * 36,
        complexity: f.complexity,
        cyclomaticEstimate: f.cyclomatic,
        maxFunctionLength: f.maxFn,
        maxNestingDepth: f.nesting,
        churn: f.churn,
        commitCount: f.commits,
        bugFixCommits: f.bugFixes,
        bugRisk,
        dependencyCount: depCount,
        inboundDependencies: inCount,
        outboundDependencies: outCount,
        dependencyRisk,
        maintainability: Math.round(Math.max(14, 100 - f.complexity * 0.56 - f.loc / 110)),
        duplicationSignal: Math.round(Math.max(2, f.complexity * 0.24)),
        potentiallyUnused: false,
        sizeScore,
      },
      riskScore,
      riskLevel,
      riskReasons: [f.reason],
      lastModified,
      contributors: ['arjun-m', 'clara-v', 'dev-s'].slice(0, Math.min(3, Math.max(1, Math.ceil(f.commits / 5)))),
      recentCommits: [
        {
          sha: `a8f${idx}2c1`.slice(0, 7),
          message:
            f.bugFixes > 0
              ? `fix(${f.districtName}): handle edge case in ${name}`
              : `refactor(${f.districtName}): tighten types in ${name}`,
          author: idx % 2 === 0 ? 'arjun-m' : 'clara-v',
          date: lastModified,
          isBugFix: f.bugFixes > 0,
        },
      ],
      githubUrl: `https://github.com/facebook/react`,
      analyzedContent: true,
      isImportant: Boolean(f.important) || inCount >= 2,
      imports: f.imports ?? [],
      position: [0, 0, 0],
      width: 1.5,
      depth: 1.5,
      height: 2,
    };

    const g = districtGroups.get(f.districtId) ?? {
      id: f.districtId,
      name: f.districtName,
      path: f.districtPath,
      buildings: [],
    };
    g.buildings.push(building);
    districtGroups.set(f.districtId, g);

    const lb = langBuckets.get(f.language) ?? { files: 0, loc: 0 };
    lb.files += 1;
    lb.loc += f.loc;
    langBuckets.set(f.language, lb);
  });

  const { districts, buildings } = layoutCity(Array.from(districtGroups.values()));
  const totalLoc = buildings.reduce((s, b) => s + b.metrics.loc, 0);

  const languages: LanguageSlice[] = Array.from(langBuckets.entries())
    .map(([name, v]) => ({
      name,
      files: v.files,
      loc: v.loc,
      percentage: Math.round((v.loc / totalLoc) * 1000) / 10,
      color: languageColor(name),
    }))
    .sort((a, b) => b.loc - a.loc);

  const scored = buildings.filter((b) => b.riskScore !== null);
  const avgRisk = scored.reduce((s, b) => s + (b.riskScore ?? 0), 0) / scored.length;

  return {
    id: DEMO_REPO_ID,
    scannedAt: new Date().toISOString(),
    scanLimits: {
      treeEntriesTotal: 34,
      treeEntriesScanned: buildings.length,
      sourceFilesFetched: buildings.length,
      commitsSampled: 48,
      truncated: false,
    },
    weights: { ...DEFAULT_RISK_WEIGHTS },
    repository: {
      id: DEMO_REPO_ID,
      owner: 'codecity-sample',
      name: 'living-arch',
      fullName: 'codecity-sample/living-arch',
      url: 'https://github.com/facebook/react',
      description:
        'Clearly labeled sample architecture demonstrating districts, dependency roads, churn, and technical debt hotspots before your first live GitHub scan.',
      defaultBranch: 'main',
      stars: 0,
      forks: 0,
      openIssues: 0,
      primaryLanguage: 'TypeScript',
      isPrivate: false,
      isDemo: true,
      pushedAt: new Date().toISOString(),
    },
    summary: {
      overallHealth: Math.round(100 - avgRisk),
      totalFiles: buildings.length,
      analyzedFiles: buildings.length,
      totalDirectories: districts.length,
      totalLoc,
      highRiskFiles: buildings.filter((b) => b.riskLevel === 'high').length,
      criticalFiles: buildings.filter((b) => b.riskLevel === 'critical').length,
      moderateFiles: buildings.filter((b) => b.riskLevel === 'moderate').length,
      healthyFiles: buildings.filter((b) => b.riskLevel === 'healthy').length,
      insufficientDataFiles: 0,
      averageComplexity: Math.round(
        buildings.reduce((s, b) => s + (b.metrics.complexity ?? 0), 0) / buildings.length
      ),
      averageChurn: Math.round(
        buildings.reduce((s, b) => s + (b.metrics.churn ?? 0), 0) / buildings.length
      ),
      totalDependencies: roads.length,
      totalCommitsSampled: 48,
      bugFixCommitRatio: 21,
    },
    districts,
    buildings,
    roads,
    languages,
    commitActivity: [
      { date: '2026-10-12', label: '10-12', commits: 6, bugFixes: 1 },
      { date: '2026-10-19', label: '10-19', commits: 9, bugFixes: 2 },
      { date: '2026-10-26', label: '10-26', commits: 5, bugFixes: 0 },
      { date: '2026-11-02', label: '11-02', commits: 12, bugFixes: 3 },
      { date: '2026-11-09', label: '11-09', commits: 8, bugFixes: 2 },
      { date: '2026-11-16', label: '11-16', commits: 7, bugFixes: 1 },
      { date: '2026-11-23', label: '11-23', commits: 11, bugFixes: 2 },
      { date: '2026-11-30', label: '11-30', commits: 10, bugFixes: 1 },
    ],
    warnings: [
      'This is a clearly labeled sample repository so you can explore the 3D city immediately. Use Analyze Repository to scan any real public GitHub URL.',
    ],
  };
}
