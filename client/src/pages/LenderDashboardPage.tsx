import { bandLabel, PURPOSE_LABELS, type Purpose } from '@datashadow/shared';
import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Badge, Button, Card, PageHeader, TextArea, cx } from '../components/ui';
import { ApiError, api } from '../lib/api';
import type { ApplicationRecordDto } from '../lib/types';
import { useLender } from '../stores/lender';
import { InsightsPanel } from '../features/lender/InsightsPanel';
import { usePageTitle } from '../lib/usePageTitle';

type StatusFilter = '' | ApplicationRecordDto['status'];
const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: '', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
];
const PAGE_SIZE = 20;

const statusTone = (s: ApplicationRecordDto['status']) =>
  s === 'APPROVED' ? 'success' : s === 'REJECTED' ? 'danger' : 'neutral';

function purposeLabel(p: string) {
  return PURPOSE_LABELS[p as Purpose] ?? p;
}

function rateOf(app: ApplicationRecordDto): string {
  const summary = app.offerSummary as { annualRatePct?: unknown } | null;
  return typeof summary?.annualRatePct === 'number' ? `${summary.annualRatePct.toFixed(2)}%` : '–';
}

function Drawer({
  app,
  onClose,
  onSaved,
  token,
}: {
  app: ApplicationRecordDto;
  onClose: () => void;
  onSaved: (a: ApplicationRecordDto) => void;
  token: string;
}) {
  const [note, setNote] = useState(app.lenderNote ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const decide = async (status: ApplicationRecordDto['status']) => {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.lenderUpdate(token, app.publicId, { status, lenderNote: note.trim() || null }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, string][] = [
    ['Mode', app.mode.toLowerCase()],
    ['Age band', bandLabel(app.ageBand)],
    ['Income band', bandLabel(app.incomeBand)],
    ['EMI-to-income', bandLabel(app.emiRatioBand)],
    ['Region', app.regionCode ?? '–'],
    ['Employment', app.employmentType === 'SALARIED' ? 'Salaried' : 'Self-employed'],
    ['Loan band', bandLabel(app.loanAmountBand)],
    ['Tenure', `${app.tenureMonths} months`],
    ['Purpose', purposeLabel(app.purpose)],
    ['Cover', app.coverOptIn ? `Yes, tier ${app.riskTier ?? '–'}` : 'No'],
    ['Repayment', app.repaymentFlag],
    ['Rate quoted', rateOf(app)],
    ['PAN token', app.panToken],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} aria-hidden />
      <div className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="drawer-title" className="font-mono font-semibold text-primary">
              {app.publicId}
            </h2>
            <p className="text-sm text-slate-500">
              {new Date(app.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close" autoFocus>
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        <div className="flex-1 overflow-auto px-5 py-4">
          <div className="mb-4 flex gap-2">
            <Badge tone={statusTone(app.status)}>{app.status.toLowerCase()}</Badge>
            {app.blocklistStatus === 'REVIEW' && <Badge tone="warning">Blocklist match</Badge>}
          </div>
          <dl className="divide-y divide-slate-100 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-slate-500">{k}</dt>
                <dd
                  className={cx(
                    'text-right font-medium',
                    k === 'PAN token' && 'font-mono text-xs break-all',
                  )}
                >
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          {app.notesRedacted && (
            <div className="mt-4">
              <p className="text-sm font-medium text-slate-700">Applicant note</p>
              <p className="mt-1 rounded-[8px] bg-slate-50 p-3 text-sm text-slate-700">
                {app.notesRedacted}
              </p>
            </div>
          )}
          <div className="mt-5">
            <label htmlFor="lender-note" className="text-sm font-medium text-slate-800">
              Note (optional)
            </label>
            <TextArea
              id="lender-note"
              className="mt-1.5"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {error && (
            <p className="mt-3 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="flex gap-3 border-t border-slate-200 px-5 py-4">
          <Button
            variant="success"
            disabled={busy}
            onClick={() => void decide('APPROVED')}
            className="flex-1"
          >
            Approve
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => void decide('REJECTED')}
            className="flex-1"
          >
            Reject
          </Button>
        </div>
      </div>
    </div>
  );
}

export function LenderDashboardPage() {
  usePageTitle('Lender');
  const token = useLender((s) => s.token);
  const name = useLender((s) => s.name);
  const signOut = useLender((s) => s.signOut);
  const navigate = useNavigate();
  const [filter, setFilter] = useState<StatusFilter>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: ApplicationRecordDto[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ApplicationRecordDto | null>(null);
  const [view, setView] = useState<'applications' | 'insights'>('applications');

  const handleError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        signOut();
        navigate('/lender/login');
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not reach the server.');
    },
    [navigate, signOut],
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .lenderApplications(token, { status: filter || undefined, page, pageSize: PAGE_SIZE })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err: unknown) => !cancelled && handleError(err));
    return () => {
      cancelled = true;
    };
  }, [token, filter, page, handleError]);

  if (!token) return <Navigate to="/lender/login" replace />;

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={view === 'applications' ? 'Applications' : 'Insights'}>
          Signed in as {name}. You see bands and tokens only, never raw personal data.
        </PageHeader>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            signOut();
            navigate('/lender/login');
          }}
        >
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Lender view"
        className="mb-4 inline-flex rounded-[8px] border border-slate-200 bg-slate-100 p-0.5"
      >
        {(['applications', 'insights'] as const).map((v) => (
          <button
            key={v}
            role="tab"
            type="button"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cx(
              'h-8 rounded-[6px] px-3 text-sm font-medium transition-colors duration-150',
              view === v
                ? 'bg-white text-primary shadow-soft'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {v === 'applications' ? 'Applications' : 'Insights'}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-4 rounded-[8px] bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {view === 'insights' ? (
        <InsightsPanel token={token} onError={handleError} />
      ) : (
        <>
          <div role="tablist" aria-label="Filter by status" className="mb-4 flex gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id || 'ALL'}
                role="tab"
                type="button"
                aria-selected={filter === f.id}
                onClick={() => {
                  setFilter(f.id);
                  setPage(1);
                }}
                className={cx(
                  'rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                  filter === f.id ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Reference</th>
                  <th className="px-4 py-2.5 font-medium">Received</th>
                  <th className="px-4 py-2.5 font-medium">Income</th>
                  <th className="px-4 py-2.5 font-medium">Loan</th>
                  <th className="px-4 py-2.5 font-medium">Purpose</th>
                  <th className="px-4 py-2.5 font-medium">Rate</th>
                  <th className="px-4 py-2.5 font-medium">Checks</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((a) => (
                  <tr key={a.publicId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelected(a)}
                        className="font-mono text-primary underline-offset-2 hover:underline"
                      >
                        {a.publicId}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {new Date(a.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-2.5">{bandLabel(a.incomeBand)}</td>
                    <td className="px-4 py-2.5">{bandLabel(a.loanAmountBand)}</td>
                    <td className="px-4 py-2.5">{purposeLabel(a.purpose)}</td>
                    <td className="px-4 py-2.5 tabular-nums">{rateOf(a)}</td>
                    <td className="px-4 py-2.5">
                      {a.blocklistStatus === 'REVIEW' ? (
                        <Badge tone="warning">Review</Badge>
                      ) : (
                        <Badge>Clear</Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={statusTone(a.status)}>{a.status.toLowerCase()}</Badge>
                    </td>
                  </tr>
                ))}
                {data && data.items.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No applications here.
                    </td>
                  </tr>
                )}
                {!data && !error && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      Loading…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>

          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <span>{data ? `${data.total} applications` : ''}</span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <span className="tabular-nums">
                Page {page} of {pages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </>
      )}

      {selected && (
        <Drawer
          app={selected}
          token={token}
          onClose={() => setSelected(null)}
          onSaved={(updated) => {
            setSelected(null);
            setData((d) => {
              if (!d) return d;
              const items = d.items
                .map((x) => (x.publicId === updated.publicId ? updated : x))
                .filter((x) => !filter || x.status === filter);
              return { items, total: d.total - (d.items.length - items.length) };
            });
          }}
        />
      )}
    </>
  );
}
