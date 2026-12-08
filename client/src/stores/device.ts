import { create } from 'zustand';

interface DeviceState {
  lowEnd: boolean;
  setLowEnd: (lowEnd: boolean) => void;
}

export const useDevice = create<DeviceState>()((set) => ({
  lowEnd: false,
  setLowEnd: (lowEnd) => set({ lowEnd }),
}));
