import type { FieldId, SensitivityLevel } from '../fields';

export const COMPUTATION_IDS = [
  'analyzeStatement',
  'computeAge',
  'computeEmiRatio',
  'computeRiskTier',
  'resolveRegion',
  'panBlocklistCheck',
  'fetchBindingQuote',
  'computeOffer',
  'tenureComparison',
  'submitApplication',
  'sendInsightSignals',
] as const;
export type ComputationId = (typeof COMPUTATION_IDS)[number];

export interface DerivedInput {
  id: string;
  level: SensitivityLevel;
  // level of what would actually travel if this input were sent
  transformedLevel: SensitivityLevel;
  sendsAs?: string;
}

export interface FixedTransform {
  field: string;
  to: string;
  note: string;
}

export interface Computation {
  id: ComputationId | string;
  label: string;
  fields: FieldId[];
  derived: DerivedInput[];
  // fields whose representation goes to the server; optional ones are dropped when the mode forbids them
  sends: { field: FieldId; optional?: boolean }[];
  needsServerData: boolean;
  serverData: string | null;
  exactMatch: boolean;
  heavy: boolean;
  outputs: string[];
  randomized?: FixedTransform[];
}

const QUOTE_FIELDS: FieldId[] = [
  'dob',
  'monthlyIncome',
  'existingEmi',
  'pincode',
  'employmentType',
  'purpose',
  'tenureMonths',
  'coverOptIn',
  'heightCm',
  'weightKg',
  'smoker',
  'conditions',
  'hospitalized2y',
];

const REPAYMENT: DerivedInput = { id: 'repaymentFlag', level: 'LOW', transformedLevel: 'LOW' };

export const COMPUTATIONS: readonly Computation[] = [
  {
    id: 'analyzeStatement',
    label: 'Analyse bank statement',
    fields: ['statement', 'employmentType'],
    derived: [],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: true,
    outputs: ['verifiedIncome', 'existingEmi', 'bounces', 'repaymentFlag'],
  },
  {
    id: 'computeAge',
    label: 'Work out age',
    fields: ['dob'],
    derived: [],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: false,
    outputs: ['age', 'ageBand'],
  },
  {
    id: 'computeEmiRatio',
    label: 'Work out EMI-to-income ratio',
    fields: ['monthlyIncome', 'existingEmi'],
    derived: [{ id: 'statementResult', level: 'HIGH', transformedLevel: 'HIGH' }],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: false,
    outputs: ['emiRatioPct', 'emiRatioBand'],
  },
  {
    id: 'computeRiskTier',
    label: 'Work out cover risk tier',
    fields: ['heightCm', 'weightKg', 'smoker', 'conditions', 'hospitalized2y'],
    derived: [],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: false,
    outputs: ['riskTier'],
  },
  {
    id: 'resolveRegion',
    label: 'Map PIN code to region',
    fields: ['pincode'],
    derived: [],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: false,
    outputs: ['regionCode', 'zone'],
  },
  {
    id: 'panBlocklistCheck',
    label: 'Check PAN against the blocklist',
    fields: ['pan'],
    derived: [],
    sends: [{ field: 'pan' }],
    needsServerData: true,
    serverData: 'The blocklist, which is too big and too sensitive to ship to browsers',
    exactMatch: true,
    heavy: false,
    outputs: ['blocklistStatus'],
  },
  {
    id: 'fetchBindingQuote',
    label: 'Fetch the binding quote rule',
    fields: QUOTE_FIELDS,
    derived: [REPAYMENT],
    sends: QUOTE_FIELDS.map((field) => ({ field })),
    needsServerData: true,
    serverData: 'Server-only pricing adjustments',
    exactMatch: false,
    heavy: false,
    outputs: ['rule'],
  },
  {
    id: 'computeOffer',
    label: 'Work out the exact offer',
    fields: ['monthlyIncome', 'existingEmi', 'loanAmount', 'tenureMonths'],
    derived: [
      { id: 'rule', level: 'NONE', transformedLevel: 'NONE' },
      { id: 'statementResult', level: 'HIGH', transformedLevel: 'HIGH' },
    ],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: false,
    outputs: ['offer'],
  },
  {
    id: 'tenureComparison',
    label: 'Compare tenures',
    fields: [],
    derived: [
      { id: 'eligibleAmount', level: 'MEDIUM', transformedLevel: 'LOW', sendsAs: 'amountBand' },
      { id: 'annualRatePct', level: 'NONE', transformedLevel: 'NONE' },
    ],
    sends: [],
    needsServerData: false,
    serverData: null,
    exactMatch: false,
    heavy: true,
    outputs: ['tenureRows'],
  },
  {
    id: 'submitApplication',
    label: 'Send pre-check to lender',
    fields: [...QUOTE_FIELDS, 'pan', 'loanAmount', 'notes'],
    derived: [REPAYMENT, { id: 'offerSummary', level: 'MEDIUM', transformedLevel: 'LOW' }],
    sends: [
      ...QUOTE_FIELDS.map((field) => ({ field })),
      { field: 'pan' },
      { field: 'loanAmount' },
      { field: 'notes', optional: true },
    ],
    needsServerData: true,
    serverData: "The lender's review queue",
    exactMatch: false,
    heavy: false,
    outputs: ['publicId'],
  },
  {
    id: 'sendInsightSignals',
    label: 'Send anonymous insight signals',
    fields: ['smoker', 'existingEmi'],
    derived: [],
    sends: [],
    needsServerData: true,
    serverData: 'Aggregate insights across many applicants',
    exactMatch: false,
    heavy: false,
    outputs: [],
    randomized: [
      { field: 'smoker', to: 'smokerBit', note: 'Randomized response, only when cover is on' },
      { field: 'existingEmi', to: 'existingLoansBit', note: 'Randomized response' },
    ],
  },
];

export const COMPUTATION_BY_ID = Object.fromEntries(COMPUTATIONS.map((c) => [c.id, c])) as Record<
  ComputationId,
  Computation
>;
