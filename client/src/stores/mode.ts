import type { Mode } from '@datashadow/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const AVAILABLE_MODES: readonly Mode[] = ['TRADITIONAL', 'BALANCED', 'STRICT'];

interface ModeState {
  mode: Mode;
  setMode: (mode: Mode) => void;
}

// only the mode choice is persisted; it is a UI preference, not personal data
export const useModeStore = create<ModeState>()(
  persist(
    (set) => ({
      mode: 'BALANCED',
      setMode: (mode) => {
        if (AVAILABLE_MODES.includes(mode)) set({ mode });
      },
    }),
    {
      name: 'ds-mode',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ mode: s.mode }),
      merge: (persisted, current) => {
        const mode = (persisted as Partial<ModeState> | undefined)?.mode;
        return mode && AVAILABLE_MODES.includes(mode) ? { ...current, mode } : current;
      },
    },
  ),
);
