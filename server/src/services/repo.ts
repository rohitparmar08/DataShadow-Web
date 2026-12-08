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
  findLenderByEmail(email: string): Promise<LenderRecord | null>;
  listApplications(query: ListQuery): Promise<{ items: ApplicationRecord[]; total: number }>;
  getApplication(publicId: string): Promise<ApplicationRecord | null>;
  updateApplication(
    publicId: string,
    patch: { status: ApplicationStatus; lenderNote: string | null },
  ): Promise<ApplicationRecord | null>;
}
