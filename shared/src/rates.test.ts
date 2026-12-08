import { describe, expect, it } from 'vitest';
import { defaultRateCard, resolveRule, type QuoteAdjustment, type RuleInput } from './rates';

const card = defaultRateCard();
const adjustments: QuoteAdjustment[] = [
  { kind: 'REGION', key: 'KA', rateDeltaBps: -10, multiplierDelta: null, label: 'Karnataka' },
  { kind: 'ZONE', key: 'SOUTH', rateDeltaBps: 0, multiplierDelta: null, label: 'South zone' },
  {
    kind: 'PURPOSE',
    key: 'EDUCATION',
    rateDeltaBps: -50,
    multiplierDelta: null,
    label: 'Education',
  },
  {
    kind: 'REPAYMENT',
    key: 'minor',
    rateDeltaBps: 75,
    multiplierDelta: null,
    label: 'Minor bounces',
  },
  {
    kind: 'PROMO',
    key: 'SALARIED',
    rateDeltaBps: -25,
    multiplierDelta: null,
    label: 'Salaried offer',
  },
];

const fine: RuleInput = {
  employmentType: 'SALARIED',
  ageBand: 'AGE_31_35',
  incomeBand: 'INC_75K_1L',
  emiRatioBand: 'EMI_10_20',
  region: { kind: 'STATE', code: 'KA' },
  purpose: 'HOME_RENOVATION',
  repaymentFlag: 'clean',
  riskTier: 1,
};

describe('resolveRule', () => {
  it('prices a fine-band profile', () => {
    const rule = resolveRule(card, adjustments, fine);
    // 11.75 base + 0.25 EMI load - 0.10 KA - 0.25 promo
    expect(rule.annualRatePct).toBe(11.65);
    expect(rule.incomeMultiplier).toBe(12);
    expect(rule.maxFoir).toBe(0.5);
    expect(rule.premiumPerLakhPerYear).toBe(370);
    expect(rule.adjustmentsApplied.map((a) => a.key)).toEqual(['KA', 'SALARIED']);
  });

  it('takes the most conservative rule for coarse bands', () => {
    const rule = resolveRule(card, adjustments, {
      ...fine,
      ageBand: 'AGE_31_45',
      incomeBand: 'INC_75K_1_5L',
      emiRatioBand: 'EMI_0_20',
      region: { kind: 'ZONE', code: 'SOUTH' },
    });
    // worst case: INC_75K_1L (11.75) + EMI_10_20 (0.25) + AGE_41_45 (0.25) - promo 0.25
    expect(rule.annualRatePct).toBe(12);
    expect(rule.incomeMultiplier).toBe(12);
    expect(rule.premiumPerLakhPerYear).toBe(400);
    expect(rule.adjustmentsApplied.map((a) => a.key)).toEqual(['SOUTH', 'SALARIED']);
  });

  it('applies repayment and purpose adjustments', () => {
    const rule = resolveRule(card, adjustments, {
      ...fine,
      employmentType: 'SELF_EMPLOYED',
      purpose: 'EDUCATION',
      repaymentFlag: 'minor',
      riskTier: null,
    });
    expect(rule.annualRatePct).toBe(11.75 + 0.25 + 2.25 - 0.1 - 0.5 + 0.75);
    expect(rule.premiumPerLakhPerYear).toBeNull();
    expect(rule.maxFoir).toBe(0.45);
  });

  it('keeps rates and premiums inside the published ranges', () => {
    const d = card.data;
    const rates = Object.values(d.baseRatePct).flatMap((byInc) =>
      Object.values(byInc).flatMap((byRatio) => Object.values(byRatio)),
    );
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(10.5);
    expect(Math.max(...rates)).toBeLessThanOrEqual(18);
    const premiums = Object.values(d.premiumPerLakhPerYear).flatMap((x) => Object.values(x));
    expect(Math.min(...premiums)).toBeGreaterThanOrEqual(350);
    expect(Math.max(...premiums)).toBeLessThanOrEqual(1800);
  });
});
