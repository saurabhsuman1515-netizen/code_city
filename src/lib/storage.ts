import { createDemoCityAnalysis, DEMO_REPO_ID } from './demo-data';
import { DEFAULT_RISK_WEIGHTS } from './scoring';
import type { CityAnalysis, RiskWeights, SavedCityRecord } from './types';

const INDEX_KEY = 'codecity:saved-index:v1';
const CITY_PREFIX = 'codecity:analysis:v1:';
const WEIGHTS_KEY = 'codecity:weights:v1';
const privateSessionAnalyses = new Map<string, CityAnalysis>();

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function saveCityAnalysis(analysis: CityAnalysis): void {
  if (analysis.repository.isPrivate) {
    privateSessionAnalyses.set(analysis.id, analysis);
    return;
  }
  if (!canUseStorage()) return;

  try {
    window.localStorage.setItem(
      `${CITY_PREFIX}${analysis.id}`,
      JSON.stringify(analysis)
    );

    const record: SavedCityRecord = {
      id: analysis.id,
      repository: analysis.repository,
      summary: analysis.summary,
      scannedAt: analysis.scannedAt,
      topDistricts: [...analysis.districts]
        .sort((a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100))
        .slice(0, 4)
        .map((d) => ({
          name: d.name,
          healthScore: d.healthScore,
          fileCount: d.fileCount,
        })),
    };

    const existing = listSavedCities().filter((item) => item.id !== analysis.id);
    const updated = [record, ...existing].slice(0, 12);
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(updated));
  } catch {
    // Gracefully handle quota errors on large repositories
  }
}

export function getCityAnalysis(repositoryId: string): CityAnalysis | null {
  if (repositoryId === DEMO_REPO_ID || repositoryId === 'demo') {
    return createDemoCityAnalysis();
  }
  const privateAnalysis = privateSessionAnalyses.get(repositoryId);
  if (privateAnalysis) return privateAnalysis;
  if (!canUseStorage()) return null;

  try {
    const raw = window.localStorage.getItem(`${CITY_PREFIX}${repositoryId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CityAnalysis;
  } catch {
    return null;
  }
}

export async function loadCityAnalysis(repositoryId: string): Promise<CityAnalysis | null> {
  const cached = getCityAnalysis(repositoryId);
  if (cached) return cached;

  const response = await fetch(
    `/api/repositories?analysisId=${encodeURIComponent(repositoryId)}`,
    { cache: 'no-store' }
  );
  if (response.status === 401) {
    throw new Error('Sign in to load this saved repository from your account.');
  }
  if (response.status === 404) return null;
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Could not load the saved repository analysis.');
  }
  const analysis = data.analysis as CityAnalysis | undefined;
  if (!analysis?.repository?.fullName || !Array.isArray(analysis.buildings)) {
    throw new Error('The saved repository analysis is incomplete.');
  }
  saveCityAnalysis(analysis);
  return analysis;
}

export function listSavedCities(): SavedCityRecord[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedCityRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function deleteSavedCity(repositoryId: string): void {
  privateSessionAnalyses.delete(repositoryId);
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(`${CITY_PREFIX}${repositoryId}`);
    const filtered = listSavedCities().filter((item) => item.id !== repositoryId);
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

export function getStoredWeights(): RiskWeights {
  if (!canUseStorage()) return { ...DEFAULT_RISK_WEIGHTS };
  try {
    const raw = window.localStorage.getItem(WEIGHTS_KEY);
    if (!raw) return { ...DEFAULT_RISK_WEIGHTS };
    return { ...DEFAULT_RISK_WEIGHTS, ...(JSON.parse(raw) as Partial<RiskWeights>) };
  } catch {
    return { ...DEFAULT_RISK_WEIGHTS };
  }
}

export function saveStoredWeights(weights: RiskWeights): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(WEIGHTS_KEY, JSON.stringify(weights));
  } catch {
    // ignore
  }
}
