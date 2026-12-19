import type { RiskLevel, RiskWeights } from './types';

export const DEFAULT_RISK_WEIGHTS: RiskWeights = {
  complexity: 0.30,
  churn: 0.25,
  size: 0.20,
  bugHistory: 0.15,
  dependency: 0.10,
};

export function normalizeWeights(weights: Partial<RiskWeights>): RiskWeights {
  const merged = {
    complexity: clampPositive(weights.complexity ?? DEFAULT_RISK_WEIGHTS.complexity),
    churn: clampPositive(weights.churn ?? DEFAULT_RISK_WEIGHTS.churn),
    size: clampPositive(weights.size ?? DEFAULT_RISK_WEIGHTS.size),
    bugHistory: clampPositive(weights.bugHistory ?? DEFAULT_RISK_WEIGHTS.bugHistory),
    dependency: clampPositive(weights.dependency ?? DEFAULT_RISK_WEIGHTS.dependency),
  };
  const sum =
    merged.complexity +
    merged.churn +
    merged.size +
    merged.bugHistory +
    merged.dependency;

  if (sum <= 0) return { ...DEFAULT_RISK_WEIGHTS };
  return {
    complexity: merged.complexity / sum,
    churn: merged.churn / sum,
    size: merged.size / sum,
    bugHistory: merged.bugHistory / sum,
    dependency: merged.dependency / sum,
  };
}

function clampPositive(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function classifyRisk(score: number | null): RiskLevel {
  if (score === null || !Number.isFinite(score)) return 'insufficient';
  if (score < 32) return 'healthy';
  if (score < 56) return 'moderate';
  if (score < 76) return 'high';
  return 'critical';
}

export function riskColor(level: RiskLevel): string {
  switch (level) {
    case 'healthy':
      return '#2BA870';
    case 'moderate':
      return '#C9A441';
    case 'high':
      return '#D4743B';
    case 'critical':
      return '#C94A4A';
    case 'insufficient':
    default:
      return '#5A6660';
  }
}

export function riskLabel(level: RiskLevel): string {
  switch (level) {
    case 'healthy':
      return 'Healthy';
    case 'moderate':
      return 'Moderate Risk';
    case 'high':
      return 'High Risk';
    case 'critical':
      return 'Critical Risk';
    case 'insufficient':
    default:
      return 'Insufficient Data';
  }
}

export function healthColor(health: number | null): string {
  if (health === null) return '#5A6660';
  if (health >= 72) return '#2BA870';
  if (health >= 50) return '#C9A441';
  if (health >= 32) return '#D4743B';
  return '#C94A4A';
}

export function healthLabel(health: number | null): string {
  if (health === null) return 'Insufficient Data';
  if (health >= 80) return 'Thriving';
  if (health >= 65) return 'Stable';
  if (health >= 48) return 'Needs Care';
  return 'At Risk';
}

export function computeWeightedRisk(
  components: {
    complexity: number | null;
    churn: number | null;
    size: number;
    bugHistory: number | null;
    dependency: number;
  },
  weights: RiskWeights = DEFAULT_RISK_WEIGHTS
): number | null {
  const norm = normalizeWeights(weights);
  // Require at least complexity or churn to avoid fabricating a risk score solely from byte size
  const hasRealSignal = components.complexity !== null || components.churn !== null;
  if (!hasRealSignal) return null;

  let weightedSum = 0;
  let activeWeight = 0;

  if (components.complexity !== null) {
    weightedSum += components.complexity * norm.complexity;
    activeWeight += norm.complexity;
  }
  if (components.churn !== null) {
    weightedSum += components.churn * norm.churn;
    activeWeight += norm.churn;
  }
  weightedSum += components.size * norm.size;
  activeWeight += norm.size;

  if (components.bugHistory !== null) {
    weightedSum += components.bugHistory * norm.bugHistory;
    activeWeight += norm.bugHistory;
  }
  weightedSum += components.dependency * norm.dependency;
  activeWeight += norm.dependency;

  if (activeWeight <= 0) return null;
  return Math.round(Math.min(100, Math.max(0, weightedSum / activeWeight)));
}
