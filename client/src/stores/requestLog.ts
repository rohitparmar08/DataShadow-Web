import type { Mode } from '@datashadow/shared';
import { create } from 'zustand';

export const REQUEST_LOG_LIMIT = 100;

export interface RequestRecord {
  id: number;
  time: string;
  method: string;
  path: string;
  mode: Mode;
  status: number | null;
  bytesSent: number;
  bytesReceived: number;
  body: unknown;
  findings: { path: string; type: string }[];
  responseBody?: unknown;
  blocked?: boolean;
  guardTest?: boolean;
  error?: string;
}

interface RequestLogState {
  entries: RequestRecord[];
  add: (entry: Omit<RequestRecord, 'id'>) => number;
  update: (id: number, patch: Partial<RequestRecord>) => void;
  clear: () => void;
}

let nextId = 1;

// in memory only: request bodies in Traditional mode contain raw personal data
export const useRequestLog = create<RequestLogState>()((set) => ({
  entries: [],
  add: (entry) => {
    const id = nextId++;
    set((s) => ({ entries: [{ ...entry, id }, ...s.entries].slice(0, REQUEST_LOG_LIMIT) }));
    return id;
  },
  update: (id, patch) =>
    set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
  clear: () => set({ entries: [] }),
}));
