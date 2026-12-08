import { create } from 'zustand';

export type NetworkSim = 'auto' | 'slow' | 'offline';

interface NetworkState {
  real: boolean;
  sim: NetworkSim;
  setReal: (online: boolean) => void;
  setSim: (sim: NetworkSim) => void;
}

export const useNetwork = create<NetworkState>()((set) => ({
  real: typeof navigator === 'undefined' ? true : navigator.onLine,
  sim: 'auto',
  setReal: (real) => set({ real }),
  setSim: (sim) => set({ sim }),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => useNetwork.getState().setReal(true));
  window.addEventListener('offline', () => useNetwork.getState().setReal(false));
}

export function isEffectivelyOnline(s: Pick<NetworkState, 'real' | 'sim'> = useNetwork.getState()) {
  return s.real && s.sim !== 'offline';
}

export function useEffectiveOnline(): boolean {
  return useNetwork((s) => isEffectivelyOnline(s));
}
