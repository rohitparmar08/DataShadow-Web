export const SENSITIVITY_CATEGORIES = [
  'IDENTITY',
  'FINANCIAL',
  'HEALTH',
  'CONTACT',
  'LOCATION',
  'NONE',
] as const;
export type SensitivityCategory = (typeof SENSITIVITY_CATEGORIES)[number];

export const SENSITIVITY_LEVELS = ['HIGH', 'MEDIUM', 'LOW', 'NONE'] as const;
export type SensitivityLevel = (typeof SENSITIVITY_LEVELS)[number];

export const MODES = ['TRADITIONAL', 'BALANCED', 'STRICT'] as const;
export type Mode = (typeof MODES)[number];
export type PrivateMode = Exclude<Mode, 'TRADITIONAL'>;

export const EMPLOYMENT_TYPES = ['SALARIED', 'SELF_EMPLOYED'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const PURPOSES = [
  'MEDICAL',
  'EDUCATION',
  'HOME_RENOVATION',
  'WEDDING',
  'TRAVEL',
  'DEBT_CONSOLIDATION',
  'OTHER',
] as const;
export type Purpose = (typeof PURPOSES)[number];

export const CONDITIONS = [
  'DIABETES',
  'HYPERTENSION',
  'HEART_DISEASE',
  'ASTHMA',
  'THYROID',
] as const;
export type Condition = (typeof CONDITIONS)[number];

export const TENURES = [12, 24, 36, 48, 60] as const;
export type Tenure = (typeof TENURES)[number];

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  SALARIED: 'Salaried',
  SELF_EMPLOYED: 'Self-employed',
};

export const PURPOSE_LABELS: Record<Purpose, string> = {
  MEDICAL: 'Medical',
  EDUCATION: 'Education',
  HOME_RENOVATION: 'Home renovation',
  WEDDING: 'Wedding',
  TRAVEL: 'Travel',
  DEBT_CONSOLIDATION: 'Debt consolidation',
  OTHER: 'Other',
};

export const CONDITION_LABELS: Record<Condition, string> = {
  DIABETES: 'Diabetes',
  HYPERTENSION: 'Hypertension',
  HEART_DISEASE: 'Heart disease',
  ASTHMA: 'Asthma',
  THYROID: 'Thyroid disorder',
};

export const MODE_LABELS: Record<Mode, string> = {
  TRADITIONAL: 'Traditional',
  BALANCED: 'Balanced',
  STRICT: 'Strict',
};

export const CATEGORY_LABELS: Record<SensitivityCategory, string> = {
  IDENTITY: 'Identity',
  FINANCIAL: 'Financial',
  HEALTH: 'Health',
  CONTACT: 'Contact',
  LOCATION: 'Location',
  NONE: 'None',
};

export type FieldId =
  | 'fullName'
  | 'pan'
  | 'aadhaar'
  | 'dob'
  | 'phone'
  | 'email'
  | 'pincode'
  | 'employmentType'
  | 'monthlyIncome'
  | 'statement'
  | 'existingEmi'
  | 'notes'
  | 'loanAmount'
  | 'tenureMonths'
  | 'purpose'
  | 'coverOptIn'
  | 'heightCm'
  | 'weightKg'
  | 'smoker'
  | 'conditions'
  | 'hospitalized2y';

export type FormStep = 1 | 2 | 3 | 4;

export const FORM_STEPS: { step: FormStep; title: string }[] = [
  { step: 1, title: 'Identity' },
  { step: 2, title: 'Income' },
  { step: 3, title: 'Loan' },
  { step: 4, title: 'Cover' },
];

export type InputKind =
  | 'text'
  | 'date'
  | 'tel'
  | 'email'
  | 'number'
  | 'money'
  | 'select'
  | 'textarea'
  | 'file'
  | 'toggle'
  | 'multiselect';

export type HandlingKind =
  'STAYS_LOCAL' | 'DERIVED' | 'PRIVATE_LOOKUP' | 'NOT_SENT' | 'SENT' | 'REDACTED';

export interface FieldHandling {
  kind: HandlingKind;
  sends: string | null;
  note: string;
}

export interface FieldDef {
  id: FieldId;
  label: string;
  step: FormStep;
  name: string;
  autocomplete: string;
  inputType: InputKind;
  category: SensitivityCategory;
  level: SensitivityLevel;
  purpose: string;
  liveScan?: boolean;
  handling: Record<PrivateMode, FieldHandling>;
}

const same = (h: FieldHandling): Record<PrivateMode, FieldHandling> => ({
  BALANCED: h,
  STRICT: h,
});

export const FIELDS: readonly FieldDef[] = [
  {
    id: 'fullName',
    label: 'Full name',
    step: 1,
    name: 'fullName',
    autocomplete: 'name',
    inputType: 'text',
    category: 'IDENTITY',
    level: 'MEDIUM',
    purpose: 'Local summary',
    handling: same({ kind: 'STAYS_LOCAL', sends: null, note: 'Used only for your summary' }),
  },
  {
    id: 'pan',
    label: 'PAN',
    step: 1,
    name: 'pan',
    autocomplete: 'off',
    inputType: 'text',
    category: 'IDENTITY',
    level: 'HIGH',
    purpose: 'Blocklist check',
    handling: same({
      kind: 'PRIVATE_LOOKUP',
      sends: 'hash prefix + random token',
      note: 'Checked with a 3-character hash prefix; matched in the browser',
    }),
  },
  {
    id: 'aadhaar',
    label: 'Aadhaar number',
    step: 1,
    name: 'aadhaar',
    autocomplete: 'off',
    inputType: 'text',
    category: 'IDENTITY',
    level: 'HIGH',
    purpose: 'Format check',
    handling: same({ kind: 'STAYS_LOCAL', sends: null, note: 'Checksum verified in the browser' }),
  },
  {
    id: 'dob',
    label: 'Date of birth',
    step: 1,
    name: 'dob',
    autocomplete: 'bday',
    inputType: 'date',
    category: 'IDENTITY',
    level: 'MEDIUM',
    purpose: 'Age rule',
    handling: {
      BALANCED: { kind: 'DERIVED', sends: 'ageBand', note: 'Sent as a 5-year age band' },
      STRICT: { kind: 'DERIVED', sends: 'ageBandCoarse', note: 'Sent as a wide age band' },
    },
  },
  {
    id: 'phone',
    label: 'Mobile number',
    step: 1,
    name: 'phone',
    autocomplete: 'tel',
    inputType: 'tel',
    category: 'CONTACT',
    level: 'MEDIUM',
    purpose: 'Contact later',
    handling: same({ kind: 'NOT_SENT', sends: null, note: 'Not needed for a pre-check' }),
  },
  {
    id: 'email',
    label: 'Email',
    step: 1,
    name: 'email',
    autocomplete: 'email',
    inputType: 'email',
    category: 'CONTACT',
    level: 'MEDIUM',
    purpose: 'Contact later',
    handling: same({ kind: 'NOT_SENT', sends: null, note: 'Not needed for a pre-check' }),
  },
  {
    id: 'pincode',
    label: 'PIN code',
    step: 1,
    name: 'pincode',
    autocomplete: 'postal-code',
    inputType: 'text',
    category: 'LOCATION',
    level: 'LOW',
    purpose: 'Regional pricing',
    handling: {
      BALANCED: { kind: 'DERIVED', sends: 'regionCode', note: 'Sent as a state code' },
      STRICT: { kind: 'DERIVED', sends: 'zone', note: 'Sent as a postal zone' },
    },
  },
  {
    id: 'employmentType',
    label: 'Employment type',
    step: 2,
    name: 'employmentType',
    autocomplete: 'off',
    inputType: 'select',
    category: 'NONE',
    level: 'NONE',
    purpose: 'Pricing',
    handling: same({ kind: 'SENT', sends: 'employmentType', note: 'Not sensitive' }),
  },
  {
    id: 'monthlyIncome',
    label: 'Declared monthly income',
    step: 2,
    name: 'monthlyIncome',
    autocomplete: 'off',
    inputType: 'money',
    category: 'FINANCIAL',
    level: 'HIGH',
    purpose: 'Eligibility',
    handling: {
      BALANCED: { kind: 'DERIVED', sends: 'incomeBand', note: 'Sent as an income band' },
      STRICT: { kind: 'DERIVED', sends: 'incomeBandCoarse', note: 'Sent as a wide income band' },
    },
  },
  {
    id: 'statement',
    label: 'Bank statement (CSV)',
    step: 2,
    name: 'statement',
    autocomplete: 'off',
    inputType: 'file',
    category: 'FINANCIAL',
    level: 'HIGH',
    purpose: 'Verify income, EMIs, bounces',
    handling: same({
      kind: 'STAYS_LOCAL',
      sends: null,
      note: 'Analysed in a background worker in the browser',
    }),
  },
  {
    id: 'existingEmi',
    label: 'Existing EMIs per month',
    step: 2,
    name: 'existingEmi',
    autocomplete: 'off',
    inputType: 'money',
    category: 'FINANCIAL',
    level: 'HIGH',
    purpose: 'FOIR check',
    handling: {
      BALANCED: { kind: 'DERIVED', sends: 'emiRatioBand', note: 'Sent as an EMI-to-income band' },
      STRICT: { kind: 'DERIVED', sends: 'emiRatioBandCoarse', note: 'Sent as a wide EMI band' },
    },
  },
  {
    id: 'notes',
    label: 'Anything else for the lender',
    step: 2,
    name: 'notes',
    autocomplete: 'off',
    inputType: 'textarea',
    category: 'NONE',
    level: 'LOW',
    purpose: 'Context',
    liveScan: true,
    handling: {
      BALANCED: {
        kind: 'REDACTED',
        sends: 'notesRedacted',
        note: 'Sent with personal data removed',
      },
      STRICT: { kind: 'NOT_SENT', sends: null, note: 'Free text is not sent in Strict' },
    },
  },
  {
    id: 'loanAmount',
    label: 'Loan amount',
    step: 3,
    name: 'loanAmount',
    autocomplete: 'off',
    inputType: 'money',
    category: 'FINANCIAL',
    level: 'MEDIUM',
    purpose: 'Offer',
    handling: same({
      kind: 'DERIVED',
      sends: 'loanAmountBand',
      note: 'Band shown to the lender only; the exact offer is computed locally',
    }),
  },
  {
    id: 'tenureMonths',
    label: 'Tenure',
    step: 3,
    name: 'tenureMonths',
    autocomplete: 'off',
    inputType: 'select',
    category: 'NONE',
    level: 'NONE',
    purpose: 'Offer',
    handling: same({ kind: 'SENT', sends: 'tenureMonths', note: 'Not sensitive' }),
  },
  {
    id: 'purpose',
    label: 'Purpose',
    step: 3,
    name: 'purpose',
    autocomplete: 'off',
    inputType: 'select',
    category: 'NONE',
    level: 'LOW',
    purpose: 'Pricing',
    handling: same({ kind: 'SENT', sends: 'purpose', note: 'Picked from a fixed list' }),
  },
  {
    id: 'coverOptIn',
    label: 'Add loan cover',
    step: 4,
    name: 'coverOptIn',
    autocomplete: 'off',
    inputType: 'toggle',
    category: 'NONE',
    level: 'NONE',
    purpose: 'Premium',
    handling: same({ kind: 'SENT', sends: 'coverOptIn', note: 'Not sensitive' }),
  },
  {
    id: 'heightCm',
    label: 'Height (cm)',
    step: 4,
    name: 'heightCm',
    autocomplete: 'off',
    inputType: 'number',
    category: 'HEALTH',
    level: 'HIGH',
    purpose: 'Premium',
    handling: same({ kind: 'DERIVED', sends: 'riskTier', note: 'Folded into a risk tier' }),
  },
  {
    id: 'weightKg',
    label: 'Weight (kg)',
    step: 4,
    name: 'weightKg',
    autocomplete: 'off',
    inputType: 'number',
    category: 'HEALTH',
    level: 'HIGH',
    purpose: 'Premium',
    handling: same({ kind: 'DERIVED', sends: 'riskTier', note: 'Folded into a risk tier' }),
  },
  {
    id: 'smoker',
    label: 'Tobacco use',
    step: 4,
    name: 'smoker',
    autocomplete: 'off',
    inputType: 'toggle',
    category: 'HEALTH',
    level: 'HIGH',
    purpose: 'Premium',
    handling: same({
      kind: 'DERIVED',
      sends: 'riskTier',
      note: 'Folded into a risk tier; insights get a randomised answer',
    }),
  },
  {
    id: 'conditions',
    label: 'Existing conditions',
    step: 4,
    name: 'conditions',
    autocomplete: 'off',
    inputType: 'multiselect',
    category: 'HEALTH',
    level: 'HIGH',
    purpose: 'Premium',
    handling: same({ kind: 'DERIVED', sends: 'riskTier', note: 'Folded into a risk tier' }),
  },
  {
    id: 'hospitalized2y',
    label: 'Hospitalised in last 2 years',
    step: 4,
    name: 'hospitalized2y',
    autocomplete: 'off',
    inputType: 'toggle',
    category: 'HEALTH',
    level: 'HIGH',
    purpose: 'Premium',
    handling: same({ kind: 'DERIVED', sends: 'riskTier', note: 'Folded into a risk tier' }),
  },
];

export const FIELD_BY_ID: Record<FieldId, FieldDef> = Object.fromEntries(
  FIELDS.map((f) => [f.id, f]),
) as Record<FieldId, FieldDef>;

export function fieldsForStep(step: FormStep): FieldDef[] {
  return FIELDS.filter((f) => f.step === step);
}
