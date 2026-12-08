export const MAX_LOAN = 2_500_000;
export const MIN_LOAN = 50_000;

export function monthlyRate(annualRatePct: number): number {
  return annualRatePct / 12 / 100;
}

export function emi(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = monthlyRate(annualRatePct);
  if (r === 0) return principal / months;
  const growth = (1 + r) ** months;
  return (principal * r * growth) / (growth - 1);
}

export function principalForEmi(monthlyEmi: number, annualRatePct: number, months: number): number {
  if (monthlyEmi <= 0 || months <= 0) return 0;
  const r = monthlyRate(annualRatePct);
  if (r === 0) return monthlyEmi * months;
  const growth = (1 + r) ** months;
  return (monthlyEmi * (growth - 1)) / (r * growth);
}

export interface MaxLoanInput {
  monthlyIncome: number;
  existingEmi: number;
  incomeMultiplier: number;
  maxFoir: number;
  annualRatePct: number;
  tenureMonths: number;
}

export function maxLoan(input: MaxLoanInput): number {
  const byMultiplier = input.incomeMultiplier * input.monthlyIncome;
  const emiRoom = input.maxFoir * input.monthlyIncome - input.existingEmi;
  const byFoir = principalForEmi(emiRoom, input.annualRatePct, input.tenureMonths);
  const amount = Math.min(byMultiplier, byFoir, MAX_LOAN);
  // offers are quoted in whole thousands so tiny rate changes don't produce odd-looking amounts
  return Math.max(0, Math.floor(amount / 1000) * 1000);
}

export function processingFee(amount: number, feePct: number): number {
  return Math.round((amount * feePct) / 100);
}

export function coverPremium(
  loanAmount: number,
  ratePerLakhPerYear: number,
  tenureMonths: number,
): number {
  return Math.round((loanAmount / 100_000) * ratePerLakhPerYear * (tenureMonths / 12));
}

export function totalPayable(
  monthlyEmi: number,
  tenureMonths: number,
  fee: number,
  premium: number,
): number {
  return Math.round(monthlyEmi * tenureMonths + fee + premium);
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const groupFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatInr(amount: number): string {
  return inrFormatter.format(Math.round(amount));
}

export function formatIndianNumber(amount: number): string {
  return groupFormatter.format(Math.round(amount));
}

export function parseIndianNumber(text: string): number | null {
  const cleaned = text.replace(/[₹,\s]/g, '');
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}
