import { classifyForm, FIELDS, type FieldId } from '@datashadow/shared';
import { useEffect } from 'react';
import { useApplication } from '../stores/application';
import { useClassification } from '../stores/classification';
import { useLiveValues } from '../stores/liveValues';

export function currentValues(): Partial<Record<FieldId, unknown>> {
  const a = useApplication.getState();
  const live = useLiveValues.getState().values;
  const { cover } = a;
  return {
    ...a.identity,
    ...a.income,
    ...a.loan,
    coverOptIn: cover.coverOptIn,
    ...(cover.coverOptIn
      ? {
          heightCm: cover.heightCm,
          weightKg: cover.weightKg,
          smoker: cover.smoker,
          conditions: cover.conditions,
          hospitalized2y: cover.hospitalized2y,
        }
      : {}),
    ...live,
    statement: a.statement ? a.statement.name : undefined,
  };
}

export function useClassificationSync() {
  const set = useClassification((s) => s.set);
  useEffect(() => {
    const run = () => {
      const values = currentValues();
      if (values.coverOptIn === false) {
        for (const id of [
          'heightCm',
          'weightKg',
          'smoker',
          'conditions',
          'hospitalized2y',
        ] as const) {
          delete values[id];
        }
      }
      set(classifyForm(FIELDS, values), typeof values.notes === 'string' ? values.notes : '');
    };
    run();
    const a = useApplication.subscribe(run);
    const b = useLiveValues.subscribe(run);
    return () => {
      a();
      b();
    };
  }, [set]);
}
