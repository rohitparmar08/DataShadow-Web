import { create } from 'zustand';

export type PanelTab = 'xray' | 'payloads' | 'decisions';

interface PanelState {
  tab: PanelTab;
  selectedRequestId: number | null;
  sheetOpen: boolean;
  setTab: (tab: PanelTab) => void;
  selectRequest: (id: number | null) => void;
  setSheetOpen: (open: boolean) => void;
}

export const usePanel = create<PanelState>()((set) => ({
  tab: 'payloads',
  selectedRequestId: null,
  sheetOpen: false,
  setTab: (tab) => set({ tab }),
  selectRequest: (selectedRequestId) => set({ selectedRequestId }),
  setSheetOpen: (sheetOpen) => set({ sheetOpen }),
}));
