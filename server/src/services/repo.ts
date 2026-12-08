import type { QuoteAdjustment, RateCard } from '@datashadow/shared';

export const APPLICATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type BlocklistStatus = 'CLEAR' | 'REVIEW' | 'UNKNOWN';

export interface ApplicationRecord {
  publicId: string;
  mode: string;
  ageBand: string;
  incomeBand: string;
  emiRatioBand: string;
  regionCode: string | null;
  employmentType: string;
  loanAmountBand: string;
  tenureMonths: number;
  purpose: string;
  coverOptIn: boolean;
  riskTier: number | null;
  repaymentFlag: string;
  panToken: string;
  blocklistStatus: BlocklistStatus;
  notesRedacted: string | null;
  offerSummary: unknown;
  status: ApplicationStatus;
  lenderNote: string | null;
  createdAt: string;
}

export interface LenderRecord {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
}

export type NewApplication = Omit<
  ApplicationRecord,
  'publicId' | 'status' | 'lenderNote' | 'createdAt'
> & { idempotencyKey: string };

export interface ReceiptInput {
  applicationPublicId: string | null;
  endpoint: string;
  mode: string;
  accepted: boolean;
  bytes: number;
  payload: unknown;
  findings: { path: string; type: string }[] | null;
}

export interface ReceiptRecord extends ReceiptInput {
  createdAt: string;
}

export interface TraditionalRecord {
  publicId: string;
  rawProfile: unknown;
  result: unknown;
  createdAt: string;
}

export interface InsightCounts {
  total: number;
  byIncomeBand: Record<string, number>;
  byRegion: Record<string, number>;
  byRiskTier: Record<string, number>;
  byRepayment: Record<string, number>;
  smoker: { yes: number; n: number };
  existingLoans: { yes: number; n: number };
}

export interface ListQuery {
  status?: ApplicationStatus;
  page: number;
  pageSize: number;
}

export interface Repo {
  getLatestRateCard(): Promise<RateCard | null>;
  getActiveAdjustments(): Promise<QuoteAdjustment[]>;
  isBlocklisted(hash: string): Promise<boolean>;
  saveTraditional(input: { publicId: string; rawProfile: unknown; result: unknown }): Promise<void>;
  getTraditional(publicId: string): Promise<TraditionalRecord | null>;
  blocklistBucket(prefix: string): Promise<string[]>;
  saveReceipt(input: ReceiptInput): Promise<void>;
  receiptsFor(applicationPublicId: string): Promise<ReceiptRecord[]>;
  createApplication(
    publicId: string,
    input: NewApplication,
  ): Promise<{ record: ApplicationRecord; created: boolean }>;
  insightCounts(): Promise<InsightCounts>;
  saveSignal(input: {
    smokerBit: boolean | null;
    existingLoansBit: boolean;
    day: string;
  }): Promise<void>;
  findLenderByEmail(email: string): Promise<LenderRecord | null>;
  listApplications(query: ListQuery): Promise<{ items: ApplicationRecord[]; total: number }>;
  getApplication(publicId: string): Promise<ApplicationRecord | null>;
  updateApplication(
    publicId: string,
    patch: { status: ApplicationStatus; lenderNote: string | null },
  ): Promise<ApplicationRecord | null>;
}
