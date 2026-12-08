import {
  bandMidpoint,
  toBand,
  toEmiAmountBand,
  type AgeBand,
  type EmiRatioBand,
  type IncomeBand,
} from './bands';
import type { PrivateMode } from './fields';
import { emi } from './finance';
import { bandsFromExact, type ExactDerived, type Offer } from './pipeline';
import {
  resolveRule,
  type QuoteAdjustment,
  type RateCard,
  type Rule,
  type RuleInput,
} from './rates';
import type {
  ApplicationSubmit,
  OfferSummary,
  QuoteRequest,
  QuoteResponse,
  SignalRequest,
  TenureCompareRequest,
  TenureRow,
} from './schemas/ds';
import { randomizedBit, redactNotes } from './transforms';
import type { Tenure } from './fields';

export function buildQuoteRequest(
  exact: ExactDerived,
  mode: PrivateMode,
  rateCardVersion: number,
): QuoteRequest | null {
  const bands = bandsFromExact(exact, mode === 'BALANCED' ? 'FINE' : 'COARSE');
  if (!bands.ageBand || !bands.incomeBand || !bands.emiRatioBand) return null;
  const common = {
    employmentType: exact.employmentType,
    tenureMonths: exact.tenureMonths as Tenure,
    purpose: exact.purpose,
    repaymentFlag: exact.repaymentFlag,
    coverOptIn: exact.coverOptIn,
    ...(exact.coverOptIn && exact.riskTier !== null ? { riskTier: exact.riskTier } : {}),
    rateCardVersion,
  };
  if (mode === 'BALANCED') {
    return {
      mode,
      ageBand: bands.ageBand,
      incomeBand: bands.incomeBand,
      emiRatioBand: bands.emiRatioBand,
      regionCode: exact.stateCode,
      ...common,
    } as QuoteRequest;
  }
  return {
    mode,
    ageBand: bands.ageBand,
    incomeBand: bands.incomeBand,
    emiRatioBand: bands.emiRatioBand,
    zone: exact.zone,
    ...common,
  } as QuoteRequest;
}

export function ruleInputFromQuote(req: QuoteRequest): RuleInput {
  const region =
    req.mode === 'BALANCED'
      ? req.regionCode
        ? { kind: 'STATE' as const, code: req.regionCode }
        : null
      : req.zone
        ? { kind: 'ZONE' as const, code: req.zone }
        : null;
  return {
    employmentType: req.employmentType,
    ageBand: req.ageBand as AgeBand,
    incomeBand: req.incomeBand as IncomeBand,
    emiRatioBand: req.emiRatioBand as EmiRatioBand,
    region,
    purpose: req.purpose,
    repaymentFlag: req.repaymentFlag,
    riskTier: req.coverOptIn && req.riskTier !== undefined ? req.riskTier : null,
  };
}

export function quoteFor(
  card: RateCard,
  adjustments: readonly QuoteAdjustment[],
  req: QuoteRequest,
): QuoteResponse {
  const rule = resolveRule(card, adjustments, ruleInputFromQuote(req));
  return {
    ruleId: rule.ruleId,
    rateCardVersion: rule.rateCardVersion,
    annualRatePct: rule.annualRatePct,
    incomeMultiplier: rule.incomeMultiplier,
    maxFoir: rule.maxFoir,
    feePct: rule.processingFeePct,
    premiumRatePerLakh: rule.premiumPerLakhPerYear,
    adjustmentsApplied: rule.adjustmentsApplied.map((a) => ({
      kind: a.kind,
      key: a.key,
      label: a.label,
      bps: a.rateDeltaBps,
    })),
    conservative: req.mode === 'STRICT',
  };
}

export function ruleFromQuote(res: QuoteResponse): Rule {
  return {
    ruleId: res.ruleId,
    rateCardVersion: res.rateCardVersion,
    annualRatePct: res.annualRatePct,
    incomeMultiplier: res.incomeMultiplier,
    maxFoir: res.maxFoir,
    processingFeePct: res.feePct,
    premiumPerLakhPerYear: res.premiumRatePerLakh,
    adjustmentsApplied: res.adjustmentsApplied.map((a) => ({
      kind: a.kind,
      key: a.key,
      label: a.label,
      rateDeltaBps: a.bps,
    })),
  };
}

export function offerSummaryOf(offer: Offer): OfferSummary {
  return {
    annualRatePct: offer.annualRatePct,
    eligibleAmountBand: offer.eligible ? toBand('loanAmount', offer.eligibleAmount) : null,
    emiBand: offer.eligible ? toEmiAmountBand(offer.emi) : null,
  };
}

export interface SubmitInput {
  quote: QuoteRequest;
  panToken: string;
  blocklistStatus: 'CLEAR' | 'REVIEW';
  loanAmount: number;
  notes: string;
  offer: Offer;
  idempotencyKey: string;
}

export function buildApplicationSubmit(input: SubmitInput): ApplicationSubmit | null {
  const loanAmountBand = toBand('loanAmount', input.loanAmount);
  if (!loanAmountBand) return null;
  const notes = input.notes.trim();
  const extra = {
    panToken: input.panToken,
    blocklistStatus: input.blocklistStatus,
    loanAmountBand,
    offerSummary: offerSummaryOf(input.offer),
    idempotencyKey: input.idempotencyKey,
  };
  if (input.quote.mode === 'STRICT') return { ...input.quote, ...extra };
  return {
    ...input.quote,
    ...extra,
    ...(notes ? { notesRedacted: redactNotes(notes).value.slice(0, 500) } : {}),
  };
}

export function buildTenureCompareRequest(
  eligibleAmount: number,
  annualRatePct: number,
  tenures: readonly Tenure[],
): TenureCompareRequest | null {
  const amountBand = toBand('loanAmount', eligibleAmount);
  if (!amountBand) return null;
  return { amountBand, annualRatePct, tenures: [...tenures] };
}

export function tenureRows(
  amount: number,
  annualRatePct: number,
  tenures: readonly number[],
): TenureRow[] {
  return tenures.map((n) => {
    const monthly = emi(amount, annualRatePct, n);
    return { tenureMonths: n, emi: Math.round(monthly), total: Math.round(monthly * n) };
  });
}

export function tenureRowsFromBand(req: TenureCompareRequest): TenureRow[] {
  return tenureRows(bandMidpoint(req.amountBand) ?? 0, req.annualRatePct, req.tenures);
}

export function buildSignalRequest(
  exact: ExactDerived,
  smoker: boolean | null,
  random?: () => number,
): SignalRequest {
  const existingLoansBit = randomizedBit(exact.existingEmi > 0, 'existingLoans', undefined, random);
  if (!exact.coverOptIn || smoker === null) return { existingLoansBit: existingLoansBit.value };
  return {
    existingLoansBit: existingLoansBit.value,
    smokerBit: randomizedBit(smoker, 'smoker', undefined, random).value,
  };
}
