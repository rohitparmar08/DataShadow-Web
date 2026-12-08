import type { FieldClassification, FieldId } from '@datashadow/shared';
import { create } from 'zustand';

interface ClassificationState {
  fields: Partial<Record<FieldId, FieldClassification>>;
  notesText: string;
  set: (fields: Record<FieldId, FieldClassification>, notesText: string) => void;
}

export const useClassification = create<ClassificationState>()((set) => ({
  fields: {},
  notesText: '',
  set: (fields, notesText) => set({ fields, notesText }),
}));
