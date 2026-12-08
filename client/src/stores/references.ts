import type { Mode } from '@datashadow/shared';
import { useEffect } from 'react';
import { create } from 'zustand';
import * as vault from '../vault/vault';
import { useApplication } from './application';
import { useDecisions } from './decisions';

export interface ReferenceEntry {
  publicId: string;
  mode: Mode;
  createdAt: string;
  bytesSent: number;
  traditionalBytes: number;
}

const VAULT_ID = 'references';
const MAX_REFERENCES = 20;

interface ReferencesState {
  items: ReferenceEntry[];
  add: (entry: ReferenceEntry) => void;
  load: (items: ReferenceEntry[]) => void;
  clear: () => void;
}

export const useReferences = create<ReferencesState>()((set) => ({
  items: [],
  add: (entry) =>
    set((s) => {
      if (s.items.some((r) => r.publicId === entry.publicId)) return {};
      const items = [entry, ...s.items].slice(0, MAX_REFERENCES);
      void vault.put(VAULT_ID, items).catch(() => undefined);
      return { items };
    }),
  load: (items) => set({ items }),
  clear: () => set({ items: [] }),
}));

export function useReferenceTracker() {
  useEffect(() => {
    void vault
      .get<ReferenceEntry[]>(VAULT_ID)
      .then((saved) => {
        if (saved?.length) useReferences.getState().load(saved);
      })
      .catch(() => undefined);
    return useApplication.subscribe((s, prev) => {
      const r = s.result;
      if (!r || r.mode === 'TRADITIONAL' || !r.submittedId) return;
      const before = prev.result;
      if (before && before.mode !== 'TRADITIONAL' && before.submittedId === r.submittedId) return;
      const { records, run } = useDecisions.getState();
      useReferences.getState().add({
        publicId: r.submittedId,
        mode: r.mode,
        createdAt: new Date().toISOString(),
        bytesSent: records.reduce((sum, d) => sum + d.bytesSent, 0),
        traditionalBytes: run?.traditionalBytes ?? 0,
      });
    });
  }, []);
}
