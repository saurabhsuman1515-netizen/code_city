import {
  fetchRawFileContent,
  githubFetchJson,
  GitHubApiError,
  type GitHubCommitDetail,
  type GitHubCommitListItem,
  type GitHubRepoResponse,
  type GitHubTreeResponse,
} from './github';
import { layoutCity } from './layout-engine';
import {
  classifyRisk,
  computeWeightedRisk,
  DEFAULT_RISK_WEIGHTS,
  normalizeWeights,
} from './scoring';
import type {
  CityAnalysis,
  CityBuilding,
  CommitActivityPoint,
  CommitSnippet,
  DependencyRoad,
  LanguageSlice,
  RiskWeights,
} from './types';
import {
  detectLanguageFromPath,
  languageColor,
  sanitizeRepoId,
} from './utils';

const IGNORED_PATH_SEGMENTS = [
  'node_modules/',
  '.git/',
  'dist/',
  'build/',
  '.next/',
  'out/',
  'coverage/',
  'vendor/',
  '__pycache__/',
  '.venv/',
  'venv/',
  'target/',
  '.cache/',
];

const IGNORED_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'bmp',
  'svg',
  'woff',
  'woff2',
  'ttf',
  'eot',
  'mp3',
  'mp4',
  'wav',
  'mov',
  'zip',
  'tar',
  'gz',
  'pdf',
  'lock',
  'map',
  'min',
  'pyc',
  'class',
  'so',
  'dylib',
  'dll',
  'exe',
  'wasm',
]);

const BUG_FIX_REGEX = /\b(fix|fixed|bug|hotfix|patch|crash|regression|revert|issue|error|broken|resolve)\b/i;

const MAX_BUILDINGS = 160;
const MAX_SOURCE_FETCH = 42;
const MAX_COMMITS_TO_DETAIL = 18;

interface StaticMetrics {
  loc: number;
  cyclomaticEstimate: number;
  maxFunctionLength: number;
  maxNestingDepth: number;
  duplicationSignal: number;
  complexityScore: number;
  imports: string[];
  maintainability: number;
}

function shouldIgnorePath(path: string): boolean {
  const lower = path.toLowerCase();
  if (IGNORED_PATH_SEGMENTS.some((seg) => lower.includes(seg))) return true;
  if (
    lower.endsWith('package-lock.json') ||
    lower.endsWith('yarn.lock') ||
    lower.endsWith('pnpm-lock.yaml') ||
    lower.endsWith('cargo.lock') ||
    lower.endsWith('poetry.lock') ||
    lower.endsWith('.min.js') ||
    lower.endsWith('.min.css')
  ) {
    return true;
  }
  const base = lower.split('/').pop() ?? lower;
  const dot = base.lastIndexOf('.');
  if (dot > -1) {
    const ext = base.slice(dot + 1);
    if (IGNORED_EXTENSIONS.has(ext)) return true;
  }
  return false;
}

function getDistrictKey(path: string): { id: string; name: string; path: string } {
  const parts = path.split('/');
  if (parts.length <= 1) {
    return { id: 'district-root', name: 'Root', path: '/' };
  }
  // If rooted under src/, app/, lib/, packages/, split by 2nd segment for richer architectural districts
  const first = parts[0];
  if (
    parts.length >= 3 &&
    ['src', 'source', 'app', 'lib', 'packages', 'apps', 'modules', 'internal', 'cmd', 'pkg'].includes(
      first.toLowerCase()
    )
  ) {
    const second = parts[1];
    const combined = `${first}/${second}`;
    return {
      id: `district-${combined.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: second,
      path: combined,
    };
  }
  return {
    id: `district-${first.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: first,
    path: first,
  };
}

function analyzeSourceContent(content: string): StaticMetrics {
  const lines = content.split(/\r?\n/);
  const nonEmptyLines = lines.filter((l) => {
    const t = l.trim();
    return t.length > 0 && !t.startsWith('//') && !t.startsWith('#') && !t.startsWith('*');
  });
  const loc = Math.max(1, nonEmptyLines.length);

  // Branch & cyclomatic complexity estimate across JS/TS/Python/Go/Rust/Java/C-like languages
  const branchMatches =
    content.match(
      /\b(if|else\s+if|elif|for|while|case|catch|except|switch|match|ternary)\b|\?\s*[^:?]+\s*:|&&|\|\|/g
    ) ?? [];
  const cyclomaticEstimate = 1 + branchMatches.length;

  // Nesting depth estimate via brace indentation / leading whitespace
  let braceDepth = 0;
  let maxNestingDepth = 0;
  let maxFunctionLength = 0;
  let currentFnLines = 0;
  let inFnDepth = -1;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const startsFn =
      /\b(function\s+\w+|def\s+\w+|func\s+\w+|fn\s+\w+|async\s+\w+\s*\(|=>\s*\{)/.test(
        line
      );
    if (startsFn && inFnDepth === -1) {
      inFnDepth = braceDepth;
      currentFnLines = 1;
    } else if (inFnDepth !== -1) {
      currentFnLines += 1;
    }

    for (const ch of line) {
      if (ch === '{') {
        braceDepth += 1;
        if (braceDepth > maxNestingDepth) maxNestingDepth = braceDepth;
      } else if (ch === '}') {
        braceDepth = Math.max(0, braceDepth - 1);
        if (inFnDepth !== -1 && braceDepth <= inFnDepth) {
          if (currentFnLines > maxFunctionLength) maxFunctionLength = currentFnLines;
          inFnDepth = -1;
          currentFnLines = 0;
        }
      }
    }
  }
  if (inFnDepth !== -1 && currentFnLines > maxFunctionLength) {
    maxFunctionLength = currentFnLines;
  }

  // Fallback nesting check for Python/indentation-based files
  if (maxNestingDepth === 0) {
    let maxIndentLevels = 0;
    for (const rawLine of lines) {
      if (!rawLine.trim()) continue;
      const spaces = rawLine.match(/^ */)?.[0].length ?? 0;
      const level = Math.floor(spaces / 4);
      if (level > maxIndentLevels) maxIndentLevels = level;
    }
    maxNestingDepth = maxIndentLevels;
  }

  // Extract relative import targets for dependency roads
  const imports = new Set<string>();
  const esImportRegex = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  const pyImportRegex = /^\s*from\s+(\.+[A-Za-z0-9_.]*)\s+import/gm;
  let m: RegExpExecArray | null;
  while ((m = esImportRegex.exec(content)) !== null) {
    if (m[1].startsWith('.') || m[1].startsWith('@/')) imports.add(m[1]);
  }
  while ((m = requireRegex.exec(content)) !== null) {
    if (m[1].startsWith('.')) imports.add(m[1]);
  }
  while ((m = pyImportRegex.exec(content)) !== null) {
    imports.add(m[1]);
  }

  // Lightweight duplication signal (repeated trimmed code lines > 24 chars)
  const lineFreq = new Map<string, number>();
  let duplicateLines = 0;
  for (const line of nonEmptyLines) {
    const norm = line.trim();
    if (norm.length < 24) continue;
    const prev = lineFreq.get(norm) ?? 0;
    if (prev >= 1) duplicateLines += 1;
    lineFreq.set(norm, prev + 1);
  }
  const duplicationSignal = Math.min(
    100,
    Math.round((duplicateLines / Math.max(1, nonEmptyLines.length)) * 180)
  );

  // Normalized complexity score (0-100)
  const density = cyclomaticEstimate / Math.max(1, loc / 25);
  const rawComplexity =
    Math.min(45, cyclomaticEstimate * 0.9) +
    Math.min(22, maxNestingDepth * 3.1) +
    Math.min(20, Math.max(0, maxFunctionLength - 20) * 0.25) +
    Math.min(13, density * 3.2);
  const complexityScore = Math.round(Math.min(100, Math.max(4, rawComplexity)));

  const maintainability = Math.round(
    Math.max(
      8,
      Math.min(
        100,
        100 -
          complexityScore * 0.52 -
          duplicationSignal * 0.18 -
          Math.min(20, loc / 120)
      )
    )
  );

  return {
    loc,
    cyclomaticEstimate,
    maxFunctionLength,
    maxNestingDepth,
    duplicationSignal,
    complexityScore,
    imports: Array.from(imports).slice(0, 24),
    maintainability,
  };
}

function resolveRelativeImport(fromPath: string, spec: string): string[] {
  const candidates: string[] = [];
  if (spec.startsWith('@/')) {
    const clean = `src/${spec.slice(2)}`;
    candidates.push(clean);
  } else if (spec.startsWith('.')) {
    const baseParts = fromPath.split('/').slice(0, -1);
    const specParts = spec.split('/');
    for (const part of specParts) {
      if (part === '.' || part === '') continue;
      if (part === '..') baseParts.pop();
      else baseParts.push(part);
    }
    candidates.push(baseParts.join('/'));
  }
  const expanded: string[] = [];
  for (const c of candidates) {
    expanded.push(c);
    // Support NodeNext / ESM imports referencing .js/.mjs/.cjs for .ts/.tsx sources
    const stripped = c.replace(/\.(mjs|cjs|jsx|js)$/i, '');
    if (stripped !== c) {
      expanded.push(stripped);
      for (const ext of ['.ts', '.tsx', '.mts', '.cts', '/index.ts', '/index.tsx']) {
        expanded.push(`${stripped}${ext}`);
      }
    }
    for (const ext of ['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.rs', '/index.ts', '/index.tsx', '/index.js']) {
      expanded.push(`${c}${ext}`);
    }
  }
  return Array.from(new Set(expanded));
}

function estimateLocFromBytes(bytes: number, language: string): number {
  const bytesPerLine =
    language === 'JSON' || language === 'YAML' ? 26 : language === 'Markdown' ? 58 : 34;
  return Math.max(8, Math.round(bytes / bytesPerLine));
}

export interface AnalyzeRepositoryOptions {
  owner: string;
  repo: string;
  token?: string;
  weights?: Partial<RiskWeights>;
  onProgress?: (stage: 'connecting' | 'tree' | 'sampling' | 'scoring' | 'city') => void;
}

export async function analyzeGitHubRepository(
  options: AnalyzeRepositoryOptions
): Promise<CityAnalysis> {
  const { owner, repo, token, onProgress } = options;
  const weights = normalizeWeights(options.weights ?? DEFAULT_RISK_WEIGHTS);
  const warnings: string[] = [];

  // 1. Repository metadata
  onProgress?.('connecting');
  const { data: repoData, remaining } = await githubFetchJson<GitHubRepoResponse>(
    `/repos/${owner}/${repo}`,
    { token }
  );

  if (repoData.private && !token) {
    throw new GitHubApiError(
      'This repository is private. Sign in with GitHub OAuth to analyze private code.',
      403,
      'PRIVATE_OR_FORBIDDEN'
    );
  }

  // 2. Fetch full git tree (recursive)
  onProgress?.('tree');
  const { data: treeData } = await githubFetchJson<GitHubTreeResponse>(
    `/repos/${owner}/${repo}/git/trees/${encodeURIComponent(repoData.default_branch)}?recursive=1`,
    { token }
  );

  if (treeData.truncated) {
    warnings.push(
      'GitHub returned a truncated file tree because this repository is very large. High-level structure is represented within safe scan limits.'
    );
  }

  const allBlobs = treeData.tree.filter(
    (item) => item.type === 'blob' && !shouldIgnorePath(item.path)
  );
  const totalDirectories = new Set(
    treeData.tree.filter((item) => item.type === 'tree' && !shouldIgnorePath(item.path)).map((d) => d.path)
  ).size;

  // Prioritize source files, keeping a deterministic cap for smooth 3D rendering
  const prioritizedBlobs = [...allBlobs].sort((a, b) => {
    const langA = detectLanguageFromPath(a.path);
    const langB = detectLanguageFromPath(b.path);
    if (langA.isSource !== langB.isSource) return langA.isSource ? -1 : 1;
    return (b.size ?? 0) - (a.size ?? 0);
  });

  const selectedBlobs = prioritizedBlobs.slice(0, MAX_BUILDINGS);
  onProgress?.('sampling');
  if (allBlobs.length > MAX_BUILDINGS) {
    warnings.push(
      `Showing the ${MAX_BUILDINGS} most significant files out of ${allBlobs.length} analyzable files to keep 3D navigation fluid.`
    );
  }

  // 3. Fetch commit history for churn & bug-risk signals (graceful if rate limited)
  const fileCommitStats = new Map<
    string,
    { count: number; bugFixes: number; contributors: Set<string>; recent: CommitSnippet[]; lastModified: string }
  >();
  let commitsSampled = 0;
  let totalBugFixCommits = 0;
  const activityByWeek = new Map<string, { commits: number; bugFixes: number }>();

  try {
    const { data: commitList } = await githubFetchJson<GitHubCommitListItem[]>(
      `/repos/${owner}/${repo}/commits?per_page=35&sha=${encodeURIComponent(repoData.default_branch)}`,
      { token }
    );
    commitsSampled = commitList.length;

    for (const c of commitList) {
      const isBugFix = BUG_FIX_REGEX.test(c.commit.message);
      if (isBugFix) totalBugFixCommits += 1;
      const dateObj = new Date(c.commit.author.date);
      const bucketKey = `${dateObj.getUTCFullYear()}-${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}-${String(
        Math.max(1, Math.floor((dateObj.getUTCDate() - 1) / 7) * 7 + 1)
      ).padStart(2, '0')}`;
      const existing = activityByWeek.get(bucketKey) ?? { commits: 0, bugFixes: 0 };
      existing.commits += 1;
      if (isBugFix) existing.bugFixes += 1;
      activityByWeek.set(bucketKey, existing);
    }

    // Fetch per-file diffs only when rate budget allows
    const detailLimit =
      remaining !== null && remaining < 20 && !token
        ? Math.min(4, commitList.length)
        : Math.min(MAX_COMMITS_TO_DETAIL, commitList.length);

    const detailBatch = commitList.slice(0, detailLimit);
    const detailResults = await Promise.allSettled(
      detailBatch.map((c) =>
        githubFetchJson<GitHubCommitDetail>(`/repos/${owner}/${repo}/commits/${c.sha}`, { token })
      )
    );

    for (const result of detailResults) {
      if (result.status !== 'fulfilled') continue;
      const detail = result.value.data;
      const msg = detail.commit.message.split('\n')[0].slice(0, 110);
      const author = detail.author?.login ?? detail.commit.author.name ?? 'unknown';
      const date = detail.commit.author.date;
      const isBugFix = BUG_FIX_REGEX.test(detail.commit.message);

      for (const f of detail.files ?? []) {
        const entry = fileCommitStats.get(f.filename) ?? {
          count: 0,
          bugFixes: 0,
          contributors: new Set<string>(),
          recent: [],
          lastModified: date,
        };
        entry.count += 1;
        if (isBugFix) entry.bugFixes += 1;
        entry.contributors.add(author);
        if (entry.recent.length < 5) {
          entry.recent.push({ sha: detail.sha.slice(0, 7), message: msg, author, date, isBugFix });
        }
        if (date > entry.lastModified) entry.lastModified = date;
        fileCommitStats.set(f.filename, entry);
      }
    }
  } catch {
    warnings.push(
      'Commit history details were partially unavailable (API quota or network). Complexity metrics are still computed from source files.'
    );
  }

  // 4. Fetch top source files for real static complexity & dependency analysis
  const sourceTargets = selectedBlobs
    .filter((b) => detectLanguageFromPath(b.path).isSource && (b.size ?? 0) < 160_000)
    .slice(0, MAX_SOURCE_FETCH);

  const staticCache = new Map<string, StaticMetrics>();
  const batchSize = 8;
  for (let i = 0; i < sourceTargets.length; i += batchSize) {
    const slice = sourceTargets.slice(i, i + batchSize);
    const contents = await Promise.all(
      slice.map(async (blob) => {
        const text = await fetchRawFileContent(
          owner,
          repo,
          repoData.default_branch,
          blob.path,
          token
        );
        return { path: blob.path, text };
      })
    );
    for (const item of contents) {
      if (item.text) {
        staticCache.set(item.path, analyzeSourceContent(item.text));
      }
    }
  }

  // 5. Build initial buildings + dependency graph
  const pathToBuildingId = new Map<string, string>();
  selectedBlobs.forEach((blob, idx) => {
    pathToBuildingId.set(blob.path, `b-${idx}`);
  });

  const inboundMap = new Map<string, number>();
  const outboundMap = new Map<string, number>();
  const roads: DependencyRoad[] = [];
  const seenEdges = new Set<string>();

  for (const blob of selectedBlobs) {
    const metrics = staticCache.get(blob.path);
    if (!metrics) continue;
    const fromId = pathToBuildingId.get(blob.path)!;
    const fromDistrict = getDistrictKey(blob.path).id;

    for (const spec of metrics.imports) {
      const candidates = resolveRelativeImport(blob.path, spec);
      for (const candidate of candidates) {
        const toId = pathToBuildingId.get(candidate);
        if (toId && toId !== fromId) {
          const edgeKey = `${fromId}->${toId}`;
          if (!seenEdges.has(edgeKey)) {
            seenEdges.add(edgeKey);
            const toDistrict = getDistrictKey(candidate).id;
            roads.push({
              id: `road-${roads.length}`,
              fromBuildingId: fromId,
              toBuildingId: toId,
              fromDistrictId: fromDistrict,
              toDistrictId: toDistrict,
              crossDistrict: fromDistrict !== toDistrict,
              weight: 1,
            });
            outboundMap.set(fromId, (outboundMap.get(fromId) ?? 0) + 1);
            inboundMap.set(toId, (inboundMap.get(toId) ?? 0) + 1);
          }
          break;
        }
      }
    }
  }

  const maxCommitsForFile = Math.max(
    1,
    ...Array.from(fileCommitStats.values()).map((s) => s.count)
  );
  const maxLoc = Math.max(
    120,
    ...selectedBlobs.map((b) => {
      const st = staticCache.get(b.path);
      return st ? st.loc : estimateLocFromBytes(b.size ?? 0, detectLanguageFromPath(b.path).language);
    })
  );

  // 6. Score every building and group by district
  onProgress?.('scoring');
  const districtGroups = new Map<
    string,
    { id: string; name: string; path: string; buildings: CityBuilding[] }
  >();
  const languageBuckets = new Map<string, { files: number; loc: number }>();

  selectedBlobs.forEach((blob, idx) => {
    const id = `b-${idx}`;
    const name = blob.path.split('/').pop() ?? blob.path;
    const directory = blob.path.includes('/')
      ? blob.path.slice(0, blob.path.lastIndexOf('/'))
      : '/';
    const { extension, language, isSource } = detectLanguageFromPath(blob.path);
    const district = getDistrictKey(blob.path);

    const staticData = staticCache.get(blob.path);
    const commitData = fileCommitStats.get(blob.path);

    const loc = staticData
      ? staticData.loc
      : estimateLocFromBytes(blob.size ?? 0, language);

    const inbound = inboundMap.get(id) ?? 0;
    const outbound = outboundMap.get(id) ?? 0;
    const depCount = inbound + outbound;

    const sizeScore = Math.round(
      Math.min(100, Math.max(4, (Math.log(loc + 1) / Math.log(maxLoc + 1)) * 100))
    );
    const complexity = staticData ? staticData.complexityScore : null;
    const churn = commitData
      ? Math.round(Math.min(100, (commitData.count / maxCommitsForFile) * 100))
      : commitsSampled > 0
      ? 0
      : null;
    const bugRisk = commitData
      ? Math.round(Math.min(100, commitData.bugFixes * 34 + (commitData.count >= 4 ? 18 : 0)))
      : null;
    const dependencyRisk = Math.round(Math.min(100, depCount * 14));

    const riskScore = computeWeightedRisk(
      {
        complexity,
        churn,
        size: sizeScore,
        bugHistory: bugRisk,
        dependency: dependencyRisk,
      },
      weights
    );
    const riskLevel = classifyRisk(riskScore);

    const riskReasons: string[] = [];
    if (complexity !== null && complexity >= 65) {
      riskReasons.push(
        `Elevated structural complexity (${complexity}/100, est. cyclomatic ${staticData?.cyclomaticEstimate}).`
      );
    }
    if (staticData && staticData.maxNestingDepth >= 5) {
      riskReasons.push(`Deep conditional nesting detected (${staticData.maxNestingDepth} levels).`);
    }
    if (loc >= 400) {
      riskReasons.push(`Large module footprint (~${loc} lines of code).`);
    }
    if (commitData && commitData.count >= 3) {
      riskReasons.push(`Frequently modified (${commitData.count} commits in sampled window).`);
    }
    if (commitData && commitData.bugFixes > 0) {
      riskReasons.push(
        `Touched by ${commitData.bugFixes} bug-fix commit${commitData.bugFixes > 1 ? 's' : ''}.`
      );
    }
    if (depCount >= 4) {
      riskReasons.push(`High dependency coupling (${inbound} inbound, ${outbound} outbound).`);
    }
    if (riskScore === null) {
      riskReasons.push('Source content was outside the safe scan sample; risk is marked as insufficient data.');
    }

    const isEntryLike =
      /^(index|main|app|server|layout|page|routes?)\./i.test(name) || inbound >= 3;

    const langEntry = languageBuckets.get(language) ?? { files: 0, loc: 0 };
    langEntry.files += 1;
    langEntry.loc += loc;
    languageBuckets.set(language, langEntry);

    const building: CityBuilding = {
      id,
      name,
      path: blob.path,
      extension,
      language,
      directory,
      districtId: district.id,
      metrics: {
        loc,
        fileSizeBytes: blob.size ?? 0,
        complexity,
        cyclomaticEstimate: staticData?.cyclomaticEstimate ?? null,
        maxFunctionLength: staticData?.maxFunctionLength ?? null,
        maxNestingDepth: staticData?.maxNestingDepth ?? null,
        churn,
        commitCount: commitData?.count ?? (commitsSampled > 0 ? 0 : null),
        bugFixCommits: commitData?.bugFixes ?? null,
        bugRisk,
        dependencyCount: depCount,
        inboundDependencies: inbound,
        outboundDependencies: outbound,
        dependencyRisk,
        maintainability: staticData?.maintainability ?? null,
        duplicationSignal: staticData?.duplicationSignal ?? null,
        potentiallyUnused: isSource && staticData !== undefined && inbound === 0 && !isEntryLike && loc > 25,
        sizeScore,
      },
      riskScore,
      riskLevel,
      riskReasons,
      lastModified: commitData?.lastModified ?? repoData.pushed_at ?? null,
      contributors: commitData ? Array.from(commitData.contributors).slice(0, 5) : [],
      recentCommits: commitData?.recent ?? [],
      githubUrl: `${repoData.html_url}/blob/${repoData.default_branch}/${blob.path}`,
      analyzedContent: staticData !== undefined,
      isImportant: isEntryLike || inbound >= 3,
      imports: staticData?.imports ?? [],
      position: [0, 0, 0],
      width: 1.5,
      depth: 1.5,
      height: 2,
    };

    const existingGroup = districtGroups.get(district.id) ?? {
      id: district.id,
      name: district.name,
      path: district.path,
      buildings: [],
    };
    existingGroup.buildings.push(building);
    districtGroups.set(district.id, existingGroup);
  });

  // 7. Deterministic 3D layout
  onProgress?.('city');
  const { districts, buildings } = layoutCity(Array.from(districtGroups.values()));

  // 8. Aggregate language slices
  const totalLoc = buildings.reduce((sum, b) => sum + b.metrics.loc, 0);
  const languages: LanguageSlice[] = Array.from(languageBuckets.entries())
    .map(([name, val]) => ({
      name,
      files: val.files,
      loc: val.loc,
      percentage: totalLoc > 0 ? Math.round((val.loc / totalLoc) * 1000) / 10 : 0,
      color: languageColor(name),
    }))
    .sort((a, b) => b.loc - a.loc)
    .slice(0, 8);

  // 9. Aggregate commit activity timeline
  const commitActivity: CommitActivityPoint[] = Array.from(activityByWeek.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-10)
    .map(([date, val]) => ({
      date,
      label: date.slice(5),
      commits: val.commits,
      bugFixes: val.bugFixes,
    }));

  // 10. Overall summary
  const scored = buildings.filter((b) => b.riskScore !== null);
  const avgRisk =
    scored.length > 0
      ? scored.reduce((s, b) => s + (b.riskScore ?? 0), 0) / scored.length
      : null;
  const complexList = buildings.filter((b) => b.metrics.complexity !== null);
  const churnList = buildings.filter((b) => b.metrics.churn !== null && (b.metrics.commitCount ?? 0) > 0);

  return {
    id: sanitizeRepoId(repoData.owner.login, repoData.name),
    scannedAt: new Date().toISOString(),
    scanLimits: {
      treeEntriesTotal: treeData.tree.length,
      treeEntriesScanned: selectedBlobs.length,
      sourceFilesFetched: staticCache.size,
      commitsSampled,
      truncated: treeData.truncated || allBlobs.length > MAX_BUILDINGS,
    },
    weights,
    repository: {
      id: sanitizeRepoId(repoData.owner.login, repoData.name),
      owner: repoData.owner.login,
      name: repoData.name,
      fullName: repoData.full_name,
      url: repoData.html_url,
      description: repoData.description ?? 'No description provided on GitHub.',
      defaultBranch: repoData.default_branch,
      stars: repoData.stargazers_count,
      forks: repoData.forks_count,
      openIssues: repoData.open_issues_count,
      primaryLanguage: repoData.language ?? languages[0]?.name ?? 'Unknown',
      isPrivate: repoData.private,
      isDemo: false,
      pushedAt: repoData.pushed_at,
      avatarUrl: repoData.owner.avatar_url,
    },
    summary: {
      overallHealth: avgRisk !== null ? Math.round(Math.max(0, Math.min(100, 100 - avgRisk))) : null,
      totalFiles: buildings.length,
      analyzedFiles: staticCache.size,
      totalDirectories: Math.max(districts.length, totalDirectories),
      totalLoc,
      highRiskFiles: buildings.filter((b) => b.riskLevel === 'high').length,
      criticalFiles: buildings.filter((b) => b.riskLevel === 'critical').length,
      moderateFiles: buildings.filter((b) => b.riskLevel === 'moderate').length,
      healthyFiles: buildings.filter((b) => b.riskLevel === 'healthy').length,
      insufficientDataFiles: buildings.filter((b) => b.riskLevel === 'insufficient').length,
      averageComplexity:
        complexList.length > 0
          ? Math.round(
              complexList.reduce((s, b) => s + (b.metrics.complexity ?? 0), 0) /
                complexList.length
            )
          : null,
      averageChurn:
        churnList.length > 0
          ? Math.round(
              churnList.reduce((s, b) => s + (b.metrics.churn ?? 0), 0) / churnList.length
            )
          : null,
      totalDependencies: roads.length,
      totalCommitsSampled: commitsSampled,
      bugFixCommitRatio:
        commitsSampled > 0 ? Math.round((totalBugFixCommits / commitsSampled) * 100) : 0,
    },
    districts,
    buildings,
    roads,
    languages,
    commitActivity,
    warnings,
  };
}
