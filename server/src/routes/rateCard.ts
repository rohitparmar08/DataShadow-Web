import { Router } from 'express';
import { HttpError } from '../middleware/errors';
import type { Repo } from '../services/repo';

export function rateCardRouter(repo: Repo): Router {
  const router = Router();
  router.get('/rate-card', async (_req, res) => {
    const card = await repo.getLatestRateCard();
    if (!card) throw new HttpError(503, 'NO_RATE_CARD', 'Pricing is not available yet.');
    res.set('Cache-Control', 'public, max-age=300');
    res.json(card);
  });
  return router;
}
