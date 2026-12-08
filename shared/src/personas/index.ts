import type { RawProfile } from '../schemas/raw';
import { arjunStatementCsv } from './statements/arjun';
import { kavyaStatementCsv } from './statements/kavya';
import { priyaStatementCsv } from './statements/priya';

export type PersonaId = 'priya' | 'arjun' | 'kavya';

export interface Persona {
  id: PersonaId;
  name: string;
  summary: string;
  expected: string;
  profile: RawProfile;
  statementCsv: string;
  statementFileName: string;
}

export const PERSONAS: readonly Persona[] = [
  {
    id: 'priya',
    name: 'Priya Sharma',
    summary: 'Salaried, 32, Bengaluru, one car loan',
    expected: 'Good offer, Tier 1 cover',
    statementCsv: priyaStatementCsv,
    statementFileName: 'priya-statement.csv',
    profile: {
      fullName: 'Priya Sharma',
      pan: 'BQWPS4821K',
      aadhaar: '4821 3067 5129',
      dob: '1994-03-15',
      phone: '9000000001',
      email: 'priya.sharma@example.com',
      pincode: '560034',
      employmentType: 'SALARIED',
      monthlyIncome: 92_000,
      existingEmi: 11_500,
      notes: 'Planning to redo the kitchen before the festive season.',
      loanAmount: 500_000,
      tenureMonths: 36,
      purpose: 'HOME_RENOVATION',
      coverOptIn: true,
      health: {
        heightCm: 162,
        weightKg: 58,
        smoker: false,
        conditions: [],
        hospitalized2y: false,
      },
    },
  },
  {
    id: 'arjun',
    name: 'Arjun Mehta',
    summary: 'Self-employed, 41, Pune, two business loans',
    expected: 'Higher rate, Tier 3 cover',
    statementCsv: arjunStatementCsv,
    statementFileName: 'arjun-statement.csv',
    profile: {
      fullName: 'Arjun Mehta',
      pan: 'CMRPM7302L',
      aadhaar: '6395 0418 2742',
      dob: '1985-07-22',
      phone: '9000000002',
      email: 'arjun.mehta@example.com',
      pincode: '411014',
      employmentType: 'SELF_EMPLOYED',
      monthlyIncome: 135_000,
      existingEmi: 38_000,
      notes:
        'Income is seasonal, the Diwali quarter is strongest. Reach me on 9000000002 or arjun.mehta@example.com.',
      loanAmount: 800_000,
      tenureMonths: 48,
      purpose: 'DEBT_CONSOLIDATION',
      coverOptIn: true,
      health: {
        heightCm: 172,
        weightKg: 92,
        smoker: true,
        conditions: ['HYPERTENSION'],
        hospitalized2y: false,
      },
    },
  },
  {
    id: 'kavya',
    name: 'Kavya Rao',
    summary: 'Salaried, 27, Patna, no loans',
    expected: 'Offer with manual review',
    statementCsv: kavyaStatementCsv,
    statementFileName: 'kavya-statement.csv',
    profile: {
      fullName: 'Kavya Rao',
      pan: 'DKZPR5519F',
      aadhaar: '2938 4751 0635',
      dob: '1999-05-10',
      phone: '9000000003',
      email: 'kavya.rao@example.com',
      pincode: '800001',
      employmentType: 'SALARIED',
      monthlyIncome: 45_000,
      existingEmi: 0,
      notes: '',
      loanAmount: 200_000,
      tenureMonths: 24,
      purpose: 'WEDDING',
      coverOptIn: false,
      health: null,
    },
  },
];

export const PERSONA_BY_ID: Record<PersonaId, Persona> = Object.fromEntries(
  PERSONAS.map((p) => [p.id, p]),
) as Record<PersonaId, Persona>;

export const BLOCKLISTED_PERSONA_PAN = 'DKZPR5519F';
