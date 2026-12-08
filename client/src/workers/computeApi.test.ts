import { PERSONA_BY_ID } from '@datashadow/shared';
import { describe, expect, it } from 'vitest';
import { computeApi } from './computeApi';

describe('compute api', () => {
  it('analyses Arjun’s statement with progress and timing', async () => {
    const progress: number[] = [];
    const r = await computeApi.analyzeStatement(
      PERSONA_BY_ID.arjun.statementCsv,
      'SELF_EMPLOYED',
      (p) => progress.push(p),
    );
    if (!r.ok) throw new Error('expected success');
    expect(r.analysis.verifiedMonthlyIncome).toBe(135_000);
    expect(r.analysis.recurringEmis).toHaveLength(2);
    expect(r.analysis.bounceCount).toBe(1);
    expect(r.durationMs).toBeGreaterThanOrEqual(0);
    expect(progress.at(-1)).toBe(1);
  });

  it('returns a readable error for a bad file', async () => {
    const r = await computeApi.analyzeStatement('a,b\n1,2', 'SALARIED');
    expect(r).toEqual({ ok: false, message: expect.stringContaining('missing columns') });
  });

  it('derives exact values', async () => {
    const p = PERSONA_BY_ID.priya;
    const { exact } = await computeApi.deriveExact(p.profile, null);
    expect(exact.eligibilityIncome).toBe(92_000);
  });
});
