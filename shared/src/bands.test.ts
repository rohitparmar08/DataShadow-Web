import { describe, expect, it } from 'vitest';
import { bandMidpoint, fineBandsInside, isCoarseBand, toBand, toCoarseBand } from './bands';

describe('age bands', () => {
  it.each([
    [20, null],
    [21, 'AGE_21_25'],
    [25, 'AGE_21_25'],
    [26, 'AGE_26_30'],
    [30, 'AGE_26_30'],
    [31, 'AGE_31_35'],
    [35, 'AGE_31_35'],
    [36, 'AGE_36_40'],
    [40, 'AGE_36_40'],
    [41, 'AGE_41_45'],
    [45, 'AGE_41_45'],
    [46, 'AGE_46_50'],
    [50, 'AGE_46_50'],
    [51, 'AGE_51_60'],
    [60, 'AGE_51_60'],
    [61, null],
  ])('age %i -> %s', (age, band) => {
    expect(toBand('age', age)).toBe(band);
  });

  it.each([
    [21, 'AGE_21_30'],
    [30, 'AGE_21_30'],
    [31, 'AGE_31_45'],
    [45, 'AGE_31_45'],
    [46, 'AGE_46_60'],
    [60, 'AGE_46_60'],
    [61, null],
  ])('coarse age %i -> %s', (age, band) => {
    expect(toCoarseBand('age', age)).toBe(band);
  });
});

describe('income bands', () => {
  it.each([
    [24_999, null],
    [25_000, 'INC_25K_50K'],
    [49_999, 'INC_25K_50K'],
    [50_000, 'INC_50K_75K'],
    [75_000, 'INC_75K_1L'],
    [99_999, 'INC_75K_1L'],
    [100_000, 'INC_1L_1_5L'],
    [150_000, 'INC_1_5L_2_5L'],
    [249_999, 'INC_1_5L_2_5L'],
    [250_000, 'INC_2_5L_PLUS'],
    [5_000_000, 'INC_2_5L_PLUS'],
  ])('income %i -> %s', (income, band) => {
    expect(toBand('income', income)).toBe(band);
  });

  it.each([
    [25_000, 'INC_25K_75K'],
    [74_999, 'INC_25K_75K'],
    [75_000, 'INC_75K_1_5L'],
    [149_999, 'INC_75K_1_5L'],
    [150_000, 'INC_1_5L_PLUS'],
  ])('coarse income %i -> %s', (income, band) => {
    expect(toCoarseBand('income', income)).toBe(band);
  });
});

describe('EMI ratio bands', () => {
  it.each([
    [0, 'EMI_0_10'],
    [9.99, 'EMI_0_10'],
    [10, 'EMI_10_20'],
    [20, 'EMI_20_30'],
    [30, 'EMI_30_40'],
    [40, 'EMI_40_50'],
    [50, 'EMI_50_PLUS'],
    [120, 'EMI_50_PLUS'],
    [-1, null],
  ])('ratio %f -> %s', (ratio, band) => {
    expect(toBand('emiRatio', ratio)).toBe(band);
  });

  it.each([
    [19.9, 'EMI_0_20'],
    [20, 'EMI_20_40'],
    [40, 'EMI_40_PLUS'],
  ])('coarse ratio %f -> %s', (ratio, band) => {
    expect(toCoarseBand('emiRatio', ratio)).toBe(band);
  });
});

describe('loan amount bands', () => {
  it.each([
    [49_999, null],
    [50_000, 'LOAN_50K_1L'],
    [100_000, 'LOAN_1L_3L'],
    [300_000, 'LOAN_3L_5L'],
    [500_000, 'LOAN_5L_10L'],
    [1_000_000, 'LOAN_10L_25L'],
    [2_500_000, 'LOAN_10L_25L'],
    [2_500_001, null],
  ])('loan %i -> %s', (amount, band) => {
    expect(toBand('loanAmount', amount)).toBe(band);
  });
});

describe('coarse helpers', () => {
  it('lists fine bands inside a coarse band', () => {
    expect(fineBandsInside('AGE_31_45')).toEqual(['AGE_31_35', 'AGE_36_40', 'AGE_41_45']);
    expect(fineBandsInside('INC_1_5L_PLUS')).toEqual(['INC_1_5L_2_5L', 'INC_2_5L_PLUS']);
    expect(fineBandsInside('EMI_40_PLUS')).toEqual(['EMI_40_50', 'EMI_50_PLUS']);
    expect(fineBandsInside('AGE_31_35')).toEqual(['AGE_31_35']);
  });

  it('knows which bands are coarse', () => {
    expect(isCoarseBand('INC_25K_75K')).toBe(true);
    expect(isCoarseBand('INC_25K_50K')).toBe(false);
    expect(isCoarseBand('LOAN_1L_3L')).toBe(false);
  });

  it('has midpoints', () => {
    expect(bandMidpoint('INC_75K_1L')).toBe(87_500);
    expect(bandMidpoint('AGE_31_35')).toBe(33);
  });
});
