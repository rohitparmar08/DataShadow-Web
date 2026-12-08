import {
  analyzeStatement,
  deriveExact,
  parseStatementCsvChunked,
  StatementError,
  type EmploymentType,
  type ExactDerived,
  type RawProfile,
  type StatementAnalysis,
} from '@datashadow/shared';

export type StatementResult =
  | { ok: true; analysis: StatementAnalysis; rows: number; durationMs: number }
  | { ok: false; message: string };

export const computeApi = {
  async analyzeStatement(
    csvText: string,
    employmentType: EmploymentType,
    onProgress?: (fraction: number) => void,
  ): Promise<StatementResult> {
    const start = performance.now();
    try {
      const rows = parseStatementCsvChunked(csvText, onProgress);
      const analysis = analyzeStatement(rows, employmentType);
      return { ok: true, analysis, rows: rows.length, durationMs: performance.now() - start };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof StatementError ? err.message : 'The statement could not be read.',
      };
    }
  },

  async deriveExact(
    raw: RawProfile,
    analysis: StatementAnalysis | null,
  ): Promise<{ exact: ExactDerived; durationMs: number }> {
    const start = performance.now();
    const exact = deriveExact(raw, analysis);
    return { exact, durationMs: performance.now() - start };
  },
};

export type ComputeApi = typeof computeApi;
