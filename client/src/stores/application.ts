import {
  analyzeStatement,
  parseStatementCsv,
  type EmploymentType,
  type FormStep,
  type Persona,
  type StatementAnalysis,
} from '@datashadow/shared';
import { create } from 'zustand';
import type {
  CoverValues,
  IdentityValues,
  IncomeValues,
  LoanValues,
} from '../features/apply/schemas';
import { coverFromProfile } from '../features/apply/schemas';
import type { TraditionalResponse } from '../lib/types';

export interface StatementFile {
  name: string;
  size: number;
  text: string;
  rows: number;
  months: number;
  analysis: StatementAnalysis;
}

export interface ResultState {
  mode: 'TRADITIONAL';
  response: TraditionalResponse;
  declaredIncome: number;
  applicantName: string;
}

interface ApplicationState {
  step: FormStep;
  formKey: number;
  personaId: string | null;
  identity: Partial<IdentityValues>;
  income: Partial<IncomeValues>;
  loan: Partial<LoanValues>;
  cover: CoverValues;
  statement: StatementFile | null;
  result: ResultState | null;
  setStep: (step: FormStep) => void;
  saveIdentity: (v: IdentityValues) => void;
  saveIncome: (v: IncomeValues) => void;
  saveLoan: (v: LoanValues) => void;
  saveCover: (v: CoverValues) => void;
  setStatement: (s: StatementFile | null) => void;
  setResult: (r: ResultState | null) => void;
  loadPersona: (p: Persona) => void;
  reset: () => void;
}

const emptyCover: CoverValues = {
  coverOptIn: false,
  smoker: false,
  conditions: [],
  hospitalized2y: false,
};

export function readStatement(
  name: string,
  text: string,
  employmentType: EmploymentType,
): StatementFile {
  const rows = parseStatementCsv(text);
  const analysis = analyzeStatement(rows, employmentType);
  return {
    name,
    size: new TextEncoder().encode(text).length,
    text,
    rows: rows.length,
    months: analysis.monthsCovered,
    analysis,
  };
}

// deliberately not persisted: this holds the raw profile
export const useApplication = create<ApplicationState>()((set) => ({
  step: 1,
  formKey: 0,
  personaId: null,
  identity: {},
  income: { employmentType: 'SALARIED', notes: '' },
  loan: { tenureMonths: 36 },
  cover: emptyCover,
  statement: null,
  result: null,
  setStep: (step) => set({ step }),
  saveIdentity: (identity) => set({ identity }),
  saveIncome: (income) => set({ income }),
  saveLoan: (loan) => set({ loan }),
  saveCover: (cover) => set({ cover }),
  setStatement: (statement) => set({ statement }),
  setResult: (result) => set({ result }),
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
        statement: readStatement(p.statementFileName, p.statementCsv, profile.employmentType),
        result: null,
      };
    }),
  reset: () =>
    set((s) => ({
      step: 1,
      formKey: s.formKey + 1,
      personaId: null,
      identity: {},
      income: { employmentType: 'SALARIED', notes: '' },
      loan: { tenureMonths: 36 },
      cover: emptyCover,
      statement: null,
      result: null,
    })),
}));
