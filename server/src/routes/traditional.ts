import {
  computeTraditionalOffer,
  normalizePan,
  rawProfileSchema,
  sha256Hex,
  StatementError,
} from '@datashadow/shared';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError, validationError } from '../middleware/errors';
import { publicId } from '../services/ids';
import { loadPricing } from '../services/pricing';
import type { Repo } from '../services/repo';

const bodySchema = z
  .object({
    profile: rawProfileSchema,
    statementCsv: z
      .string()
      .max(1024 * 1024)
      .nullable()
      .optional(),
  })
  .strict();

// labelled baseline: this route receives everything raw, which is exactly what DataShadow avoids
export function traditionalRouter(repo: Repo): Router {
  const router = Router();
  router.post('/traditional/precheck', async (req, res) => {
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);
    const { profile, statementCsv } = parsed.data;
    const { card, adjustments } = await loadPricing(repo);

    let result;
    try {
      result = computeTraditionalOffer(profile, statementCsv, card, adjustments);
    } catch (err) {
      if (err instanceof StatementError) {
        throw new HttpError(422, `STATEMENT_${err.code}`, err.message);
      }
      throw err;
    }

    const hash = await sha256Hex(normalizePan(profile.pan));
    const blocklistStatus = (await repo.isBlocklisted(hash)) ? 'REVIEW' : 'CLEAR';
    const response = {
      publicId: publicId('TR'),
      offer: result.offer,
      blocklistStatus,
      verifiedIncome: result.exact.verifiedIncome,
      incomeMismatch: result.exact.incomeMismatch,
      rateCardVersion: card.version,
    };
    await repo.saveTraditional({
      publicId: response.publicId,
      rawProfile: { ...profile, statementCsv: statementCsv ?? null },
      result: response,
    });
    res.json(response);
  });
  return router;
}
