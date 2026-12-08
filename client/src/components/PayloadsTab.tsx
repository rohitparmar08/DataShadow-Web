import { ArrowLeft, Inbox, TriangleAlert } from 'lucide-react';
import { rawSensitiveValuesIn } from '../lib/rawCount';
import { usePanel } from '../stores/panel';
import { useRequestLog, type RequestRecord } from '../stores/requestLog';
import { Badge, Button, EmptyState, cx } from './ui';

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function statusTone(r: RequestRecord) {
  if (r.error) return 'warning' as const;
  if (r.status === null) return 'neutral' as const;
  return r.status < 400 ? ('success' as const) : ('danger' as const);
}

function statusText(r: RequestRecord) {
  if (r.error) return r.error;
  return r.status === null ? 'pending' : String(r.status);
}

function Detail({ entry, onBack }: { entry: RequestRecord; onBack: () => void }) {
  const raw = rawSensitiveValuesIn(entry.body);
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
              {raw.length} raw sensitive value{raw.length === 1 ? '' : 's'} in this request:{' '}
              {raw.join(', ')}
            </p>
          </div>
        )}
        <pre className="max-h-[55vh] overflow-auto rounded-[8px] bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100">
          {entry.body === null ? '(no body)' : JSON.stringify(entry.body, null, 2)}
        </pre>
      </div>
    </div>
  );
}

export function PayloadsTab() {
  const entries = useRequestLog((s) => s.entries);
  const selected = usePanel((s) => s.selectedRequestId);
  const select = usePanel((s) => s.selectRequest);
  const entry = entries.find((e) => e.id === selected);
  if (entry) return <Detail entry={entry} onBack={() => select(null)} />;
  if (entries.length === 0) {
    return (
      <EmptyState icon={Inbox} title="Nothing has left the browser yet">
        Every request the app makes shows up here with its exact body.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-slate-100 overflow-auto">
      {entries.map((e) => {
        const raw = rawSensitiveValuesIn(e.body).length;
        return (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => select(e.id)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50 focus-visible:bg-slate-50"
            >
              <span className="w-12 font-mono text-xs font-medium text-slate-600">{e.method}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-xs text-slate-800">{e.path}</span>
                <span className="text-xs text-slate-500">
                  {new Date(e.time).toLocaleTimeString('en-IN')} · {formatBytes(e.bytesSent)} sent
                </span>
              </span>
              {raw > 0 && <Badge tone="danger">{raw} raw</Badge>}
              <Badge tone={statusTone(e)} className={cx('font-mono')}>
                {statusText(e)}
              </Badge>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
