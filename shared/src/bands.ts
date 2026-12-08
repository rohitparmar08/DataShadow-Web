export interface BandDef<Id extends string = string> {
  id: Id;
  label: string;
  min: number;
  max: number | null;
  mid: number;
}

function band<Id extends string>(
  id: Id,
  label: string,
  min: number,
  max: number | null,
  mid?: number,
): BandDef<Id> {
  return { id, label, min, max, mid: mid ?? (max === null ? min : (min + max) / 2) };
}

// ranges are [min, max); age bands use whole years so 26 starts the next band
export const AGE_BANDS = [
  band('AGE_21_25', '21–25', 21, 26, 23),
  band('AGE_26_30', '26–30', 26, 31, 28),
  band('AGE_31_35', '31–35', 31, 36, 33),
  band('AGE_36_40', '36–40', 36, 41, 38),
  band('AGE_41_45', '41–45', 41, 46, 43),
  band('AGE_46_50', '46–50', 46, 51, 48),
  band('AGE_51_60', '51–60', 51, 61, 55),
] as const;

export const AGE_BANDS_COARSE = [
  band('AGE_21_30', '21–30', 21, 31, 25),
  band('AGE_31_45', '31–45', 31, 46, 38),
  band('AGE_46_60', '46–60', 46, 61, 53),
] as const;

export const INCOME_BANDS = [
  band('INC_25K_50K', '₹25k–50k', 25_000, 50_000),
  band('INC_50K_75K', '₹50k–75k', 50_000, 75_000),
  band('INC_75K_1L', '₹75k–1L', 75_000, 100_000),
  band('INC_1L_1_5L', '₹1L–1.5L', 100_000, 150_000),
  band('INC_1_5L_2_5L', '₹1.5L–2.5L', 150_000, 250_000),
  band('INC_2_5L_PLUS', '₹2.5L+', 250_000, null, 300_000),
] as const;

export const INCOME_BANDS_COARSE = [
  band('INC_25K_75K', '₹25k–75k', 25_000, 75_000),
  band('INC_75K_1_5L', '₹75k–1.5L', 75_000, 150_000),
  band('INC_1_5L_PLUS', '₹1.5L+', 150_000, null, 200_000),
] as const;

export const EMI_RATIO_BANDS = [
  band('EMI_0_10', '0–10%', 0, 10),
  band('EMI_10_20', '10–20%', 10, 20),
  band('EMI_20_30', '20–30%', 20, 30),
  band('EMI_30_40', '30–40%', 30, 40),
  band('EMI_40_50', '40–50%', 40, 50),
  band('EMI_50_PLUS', '50%+', 50, null, 55),
] as const;

export const EMI_RATIO_BANDS_COARSE = [
  band('EMI_0_20', '0–20%', 0, 20),
  band('EMI_20_40', '20–40%', 20, 40),
  band('EMI_40_PLUS', '40%+', 40, null, 50),
] as const;

export const LOAN_AMOUNT_BANDS = [
  band('LOAN_50K_1L', '₹50k–1L', 50_000, 100_000),
  band('LOAN_1L_3L', '₹1L–3L', 100_000, 300_000),
  band('LOAN_3L_5L', '₹3L–5L', 300_000, 500_000),
  band('LOAN_5L_10L', '₹5L–10L', 500_000, 1_000_000),
  band('LOAN_10L_25L', '₹10L–25L', 1_000_000, 2_500_001, 1_750_000),
] as const;

export type AgeBandFine = (typeof AGE_BANDS)[number]['id'];
export type AgeBandCoarse = (typeof AGE_BANDS_COARSE)[number]['id'];
export type AgeBand = AgeBandFine | AgeBandCoarse;
export type IncomeBandFine = (typeof INCOME_BANDS)[number]['id'];
export type IncomeBandCoarse = (typeof INCOME_BANDS_COARSE)[number]['id'];
export type IncomeBand = IncomeBandFine | IncomeBandCoarse;
export type EmiRatioBandFine = (typeof EMI_RATIO_BANDS)[number]['id'];
export type EmiRatioBandCoarse = (typeof EMI_RATIO_BANDS_COARSE)[number]['id'];
export type EmiRatioBand = EmiRatioBandFine | EmiRatioBandCoarse;
export type LoanAmountBand = (typeof LOAN_AMOUNT_BANDS)[number]['id'];

export type BandKind = 'age' | 'income' | 'emiRatio' | 'loanAmount';
export type Granularity = 'FINE' | 'COARSE';

const FINE: Record<BandKind, readonly BandDef[]> = {
  age: AGE_BANDS,
  income: INCOME_BANDS,
  emiRatio: EMI_RATIO_BANDS,
  loanAmount: LOAN_AMOUNT_BANDS,
};

const COARSE: Record<BandKind, readonly BandDef[]> = {
  age: AGE_BANDS_COARSE,
  income: INCOME_BANDS_COARSE,
  emiRatio: EMI_RATIO_BANDS_COARSE,
  loanAmount: LOAN_AMOUNT_BANDS,
};

export const ALL_BANDS: readonly BandDef[] = [
  ...AGE_BANDS,
  ...AGE_BANDS_COARSE,
  ...INCOME_BANDS,
  ...INCOME_BANDS_COARSE,
  ...EMI_RATIO_BANDS,
  ...EMI_RATIO_BANDS_COARSE,
  ...LOAN_AMOUNT_BANDS,
];

const BAND_BY_ID = new Map<string, BandDef>(ALL_BANDS.map((b) => [b.id, b]));

function find(list: readonly BandDef[], value: number): BandDef | null {
  if (!Number.isFinite(value)) return null;
  return list.find((b) => value >= b.min && (b.max === null || value < b.max)) ?? null;
}

export function bandsOf(kind: BandKind, granularity: Granularity = 'FINE'): readonly BandDef[] {
  return granularity === 'FINE' ? FINE[kind] : COARSE[kind];
}

export function toBand(kind: 'age', value: number): AgeBandFine | null;
export function toBand(kind: 'income', value: number): IncomeBandFine | null;
export function toBand(kind: 'emiRatio', value: number): EmiRatioBandFine | null;
export function toBand(kind: 'loanAmount', value: number): LoanAmountBand | null;
export function toBand(kind: BandKind, value: number): string | null;
export function toBand(kind: BandKind, value: number): string | null {
  return find(FINE[kind], value)?.id ?? null;
}

export function toCoarseBand(kind: 'age', value: number): AgeBandCoarse | null;
export function toCoarseBand(kind: 'income', value: number): IncomeBandCoarse | null;
export function toCoarseBand(kind: 'emiRatio', value: number): EmiRatioBandCoarse | null;
export function toCoarseBand(kind: 'loanAmount', value: number): LoanAmountBand | null;
export function toCoarseBand(kind: BandKind, value: number): string | null;
export function toCoarseBand(kind: BandKind, value: number): string | null {
  return find(COARSE[kind], value)?.id ?? null;
}

export function getBand(id: string): BandDef | null {
  return BAND_BY_ID.get(id) ?? null;
}

export function bandLabel(id: string): string {
  return getBand(id)?.label ?? id;
}

export function bandMidpoint(id: string): number | null {
  return getBand(id)?.mid ?? null;
}

export function isCoarseBand(id: string): boolean {
  return [AGE_BANDS_COARSE, INCOME_BANDS_COARSE, EMI_RATIO_BANDS_COARSE].some((list) =>
    (list as readonly BandDef[]).some((b) => b.id === id),
  );
}

export function fineBandsInside(id: string): string[] {
  const coarse = getBand(id);
  if (!coarse) return [];
  if (!isCoarseBand(id)) return [id];
  const kind = (Object.keys(COARSE) as BandKind[]).find((k) => COARSE[k].some((b) => b.id === id));
  if (!kind) return [];
  return FINE[kind]
    .filter(
      (f) =>
        f.min >= coarse.min && (coarse.max === null || (f.max !== null && f.max <= coarse.max)),
    )
    .map((f) => f.id);
}

export const EMI_AMOUNT_BANDS = [
  band('EMIAMT_0_10K', 'Under ₹10k', 0, 10_000),
  band('EMIAMT_10K_20K', '₹10k–20k', 10_000, 20_000),
  band('EMIAMT_20K_30K', '₹20k–30k', 20_000, 30_000),
  band('EMIAMT_30K_50K', '₹30k–50k', 30_000, 50_000),
  band('EMIAMT_50K_PLUS', '₹50k+', 50_000, null, 60_000),
] as const;

export type EmiAmountBand = (typeof EMI_AMOUNT_BANDS)[number]['id'];

for (const b of EMI_AMOUNT_BANDS) BAND_BY_ID.set(b.id, b);

export function toEmiAmountBand(value: number): EmiAmountBand | null {
  return (find(EMI_AMOUNT_BANDS, value)?.id as EmiAmountBand | undefined) ?? null;
}
