import { useEffect } from 'react';
import type { FieldValues, UseFormWatch } from 'react-hook-form';
import { useLiveValues, type LiveValues } from '../stores/liveValues';

export const LIVE_DEBOUNCE_MS = 200;

export function useLiveReport<T extends FieldValues>(
  watch: UseFormWatch<T>,
  map?: (v: T) => LiveValues,
) {
  const merge = useLiveValues((s) => s.merge);
  useEffect(() => {
    const toLive = (v: T) => (map ? map(v) : (v as LiveValues));
    merge(toLive(watch()));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = watch((values) => {
      clearTimeout(timer);
      timer = setTimeout(() => merge(toLive(values as T)), LIVE_DEBOUNCE_MS);
    });
    return () => {
      clearTimeout(timer);
      sub.unsubscribe();
    };
    // map is a stable module-level function in every caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch, merge]);
}
