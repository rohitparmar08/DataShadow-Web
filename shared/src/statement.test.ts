import { describe, expect, it } from 'vitest';
import { PERSONA_BY_ID } from './personas';
import { analyzeStatementCsv, parseStatementCsv, StatementError } from './statement';

describe('statement analysis', () => {
  it('verifies Priya', () => {
    const a = analyzeStatementCsv(PERSONA_BY_ID.priya.statementCsv, 'SALARIED');
    expect(a.monthsCovered).toBe(6);
    expect(Math.abs(a.verifiedMonthlyIncome - 92_000) / 92_000).toBeLessThan(0.02);
    expect(a.recurringEmis).toHaveLength(1);
    expect(a.recurringEmis[0]!.amount).toBe(11_500);
    expect(a.existingEmi).toBe(11_500);
    expect(a.bounceCount).toBe(0);
    expect(a.repaymentFlag).toBe('clean');
  });

  it('finds Arjun’s bounce and both EMIs', () => {
    const a = analyzeStatementCsv(PERSONA_BY_ID.arjun.statementCsv, 'SELF_EMPLOYED');
    expect(a.bounceCount).toBe(1);
    expect(a.repaymentFlag).toBe('minor');
    expect(a.recurringEmis).toHaveLength(2);
    expect(a.existingEmi).toBe(38_000);
    expect(Math.abs(a.verifiedMonthlyIncome - 135_000) / 135_000).toBeLessThan(0.02);
    expect(a.incomeVariability).toBeGreaterThan(0.05);
  });

  it('finds no EMIs for Kavya', () => {
    const a = analyzeStatementCsv(PERSONA_BY_ID.kavya.statementCsv, 'SALARIED');
    expect(a.recurringEmis).toHaveLength(0);
    expect(a.existingEmi).toBe(0);
    expect(a.verifiedMonthlyIncome).toBe(45_000);
  });

  it('rejects missing columns', () => {
    expect(() => parseStatementCsv('date,description,debit\n2026-01-01,x,1')).toThrow(
      StatementError,
    );
  });

  it('rejects files over 1 MB', () => {
    const big = 'date,description,debit,credit,balance\n' + 'x'.repeat(1024 * 1024);
    expect(() => parseStatementCsv(big)).toThrow(/1 MB/);
  });

  it('rejects unreadable rows', () => {
    expect(() =>
      parseStatementCsv('date,description,debit,credit,balance\n01/02/2026,x,1,,2'),
    ).toThrow(StatementError);
  });

  it('ignores one-off loan debits', () => {
    const csv = [
      'date,description,debit,credit,balance',
      '2026-01-01,SALARY,,50000,50000',
      '2026-01-05,LOAN PROCESSING CHARGE,999,,49001',
      '2026-02-01,SALARY,,50000,99001',
    ].join('\n');
    expect(analyzeStatementCsv(csv, 'SALARIED').recurringEmis).toHaveLength(0);
  });
});

describe('chunked parsing', () => {
  it('matches the one-shot parser and reports progress', async () => {
    const { parseStatementCsv, parseStatementCsvChunked } = await import('./statement');
    const csv = PERSONA_BY_ID.arjun.statementCsv;
    const progress: number[] = [];
    const rows = parseStatementCsvChunked(csv, (f) => progress.push(f), 512);
    expect(rows).toEqual(parseStatementCsv(csv));
    expect(progress.length).toBeGreaterThan(3);
    expect(progress.at(-1)).toBe(1);
  });
});
