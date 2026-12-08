import { formatInr, MAX_STATEMENT_BYTES, type StatementAnalysis } from '@datashadow/shared';
import { Cpu, FileSpreadsheet, FlaskConical, Upload, X } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { Button, cx } from '../../components/ui';
import { generateLargeStatement } from '../../dev/largeStatement';
import { statementFile, useApplication } from '../../stores/application';
import { useLocalResults } from '../../stores/localResults';

function summaryLine(a: StatementAnalysis, ms: number): string {
  const emis =
    a.recurringEmis.length === 0
      ? 'no EMIs'
      : a.recurringEmis.length === 1
        ? `1 EMI of ${formatInr(a.existingEmi)}`
        : `${a.recurringEmis.length} EMIs totalling ${formatInr(a.existingEmi)}`;
  return `Analysed in your browser in ${Math.max(1, Math.round(ms))} ms: ${a.monthsCovered} months, verified income ${formatInr(a.verifiedMonthlyIncome)}, ${emis}, ${a.bounceCount} bounce${a.bounceCount === 1 ? '' : 's'}.`;
}

export function StatementSummary({ declaredIncome }: { declaredIncome?: number }) {
  const status = useLocalResults((s) => s.statement);
  if (status.state === 'idle') return null;
  if (status.state === 'running') {
    return (
      <div className="flex items-center gap-3 text-sm text-slate-600" role="status">
        <Cpu className="size-4 text-accent" aria-hidden />
        Analysing in a background worker… {Math.round(status.progress * 100)}%
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200">
          <span
            className="block h-full bg-accent transition-[width] duration-150"
            style={{ width: `${status.progress * 100}%` }}
          />
        </span>
      </div>
    );
  }
  if (status.state === 'error') {
    return (
      <p className="text-sm text-danger" role="alert">
        {status.message}
      </p>
    );
  }
  const a = status.analysis;
  const mismatch = declaredIncome !== undefined && declaredIncome > a.verifiedMonthlyIncome * 1.2;
  return (
    <div
      className="space-y-2 rounded-[8px] border border-accent/30 bg-accent-soft p-3 text-sm"
      role="status"
      aria-live="polite"
    >
      <p className="flex items-start gap-2 text-slate-800">
        <Cpu className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        {summaryLine(a, status.durationMs)}
      </p>
      {mismatch && (
        <p className="text-slate-700">
          Your declared income is more than 20% above what the statement shows, so the verified
          figure will be used.
        </p>
      )}
    </div>
  );
}

export function StatementUpload() {
  const statement = useApplication((s) => s.statement);
  const setStatement = useApplication((s) => s.setStatement);
  const status = useLocalResults((s) => s.statement);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const accept = async (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Upload a .csv file.');
      return;
    }
    if (file.size > MAX_STATEMENT_BYTES) {
      setError('The statement must be 1 MB or smaller.');
      return;
    }
    setStatement(statementFile(file.name, await file.text()));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void accept(file);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium text-slate-800">
        Bank statement (CSV)
      </span>
      {statement ? (
        <div className="flex items-start justify-between gap-3 rounded-[8px] border border-slate-200 bg-slate-50 p-3">
          <div className="flex gap-3">
            <FileSpreadsheet className="mt-0.5 size-5 text-accent" aria-hidden />
            <div className="text-sm">
              <p className="font-medium text-slate-800">{statement.name}</p>
              <p className="text-slate-600">
                {(statement.size / 1024).toFixed(1)} KB
                {status.state === 'done' &&
                  ` · ${status.rows} rows · ${status.analysis.monthsCovered} months`}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStatement(null)}
            aria-label="Remove statement"
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            'flex flex-col items-center gap-2 rounded-[8px] border border-dashed px-4 py-6 text-center transition-colors duration-150',
            dragging ? 'border-accent bg-accent-soft' : 'border-slate-300 bg-white',
          )}
        >
          <Upload className="size-5 text-slate-500" aria-hidden />
          <p className="text-sm text-slate-600">Drop a CSV here, or</p>
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
            Choose file
          </Button>
          <p className="text-xs text-slate-500">
            Columns: date, description, debit, credit, balance · max 1 MB · read only in this
            browser
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-labelledby={`${id}-label`}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void accept(file);
              e.target.value = '';
            }}
          />
        </div>
      )}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {import.meta.env.DEV && (
        <button
          type="button"
          className="flex items-center gap-1.5 self-start text-xs text-slate-500 underline-offset-2 hover:underline"
          onClick={() =>
            setStatement(statementFile('generated-5000-rows.csv', generateLargeStatement(5000)))
          }
        >
          <FlaskConical className="size-3.5" aria-hidden />
          Dev: load a generated 5,000-row statement
        </button>
      )}
    </div>
  );
}
