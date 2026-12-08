import { describe, expect, it } from 'vitest';
import {
  applicationSubmitSchema,
  blocklistRangeRequestSchema,
  quoteRequestSchema,
  signalRequestSchema,
  tenureCompareRequestSchema,
} from './ds';

const balanced = {
  mode: 'BALANCED',
  ageBand: 'AGE_31_35',
  incomeBand: 'INC_75K_1L',
  emiRatioBand: 'EMI_10_20',
  regionCode: 'KA',
  employmentType: 'SALARIED',
  tenureMonths: 36,
  purpose: 'HOME_RENOVATION',
  repaymentFlag: 'clean',
  coverOptIn: true,
  riskTier: 1,
  rateCardVersion: 1,
};

const strict = {
  ...balanced,
  mode: 'STRICT',
  ageBand: 'AGE_31_45',
  incomeBand: 'INC_75K_1_5L',
  emiRatioBand: 'EMI_0_20',
  regionCode: undefined,
  zone: 'SOUTH',
};
delete (strict as Record<string, unknown>).regionCode;

describe('quote request', () => {
  it('accepts clean Balanced and Strict requests', () => {
    expect(quoteRequestSchema.safeParse(balanced).success).toBe(true);
    expect(quoteRequestSchema.safeParse(strict).success).toBe(true);
  });

  it('rejects extra keys', () => {
    expect(quoteRequestSchema.safeParse({ ...balanced, monthlyIncome: 92_000 }).success).toBe(
      false,
    );
  });

  it('rejects raw numbers where bands are expected', () => {
    expect(quoteRequestSchema.safeParse({ ...balanced, incomeBand: 92_000 }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...balanced, ageBand: '32' }).success).toBe(false);
  });

  it('keeps fine and coarse bands to their own mode', () => {
    expect(quoteRequestSchema.safeParse({ ...balanced, ageBand: 'AGE_31_45' }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...strict, ageBand: 'AGE_31_35' }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...strict, regionCode: 'KA' }).success).toBe(false);
  });

  it('wants a risk tier exactly when cover is on', () => {
    expect(quoteRequestSchema.safeParse({ ...balanced, riskTier: undefined }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...balanced, coverOptIn: false }).success).toBe(false);
    const { riskTier: _, ...noCover } = { ...balanced, coverOptIn: false };
    expect(quoteRequestSchema.safeParse(noCover).success).toBe(true);
  });
});

describe('other requests', () => {
  it('blocklist prefix is exactly 3 lowercase hex chars', () => {
    expect(blocklistRangeRequestSchema.safeParse({ prefix: 'a3f' }).success).toBe(true);
    expect(blocklistRangeRequestSchema.safeParse({ prefix: 'a3f4' }).success).toBe(false);
    expect(blocklistRangeRequestSchema.safeParse({ prefix: 'A3F' }).success).toBe(false);
  });

  it('tenure compare takes a band, not an amount', () => {
    const ok = { amountBand: 'LOAN_3L_5L', annualRatePct: 11.65, tenures: [12, 36] };
    expect(tenureCompareRequestSchema.safeParse(ok).success).toBe(true);
    expect(tenureCompareRequestSchema.safeParse({ ...ok, amountBand: 500_000 }).success).toBe(
      false,
    );
  });

  it('submit needs a real token and allows notes only in Balanced', () => {
    const extra = {
      panToken: 'tk_AAAAAAAAAAAAAAAAAAAAAA',
      blocklistStatus: 'CLEAR',
      loanAmountBand: 'LOAN_3L_5L',
      offerSummary: { annualRatePct: 11.65, eligibleAmountBand: 'LOAN_3L_5L', emiBand: null },
      idempotencyKey: '7f1d1c3e-6b0a-4c55-9e1f-2a4b6c8d0e12',
    };
    expect(applicationSubmitSchema.safeParse({ ...balanced, ...extra }).success).toBe(true);
    expect(
      applicationSubmitSchema.safeParse({ ...balanced, ...extra, notesRedacted: 'hi' }).success,
    ).toBe(true);
    expect(
      applicationSubmitSchema.safeParse({ ...strict, ...extra, notesRedacted: 'hi' }).success,
    ).toBe(false);
    expect(
      applicationSubmitSchema.safeParse({ ...balanced, ...extra, panToken: 'BQWPS4821K' }).success,
    ).toBe(false);
  });

  it('signals are two bits at most', () => {
    expect(signalRequestSchema.safeParse({ existingLoansBit: true }).success).toBe(true);
    expect(
      signalRequestSchema.safeParse({ existingLoansBit: true, smokerBit: false, day: 'x' }).success,
    ).toBe(false);
  });
});
