import type { EmploymentType } from '@datashadow/shared';
import { useEffect } from 'react';
import { useApplication } from '../stores/application';
import { useLiveValues } from '../stores/liveValues';
import { useLocalResults } from '../stores/localResults';
import { compute } from './compute';

let runId = 0;

export function useStatementAnalysis() {
  const statement = useApplication((s) => s.statement);
  const savedType = useApplication((s) => s.income.employmentType);
  const liveType = useLiveValues((s) => s.values.employmentType) as EmploymentType | undefined;
  const employmentType: EmploymentType = liveType ?? savedType ?? 'SALARIED';
  const setStatus = useLocalResults((s) => s.setStatement);

  useEffect(() => {
    if (!statement) {
      setStatus({ state: 'idle' });
      return;
    }
    const id = ++runId;
    setStatus({ state: 'running', progress: 0 });
    let last = 0;
    compute
      .analyzeStatement(statement.text, employmentType, (progress) => {
        if (id === runId && progress - last >= 0.05) {
          last = progress;
          setStatus({ state: 'running', progress });
        }
      })
      .then((r) => {
        if (id !== runId) return;
        setStatus(
          r.ok
            ? { state: 'done', analysis: r.analysis, durationMs: r.durationMs, rows: r.rows }
            : { state: 'error', message: r.message },
        );
      })
      .catch(() => id === runId && setStatus({ state: 'error', message: 'Analysis failed.' }));
  }, [statement, employmentType, setStatus]);
}
