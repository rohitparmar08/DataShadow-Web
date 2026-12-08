import { defaultRateCard, type QuoteAdjustment, type RateCard } from '@datashadow/shared';
import { defaultAdjustments } from '../services/adjustments';
import type {
  ApplicationRecord,
  LenderRecord,
  ReceiptRecord,
  Repo,
  TraditionalRecord,
} from '../services/repo';

export interface MemoryRepo extends Repo {
  traditional: TraditionalRecord[];
  applications: ApplicationRecord[];
  receipts: ReceiptRecord[];
  signals: { smokerBit: boolean | null; existingLoansBit: boolean; day: string }[];
}

export function createMemoryRepo(
  options: {
    card?: RateCard | null;
    adjustments?: QuoteAdjustment[];
    blocklist?: string[];
    lenders?: LenderRecord[];
    applications?: ApplicationRecord[];
  } = {},
): MemoryRepo {
  const card = options.card === undefined ? defaultRateCard() : options.card;
  const adjustments = options.adjustments ?? defaultAdjustments();
  const blocklist = new Set(options.blocklist ?? []);
  const lenders = options.lenders ?? [];
  const applications = options.applications ?? [];
  const traditional: MemoryRepo['traditional'] = [];
  const receipts: ReceiptRecord[] = [];
  const signals: MemoryRepo['signals'] = [];
  const keys = new Map<string, string>();

  return {
    traditional,
    applications,
    receipts,
    signals,
    getLatestRateCard: async () => card,
    getActiveAdjustments: async () => adjustments,
    isBlocklisted: async (hash) => blocklist.has(hash),
    saveTraditional: async (input) => {
      traditional.push({ ...input, createdAt: new Date().toISOString() });
    },
    getTraditional: async (id) => traditional.find((t) => t.publicId === id) ?? null,
    blocklistBucket: async (prefix) => [...blocklist].filter((h) => h.startsWith(prefix)),
    saveReceipt: async (input) => {
      receipts.push({ ...input, createdAt: new Date().toISOString() });
    },
    receiptsFor: async (id) => receipts.filter((r) => r.applicationPublicId === id),
    createApplication: async (publicId, { idempotencyKey, ...input }) => {
      const existingId = keys.get(idempotencyKey);
      const existing = applications.find((a) => a.publicId === existingId);
      if (existing) return { record: existing, created: false };
      const record: ApplicationRecord = {
        ...input,
        publicId,
        status: 'PENDING',
        lenderNote: null,
        createdAt: new Date().toISOString(),
      };
      applications.push(record);
      keys.set(idempotencyKey, publicId);
      return { record, created: true };
    },
    insightCounts: async () => {
      const tally = (key: keyof ApplicationRecord) => {
        const out: Record<string, number> = {};
        for (const a of applications) {
          const k = String(a[key] ?? 'none');
          out[k] = (out[k] ?? 0) + 1;
        }
        return out;
      };
      const smokers = signals.filter((s) => s.smokerBit !== null);
      return {
        total: applications.length,
        byIncomeBand: tally('incomeBand'),
        byRegion: tally('regionCode'),
        byRiskTier: tally('riskTier'),
        byRepayment: tally('repaymentFlag'),
        smoker: { yes: smokers.filter((s) => s.smokerBit).length, n: smokers.length },
        existingLoans: {
          yes: signals.filter((s) => s.existingLoansBit).length,
          n: signals.length,
        },
      };
    },
    saveSignal: async (input) => {
      signals.push(input);
    },
    findLenderByEmail: async (email) => lenders.find((l) => l.email === email) ?? null,
    listApplications: async ({ status, page, pageSize }) => {
      const filtered = applications
        .filter((a) => !status || a.status === status)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return {
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        total: filtered.length,
      };
    },
    getApplication: async (id) => applications.find((a) => a.publicId === id) ?? null,
    updateApplication: async (id, patch) => {
      const app = applications.find((a) => a.publicId === id);
      if (!app) return null;
      Object.assign(app, patch);
      return app;
    },
  };
}
