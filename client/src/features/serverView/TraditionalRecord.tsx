import {
  bandLabel,
  FIELDS,
  formatInr,
  toBand,
  type FieldId,
  type OfferSummary,
} from '@datashadow/shared';
import { AlertTriangle, Check } from 'lucide-react';
import { Card, cx } from '../../components/ui';
import type { TraditionalRecordDto } from '../../lib/api';

const FIELD_BY_ID = new Map(FIELDS.map((f) => [f.id as string, f]));

function isRawSensitive(key: string): boolean {
  if (key === 'statementCsv' || key === 'health') return true;
  const f = FIELD_BY_ID.get(key as FieldId);
  return !!f && (f.level === 'HIGH' || f.level === 'MEDIUM');
}

function display(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (key === 'statementCsv' && typeof value === 'string') {
    const rows = value.trim().split(/\r?\n/).length - 1;
    return `Full CSV, ${rows} transactions`;
  }
  if (
    (key === 'monthlyIncome' || key === 'existingEmi' || key === 'loanAmount') &&
    typeof value === 'number'
  ) {
    return formatInr(value);
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function TraditionalTable({ record }: { record: TraditionalRecordDto }) {
  const order = (k: string) => {
    const i = FIELDS.findIndex((f) => f.id === k);
    return i === -1 ? (k === 'health' ? 18 : FIELDS.length) : i;
  };
  const entries = Object.entries(record.rawProfile).sort(([a], [b]) => order(a) - order(b));
  const rawCount = entries.filter(([k, v]) => isRawSensitive(k) && v != null && v !== '').length;
  return (
    <Card className="overflow-hidden border-danger/40">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-slate-900">Traditional baseline stored</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-danger">
          <AlertTriangle className="size-4" aria-hidden />
          {rawCount} raw sensitive values on the server
        </p>
      </div>
      <dl className="divide-y divide-slate-100 text-sm">
        <div className="grid grid-cols-[10rem_1fr] gap-3 px-4 py-2">
          <dt className="text-slate-600">Reference</dt>
          <dd className="font-mono text-[13px]">{record.publicId}</dd>
        </div>
        {entries.map(([k, v]) => {
          const raw = isRawSensitive(k) && v != null && v !== '';
          return (
            <div
              key={k}
              className={cx('grid grid-cols-[10rem_1fr] gap-3 px-4 py-2', raw && 'bg-danger-soft')}
            >
              <dt className={raw ? 'font-medium text-danger' : 'text-slate-600'}>
                {FIELD_BY_ID.get(k as FieldId)?.label ??
                  (k === 'statementCsv' ? 'Bank statement' : k === 'health' ? 'Health answers' : k)}
              </dt>
              <dd className={cx('break-words', raw ? 'text-danger' : 'text-slate-900')}>
                {display(k, v)}
                {raw && <span className="sr-only"> (raw sensitive value)</span>}
              </dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

export function ComparisonRow({
  mode,
  summary,
  record,
}: {
  mode: string;
  summary: OfferSummary | null;
  record: TraditionalRecordDto;
}) {
  const offer = record.result.offer;
  if (!summary) return null;
  const trBand = offer.eligible ? toBand('loanAmount', offer.eligibleAmount) : null;
  const rateDiff = Math.round((summary.annualRatePct - offer.annualRatePct) * 100) / 100;
  const same = rateDiff === 0 && trBand === summary.eligibleAmountBand;
  return (
    <Card
      className={cx('flex items-start gap-3 p-4', same ? 'border-success/40' : 'border-warning/40')}
    >
      {same ? (
        <Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
      ) : (
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
      )}
      <div className="text-sm" aria-live="polite">
        <p className="font-semibold text-slate-900">
          {same ? 'Same offer from both records' : 'The offers differ'}
        </p>
        <p className="mt-1 text-slate-600 tabular-nums">
          Traditional: {offer.annualRatePct.toFixed(2)}%
          {offer.eligible ? `, ${formatInr(offer.eligibleAmount)}` : ', not eligible'} · DataShadow
          ({mode === 'STRICT' ? 'Strict' : 'Balanced'}): {summary.annualRatePct.toFixed(2)}%
          {summary.eligibleAmountBand ? `, ${bandLabel(summary.eligibleAmountBand)}` : ''}
        </p>
        {!same && (
          <p className="mt-1 text-slate-600">
            {rateDiff !== 0 &&
              `Rate is ${Math.abs(rateDiff).toFixed(2)} percentage points ${rateDiff > 0 ? 'higher' : 'lower'}${
                mode === 'STRICT'
                  ? ' because Strict uses the most conservative rule in each wide band'
                  : ''
              }. `}
            {trBand !== summary.eligibleAmountBand &&
              'The eligible amount falls in a different band.'}
          </p>
        )}
      </div>
    </Card>
  );
}
