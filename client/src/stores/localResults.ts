import type { StatementAnalysis } from '@datashadow/shared';
import { create } from 'zustand';

export type StatementStatus =
  | { state: 'idle' }
  | { state: 'running'; progress: number }
  | { state: 'done'; analysis: StatementAnalysis; durationMs: number; rows: number }
  | { state: 'error'; message: string };

interface LocalResultsState {
  statement: StatementStatus;
  setStatement: (s: StatementStatus) => void;
}

// results computed in this browser; never persisted
export const useLocalResults = create<LocalResultsState>()((set) => ({
  statement: { state: 'idle' },
  setStatement: (statement) => set({ statement }),
}));
