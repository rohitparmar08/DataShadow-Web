import { CheckCircle2, FileJson, FileText, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatBytes } from '../components/PayloadsTab';
import { Badge, Button, Card, CategoryBadge, PageHeader, cx } from '../components/ui';
import { buildReport } from '../features/report/buildReport';
import { exportJson, exportPdf, REPORT_FOOTER } from '../features/report/exportReport';
import { usePageTitle } from '../lib/usePageTitle';
import { useClassification } from '../stores/classification';
import { useDecisions } from '../stores/decisions';
import { useModeStore } from '../stores/mode';
import { useReferences } from '../stores/references';
import { useRequestLog } from '../stores/requestLog';

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-card border border-slate-200 bg-white p-3">
      <p className="text-sm text-slate-600">{label}</p>
      <p
        className={cx(
          'mt-1 text-2xl font-semibold tabular-nums',
          tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-primary',
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function ReportPage() {
  usePageTitle('Privacy Report');
  const mode = useModeStore((s) => s.mode);
  const classifications = useClassification((s) => s.fields);
  const run = useDecisions((s) => s.run);
  const decisions = useDecisions((s) => s.records);
  const requests = useRequestLog((s) => s.entries);
  const reference = useReferences((s) => s.items[0]?.publicId ?? null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const report = useMemo(
    () => buildReport({ mode, classifications, run, decisions, requests, reference }),
    [mode, classifications, run, decisions, requests, reference],
  );
  const s = report.summary;
  const anyCollected = report.fields.some((f) => f.collected);
  const rows = anyCollected ? report.fields.filter((f) => f.collected) : report.fields;

  const onPdf = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await exportPdf(report);
    } catch {
      setExportError('Could not create the PDF. Try the JSON export instead.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader title="Privacy Report">
        Built in your browser from this session: the field registry, classifications, placement
        decisions and the request log.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => void onPdf()} disabled={exporting}>
          <FileText className="size-4" aria-hidden />
          {exporting ? 'Preparing PDF…' : 'Export PDF'}
        </Button>
        <Button variant="secondary" onClick={() => exportJson(report)}>
          <FileJson className="size-4" aria-hidden />
          Export JSON
        </Button>
        <span className="text-sm text-slate-500">{report.modeLabel} mode</span>
      </div>
      {exportError && (
        <p className="mb-4 rounded-[8px] bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {exportError}
        </p>
      )}

      {!report.hasRun && (
        <Card className="mb-4 p-4 text-sm text-slate-600">
          No pre-check has run in this mode yet, so the numbers below cover the form only.{' '}
          <Link to="/" className="font-medium text-primary underline underline-offset-2">
            Run one
          </Link>{' '}
          to fill in bytes and computations.
        </Card>
      )}

      <section aria-labelledby="summary-h" className="mb-6">
        <h2 id="summary-h" className="mb-2 text-lg font-semibold text-slate-900">
          Summary
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Fields collected" value={String(s.fieldsCollected)} />
          <Stat label="Never left the browser" value={String(s.neverLeftBrowser)} />
          <Stat
            label="Raw sensitive values sent"
            value={String(s.rawSensitiveSent)}
            tone={s.rawSensitiveSent === 0 ? 'good' : 'bad'}
          />
          <Stat
            label="Bytes sent (DataShadow)"
            value={report.hasRun && mode !== 'TRADITIONAL' ? formatBytes(s.bytesDataShadow) : '—'}
          />
          <Stat
            label="Bytes the baseline sends"
            value={report.hasRun && s.bytesTraditional ? formatBytes(s.bytesTraditional) : '—'}
          />
          <Stat
            label="Computations local / remote"
            value={`${s.computationsLocal} / ${s.computationsRemote}`}
          />
        </div>
      </section>

      <section aria-labelledby="fields-h" className="mb-6">
        <h2 id="fields-h" className="mb-2 text-lg font-semibold text-slate-900">
          Fields
        </h2>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                {[
                  'Field',
                  'Category',
                  'Purpose',
                  'Where processed',
                  'Transform',
                  'Sent as',
                  'Retention',
                ].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((f) => (
                <tr key={f.id}>
                  <th scope="row" className="px-3 py-2 font-medium text-slate-900">
                    {f.field}
                  </th>
                  <td className="px-3 py-2">
                    <CategoryBadge category={f.category} level={f.level} />
                  </td>
                  <td className="px-3 py-2 text-slate-600">{f.purpose}</td>
                  <td className="px-3 py-2">{f.processed}</td>
                  <td className="px-3 py-2 text-slate-600">{f.transform}</td>
                  <td className="px-3 py-2 font-mono text-[13px]">{f.sentAs}</td>
                  <td className="px-3 py-2 text-slate-600">{f.retention}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="principles-h" className="mb-6">
        <h2 id="principles-h" className="mb-1 text-lg font-semibold text-slate-900">
          Principles
        </h2>
        <p className="mb-2 text-sm text-slate-600">
          Based on the principles of India&rsquo;s Digital Personal Data Protection Act, with
          evidence from this session.
        </p>
        <Card>
          <ul className="divide-y divide-slate-100">
            {report.principles.map((p) => (
              <li key={p.name} className="flex items-start gap-3 px-4 py-3 text-sm">
                {p.met ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                ) : (
                  <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                )}
                <div>
                  <p className="flex items-center gap-2 font-medium text-slate-900">
                    {p.name}
                    <Badge tone={p.met ? 'success' : 'danger'}>{p.met ? 'Met' : 'Not met'}</Badge>
                  </p>
                  <p className="mt-0.5 text-slate-600">{p.evidence}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <p className="border-t border-slate-200 pt-3 text-sm text-slate-500">{REPORT_FOOTER}</p>
    </>
  );
}
