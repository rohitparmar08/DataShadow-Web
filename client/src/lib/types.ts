import type { Offer, RateCard } from '@datashadow/shared';

export type { RateCard };

export type BlocklistStatus = 'CLEAR' | 'REVIEW' | 'UNKNOWN';

export interface TraditionalResponse {
  publicId: string;
  offer: Offer;
  blocklistStatus: BlocklistStatus;
  verifiedIncome: number | null;
  incomeMismatch: boolean;
  rateCardVersion: number;
}

export interface LenderLoginResponse {
  token: string;
  lender: { email: string; name: string };
}

export interface ApplicationRecordDto {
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
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  lenderNote: string | null;
  createdAt: string;
}
