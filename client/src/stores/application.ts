import type { FormStep, Persona, PrivateMode } from '@datashadow/shared';
import { create } from 'zustand';
import type {
  CoverValues,
  IdentityValues,
  IncomeValues,
  LoanValues,
} from '../features/apply/schemas';
import { coverFromProfile } from '../features/apply/schemas';
import type { DsResult } from '../features/precheck/runPreCheck';
import type { TraditionalResponse } from '../lib/types';

export interface StatementFile {
  name: string;
  size: number;
  text: string;
}

export type ResultState =
  | {
      mode: 'TRADITIONAL';
      response: TraditionalResponse;
      declaredIncome: number;
      applicantName: string;
    }
  | {
      mode: PrivateMode;
      ds: DsResult;
      declaredIncome: number;
      applicantName: string;
      submittedId: string | null;
      submitQueued: boolean;
    };

export interface DraftSnapshot {
  step: FormStep;
  personaId: string | null;
  identity: Partial<IdentityValues>;
  income: Partial<IncomeValues>;
  loan: Partial<LoanValues>;
  cover: CoverValues;
  statement: StatementFile | null;
}

interface ApplicationState extends DraftSnapshot {
  formKey: number;
  result: ResultState | null;
  setStep: (step: FormStep) => void;
  saveIdentity: (v: IdentityValues) => void;
  saveIncome: (v: IncomeValues) => void;
  saveLoan: (v: LoanValues) => void;
  saveCover: (v: CoverValues) => void;
  setStatement: (s: StatementFile | null) => void;
  setResult: (r: ResultState | null) => void;
  setSubmitted: (publicId: string, runId?: string) => void;
  setSubmitQueued: (runId: string) => void;
  patchDs: (runId: string, fn: (ds: DsResult) => DsResult) => void;
  loadPersona: (p: Persona) => void;
  restore: (d: DraftSnapshot) => void;
  reset: () => void;
}

export const EMPTY_COVER: CoverValues = {
  coverOptIn: false,
  smoker: false,
  conditions: [],
  hospitalized2y: false,
};

export function statementFile(name: string, text: string): StatementFile {
  return { name, size: new TextEncoder().encode(text).length, text };
}

const emptyDraft = (): DraftSnapshot => ({
  step: 1,
  personaId: null,
  identity: {},
  income: { employmentType: 'SALARIED', notes: '' },
  loan: { tenureMonths: 36 },
  cover: EMPTY_COVER,
  statement: null,
});

// deliberately not persisted here: drafts only rest inside the encrypted vault
export const useApplication = create<ApplicationState>()((set) => ({
  ...emptyDraft(),
  formKey: 0,
  result: null,
  setStep: (step) => set({ step }),
  saveIdentity: (identity) => set({ identity }),
  saveIncome: (income) => set({ income }),
  saveLoan: (loan) => set({ loan }),
  saveCover: (cover) => set({ cover }),
  setStatement: (statement) => set({ statement }),
  setResult: (result) => set({ result }),
  setSubmitted: (publicId, runId) =>
    set((s) =>
      s.result && s.result.mode !== 'TRADITIONAL' && (!runId || s.result.ds.runId === runId)
        ? { result: { ...s.result, submittedId: publicId, submitQueued: false } }
        : {},
    ),
  setSubmitQueued: (runId) =>
    set((s) =>
      s.result && s.result.mode !== 'TRADITIONAL' && s.result.ds.runId === runId
        ? { result: { ...s.result, submitQueued: true } }
        : {},
    ),
  patchDs: (runId, fn) =>
    set((s) =>
      s.result && s.result.mode !== 'TRADITIONAL' && s.result.ds.runId === runId
        ? { result: { ...s.result, ds: fn(s.result.ds) } }
        : {},
    ),
  loadPersona: (p) =>
    set((s) => {
      const { profile } = p;
      return {
        step: 1,
        formKey: s.formKey + 1,
        personaId: p.id,
        identity: {
          fullName: profile.fullName,
          pan: profile.pan,
          aadhaar: profile.aadhaar,
          dob: profile.dob,
          phone: profile.phone,
          email: profile.email,
          pincode: profile.pincode,
        },
        income: {
          employmentType: profile.employmentType,
          monthlyIncome: profile.monthlyIncome,
          existingEmi: profile.existingEmi,
          notes: profile.notes,
        },
        loan: {
          loanAmount: profile.loanAmount,
          tenureMonths: profile.tenureMonths,
          purpose: profile.purpose,
        },
        cover: coverFromProfile(profile),
        statement: statementFile(p.statementFileName, p.statementCsv),
        result: null,
      };
    }),
  restore: (d) => set((s) => ({ ...d, formKey: s.formKey + 1, result: null })),
  reset: () => set((s) => ({ ...emptyDraft(), formKey: s.formKey + 1, result: null })),
}));

export function snapshotOf(s: DraftSnapshot): DraftSnapshot {
  return {
    step: s.step,
    personaId: s.personaId,
    identity: s.identity,
    income: s.income,
    loan: s.loan,
    cover: s.cover,
    statement: s.statement,
  };
}
