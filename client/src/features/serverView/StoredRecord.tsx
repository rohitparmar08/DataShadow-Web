import {
  bandLabel,
  EMPLOYMENT_LABELS,
  FIELDS,
  PURPOSE_LABELS,
  STATES,
  ZONES,
  type EmploymentType,
  type FieldDef,
  type PrivateMode,
  type Purpose,
  type StateCode,
  type Zone,
} from '@datashadow/shared';
import { Check, ShieldCheck } from 'lucide-react';
import { formatBytes } from '../../components/PayloadsTab';
import { Card, CategoryBadge, cx } from '../../components/ui';
import type { ReceiptDto } from '../../lib/api';
import type { ApplicationRecordDto } from '../../lib/types';

type Row = { label: string; value: string; mono?: boolean };

function regionText(code: string | null): string {
  if (!code) return 'Not sent';
  if (code in STATES) return `${STATES[code as StateCode]} (${code})`;
  if (code in ZONES) return `${ZONES[code as Zone]} zone`;
  return code;
}

function offerRows(summary: unknown): Row[] {
  const s = summary as {
    annualRatePct?: number;
    eligibleAmountBand?: string | null;
    emiBand?: string | null;
  } | null;
  if (!s) return [];
  return [
    {
      label: 'Offer rate',
      value: s.annualRatePct != null ? `${s.annualRatePct.toFixed(2)}%` : '—',
    },
    {
      label: 'Offer amount',
      value: s.eligibleAmountBand ? bandLabel(s.eligibleAmountBand) : 'Not eligible',
    },
    { label: 'Offer EMI', value: s.emiBand ? bandLabel(s.emiBand) : '—' },
  ];
}

export function storedRows(a: ApplicationRecordDto): Row[] {
  return [
    { label: 'Reference', value: a.publicId, mono: true },
    { label: 'Mode', value: a.mode === 'STRICT' ? 'Strict' : 'Balanced' },
    { label: 'Age', value: bandLabel(a.ageBand) },
    { label: 'Income', value: bandLabel(a.incomeBand) },
    { label: 'EMI to income', value: bandLabel(a.emiRatioBand) },
    { label: 'Region', value: regionText(a.regionCode) },
    {
      label: 'Employment',
      value: EMPLOYMENT_LABELS[a.employmentType as EmploymentType] ?? a.employmentType,
    },
    { label: 'Loan amount', value: bandLabel(a.loanAmountBand) },
    { label: 'Tenure', value: `${a.tenureMonths} months` },
    { label: 'Purpose', value: PURPOSE_LABELS[a.purpose as Purpose] ?? a.purpose },
    { label: 'Cover', value: a.coverOptIn ? 'Yes' : 'No' },
    { label: 'Cover risk tier', value: a.riskTier ? `Tier ${a.riskTier}` : '—' },
    { label: 'Repayment record', value: a.repaymentFlag },
    { label: 'PAN token', value: a.panToken, mono: true },
    { label: 'Blocklist check', value: a.blocklistStatus === 'REVIEW' ? 'Needs review' : 'Clear' },
    { label: 'Notes', value: a.notesRedacted ?? 'Not sent' },
    ...offerRows(a.offerSummary),
  ];
}

export function StoredTable({ application }: { application: ApplicationRecordDto }) {
  return (
    <Card className="overflow-hidden">
      <h2 className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">
        What the server stored
      </h2>
      <dl className="divide-y divide-slate-100 text-sm">
        {storedRows(application).map((r) => (
          <div key={r.label} className="grid grid-cols-[10rem_1fr] gap-3 px-4 py-2">
            <dt className="text-slate-600">{r.label}</dt>
            <dd className={cx('break-words text-slate-900', r.mono && 'font-mono text-[13px]')}>
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function ReceiptsList({ receipts }: { receipts: ReceiptDto[] }) {
  return (
    <Card className="p-4">
      <h2 className="font-semibold text-slate-900">Requests the server received</h2>
      <p className="mt-1 text-sm text-slate-600">
        Every accepted request linked to this reference, exactly as it arrived.
      </p>
      {receipts.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No receipts stored for this reference.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {receipts.map((r, i) => (
            <li key={`${r.createdAt}-${i}`} className="rounded-[8px] border border-slate-200">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                  <span className="font-mono text-[13px] text-slate-900">POST {r.endpoint}</span>
                  <span className="text-slate-500">
                    {new Date(r.createdAt).toLocaleString('en-IN')}
                  </span>
                  <span className="ml-auto text-slate-600 tabular-nums">
                    {formatBytes(r.bytes)}
                  </span>
                </summary>
                <pre className="max-h-72 overflow-auto border-t border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                  {JSON.stringify(r.payload, null, 2)}
                </pre>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const isSensitive = (f: FieldDef) => f.level === 'HIGH' || f.level === 'MEDIUM';

export function NeverReceived({ mode }: { mode: PrivateMode }) {
  const fields = FIELDS.filter((f) => isSensitive(f) && f.handling[mode].kind !== 'SENT');
  return (
    <Card className="p-4">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900">
        <ShieldCheck className="size-5 text-success" aria-hidden />
        What the server never received
      </h2>
      <ul className="mt-3 divide-y divide-slate-100 text-sm">
        {fields.map((f) => {
          const h = f.handling[mode];
          const never = h.kind === 'STAYS_LOCAL' || h.kind === 'NOT_SENT';
          return (
            <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <Check className="size-4 shrink-0 text-success" aria-hidden />
              <span className="font-medium text-slate-900">{f.label}</span>
              <CategoryBadge category={f.category} />
              <span className="basis-full pl-7 text-slate-600 sm:basis-auto sm:pl-0">
                {never
                  ? 'Never received.'
                  : `Only: ${h.note.charAt(0).toLowerCase()}${h.note.slice(1)}.`}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
