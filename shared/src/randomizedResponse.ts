import { secureRandom } from './crypto';

export const RR_TRUTH_PROBABILITY = 0.75;

// randomized response: answer truthfully with probability p, otherwise flip a fair coin,
// so any single answer is deniable but the population rate can still be estimated
export function randomizedResponse(
  truth: boolean,
  p: number = RR_TRUTH_PROBABILITY,
  random: () => number = secureRandom,
): boolean {
  if (random() < p) return truth;
  return random() < 0.5;
}

export function estimateTrueRate(
  observedYesRate: number,
  p: number = RR_TRUTH_PROBABILITY,
): number {
  const estimate = (observedYesRate - (1 - p) / 2) / p;
  return Math.min(1, Math.max(0, estimate));
}
