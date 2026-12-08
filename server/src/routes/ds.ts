import {
  applicationSubmitSchema,
  blocklistRangeRequestSchema,
  quoteFor,
  quoteRequestSchema,
  randomHex,
  signalRequestSchema,
  tenureCompareRequestSchema,
  tenureRowsFromBand,
} from '@datashadow/shared';
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { dsHandler } from '../middleware/dsGuard';
import { HttpError } from '../middleware/errors';
import { publicId } from '../services/ids';
import { loadPricing } from '../services/pricing';
import type { Repo } from '../services/repo';

export const MIN_BUCKET_SIZE = 32;

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

// decoys with the same prefix pad every bucket, so the response size says nothing about it
function padBucket(prefix: string, hashes: string[]): string[] {
  const out = [...hashes];
  while (out.length < MIN_BUCKET_SIZE) out.push(prefix + randomHex(31).slice(0, 61));
  return shuffle(out);
}

export function dsRouter(repo: Repo): Router {
  const router = Router();

  router.post(
    '/quote',
    ...dsHandler(repo, 'quote', quoteRequestSchema, async (data) => {
      const { card, adjustments } = await loadPricing(repo);
      return { body: quoteFor(card, adjustments, data) };
    }),
  );

  router.post(
    '/blocklist/range',
    rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }),
    ...dsHandler(repo, 'blocklist/range', blocklistRangeRequestSchema, async ({ prefix }) => ({
      body: { hashes: padBucket(prefix, await repo.blocklistBucket(prefix)) },
    })),
  );

  router.post(
    '/applications',
    ...dsHandler(repo, 'applications', applicationSubmitSchema, async (data, req) => {
      const header = req.get('Idempotency-Key');
      if (header && header !== data.idempotencyKey) {
        throw new HttpError(400, 'IDEMPOTENCY_MISMATCH', 'Idempotency-Key does not match.');
      }
      const { record } = await repo.createApplication(publicId('DS'), {
        idempotencyKey: data.idempotencyKey,
        mode: data.mode,
        ageBand: data.ageBand,
        incomeBand: data.incomeBand,
        emiRatioBand: data.emiRatioBand,
        regionCode: data.mode === 'BALANCED' ? data.regionCode : data.zone,
        employmentType: data.employmentType,
        loanAmountBand: data.loanAmountBand,
        tenureMonths: data.tenureMonths,
        purpose: data.purpose,
        coverOptIn: data.coverOptIn,
        riskTier: data.riskTier ?? null,
        repaymentFlag: data.repaymentFlag,
        panToken: data.panToken,
        blocklistStatus: data.blocklistStatus,
        notesRedacted: data.mode === 'BALANCED' ? (data.notesRedacted ?? null) : null,
        offerSummary: data.offerSummary,
      });
      return { body: { publicId: record.publicId }, applicationPublicId: record.publicId };
    }),
  );

  router.post(
    '/tenure-compare',
    ...dsHandler(repo, 'tenure-compare', tenureCompareRequestSchema, async (data) => ({
      body: { rows: tenureRowsFromBand(data), approximate: true },
    })),
  );

  // no receipt and no timestamp: a stored time could be matched against the submit
  router.post(
    '/signals',
    ...dsHandler(repo, 'signals', signalRequestSchema, async (data) => {
      await repo.saveSignal({
        smokerBit: data.smokerBit ?? null,
        existingLoansBit: data.existingLoansBit,
        day: new Date().toISOString().slice(0, 10),
      });
      return { body: { ok: true }, storeReceipt: false };
    }),
  );

  return router;
}
