import { describe, expect, it } from 'vitest';
import {
  coverPremium,
  emi,
  formatInr,
  maxLoan,
  parseIndianNumber,
  principalForEmi,
  processingFee,
  totalPayable,
} from './finance';

describe('finance', () => {
  it('computes EMI like the textbook example', () => {
    // 1,00,000 at 12% for 12 months: r = 0.01, EMI = 8,884.88
    expect(emi(100_000, 12, 12)).toBeCloseTo(8884.88, 2);
  });

  it('inverts EMI back to principal', () => {
    expect(principalForEmi(emi(500_000, 11.65, 36), 11.65, 36)).toBeCloseTo(500_000, 4);
  });

  it('handles zero rate and zero amounts', () => {
    expect(emi(120_000, 0, 12)).toBe(10_000);
    expect(emi(0, 12, 12)).toBe(0);
  });

  it('takes the lower of multiplier and FOIR limits', () => {
    const byMultiplier = maxLoan({
      monthlyIncome: 50_000,
      existingEmi: 0,
      incomeMultiplier: 2,
      maxFoir: 0.5,
      annualRatePct: 12,
      tenureMonths: 36,
    });
    expect(byMultiplier).toBe(100_000);
    const byFoir = maxLoan({
      monthlyIncome: 50_000,
      existingEmi: 20_000,
      incomeMultiplier: 20,
      maxFoir: 0.5,
      annualRatePct: 12,
      tenureMonths: 12,
    });
    expect(byFoir).toBe(Math.floor(principalForEmi(5_000, 12, 12) / 1000) * 1000);
  });

  it('caps at 25 lakh and never goes negative', () => {
    const big = {
      existingEmi: 0,
      incomeMultiplier: 20,
      maxFoir: 0.5,
      annualRatePct: 10.5,
      tenureMonths: 60,
    };
    expect(maxLoan({ ...big, monthlyIncome: 1_000_000 })).toBe(2_500_000);
    expect(maxLoan({ ...big, monthlyIncome: 30_000, existingEmi: 40_000 })).toBe(0);
  });

  it('computes fee, premium and total', () => {
    expect(processingFee(500_000, 1.5)).toBe(7_500);
    expect(coverPremium(500_000, 350, 36)).toBe(5_250);
    expect(totalPayable(1000.4, 12, 100, 50)).toBe(12_155);
  });

  it('formats rupees with Indian grouping', () => {
    expect(formatInr(500000)).toBe('₹5,00,000');
    expect(formatInr(12345678)).toBe('₹1,23,45,678');
    expect(formatInr(999.6)).toBe('₹1,000');
  });

  it('parses grouped numbers', () => {
    expect(parseIndianNumber('₹5,00,000')).toBe(500000);
    expect(parseIndianNumber('')).toBeNull();
    expect(parseIndianNumber('abc')).toBeNull();
  });
});
