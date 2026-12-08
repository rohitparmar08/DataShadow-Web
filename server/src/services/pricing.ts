import type { QuoteAdjustment, RateCard } from '@datashadow/shared';
import { HttpError } from '../middleware/errors';
import type { Repo } from './repo';

export async function loadPricing(
  repo: Repo,
): Promise<{ card: RateCard; adjustments: QuoteAdjustment[] }> {
  const [card, adjustments] = await Promise.all([
    repo.getLatestRateCard(),
    repo.getActiveAdjustments(),
  ]);
  if (!card) throw new HttpError(503, 'NO_RATE_CARD', 'Pricing is not available yet.');
  return { card, adjustments };
}
