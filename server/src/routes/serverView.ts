import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/errors';
import type { Repo } from '../services/repo';

const dsId = z.string().regex(/^DS-[A-Z0-9-]{4,24}$/);
const trId = z.string().regex(/^TR-[A-Z0-9]{4,24}$/);

export function serverViewRouter(repo: Repo): Router {
  const router = Router();
  router.get('/server-view/:publicId', async (req, res) => {
    const id = dsId.safeParse(req.params.publicId);
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'That reference is not valid.');
    const compare = req.query.compare;
    let compareId: string | null = null;
    if (compare !== undefined) {
      const parsed = trId.safeParse(compare);
      if (!parsed.success) throw new HttpError(400, 'INVALID_ID', 'That reference is not valid.');
      compareId = parsed.data;
    }
    const application = await repo.getApplication(id.data);
    if (!application) throw new HttpError(404, 'NOT_FOUND', 'No application with that reference.');
    const [receipts, traditional] = await Promise.all([
      repo.receiptsFor(id.data),
      compareId ? repo.getTraditional(compareId) : Promise.resolve(null),
    ]);
    res.json({ application, receipts, traditional });
  });
  return router;
}
