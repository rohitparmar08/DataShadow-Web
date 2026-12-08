import { describe, expect, it } from 'vitest';
import { bmi, riskPoints, riskTier, tierForPoints } from './health';
import { PERSONA_BY_ID } from './personas';

const base = { heightCm: 170, weightKg: 65, smoker: false, conditions: [], hospitalized2y: false };

describe('health risk', () => {
  it('computes BMI', () => {
    expect(bmi(170, 65)).toBeCloseTo(22.49, 2);
  });

  it('scores BMI bands', () => {
    expect(riskPoints({ ...base, weightKg: 50 })).toBe(1);
    expect(riskPoints({ ...base, weightKg: 90 })).toBe(1);
    expect(riskPoints({ ...base, weightKg: 105 })).toBe(2);
  });

  it('scores smoking, conditions and hospital stays', () => {
    expect(riskPoints({ ...base, smoker: true })).toBe(2);
    expect(riskPoints({ ...base, conditions: ['HEART_DISEASE', 'ASTHMA'] })).toBe(3);
    expect(riskPoints({ ...base, hospitalized2y: true })).toBe(1);
  });

  it('maps points to tiers', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(tierForPoints)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('gives each persona the expected tier', () => {
    expect(riskTier(PERSONA_BY_ID.priya.profile.health!)).toBe(1);
    expect(riskTier(PERSONA_BY_ID.arjun.profile.health!)).toBe(3);
  });
});
