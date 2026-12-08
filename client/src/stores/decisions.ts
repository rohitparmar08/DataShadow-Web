import type { Mode, Placement, PlannedTransform } from '@datashadow/shared';
import { create } from 'zustand';

export interface DecisionRecord {
  id: number;
  computationId: string;
  label: string;
  placement: Placement;
  reason: string;
  transforms: PlannedTransform[];
  durationMs: number;
  bytesSent: number;
  time: string;
}

export interface RunInfo {
  mode: Mode;
  startedAt: string;
  traditionalBytes: number;
}

interface DecisionsState {
  run: RunInfo | null;
  records: DecisionRecord[];
  startRun: (run: RunInfo) => void;
  add: (r: Omit<DecisionRecord, 'id' | 'time'>) => void;
  clear: () => void;
}

let nextId = 1;

// in memory only; a fresh run replaces the previous timeline
export const useDecisions = create<DecisionsState>()((set) => ({
  run: null,
  records: [],
  startRun: (run) => set({ run, records: [] }),
  add: (r) =>
    set((s) => ({
      records: [...s.records, { ...r, id: nextId++, time: new Date().toISOString() }],
    })),
  clear: () => set({ run: null, records: [] }),
}));
