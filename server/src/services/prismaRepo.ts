import { PrismaClient, type DsApplication, type Prisma } from '@prisma/client';
import type { QuoteAdjustment, RateCard, RateCardData } from '@datashadow/shared';
import type { ApplicationRecord, Repo } from './repo';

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
