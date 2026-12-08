import {
  formatInr,
  MAX_STATEMENT_BYTES,
  StatementError,
  type EmploymentType,
} from '@datashadow/shared';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { Button, cx } from '../../components/ui';
import { readStatement, useApplication } from '../../stores/application';

export function StatementUpload({ employmentType }: { employmentType: EmploymentType }) {
  const statement = useApplication((s) => s.statement);
  const setStatement = useApplication((s) => s.setStatement);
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
    try {
      setStatement(readStatement(file.name, await file.text(), employmentType));
    } catch (err) {
      setError(err instanceof StatementError ? err.message : 'The file could not be read.');
    }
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
                {statement.rows} rows · {statement.months} months ·{' '}
                {statement.analysis.recurringEmis.length} recurring EMI
                {statement.analysis.recurringEmis.length === 1 ? '' : 's'} · verified income{' '}
                {formatInr(statement.analysis.verifiedMonthlyIncome)}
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
            Columns: date, description, debit, credit, balance · max 1 MB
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
    </div>
  );
}
