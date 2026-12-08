import type { Condition } from './fields';

export interface HealthAnswers {
  heightCm: number;
  weightKg: number;
  smoker: boolean;
  conditions: Condition[];
  hospitalized2y: boolean;
}

export const RISK_TIERS = [1, 2, 3, 4] as const;
export type RiskTier = (typeof RISK_TIERS)[number];

export function bmi(heightCm: number, weightKg: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function riskPoints(h: HealthAnswers): number {
  let points = 0;
  const value = bmi(h.heightCm, h.weightKg);
  if (value >= 35) points += 2;
  else if (value < 18.5 || value >= 30) points += 1;
  if (h.smoker) points += 2;
  for (const c of new Set(h.conditions)) points += c === 'HEART_DISEASE' ? 2 : 1;
  if (h.hospitalized2y) points += 1;
  return points;
}

export function tierForPoints(points: number): RiskTier {
  if (points <= 1) return 1;
  if (points <= 3) return 2;
  if (points <= 5) return 3;
  return 4;
}

export function riskTier(h: HealthAnswers): RiskTier {
  return tierForPoints(riskPoints(h));
}
