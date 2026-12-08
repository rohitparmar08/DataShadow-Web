import { FIELDS, type FieldClassification, type FieldId } from '@datashadow/shared';
import { describe, expect, it } from 'vitest';
import type { DecisionRecord } from '../../stores/decisions';
import type { RequestRecord } from '../../stores/requestLog';
import { buildReport } from './buildReport';

const allFilled = Object.fromEntries(
  FIELDS.map((f) => [
    f.id,
    { fieldId: f.id, level: f.level, category: f.category, hasValue: true } as unknown,
  ]),
) as Partial<Record<FieldId, FieldClassification>>;

const decision = (placement: DecisionRecord['placement'], bytesSent = 0): DecisionRecord => ({
  id: 1,
  computationId: 'x',
  label: 'x',
  placement,
  reason: 'r',
  transforms: [],
  durationMs: 0,
  bytesSent,
  time: '',
});

const request = (over: Partial<RequestRecord>): RequestRecord => ({
  id: 1,
  time: '',
  method: 'POST',
  path: '/api/ds/quote',
  mode: 'BALANCED',
  status: 200,
  bytesSent: 100,
  bytesReceived: 50,
  body: {},
  findings: [],
  ...over,
});

describe('buildReport', () => {
  it('reports zero raw values and the local fields in Balanced', () => {
    const report = buildReport({
      mode: 'BALANCED',
      classifications: allFilled,
      run: { mode: 'BALANCED', startedAt: '', traditionalBytes: 6000 },
      decisions: [decision('LOCAL'), decision('LOCAL'), decision('REMOTE_TRANSFORMED', 250)],
      requests: [request({}), request({ status: 422, guardTest: true })],
      reference: 'DS-ABCD1234',
    });
    expect(report.summary.rawSensitiveSent).toBe(0);
    expect(report.summary.neverLeftBrowser).toBe(5);
    expect(report.summary.computationsLocal).toBe(2);
    expect(report.summary.computationsRemote).toBe(1);
    expect(report.summary.bytesDataShadow).toBe(250);
    expect(report.principles.find((p) => p.name === 'Data minimisation')).toMatchObject({
      met: true,
    });
    expect(report.principles.find((p) => p.name === 'Data minimisation')?.evidence).toMatch(
      /^0 of \d+ sensitive values sent raw; \d+ bands or tiers, 1 token and 1 hash prefix sent instead\.$/,
    );
    expect(report.fields.find((f) => f.id === 'aadhaar')?.sentAs).toBe('Nothing');
  });

  it('marks minimisation as not met in Traditional', () => {
    const report = buildReport({
      mode: 'TRADITIONAL',
      classifications: allFilled,
      run: null,
      decisions: [],
      requests: [
        request({
          path: '/api/traditional/precheck',
          mode: 'TRADITIONAL',
          body: { profile: { fullName: 'A', pan: 'B', monthlyIncome: 1 }, statementCsv: 'x' },
        }),
      ],
      reference: null,
    });
    expect(report.summary.rawSensitiveSent).toBe(4);
    expect(report.summary.neverLeftBrowser).toBe(0);
    expect(report.principles.find((p) => p.name === 'Data minimisation')?.met).toBe(false);
    expect(report.fields.every((f) => f.sentAs === 'Raw value')).toBe(true);
  });
});
