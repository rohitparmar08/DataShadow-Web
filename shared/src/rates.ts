import {
  AGE_BANDS,
  EMI_RATIO_BANDS,
  INCOME_BANDS,
  fineBandsInside,
  type AgeBand,
  type AgeBandFine,
  type EmiRatioBand,
  type EmiRatioBandFine,
  type IncomeBand,
  type IncomeBandFine,
} from './bands';
import { EMPLOYMENT_TYPES, type EmploymentType, type Purpose } from './fields';
import type { RiskTier } from './health';
import type { StateCode, Zone } from './region';
import type { RepaymentFlag } from './statement';

export interface RateCardData {
  baseRatePct: Record<EmploymentType, Record<IncomeBandFine, Record<EmiRatioBandFine, number>>>;
  ageAdjustmentBps: Record<AgeBandFine, number>;
  incomeMultiplier: Record<IncomeBandFine, number>;
  maxFoir: Record<EmploymentType, number>;
  processingFeePct: Record<EmploymentType, number>;
  premiumPerLakhPerYear: Record<`${RiskTier}`, Record<AgeBandFine, number>>;
  minMonthlyIncome: number;
  minAge: number;
  maxAge: number;
  minLoan: number;
  maxLoan: number;
}

export interface RateCard {
  version: number;
  effectiveFrom: string;
  data: RateCardData;
}

export const ADJUSTMENT_KINDS = ['REGION', 'ZONE', 'PURPOSE', 'REPAYMENT', 'PROMO'] as const;
export type AdjustmentKind = (typeof ADJUSTMENT_KINDS)[number];

export interface QuoteAdjustment {
  kind: AdjustmentKind;
  key: string;
  rateDeltaBps: number;
  multiplierDelta: number | null;
  label: string;
}

export interface AppliedAdjustment {
  kind: AdjustmentKind;
  key: string;
  label: string;
  rateDeltaBps: number;
}

export type RegionRef = { kind: 'STATE'; code: StateCode } | { kind: 'ZONE'; code: Zone };

export interface RuleInput {
  employmentType: EmploymentType;
  ageBand: AgeBand;
  incomeBand: IncomeBand;
  emiRatioBand: EmiRatioBand;
  region: RegionRef | null;
  purpose: Purpose;
  repaymentFlag: RepaymentFlag;
  riskTier: RiskTier | null;
}

export interface Rule {
  ruleId: string;
  rateCardVersion: number;
  annualRatePct: number;
  incomeMultiplier: number;
  maxFoir: number;
  processingFeePct: number;
  premiumPerLakhPerYear: number | null;
  adjustmentsApplied: AppliedAdjustment[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const INCOME_BASE: Record<IncomeBandFine, number> = {
  INC_25K_50K: 13.25,
  INC_50K_75K: 12.5,
  INC_75K_1L: 11.75,
  INC_1L_1_5L: 11.25,
  INC_1_5L_2_5L: 10.75,
  INC_2_5L_PLUS: 10.5,
};

const EMI_LOAD: Record<EmiRatioBandFine, number> = {
  EMI_0_10: 0,
  EMI_10_20: 0.25,
  EMI_20_30: 0.75,
  EMI_30_40: 1.5,
  EMI_40_50: 2.5,
  EMI_50_PLUS: 3.5,
};

const SELF_EMPLOYED_LOAD = 2.25;

const AGE_PREMIUM_FACTOR: Record<AgeBandFine, number> = {
  AGE_21_25: 1,
  AGE_26_30: 1,
  AGE_31_35: 1.05,
  AGE_36_40: 1.1,
  AGE_41_45: 1.15,
  AGE_46_50: 1.2,
  AGE_51_60: 1.28,
};

const TIER_PREMIUM_BASE: Record<RiskTier, number> = { 1: 350, 2: 600, 3: 1000, 4: 1400 };

function mapBands<K extends string, V>(ids: readonly { id: K }[], fn: (id: K) => V): Record<K, V> {
  return Object.fromEntries(ids.map((b) => [b.id, fn(b.id)])) as Record<K, V>;
}

export function defaultRateCardData(): RateCardData {
  const baseRatePct = Object.fromEntries(
    EMPLOYMENT_TYPES.map((emp) => [
      emp,
      mapBands(INCOME_BANDS, (inc) =>
        mapBands(EMI_RATIO_BANDS, (ratio) =>
          Math.min(
            18,
            round2(
              INCOME_BASE[inc] +
                EMI_LOAD[ratio] +
                (emp === 'SELF_EMPLOYED' ? SELF_EMPLOYED_LOAD : 0),
            ),
          ),
        ),
      ),
    ]),
  ) as RateCardData['baseRatePct'];

  const premiumPerLakhPerYear = Object.fromEntries(
    ([1, 2, 3, 4] as RiskTier[]).map((tier) => [
      String(tier),
      mapBands(
        AGE_BANDS,
        (age) => Math.round((TIER_PREMIUM_BASE[tier] * AGE_PREMIUM_FACTOR[age]) / 10) * 10,
      ),
    ]),
  ) as RateCardData['premiumPerLakhPerYear'];

  return {
    baseRatePct,
    ageAdjustmentBps: {
      AGE_21_25: 25,
      AGE_26_30: 0,
      AGE_31_35: 0,
      AGE_36_40: 0,
      AGE_41_45: 25,
      AGE_46_50: 50,
      AGE_51_60: 100,
    },
    incomeMultiplier: {
      INC_25K_50K: 8,
      INC_50K_75K: 10,
      INC_75K_1L: 12,
      INC_1L_1_5L: 14,
      INC_1_5L_2_5L: 16,
      INC_2_5L_PLUS: 20,
    },
    maxFoir: { SALARIED: 0.5, SELF_EMPLOYED: 0.45 },
    processingFeePct: { SALARIED: 1.5, SELF_EMPLOYED: 2 },
    premiumPerLakhPerYear,
    minMonthlyIncome: 25_000,
    minAge: 21,
    maxAge: 60,
    minLoan: 50_000,
    maxLoan: 2_500_000,
  };
}

export function defaultRateCard(): RateCard {
  return { version: 1, effectiveFrom: '2026-11-01', data: defaultRateCardData() };
}

function regionMatches(adj: QuoteAdjustment, region: RegionRef | null): boolean {
  if (!region) return false;
  if (adj.kind === 'REGION') return region.kind === 'STATE' && adj.key === region.code;
  if (adj.kind === 'ZONE') return region.kind === 'ZONE' && adj.key === region.code;
  return false;
}

function adjustmentMatches(adj: QuoteAdjustment, input: RuleInput): boolean {
  switch (adj.kind) {
    case 'REGION':
    case 'ZONE':
      return regionMatches(adj, input.region);
    case 'PURPOSE':
      return adj.key === input.purpose;
    case 'REPAYMENT':
      return adj.key === input.repaymentFlag;
    case 'PROMO':
      return adj.key === input.employmentType;
  }
}

// a coarse band could hide any of its fine bands, so take the worst case across them
export function resolveRule(
  card: RateCard,
  adjustments: readonly QuoteAdjustment[],
  input: RuleInput,
): Rule {
  const d = card.data;
  const incomes = fineBandsInside(input.incomeBand) as IncomeBandFine[];
  const ratios = fineBandsInside(input.emiRatioBand) as EmiRatioBandFine[];
  const ages = fineBandsInside(input.ageBand) as AgeBandFine[];
  if (!incomes.length || !ratios.length || !ages.length) {
    throw new Error('Unknown band in rule input');
  }

  let base = -Infinity;
  for (const inc of incomes) {
    for (const ratio of ratios) {
      for (const age of ages) {
        const rate =
          d.baseRatePct[input.employmentType][inc][ratio] + d.ageAdjustmentBps[age] / 100;
        base = Math.max(base, rate);
      }
    }
  }

  const applied = adjustments.filter((a) => adjustmentMatches(a, input));
  const deltaBps = applied.reduce((s, a) => s + a.rateDeltaBps, 0);
  const multiplierDelta = applied.reduce((s, a) => s + (a.multiplierDelta ?? 0), 0);
  const multiplier = Math.min(...incomes.map((i) => d.incomeMultiplier[i])) + multiplierDelta;

  const premium =
    input.riskTier === null
      ? null
      : Math.max(...ages.map((a) => d.premiumPerLakhPerYear[`${input.riskTier!}`][a]));

  const ruleId = [
    `v${card.version}`,
    input.employmentType,
    input.incomeBand,
    input.emiRatioBand,
    input.ageBand,
    ...applied.map((a) => `${a.kind}:${a.key}`),
  ].join('|');

  return {
    ruleId,
    rateCardVersion: card.version,
    annualRatePct: round2(base + deltaBps / 100),
    incomeMultiplier: multiplier,
    maxFoir: d.maxFoir[input.employmentType],
    processingFeePct: d.processingFeePct[input.employmentType],
    premiumPerLakhPerYear: premium,
    adjustmentsApplied: applied.map(({ kind, key, label, rateDeltaBps }) => ({
      kind,
      key,
      label,
      rateDeltaBps,
    })),
  };
}
