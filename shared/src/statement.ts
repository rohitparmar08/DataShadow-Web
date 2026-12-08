import Papa from 'papaparse';
import type { EmploymentType } from './fields';

export const MAX_STATEMENT_BYTES = 1024 * 1024;
export const STATEMENT_COLUMNS = ['date', 'description', 'debit', 'credit', 'balance'] as const;

export interface StatementRow {
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export type RepaymentFlag = 'clean' | 'minor' | 'major';
export const REPAYMENT_FLAGS: readonly RepaymentFlag[] = ['clean', 'minor', 'major'];

export interface RecurringEmi {
  label: string;
  amount: number;
  months: number;
}

export interface StatementAnalysis {
  rowCount: number;
  monthsCovered: number;
  firstMonth: string | null;
  lastMonth: string | null;
  verifiedMonthlyIncome: number;
  incomeVariability: number;
  recurringEmis: RecurringEmi[];
  existingEmi: number;
  bounceCount: number;
  repaymentFlag: RepaymentFlag;
}

export type StatementErrorCode = 'TOO_LARGE' | 'MISSING_COLUMNS' | 'BAD_ROW' | 'EMPTY';

export class StatementError extends Error {
  constructor(
    public readonly code: StatementErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'StatementError';
  }
}

const SALARY = /SALARY|SAL CR|PAYROLL/i;
const SELF_TRANSFER = /SELF|OWN A\/C/i;
const REFUND = /REFUND|REVERSAL/i;
const BOUNCE = /RETURN|BOUNCE|INSUFFICIENT/i;
// word boundaries keep words like PREMIUM from matching EMI
const EMI_DEBIT = /\bEMI\b|ACH D|NACH|\bLOAN\b/i;

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function toAmount(value: unknown): number | null {
  if (value === undefined || value === null) return 0;
  const text = String(value).replace(/[,₹\s]/g, '');
  if (text === '') return 0;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

function checkSize(text: string): void {
  if (byteLength(text) > MAX_STATEMENT_BYTES) {
    throw new StatementError('TOO_LARGE', 'The statement is larger than 1 MB.');
  }
}

function checkHeaders(headers: string[]): void {
  const missing = STATEMENT_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length > 0) {
    throw new StatementError(
      'MISSING_COLUMNS',
      `The statement is missing columns: ${missing.join(', ')}.`,
    );
  }
}

function toRow(record: Record<string, string>, index: number): StatementRow {
  const date = (record.date ?? '').trim();
  const debit = toAmount(record.debit);
  const credit = toAmount(record.credit);
  const balance = toAmount(record.balance);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || debit === null || credit === null || balance === null) {
    throw new StatementError('BAD_ROW', `Row ${index + 2} could not be read.`);
  }
  return { date, description: (record.description ?? '').trim(), debit, credit, balance };
}

const PARSE_CONFIG = {
  header: true,
  skipEmptyLines: true,
  transformHeader: (h: string) => h.trim().toLowerCase(),
} as const;

export function parseStatementCsv(text: string): StatementRow[] {
  checkSize(text);
  const parsed = Papa.parse<Record<string, string>>(text.trim(), PARSE_CONFIG);
  checkHeaders(parsed.meta.fields ?? []);
  const rows = parsed.data.map(toRow);
  if (rows.length === 0) throw new StatementError('EMPTY', 'The statement has no rows.');
  return rows;
}

function sliceAtLineBreaks(body: string, size: number): string[] {
  const slices: string[] = [];
  let start = 0;
  let quoted = false;
  let lastBreak = -1;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '"') quoted = !quoted;
    else if (ch === '\n' && !quoted) {
      lastBreak = i;
      if (i - start >= size) {
        slices.push(body.slice(start, i));
        start = i + 1;
      }
    }
  }
  if (start < body.length) slices.push(body.slice(start));
  return lastBreak === -1 ? [body] : slices;
}

// parses in slices so a long statement can report progress; gives the same rows as parseStatementCsv
export function parseStatementCsvChunked(
  text: string,
  onProgress?: (fraction: number) => void,
  chunkSize = 32 * 1024,
): StatementRow[] {
  checkSize(text);
  const body = text.trim();
  const firstBreak = body.indexOf('\n');
  const header = firstBreak === -1 ? body : body.slice(0, firstBreak);
  checkHeaders(Papa.parse<string[]>(header).data[0]?.map((h) => h.trim().toLowerCase()) ?? []);
  const rest = firstBreak === -1 ? '' : body.slice(firstBreak + 1);
  const rows: StatementRow[] = [];
  let done = 0;
  for (const slice of sliceAtLineBreaks(rest, chunkSize)) {
    const parsed = Papa.parse<Record<string, string>>(`${header}\n${slice}`, PARSE_CONFIG);
    for (const record of parsed.data) rows.push(toRow(record, rows.length));
    done += slice.length + 1;
    onProgress?.(Math.min(1, done / Math.max(1, rest.length)));
  }
  if (rows.length === 0) throw new StatementError('EMPTY', 'The statement has no rows.');
  onProgress?.(1);
  return rows;
}

const monthOf = (date: string) => date.slice(0, 7);

export function repaymentFlagFor(bounces: number): RepaymentFlag {
  if (bounces === 0) return 'clean';
  if (bounces <= 2) return 'minor';
  return 'major';
}

function isIncome(row: StatementRow, employmentType: EmploymentType): boolean {
  if (row.credit <= 0) return false;
  if (BOUNCE.test(row.description)) return false;
  if (employmentType === 'SALARIED') return SALARY.test(row.description);
  return !SELF_TRANSFER.test(row.description) && !REFUND.test(row.description);
}

function findRecurringEmis(rows: StatementRow[]): RecurringEmi[] {
  const clusters: { label: string; latest: number; latestDate: string; months: Set<string> }[] = [];
  const candidates = rows
    .filter((r) => r.debit > 0 && EMI_DEBIT.test(r.description) && !BOUNCE.test(r.description))
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const row of candidates) {
    const match = clusters.find((c) => Math.abs(row.debit - c.latest) <= c.latest * 0.05);
    if (match) {
      match.latest = row.debit;
      match.latestDate = row.date;
      match.label = row.description;
      match.months.add(monthOf(row.date));
    } else {
      clusters.push({
        label: row.description,
        latest: row.debit,
        latestDate: row.date,
        months: new Set([monthOf(row.date)]),
      });
    }
  }
  return clusters
    .filter((c) => c.months.size >= 2)
    .map((c) => ({ label: c.label, amount: Math.round(c.latest), months: c.months.size }));
}

export function analyzeStatement(
  rows: StatementRow[],
  employmentType: EmploymentType,
): StatementAnalysis {
  const months = [...new Set(rows.map((r) => monthOf(r.date)))].sort();
  const incomeByMonth = new Map<string, number>(months.map((m) => [m, 0]));
  for (const row of rows) {
    if (isIncome(row, employmentType)) {
      const m = monthOf(row.date);
      incomeByMonth.set(m, (incomeByMonth.get(m) ?? 0) + row.credit);
    }
  }
  const lastThree = months.slice(-3).map((m) => incomeByMonth.get(m) ?? 0);
  const verified = lastThree.length ? lastThree.reduce((s, v) => s + v, 0) / lastThree.length : 0;

  const monthly = months.map((m) => incomeByMonth.get(m) ?? 0);
  const mean = monthly.length ? monthly.reduce((s, v) => s + v, 0) / monthly.length : 0;
  const variance = monthly.length
    ? monthly.reduce((s, v) => s + (v - mean) ** 2, 0) / monthly.length
    : 0;
  const variability = mean > 0 ? Math.sqrt(variance) / mean : 0;

  const recurringEmis = findRecurringEmis(rows);
  const bounceCount = rows.filter((r) => BOUNCE.test(r.description)).length;

  return {
    rowCount: rows.length,
    monthsCovered: months.length,
    firstMonth: months[0] ?? null,
    lastMonth: months[months.length - 1] ?? null,
    verifiedMonthlyIncome: Math.round(verified),
    incomeVariability: Math.round(variability * 1000) / 1000,
    recurringEmis,
    existingEmi: recurringEmis.reduce((s, e) => s + e.amount, 0),
    bounceCount,
    repaymentFlag: repaymentFlagFor(bounceCount),
  };
}

export function analyzeStatementCsv(
  text: string,
  employmentType: EmploymentType,
): StatementAnalysis {
  return analyzeStatement(parseStatementCsv(text), employmentType);
}
