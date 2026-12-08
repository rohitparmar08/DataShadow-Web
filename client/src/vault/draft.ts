import { FIELD_BY_ID, type FieldId, type FormStep } from '@datashadow/shared';
import { useEffect } from 'react';
import { create } from 'zustand';
import { snapshotOf, useApplication, type DraftSnapshot } from '../stores/application';
import { useLiveValues } from '../stores/liveValues';
import * as vault from './vault';

export const DRAFT_ID = 'draft';
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SAVE_DEBOUNCE_MS = 800;

interface DraftUiState {
  restored: boolean;
  setRestored: (v: boolean) => void;
}

export const useDraftUi = create<DraftUiState>()((set) => ({
  restored: false,
  setRestored: (restored) => set({ restored }),
}));

const SECTION: Record<FormStep, 'identity' | 'income' | 'loan' | 'cover'> = {
  1: 'identity',
  2: 'income',
  3: 'loan',
  4: 'cover',
};

// folds what is being typed into the saved step values so a reload mid-step keeps it
export function mergeLive(
  d: DraftSnapshot,
  live: Partial<Record<FieldId, unknown>>,
): DraftSnapshot {
  const out: DraftSnapshot = {
    ...d,
    identity: { ...d.identity },
    income: { ...d.income },
    loan: { ...d.loan },
    cover: { ...d.cover },
  };
  for (const [id, value] of Object.entries(live) as [FieldId, unknown][]) {
    const field = FIELD_BY_ID[id];
    if (!field || id === 'statement' || value === undefined) continue;
    (out[SECTION[field.step]] as Record<string, unknown>)[id] = value;
  }
  return out;
}

function isEmpty(d: DraftSnapshot): boolean {
  const filled = (o: object) =>
    Object.values(o).some((v) => v !== undefined && v !== '' && v !== null);
  return (
    !d.statement &&
    !filled(d.identity) &&
    !(d.income.monthlyIncome !== undefined) &&
    !d.loan.loanAmount
  );
}

let ready = false;

export function useDraftPersistence() {
  useEffect(() => {
    if (typeof indexedDB === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const save = () => {
      if (!ready) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        const draft = mergeLive(
          snapshotOf(useApplication.getState()),
          useLiveValues.getState().values,
        );
        void (isEmpty(draft) ? vault.remove(DRAFT_ID) : vault.put(DRAFT_ID, draft)).catch(
          () => undefined,
        );
      }, SAVE_DEBOUNCE_MS);
    };

    (async () => {
      try {
        await vault.deleteOlderThan(DRAFT_MAX_AGE_MS);
        const draft = await vault.get<DraftSnapshot>(DRAFT_ID);
        if (!cancelled && draft && !isEmpty(draft)) {
          useLiveValues.getState().clear();
          useApplication.getState().restore(draft);
          useDraftUi.getState().setRestored(true);
        }
      } catch {
        // an unreadable draft (for example after the key was wiped) is simply dropped
        await vault.remove(DRAFT_ID).catch(() => undefined);
      } finally {
        ready = true;
      }
    })();

    const a = useApplication.subscribe(save);
    const b = useLiveValues.subscribe(save);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      a();
      b();
    };
  }, []);
}

export async function wipeDraft(): Promise<void> {
  ready = false;
  await vault.wipe();
  useLiveValues.getState().clear();
  useApplication.getState().reset();
  useDraftUi.getState().setRestored(false);
  ready = true;
}
