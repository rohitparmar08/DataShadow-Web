import { describe, expect, it } from 'vitest';
import { ageOn, bandsFromExact, computeTraditionalOffer, deriveExact } from './pipeline';
import { PERSONA_BY_ID } from './personas';
import { defaultRateCard, type QuoteAdjustment } from './rates';
import { analyzeStatementCsv } from './statement';

const ref = new Date('2026-12-08T00:00:00Z');
const card = defaultRateCard();
const adjustments: QuoteAdjustment[] = [
  { kind: 'REGION', key: 'KA', rateDeltaBps: -10, multiplierDelta: null, label: 'Karnataka' },
  { kind: 'REGION', key: 'MH', rateDeltaBps: 15, multiplierDelta: null, label: 'Maharashtra' },
  { kind: 'REGION', key: 'BR', rateDeltaBps: 25, multiplierDelta: null, label: 'Bihar' },
  { kind: 'PURPOSE', key: 'WEDDING', rateDeltaBps: 25, multiplierDelta: null, label: 'Wedding' },
  { kind: 'REPAYMENT', key: 'minor', rateDeltaBps: 75, multiplierDelta: null, label: 'Minor' },
  { kind: 'PROMO', key: 'SALARIED', rateDeltaBps: -25, multiplierDelta: null, label: 'Promo' },
];

describe('pipeline', () => {
  it('computes age from date of birth', () => {
    expect(ageOn('1994-03-15', ref)).toBe(32);
    expect(ageOn('1994-12-09', ref)).toBe(31);
    expect(ageOn('1994-12-08', ref)).toBe(32);
  });

  it('prices Priya around 11–12% with Tier 1 cover', () => {
    const p = PERSONA_BY_ID.priya;
    const r = computeTraditionalOffer(p.profile, p.statementCsv, card, adjustments, ref);
    expect(r.offer.eligible).toBe(true);
    expect(r.offer.annualRatePct).toBeGreaterThanOrEqual(11);
    expect(r.offer.annualRatePct).toBeLessThanOrEqual(12);
    expect(r.offer.fullyEligible).toBe(true);
    expect(r.offer.coverPremium).not.toBeNull();
    expect(r.exact.riskTier).toBe(1);
    expect(r.bands.region).toEqual({ kind: 'STATE', code: 'KA' });
  });

  it('prices Arjun higher with Tier 3 cover', () => {
    const p = PERSONA_BY_ID.arjun;
    const r = computeTraditionalOffer(p.profile, p.statementCsv, card, adjustments, ref);
    expect(r.offer.annualRatePct).toBeGreaterThanOrEqual(15);
    expect(r.offer.annualRatePct).toBeLessThanOrEqual(17);
    expect(r.exact.riskTier).toBe(3);
    expect(r.exact.repaymentFlag).toBe('minor');
  });

  it('prices Kavya around 13–14%', () => {
    const p = PERSONA_BY_ID.kavya;
    const r = computeTraditionalOffer(p.profile, p.statementCsv, card, adjustments, ref);
    expect(r.offer.annualRatePct).toBeGreaterThanOrEqual(13);
    expect(r.offer.annualRatePct).toBeLessThanOrEqual(14);
    expect(r.offer.coverPremium).toBeNull();
  });

  it('uses verified income and flags a large mismatch', () => {
    const p = PERSONA_BY_ID.kavya;
    const analysis = analyzeStatementCsv(p.statementCsv, 'SALARIED');
    const exact = deriveExact({ ...p.profile, monthlyIncome: 60_000 }, analysis, ref);
    expect(exact.eligibilityIncome).toBe(45_000);
    expect(exact.incomeMismatch).toBe(true);
    const close = deriveExact({ ...p.profile, monthlyIncome: 50_000 }, analysis, ref);
    expect(close.incomeMismatch).toBe(false);
  });

  it('falls back to declared values without a statement', () => {
    const p = PERSONA_BY_ID.priya;
    const exact = deriveExact(p.profile, null, ref);
    expect(exact.eligibilityIncome).toBe(92_000);
    expect(exact.existingEmiSource).toBe('DECLARED');
    expect(bandsFromExact(exact, 'COARSE').incomeBand).toBe('INC_75K_1_5L');
  });

  it('returns an ineligible offer for low income', () => {
    const p = PERSONA_BY_ID.kavya;
    const r = computeTraditionalOffer({ ...p.profile, monthlyIncome: 20_000 }, null, card, [], ref);
    expect(r.offer.eligible).toBe(false);
    expect(r.offer.reasons[0]).toMatch(/25,000/);
  });
});
