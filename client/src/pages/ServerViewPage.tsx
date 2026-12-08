import { offerSummarySchema, type PrivateMode } from '@datashadow/shared';
import { FileSearch, Scale } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatBytes } from '../components/PayloadsTab';
import { SimpleBarChart } from '../components/SimpleBarChart';
import { Button, Card, EmptyState, PageHeader, Select, TextInput } from '../components/ui';
import {
  type CoverValues,
  type IdentityValues,
  type IncomeValues,
  type LoanValues,
  buildProfile,
} from '../features/apply/schemas';
import { NeverReceived, ReceiptsList, StoredTable } from '../features/serverView/StoredRecord';
import { ComparisonRow, TraditionalTable } from '../features/serverView/TraditionalRecord';
import { ApiError, api, NetworkUnavailableError, type ServerViewResponse } from '../lib/api';
import { usePageTitle } from '../lib/usePageTitle';
import { useApplication } from '../stores/application';
import { useReferences } from '../stores/references';

const ID_PATTERN = /^DS-[A-Z0-9-]{4,24}$/;
const encoder = new TextEncoder();

function message(err: unknown): string {
  if (err instanceof NetworkUnavailableError)
    return 'You are offline. Server View needs the server.';
  if (err instanceof ApiError) return err.message;
  return 'Could not load that reference.';
}

export function ServerViewPage() {
  usePageTitle('Server View');
  const references = useReferences((s) => s.items);
  const [selected, setSelected] = useState<string>(references[0]?.publicId ?? '');
  const [pasted, setPasted] = useState('');
  const [data, setData] = useState<ServerViewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [comparisons, setComparisons] = useState<Record<string, { id: string; bytes: number }>>({});
  const [confirming, setConfirming] = useState(false);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    if (!selected && references[0]) setSelected(references[0].publicId);
  }, [references, selected]);

  const load = useCallback(async (publicId: string, compare?: string) => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.serverView(publicId, compare));
    } catch (err) {
      setData(null);
      setError(message(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const comparison = selected ? comparisons[selected] : undefined;
  useEffect(() => {
    if (selected) void load(selected, comparison?.id);
  }, [selected, comparison?.id, load]);

  const onPaste = (e: FormEvent) => {
    e.preventDefault();
    const id = pasted.trim().toUpperCase();
    if (!ID_PATTERN.test(id)) {
      setError('References look like DS-XXXXXX.');
      return;
    }
    setSelected(id);
  };

  const runComparison = async () => {
    setConfirming(false);
    const app = useApplication.getState();
    let profile;
    try {
      profile = buildProfile(
        app.identity as IdentityValues,
        app.income as IncomeValues,
        app.loan as LoanValues,
        app.cover as CoverValues,
      );
    } catch {
      setError('Fill the form (or pick a persona) first, so there is a profile to compare.');
      return;
    }
    const statementCsv = app.statement?.text ?? null;
    setComparing(true);
    setError(null);
    try {
      const res = await api.traditionalPrecheck(profile, statementCsv);
      const bytes = encoder.encode(JSON.stringify({ profile, statementCsv })).length;
      setComparisons((c) => ({ ...c, [selected]: { id: res.publicId, bytes } }));
    } catch (err) {
      setError(message(err));
    } finally {
      setComparing(false);
    }
  };

  const reference = references.find((r) => r.publicId === selected);
  const application = data?.application;
  const mode: PrivateMode = application?.mode === 'STRICT' ? 'STRICT' : 'BALANCED';
  const summary = offerSummarySchema.safeParse(application?.offerSummary);
  const dsBytes = reference?.bytesSent || (data?.receipts.reduce((s, r) => s + r.bytes, 0) ?? 0);
  const trBytes = comparison?.bytes ?? reference?.traditionalBytes ?? 0;

  return (
    <>
      <PageHeader title="Server View">
        What the server actually knows about an application.
      </PageHeader>

      <Card className="mb-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">From this session</span>
            <Select
              value={references.some((r) => r.publicId === selected) ? selected : ''}
              onChange={(e) => e.target.value && setSelected(e.target.value)}
              disabled={references.length === 0}
            >
              {references.length === 0 && <option value="">No applications sent yet</option>}
              {references.length > 0 && !references.some((r) => r.publicId === selected) && (
                <option value="">Choose a reference</option>
              )}
              {references.map((r) => (
                <option key={r.publicId} value={r.publicId}>
                  {r.publicId} · {r.mode === 'STRICT' ? 'Strict' : 'Balanced'} ·{' '}
                  {new Date(r.createdAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </option>
              ))}
            </Select>
          </label>
          <form onSubmit={onPaste} className="text-sm">
            <label htmlFor="paste-ref" className="mb-1 block font-medium text-slate-700">
              Or paste a reference
            </label>
            <div className="flex gap-2">
              <TextInput
                id="paste-ref"
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder="DS-…"
                className="font-mono"
                autoComplete="off"
                spellCheck={false}
              />
              <Button type="submit" variant="secondary">
                Open
              </Button>
            </div>
          </form>
        </div>
      </Card>

      {error && (
        <p className="mb-4 rounded-[8px] bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {!selected && (
        <Card>
          <EmptyState icon={FileSearch} title="Nothing to show yet">
            Run a pre-check in Balanced or Strict and send it to the lender. Its reference shows up
            here.
          </EmptyState>
        </Card>
      )}

      {selected && loading && !data && (
        <p className="text-sm text-slate-500" role="status">
          Loading…
        </p>
      )}

      {application && (
        <div className="space-y-4" aria-busy={loading}>
          <StoredTable application={application} />
          <NeverReceived mode={mode} />
          <ReceiptsList receipts={data.receipts} />

          <Card className="p-4">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <Scale className="size-5 text-primary" aria-hidden />
              Compare with the Traditional baseline
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Sends the same demo profile the old way and shows both records side by side.
            </p>
            <Button
              className="mt-3"
              variant="secondary"
              onClick={() => setConfirming(true)}
              disabled={comparing}
            >
              {comparing
                ? 'Running…'
                : data.traditional
                  ? 'Run it again'
                  : 'Run Traditional comparison'}
            </Button>
          </Card>

          {data.traditional && (
            <>
              <ComparisonRow
                mode={application.mode}
                summary={summary.success ? summary.data : null}
                record={data.traditional}
              />
              <TraditionalTable record={data.traditional} />
            </>
          )}

          {dsBytes > 0 && trBytes > 0 && (
            <Card className="p-4">
              <h2 className="font-semibold text-slate-900">Bytes sent to the server</h2>
              <p className="mt-1 mb-2 text-sm text-slate-600">
                DataShadow {formatBytes(dsBytes)} vs Traditional {formatBytes(trBytes)}
                {!comparison && ' (estimated from the same profile)'}.
              </p>
              <SimpleBarChart
                data={[
                  { label: 'DataShadow', value: dsBytes },
                  { label: 'Traditional', value: trBytes },
                ]}
                format={formatBytes}
                height={180}
                ariaLabel={`Bytes sent: DataShadow ${formatBytes(dsBytes)}, Traditional ${formatBytes(trBytes)}`}
              />
            </Card>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Run the Traditional comparison?"
        confirmLabel="Send raw demo profile"
        danger
        onConfirm={() => void runComparison()}
        onCancel={() => setConfirming(false)}
      >
        This sends the raw demo profile to the baseline endpoint so you can compare.
      </ConfirmDialog>
    </>
  );
}
