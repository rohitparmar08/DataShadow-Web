import { toBand, toCoarseBand, type Granularity, type LoanAmountBand } from './bands';
import type { AgeBand, EmiRatioBand, IncomeBand } from './bands';
import type { EmploymentType, Purpose } from './fields';
import { coverPremium, emi, maxLoan, processingFee, totalPayable } from './finance';
import { bmi, riskTier, type RiskTier } from './health';
import {
  resolveRule,
  type AppliedAdjustment,
  type QuoteAdjustment,
  type RateCard,
  type RegionRef,
  type Rule,
  type RuleInput,
} from './rates';
import { pinToState, pinToZone, type StateCode, type Zone } from './region';
import type { RawProfile } from './schemas/raw';
import { analyzeStatementCsv, type RepaymentFlag, type StatementAnalysis } from './statement';

export const INCOME_MISMATCH_TOLERANCE = 0.2;

export interface ExactDerived {
  age: number;
  declaredIncome: number;
  verifiedIncome: number | null;
  eligibilityIncome: number;
  incomeMismatch: boolean;
  declaredExistingEmi: number;
  existingEmi: number;
  existingEmiSource: 'STATEMENT' | 'DECLARED';
  emiRatioPct: number;
  stateCode: StateCode | null;
  zone: Zone | null;
  repaymentFlag: RepaymentFlag;
  bmi: number | null;
  riskTier: RiskTier | null;
  employmentType: EmploymentType;
  purpose: Purpose;
  loanAmount: number;
  tenureMonths: number;
  coverOptIn: boolean;
}

export interface DerivedBands {
  granularity: Granularity;
  ageBand: AgeBand | null;
  incomeBand: IncomeBand | null;
  emiRatioBand: EmiRatioBand | null;
  loanAmountBand: LoanAmountBand | null;
  region: RegionRef | null;
  employmentType: EmploymentType;
  purpose: Purpose;
  repaymentFlag: RepaymentFlag;
  riskTier: RiskTier | null;
  tenureMonths: number;
  coverOptIn: boolean;
}

export interface LoanRequest {
  loanAmount: number;
  tenureMonths: number;
  coverOptIn: boolean;
}

export interface Offer {
  eligible: boolean;
  reasons: string[];
  eligibleAmount: number;
  requestedAmount: number;
  fullyEligible: boolean;
  annualRatePct: number;
  emi: number;
  tenureMonths: number;
  processingFee: number;
  coverPremium: number | null;
  totalPayable: number;
  ruleId: string;
  rateCardVersion: number;
  adjustmentsApplied: AppliedAdjustment[];
}

export function ageOn(dob: string, ref: Date = new Date()): number {
  const [y, m, d] = dob.split('-').map(Number) as [number, number, number];
  let age = ref.getUTCFullYear() - y;
  const beforeBirthday =
    ref.getUTCMonth() + 1 < m || (ref.getUTCMonth() + 1 === m && ref.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

export function deriveExact(
  raw: RawProfile,
  analysis?: StatementAnalysis | null,
  ref: Date = new Date(),
): ExactDerived {
  const verified = analysis ? analysis.verifiedMonthlyIncome : null;
  // with a statement we always trust the verified figure; the flag only tells the user why
  const eligibilityIncome = verified ?? raw.monthlyIncome;
  const incomeMismatch =
    verified !== null && raw.monthlyIncome > verified * (1 + INCOME_MISMATCH_TOLERANCE);
  const existingEmi = analysis ? analysis.existingEmi : raw.existingEmi;
  const health = raw.coverOptIn ? raw.health : null;
  return {
    age: ageOn(raw.dob, ref),
    declaredIncome: raw.monthlyIncome,
    verifiedIncome: verified,
    eligibilityIncome,
    incomeMismatch,
    declaredExistingEmi: raw.existingEmi,
    existingEmi,
    existingEmiSource: analysis ? 'STATEMENT' : 'DECLARED',
    emiRatioPct: eligibilityIncome > 0 ? (existingEmi / eligibilityIncome) * 100 : 100,
    stateCode: pinToState(raw.pincode),
    zone: pinToZone(raw.pincode),
    repaymentFlag: analysis ? analysis.repaymentFlag : 'clean',
    bmi: health ? Math.round(bmi(health.heightCm, health.weightKg) * 10) / 10 : null,
    riskTier: health ? riskTier(health) : null,
    employmentType: raw.employmentType,
    purpose: raw.purpose,
    loanAmount: raw.loanAmount,
    tenureMonths: raw.tenureMonths,
    coverOptIn: raw.coverOptIn,
  };
}

function regionFor(exact: ExactDerived, granularity: Granularity): RegionRef | null {
  if (granularity === 'FINE' && exact.stateCode) return { kind: 'STATE', code: exact.stateCode };
  return exact.zone ? { kind: 'ZONE', code: exact.zone } : null;
}

export function bandsFromExact(exact: ExactDerived, granularity: Granularity): DerivedBands {
  const pick = granularity === 'FINE' ? toBand : toCoarseBand;
  return {
    granularity,
    ageBand: pick('age', exact.age) as AgeBand | null,
    incomeBand: pick('income', exact.eligibilityIncome) as IncomeBand | null,
    emiRatioBand: pick('emiRatio', exact.emiRatioPct) as EmiRatioBand | null,
    loanAmountBand: toBand('loanAmount', exact.loanAmount),
    region: regionFor(exact, granularity),
    employmentType: exact.employmentType,
    purpose: exact.purpose,
    repaymentFlag: exact.repaymentFlag,
    riskTier: exact.coverOptIn ? exact.riskTier : null,
    tenureMonths: exact.tenureMonths,
    coverOptIn: exact.coverOptIn,
  };
}

export type RuleInputResult = { ok: true; input: RuleInput } | { ok: false; reasons: string[] };

export function ruleInputFromBands(bands: DerivedBands): RuleInputResult {
  const reasons: string[] = [];
  if (!bands.ageBand) reasons.push('Age must be between 21 and 60');
  if (!bands.incomeBand) reasons.push('Monthly income must be at least ₹25,000');
  if (!bands.emiRatioBand) reasons.push('Existing EMIs could not be compared with income');
  if (!bands.ageBand || !bands.incomeBand || !bands.emiRatioBand) return { ok: false, reasons };
  return {
    ok: true,
    input: {
      employmentType: bands.employmentType,
      ageBand: bands.ageBand,
      incomeBand: bands.incomeBand,
      emiRatioBand: bands.emiRatioBand,
      region: bands.region,
      purpose: bands.purpose,
      repaymentFlag: bands.repaymentFlag,
      riskTier: bands.riskTier,
    },
  };
}

export function ineligibleOffer(loan: LoanRequest, reasons: string[], rateCardVersion = 0): Offer {
  return {
    eligible: false,
    reasons,
    eligibleAmount: 0,
    requestedAmount: loan.loanAmount,
    fullyEligible: false,
    annualRatePct: 0,
    emi: 0,
    tenureMonths: loan.tenureMonths,
    processingFee: 0,
    coverPremium: null,
    totalPayable: 0,
    ruleId: '',
    rateCardVersion,
    adjustmentsApplied: [],
  };
}

export function computeOfferFromRule(rule: Rule, exact: ExactDerived, loan: LoanRequest): Offer {
  const limit = maxLoan({
    monthlyIncome: exact.eligibilityIncome,
    existingEmi: exact.existingEmi,
    incomeMultiplier: rule.incomeMultiplier,
    maxFoir: rule.maxFoir,
    annualRatePct: rule.annualRatePct,
    tenureMonths: loan.tenureMonths,
  });
  if (limit < 50_000) {
    return ineligibleOffer(
      loan,
      ['Existing EMIs leave too little room for a new loan'],
      rule.rateCardVersion,
    );
  }
  const eligibleAmount = Math.min(loan.loanAmount, limit);
  const monthly = emi(eligibleAmount, rule.annualRatePct, loan.tenureMonths);
  const fee = processingFee(eligibleAmount, rule.processingFeePct);
  const premium =
    loan.coverOptIn && rule.premiumPerLakhPerYear !== null
      ? coverPremium(eligibleAmount, rule.premiumPerLakhPerYear, loan.tenureMonths)
      : null;
  return {
    eligible: true,
    reasons: [],
    eligibleAmount,
    requestedAmount: loan.loanAmount,
    fullyEligible: eligibleAmount >= loan.loanAmount,
    annualRatePct: rule.annualRatePct,
    emi: Math.round(monthly),
    tenureMonths: loan.tenureMonths,
    processingFee: fee,
    coverPremium: premium,
    totalPayable: totalPayable(monthly, loan.tenureMonths, fee, premium ?? 0),
    ruleId: rule.ruleId,
    rateCardVersion: rule.rateCardVersion,
    adjustmentsApplied: rule.adjustmentsApplied,
  };
}

export interface PipelineResult {
  offer: Offer;
  exact: ExactDerived;
  bands: DerivedBands;
  analysis: StatementAnalysis | null;
  rule: Rule | null;
}

export function computeOfferForBands(
  exact: ExactDerived,
  bands: DerivedBands,
  card: RateCard,
  adjustments: readonly QuoteAdjustment[],
): { offer: Offer; rule: Rule | null } {
  const loan = {
    loanAmount: exact.loanAmount,
    tenureMonths: exact.tenureMonths,
    coverOptIn: exact.coverOptIn,
  };
  const input = ruleInputFromBands(bands);
  if (!input.ok) return { offer: ineligibleOffer(loan, input.reasons, card.version), rule: null };
  const rule = resolveRule(card, adjustments, input.input);
  return { offer: computeOfferFromRule(rule, exact, loan), rule };
}

export function computeTraditionalOffer(
  raw: RawProfile,
  statementCsv: string | null | undefined,
  card: RateCard,
  adjustments: readonly QuoteAdjustment[],
  ref: Date = new Date(),
): PipelineResult {
  const analysis = statementCsv ? analyzeStatementCsv(statementCsv, raw.employmentType) : null;
  const exact = deriveExact(raw, analysis, ref);
  const bands = bandsFromExact(exact, 'FINE');
  const { offer, rule } = computeOfferForBands(exact, bands, card, adjustments);
  return { offer, exact, bands, analysis, rule };
}
