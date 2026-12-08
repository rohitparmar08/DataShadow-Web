import type { FieldId } from '@datashadow/shared';
import { create } from 'zustand';

export type LiveValues = Partial<Record<FieldId, unknown>>;

interface LiveValuesState {
  values: LiveValues;
  merge: (values: LiveValues) => void;
  clear: () => void;
}

// what the user is typing right now, before a step is saved; memory only
export const useLiveValues = create<LiveValuesState>()((set) => ({
  values: {},
  merge: (values) => set((s) => ({ values: { ...s.values, ...values } })),
  clear: () => set({ values: {} }),
}));
