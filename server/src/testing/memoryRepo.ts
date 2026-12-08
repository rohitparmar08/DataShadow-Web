import { defaultRateCard, type QuoteAdjustment, type RateCard } from '@datashadow/shared';
import { defaultAdjustments } from '../services/adjustments';
import type { ApplicationRecord, LenderRecord, Repo } from '../services/repo';

export interface MemoryRepo extends Repo {
  traditional: { publicId: string; rawProfile: unknown; result: unknown }[];
  applications: ApplicationRecord[];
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

  return {
    traditional,
    applications,
    getLatestRateCard: async () => card,
    getActiveAdjustments: async () => adjustments,
    isBlocklisted: async (hash) => blocklist.has(hash),
    saveTraditional: async (input) => {
      traditional.push(input);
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
