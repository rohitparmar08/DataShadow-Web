import { scanText } from '@datashadow/shared';
import { ArrowLeft, FlaskConical, Inbox, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { runGuardTest } from '../features/precheck/guardTest';
import { countRawSensitive, rawCountFor, rawSensitiveValuesIn } from '../lib/rawCount';
import { useOutbox } from '../outbox/outbox';
import { useDecisions } from '../stores/decisions';
import { useModeStore } from '../stores/mode';
import { usePanel } from '../stores/panel';
import { useRequestLog, type RequestRecord } from '../stores/requestLog';
import { Badge, Button, EmptyState, cx } from './ui';

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function statusTone(r: RequestRecord) {
  if (r.blocked) return 'danger' as const;
  if (r.error) return 'warning' as const;
  if (r.status === null) return 'neutral' as const;
  return r.status < 400 ? ('success' as const) : ('danger' as const);
}

function statusText(r: RequestRecord) {
  if (r.blocked) return 'blocked here';
  if (r.error) return r.error;
  return r.status === null ? 'pending' : String(r.status);
}

function JsonWithPii({ value }: { value: unknown }) {
  const text = value === null ? '(no body)' : JSON.stringify(value, null, 2);
  const spans = scanText(text);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  spans.forEach((s, i) => {
    parts.push(text.slice(cursor, s.start));
    parts.push(
      <mark key={i} className="rounded-sm bg-danger/80 px-0.5 text-white" title={s.type}>
        {text.slice(s.start, s.end)}
      </mark>,
    );
    cursor = s.end;
  });
  parts.push(text.slice(cursor));
  return (
    <pre className="max-h-[45vh] overflow-auto rounded-[8px] bg-slate-900 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100">
      {parts}
    </pre>
  );
}

function Detail({ entry, onBack }: { entry: RequestRecord; onBack: () => void }) {
  const raw = entry.path.startsWith('/api/traditional/')
    ? rawSensitiveValuesIn(entry.body)
    : entry.findings.map((f) => `${f.type} at ${f.path}`);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden />
          All requests
        </Button>
      </div>
      <div className="space-y-3 overflow-auto px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-mono font-medium">{entry.method}</span>
          <span className="font-mono break-all text-slate-700">{entry.path}</span>
          <Badge tone={statusTone(entry)}>{statusText(entry)}</Badge>
          {entry.guardTest && <Badge tone="info">Guard test</Badge>}
        </div>
        <dl className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-slate-500">Sent</dt>
            <dd className="font-medium tabular-nums">{formatBytes(entry.bytesSent)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Received</dt>
            <dd className="font-medium tabular-nums">{formatBytes(entry.bytesReceived)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Mode</dt>
            <dd className="font-medium">{entry.mode.toLowerCase()}</dd>
          </div>
        </dl>
        {raw.length > 0 && (
          <div className="flex items-start gap-2 rounded-[8px] bg-danger-soft px-3 py-2 text-sm text-danger">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              {entry.blocked
                ? 'Stopped in the browser, nothing was sent: '
                : entry.guardTest
                  ? 'Sent on purpose to test the server guard: '
                  : `${raw.length} raw sensitive value${raw.length === 1 ? '' : 's'} in this request: `}
              {raw.join(', ')}
            </p>
          </div>
        )}
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Request body</p>
          <JsonWithPii value={entry.body} />
        </div>
        {entry.responseBody !== undefined && (
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">Server response</p>
            <pre className="overflow-auto rounded-[8px] bg-slate-100 p-3 font-mono text-xs leading-relaxed text-slate-800">
              {JSON.stringify(entry.responseBody, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

function Counters() {
  const entries = useRequestLog((s) => s.entries);
  const run = useDecisions((s) => s.run);
  const runEntries = run
    ? entries.filter((e) => e.time >= run.startedAt && e.mode === run.mode && !e.guardTest)
    : [];
  const sent = runEntries.reduce((n, e) => n + e.bytesSent, 0);
  const mode = useModeStore((s) => s.mode);
  const raw = countRawSensitive(entries, mode);
  return (
    <div className="grid grid-cols-2 gap-3 border-b border-slate-200 px-4 py-3 text-sm">
      <div>
        <p className="text-slate-500">Raw sensitive values sent</p>
        <p className={cx('font-semibold tabular-nums', raw > 0 ? 'text-danger' : 'text-success')}>
          {raw}
        </p>
      </div>
      <div>
        <p className="text-slate-500">Bytes sent, last run</p>
        {run && run.mode !== 'TRADITIONAL' ? (
          <p className="font-semibold tabular-nums">
            {formatBytes(sent)}{' '}
            <span className="font-normal text-slate-500">
              vs {formatBytes(run.traditionalBytes)} in Traditional
            </span>
          </p>
        ) : (
          <p className="text-slate-400">Run a DataShadow pre-check</p>
        )}
      </div>
    </div>
  );
}

function GuardTestButton() {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    await runGuardTest();
    setBusy(false);
  };
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <ShieldCheck className="size-3.5" aria-hidden />
        Requests with personal data are stopped before they leave.
      </p>
      <Button variant="secondary" size="sm" onClick={() => void run()} disabled={busy}>
        <FlaskConical className="size-4" aria-hidden />
        Test server guard
      </Button>
    </div>
  );
}

const KIND_LABEL = {
  quote: 'Binding quote',
  blocklist: 'PAN lookup',
  submit: 'Send to lender',
  signals: 'Insight signals',
} as const;

function QueuedList() {
  const items = useOutbox((s) => s.items);
  const [open, setOpen] = useState<number | null>(null);
  if (items.length === 0) return null;
  return (
    <div className="border-b border-slate-200">
      <p className="px-4 pt-3 text-sm font-medium text-slate-700">
        Queued until the connection is back
      </p>
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              aria-expanded={open === item.id}
              onClick={() => setOpen(open === item.id ? null : (item.id ?? null))}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50 focus-visible:bg-slate-50"
            >
              <span className="w-12 font-mono text-xs font-medium text-slate-600">POST</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-xs text-slate-800">
                  {item.endpoint}
                </span>
                <span className="text-xs text-slate-500">
                  {KIND_LABEL[item.kind]} · {formatBytes(bytesOf(item.payload))}
                  {item.attempts > 0 ? ` · ${item.attempts} tries` : ''}
                </span>
              </span>
              <Badge tone="warning">Queued</Badge>
            </button>
            {open === item.id && (
              <div className="px-4 pb-3">
                <JsonWithPii value={item.payload} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const encoder = new TextEncoder();
const bytesOf = (v: unknown) => encoder.encode(JSON.stringify(v)).length;

export function PayloadsTab() {
  const entries = useRequestLog((s) => s.entries);
  const queued = useOutbox((s) => s.items.length);
  const selected = usePanel((s) => s.selectedRequestId);
  const select = usePanel((s) => s.selectRequest);
  const entry = entries.find((e) => e.id === selected);
  if (entry) return <Detail entry={entry} onBack={() => select(null)} />;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Counters />
      <GuardTestButton />
      <QueuedList />
      {entries.length === 0 && queued === 0 ? (
        <EmptyState icon={Inbox} title="Nothing has left the browser yet">
          Every request the app makes shows up here with its exact body.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-auto">
          {entries.map((e) => {
            const raw = rawCountFor(e);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => select(e.id)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50 focus-visible:bg-slate-50"
                >
                  <span className="w-12 font-mono text-xs font-medium text-slate-600">
                    {e.method}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs text-slate-800">
                      {e.path}
                    </span>
                    <span className="text-xs text-slate-500">
                      {e.mode.toLowerCase()} · {new Date(e.time).toLocaleTimeString('en-IN')} ·{' '}
                      {formatBytes(e.bytesSent)} sent
                    </span>
                  </span>
                  {e.guardTest && <Badge tone="info">test</Badge>}
                  {raw > 0 && <Badge tone="danger">{raw} raw</Badge>}
                  <Badge tone={statusTone(e)} className="font-mono">
                    {statusText(e)}
                  </Badge>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
