import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface LenderState {
  token: string | null;
  name: string | null;
  signIn: (token: string, name: string) => void;
  signOut: () => void;
}

// the lender session token lives in sessionStorage so a refresh keeps you signed in until the tab closes
export const useLender = create<LenderState>()(
  persist(
    (set) => ({
      token: null,
      name: null,
      signIn: (token, name) => set({ token, name }),
      signOut: () => set({ token: null, name: null }),
    }),
    { name: 'ds-lender', storage: createJSONStorage(() => sessionStorage) },
  ),
);
