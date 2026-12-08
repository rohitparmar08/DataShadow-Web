import { PrismaClient, type DsApplication, type Prisma } from '@prisma/client';
import type { QuoteAdjustment, RateCard, RateCardData } from '@datashadow/shared';
import type { ApplicationRecord, Repo } from './repo';

const json = (v: unknown) => (v ?? undefined) as Prisma.InputJsonValue | undefined;

export function toApplicationRecord(row: DsApplication): ApplicationRecord {
  return {
    publicId: row.publicId,
    mode: row.mode,
    ageBand: row.ageBand,
    incomeBand: row.incomeBand,
    emiRatioBand: row.emiRatioBand,
    regionCode: row.regionCode,
    employmentType: row.employmentType,
    loanAmountBand: row.loanAmountBand,
    tenureMonths: row.tenureMonths,
    purpose: row.purpose,
    coverOptIn: row.coverOptIn,
    riskTier: row.riskTier,
    repaymentFlag: row.repaymentFlag,
    panToken: row.panToken,
    blocklistStatus: row.blocklistStatus,
    notesRedacted: row.notesRedacted,
    offerSummary: row.offerSummary,
    status: row.status,
    lenderNote: row.lenderNote,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createPrismaRepo(prisma: PrismaClient): Repo {
  return {
    async getLatestRateCard(): Promise<RateCard | null> {
      const row = await prisma.rateCard.findFirst({ orderBy: { version: 'desc' } });
      if (!row) return null;
      return {
        version: row.version,
        effectiveFrom: row.effectiveFrom.toISOString().slice(0, 10),
        data: row.data as unknown as RateCardData,
      };
    },

    async getActiveAdjustments(): Promise<QuoteAdjustment[]> {
      const rows = await prisma.quoteAdjustment.findMany({ where: { active: true } });
      return rows.map((r) => ({
        kind: r.kind,
        key: r.key,
        rateDeltaBps: r.rateDeltaBps,
        multiplierDelta: r.multiplierDelta,
        label: r.label,
      }));
    },

    async isBlocklisted(hash) {
      const row = await prisma.blocklistEntry.findUnique({ where: { hash } });
      return row !== null;
    },

    async saveTraditional({ publicId, rawProfile, result }) {
      await prisma.traditionalApplication.create({
        data: {
          publicId,
          rawProfile: rawProfile as Prisma.InputJsonValue,
          result: result as Prisma.InputJsonValue,
        },
      });
    },

    async getTraditional(publicId) {
      const row = await prisma.traditionalApplication.findUnique({ where: { publicId } });
      if (!row) return null;
      return {
        publicId: row.publicId,
        rawProfile: row.rawProfile,
        result: row.result,
        createdAt: row.createdAt.toISOString(),
      };
    },

    async blocklistBucket(prefix) {
      const rows = await prisma.blocklistEntry.findMany({
        where: { prefix },
        select: { hash: true },
      });
      return rows.map((r) => r.hash);
    },

    async saveReceipt(input) {
      await prisma.receipt.create({
        data: {
          applicationPublicId: input.applicationPublicId,
          endpoint: input.endpoint,
          mode: input.mode,
          accepted: input.accepted,
          bytes: input.bytes,
          payload: json(input.payload),
          findings: json(input.findings),
        },
      });
    },

    async receiptsFor(applicationPublicId) {
      const rows = await prisma.receipt.findMany({
        where: { applicationPublicId },
        orderBy: { createdAt: 'asc' },
      });
      return rows.map((r) => ({
        applicationPublicId: r.applicationPublicId,
        endpoint: r.endpoint,
        mode: r.mode,
        accepted: r.accepted,
        bytes: r.bytes,
        payload: r.payload,
        findings: r.findings as { path: string; type: string }[] | null,
        createdAt: r.createdAt.toISOString(),
      }));
    },

    async createApplication(publicId, input) {
      const existing = await prisma.dsApplication.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return { record: toApplicationRecord(existing), created: false };
      try {
        const row = await prisma.dsApplication.create({
          data: { ...input, publicId, offerSummary: input.offerSummary as Prisma.InputJsonValue },
        });
        return { record: toApplicationRecord(row), created: true };
      } catch (err) {
        // two submits with the same key raced; the unique index picked a winner
        const raced = await prisma.dsApplication.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (raced) return { record: toApplicationRecord(raced), created: false };
        throw err;
      }
    },

    async insightCounts() {
      const count = async (by: 'incomeBand' | 'regionCode' | 'riskTier' | 'repaymentFlag') => {
        const rows = await prisma.dsApplication.groupBy({ by: [by], _count: { _all: true } });
        return Object.fromEntries(
          rows.map((r) => [String(r[by] ?? 'none'), r._count._all]),
        ) as Record<string, number>;
      };
      const [
        total,
        byIncomeBand,
        byRegion,
        byRiskTier,
        byRepayment,
        smokerN,
        smokerYes,
        loansN,
        loansYes,
      ] = await Promise.all([
        prisma.dsApplication.count(),
        count('incomeBand'),
        count('regionCode'),
        count('riskTier'),
        count('repaymentFlag'),
        prisma.insightSignal.count({ where: { smokerBit: { not: null } } }),
        prisma.insightSignal.count({ where: { smokerBit: true } }),
        prisma.insightSignal.count(),
        prisma.insightSignal.count({ where: { existingLoansBit: true } }),
      ]);
      return {
        total,
        byIncomeBand,
        byRegion,
        byRiskTier,
        byRepayment,
        smoker: { yes: smokerYes, n: smokerN },
        existingLoans: { yes: loansYes, n: loansN },
      };
    },

    async saveSignal({ smokerBit, existingLoansBit, day }) {
      await prisma.insightSignal.create({
        data: { smokerBit, existingLoansBit, day: new Date(`${day}T00:00:00.000Z`) },
      });
    },

    async findLenderByEmail(email) {
      return prisma.lenderUser.findUnique({ where: { email } });
    },

    async listApplications({ status, page, pageSize }) {
      const where = status ? { status } : {};
      const [rows, total] = await Promise.all([
        prisma.dsApplication.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.dsApplication.count({ where }),
      ]);
      return { items: rows.map(toApplicationRecord), total };
    },

    async getApplication(publicId) {
      const row = await prisma.dsApplication.findUnique({ where: { publicId } });
      return row ? toApplicationRecord(row) : null;
    },

    async updateApplication(publicId, patch) {
      const existing = await prisma.dsApplication.findUnique({ where: { publicId } });
      if (!existing) return null;
      const row = await prisma.dsApplication.update({ where: { publicId }, data: patch });
      return toApplicationRecord(row);
    },
  };
}
