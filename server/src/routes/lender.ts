import { estimateRandomizedResponse } from '@datashadow/shared';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireLender, signLenderToken } from '../middleware/auth';
import { HttpError, validationError } from '../middleware/errors';
import { APPLICATION_STATUSES, type Repo } from '../services/repo';

const loginSchema = z
  .object({ email: z.string().email().max(200), password: z.string().min(1).max(200) })
  .strict();
const listSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const patchSchema = z
  .object({
    status: z.enum(APPLICATION_STATUSES),
    lenderNote: z.string().trim().max(500).nullable().optional(),
  })
  .strict();
const idSchema = z.string().regex(/^[A-Z]{2,3}-[A-Z0-9-]{4,24}$/);

// compared against when the email is unknown so both paths take about as long
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export function lenderRouter(repo: Repo, jwtSecret: string): Router {
  const router = Router();
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
  });

  router.post('/lender/login', loginLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);
    const user = await repo.findLenderByEmail(parsed.data.email.toLowerCase());
    const ok = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'BAD_CREDENTIALS', 'Email or password is wrong.');
    const token = signLenderToken(jwtSecret, {
      sub: String(user.id),
      email: user.email,
      name: user.name,
    });
    res.json({ token, lender: { email: user.email, name: user.name } });
  });

  const auth = requireLender(jwtSecret);

  router.get('/lender/applications', auth, async (req, res) => {
    const parsed = listSchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);
    const { items, total } = await repo.listApplications(parsed.data);
    res.json({ items, total, page: parsed.data.page, pageSize: parsed.data.pageSize });
  });

  router.get('/lender/insights', auth, async (_req, res) => {
    const counts = await repo.insightCounts();
    const estimate = ({ yes, n }: { yes: number; n: number }) => {
      const { estimate: value, standardError } = estimateRandomizedResponse(yes, n);
      const clamp = (x: number) => Math.min(1, Math.max(0, x));
      return {
        n,
        estimate: value,
        low: clamp(value - 1.96 * standardError),
        high: clamp(value + 1.96 * standardError),
      };
    };
    res.json({
      total: counts.total,
      byIncomeBand: counts.byIncomeBand,
      byRegion: counts.byRegion,
      byRiskTier: counts.byRiskTier,
      byRepayment: counts.byRepayment,
      smokers: estimate(counts.smoker),
      existingLoans: estimate(counts.existingLoans),
    });
  });

  router.get('/lender/applications/:publicId', auth, async (req, res) => {
    const id = idSchema.safeParse(req.params.publicId);
    if (!id.success) throw new HttpError(404, 'NOT_FOUND', 'Application not found.');
    const app = await repo.getApplication(id.data);
    if (!app) throw new HttpError(404, 'NOT_FOUND', 'Application not found.');
    res.json(app);
  });

  router.patch('/lender/applications/:publicId', auth, async (req, res) => {
    const id = idSchema.safeParse(req.params.publicId);
    if (!id.success) throw new HttpError(404, 'NOT_FOUND', 'Application not found.');
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) throw validationError(parsed.error);
    const updated = await repo.updateApplication(id.data, {
      status: parsed.data.status,
      lenderNote: parsed.data.lenderNote || null,
    });
    if (!updated) throw new HttpError(404, 'NOT_FOUND', 'Application not found.');
    res.json(updated);
  });

  return router;
}
