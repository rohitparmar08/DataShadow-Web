import { z } from 'zod';
import {
  AGE_BANDS,
  AGE_BANDS_COARSE,
  EMI_AMOUNT_BANDS,
  EMI_RATIO_BANDS,
  EMI_RATIO_BANDS_COARSE,
  INCOME_BANDS,
  INCOME_BANDS_COARSE,
  LOAN_AMOUNT_BANDS,
} from '../bands';
import { ADJUSTMENT_KINDS } from '../rates';
import { EMPLOYMENT_TYPES, PURPOSES } from '../fields';
import { STATE_CODES, ZONE_CODES, type StateCode, type Zone } from '../region';
import { REPAYMENT_FLAGS, type RepaymentFlag } from '../statement';
import { TOKEN_PATTERN } from '../transforms';
import { tenureSchema } from './raw';

function ids<T extends readonly { id: string }[]>(list: T) {
  return list.map((b) => b.id) as [T[number]['id'], ...T[number]['id'][]];
}

export const ageBandSchema = z.enum(ids(AGE_BANDS));
export const ageBandCoarseSchema = z.enum(ids(AGE_BANDS_COARSE));
export const incomeBandSchema = z.enum(ids(INCOME_BANDS));
export const incomeBandCoarseSchema = z.enum(ids(INCOME_BANDS_COARSE));
export const emiRatioBandSchema = z.enum(ids(EMI_RATIO_BANDS));
export const emiRatioBandCoarseSchema = z.enum(ids(EMI_RATIO_BANDS_COARSE));
export const loanAmountBandSchema = z.enum(ids(LOAN_AMOUNT_BANDS));
export const emiAmountBandSchema = z.enum(ids(EMI_AMOUNT_BANDS));
export const stateCodeSchema = z.enum(STATE_CODES as [StateCode, ...StateCode[]]);
export const zoneSchema = z.enum(ZONE_CODES as [Zone, ...Zone[]]);
export const riskTierSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export const repaymentFlagSchema = z.enum(REPAYMENT_FLAGS as [RepaymentFlag, ...RepaymentFlag[]]);

const common = {
  employmentType: z.enum(EMPLOYMENT_TYPES),
  tenureMonths: tenureSchema,
  purpose: z.enum(PURPOSES),
  repaymentFlag: repaymentFlagSchema,
  coverOptIn: z.boolean(),
  riskTier: riskTierSchema.optional(),
  rateCardVersion: z.number().int().min(1).max(10_000),
};

const balancedQuote = {
  mode: z.literal('BALANCED'),
  ageBand: ageBandSchema,
  incomeBand: incomeBandSchema,
  emiRatioBand: emiRatioBandSchema,
  regionCode: stateCodeSchema.nullable(),
  ...common,
};

const strictQuote = {
  mode: z.literal('STRICT'),
  ageBand: ageBandCoarseSchema,
  incomeBand: incomeBandCoarseSchema,
  emiRatioBand: emiRatioBandCoarseSchema,
  zone: zoneSchema.nullable(),
  ...common,
};

function coverNeedsTier(v: { coverOptIn: boolean; riskTier?: number }, ctx: z.RefinementCtx) {
  if (v.coverOptIn !== (v.riskTier !== undefined)) {
    ctx.addIssue({
      code: 'custom',
      path: ['riskTier'],
      message: 'riskTier is sent only when cover is on',
    });
  }
}

export const quoteRequestSchema = z
  .discriminatedUnion('mode', [z.object(balancedQuote).strict(), z.object(strictQuote).strict()])
  .superRefine(coverNeedsTier);
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export const quoteResponseSchema = z
  .object({
    ruleId: z.string(),
    rateCardVersion: z.number().int(),
    annualRatePct: z.number(),
    incomeMultiplier: z.number(),
    maxFoir: z.number(),
    feePct: z.number(),
    premiumRatePerLakh: z.number().nullable(),
    adjustmentsApplied: z.array(
      z
        .object({
          kind: z.enum(ADJUSTMENT_KINDS),
          key: z.string(),
          label: z.string(),
          bps: z.number().int(),
        })
        .strict(),
    ),
    conservative: z.boolean(),
  })
  .strict();
export type QuoteResponse = z.infer<typeof quoteResponseSchema>;

export const blocklistRangeRequestSchema = z
  .object({ prefix: z.string().regex(/^[0-9a-f]{3}$/) })
  .strict();
export type BlocklistRangeRequest = z.infer<typeof blocklistRangeRequestSchema>;

export const blocklistRangeResponseSchema = z
  .object({ hashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)) })
  .strict();
export type BlocklistRangeResponse = z.infer<typeof blocklistRangeResponseSchema>;

export const tenureCompareRequestSchema = z
  .object({
    amountBand: loanAmountBandSchema,
    annualRatePct: z.number().min(0).max(40),
    tenures: z.array(tenureSchema).min(1).max(5),
  })
  .strict();
export type TenureCompareRequest = z.infer<typeof tenureCompareRequestSchema>;

export const tenureRowSchema = z
  .object({ tenureMonths: z.number().int(), emi: z.number().int(), total: z.number().int() })
  .strict();
export type TenureRow = z.infer<typeof tenureRowSchema>;

export const tenureCompareResponseSchema = z
  .object({ rows: z.array(tenureRowSchema), approximate: z.literal(true) })
  .strict();
export type TenureCompareResponse = z.infer<typeof tenureCompareResponseSchema>;

export const offerSummarySchema = z
  .object({
    annualRatePct: z.number().min(0).max(40),
    eligibleAmountBand: loanAmountBandSchema.nullable(),
    emiBand: emiAmountBandSchema.nullable(),
  })
  .strict();
export type OfferSummary = z.infer<typeof offerSummarySchema>;

const submitCommon = {
  panToken: z.string().regex(TOKEN_PATTERN),
  blocklistStatus: z.enum(['CLEAR', 'REVIEW']),
  loanAmountBand: loanAmountBandSchema,
  offerSummary: offerSummarySchema,
  idempotencyKey: z.uuid(),
};

export const applicationSubmitSchema = z
  .discriminatedUnion('mode', [
    z
      .object({
        ...balancedQuote,
        ...submitCommon,
        notesRedacted: z.string().max(500).optional(),
      })
      .strict(),
    z.object({ ...strictQuote, ...submitCommon }).strict(),
  ])
  .superRefine(coverNeedsTier);
export type ApplicationSubmit = z.infer<typeof applicationSubmitSchema>;

export const applicationSubmitResponseSchema = z.object({ publicId: z.string() }).strict();

export const signalRequestSchema = z
  .object({ existingLoansBit: z.boolean(), smokerBit: z.boolean().optional() })
  .strict();
export type SignalRequest = z.infer<typeof signalRequestSchema>;
