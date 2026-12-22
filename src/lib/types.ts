export type RiskLevel =
  | 'healthy'
  | 'moderate'
  | 'high'
  | 'critical'
  | 'insufficient';

export interface RiskWeights {
  complexity: number; // default 0.30
  churn: number;      // default 0.25
  size: number;       // default 0.20
  bugHistory: number; // default 0.15
  dependency: number; // default 0.10
}

export interface RepositoryMeta {
  id: string;
  owner: string;
  name: string;
  fullName: string;
  url: string;
  description: string;
  defaultBranch: string;
  stars: number;
  forks: number;
  openIssues: number;
  primaryLanguage: string;
  isPrivate: boolean;
  isDemo: boolean;
  pushedAt: string;
  avatarUrl?: string;
}

export interface BuildingMetrics {
  loc: number;
  fileSizeBytes: number;
  complexity: number | null;      // 0-100 normalized
  cyclomaticEstimate: number | null;
  maxFunctionLength: number | null;
  maxNestingDepth: number | null;
  churn: number | null;           // 0-100 normalized
  commitCount: number | null;
  bugFixCommits: number | null;
  bugRisk: number | null;         // 0-100 normalized
  dependencyCount: number;        // outbound + inbound
  inboundDependencies: number;
  outboundDependencies: number;
  dependencyRisk: number;         // 0-100 normalized
  maintainability: number | null; // 0-100 (higher = better)
  duplicationSignal: number | null; // 0-100
  potentiallyUnused: boolean;
  sizeScore: number;              // 0-100 normalized
}

export interface CityBuilding {
  id: string;
  name: string;
  path: string;
  extension: string;
  language: string;
  directory: string;
  districtId: string;
  metrics: BuildingMetrics;
  riskScore: number | null; // 0-100, null when insufficient data
  riskLevel: RiskLevel;
  riskReasons: string[];
  lastModified: string | null;
  contributors: string[];
  recentCommits: CommitSnippet[];
  githubUrl: string;
  analyzedContent: boolean;
  isImportant: boolean; // highlighted with warm gold detail
  imports: string[];
  // Deterministic 3D layout properties
  position: [number, number, number]; // center x, y=0, z
  width: number;
  depth: number;
  height: number;
}

export interface CommitSnippet {
  sha: string;
  message: string;
  author: string;
  date: string;
  isBugFix: boolean;
}

export interface CityDistrict {
  id: string;
  name: string;
  path: string;
  healthScore: number | null; // 0-100 (100 - avg risk)
  fileCount: number;
  riskyFileCount: number;
  criticalFileCount: number;
  totalLoc: number;
  averageComplexity: number | null;
  recentChurn: number | null;
  dominantLanguage: string;
  architecturalStyle: 'terrace' | 'canopy' | 'citadel' | 'pavilion' | 'grove';
  hotspotFileIds: string[];
  // Deterministic 3D bounds
  center: [number, number];
  width: number;
  depth: number;
  accentColor: string;
}

export interface DependencyRoad {
  id: string;
  fromBuildingId: string;
  toBuildingId: string;
  fromDistrictId: string;
  toDistrictId: string;
  crossDistrict: boolean;
  weight: number;
}

export interface CommitActivityPoint {
  date: string;
  label: string;
  commits: number;
  bugFixes: number;
}

export interface LanguageSlice {
  name: string;
  files: number;
  loc: number;
  percentage: number;
  color: string;
}

export interface CitySummary {
  overallHealth: number | null;
  totalFiles: number;
  analyzedFiles: number;
  totalDirectories: number;
  totalLoc: number;
  highRiskFiles: number;
  criticalFiles: number;
  moderateFiles: number;
  healthyFiles: number;
  insufficientDataFiles: number;
  averageComplexity: number | null;
  averageChurn: number | null;
  totalDependencies: number;
  totalCommitsSampled: number;
  bugFixCommitRatio: number;
}

export interface CityAnalysis {
  id: string;
  scannedAt: string;
  scanLimits: {
    treeEntriesTotal: number;
    treeEntriesScanned: number;
    sourceFilesFetched: number;
    commitsSampled: number;
    truncated: boolean;
  };
  weights: RiskWeights;
  repository: RepositoryMeta;
  summary: CitySummary;
  districts: CityDistrict[];
  buildings: CityBuilding[];
  roads: DependencyRoad[];
  languages: LanguageSlice[];
  commitActivity: CommitActivityPoint[];
  warnings: string[];
}

export interface SavedCityRecord {
  id: string;
  repository: RepositoryMeta;
  summary: CitySummary;
  scannedAt: string;
  topDistricts: Array<{
    name: string;
    healthScore: number | null;
    fileCount: number;
  }>;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  evidence?: Array<{
    label: string;
    path?: string;
    metric?: string;
  }>;
  source?: 'gemini' | 'local-engine' | 'error';
}

export interface ScanProgressEvent {
  stage:
    | 'connecting'
    | 'structure'
    | 'source'
    | 'complexity'
    | 'churn'
    | 'generating'
    | 'ready';
  label: string;
  percent: number;
}
