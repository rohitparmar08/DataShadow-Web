import {
  BLOCKLISTED_PERSONA_PAN,
  computeTraditionalOffer,
  defaultRateCard,
  PERSONA_BY_ID,
  sha256Hex,
} from '@datashadow/shared';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { defaultAdjustments } from './services/adjustments';
import type { ApplicationRecord } from './services/repo';
import { createMemoryRepo, type MemoryRepo } from './testing/memoryRepo';

const config = {
  jwtSecret: 'test-secret-that-is-long-enough',
  corsOrigins: ['http://localhost:5173'],
};

const sampleApp: ApplicationRecord = {
  publicId: 'DS-SEED-001',
  mode: 'BALANCED',
  ageBand: 'AGE_31_35',
  incomeBand: 'INC_75K_1L',
  emiRatioBand: 'EMI_10_20',
  regionCode: 'KA',
  employmentType: 'SALARIED',
  loanAmountBand: 'LOAN_3L_5L',
  tenureMonths: 36,
  purpose: 'MEDICAL',
  coverOptIn: false,
  riskTier: null,
  repaymentFlag: 'clean',
  panToken: 'abc123',
  blocklistStatus: 'CLEAR',
  notesRedacted: null,
  offerSummary: { annualRatePct: 11.4 },
  status: 'PENDING',
  lenderNote: null,
  createdAt: '2026-12-01T10:00:00.000Z',
};

let repo: MemoryRepo;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  repo = createMemoryRepo({
    blocklist: [await sha256Hex(BLOCKLISTED_PERSONA_PAN)],
    lenders: [
      {
        id: 1,
        email: 'lender@example.com',
        name: 'Demo Lender',
        passwordHash: await bcrypt.hash('demo-password', 4),
      },
    ],
    applications: [{ ...sampleApp }],
  });
  app = createApp({ repo, config, logRequests: false });
});

describe('public routes', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('serves the rate card', async () => {
    const res = await request(app).get('/api/rate-card');
    expect(res.status).toBe(200);
    expect(res.body.version).toBe(1);
    expect(res.body.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.body.data.maxFoir).toEqual({ SALARIED: 0.5, SELF_EMPLOYED: 0.45 });
    expect(res.body.data.baseRatePct.SALARIED.INC_75K_1L.EMI_10_20).toBeTypeOf('number');
  });

  it('returns 503 without a rate card', async () => {
    const empty = createApp({ repo: createMemoryRepo({ card: null }), config, logRequests: false });
    const res = await request(empty).get('/api/rate-card');
    expect(res.status).toBe(503);
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NOT_FOUND');
  });
});

describe('traditional pre-check', () => {
  it('matches the shared pipeline for Priya', async () => {
    const p = PERSONA_BY_ID.priya;
    const res = await request(app)
      .post('/api/traditional/precheck')
      .send({ profile: p.profile, statementCsv: p.statementCsv });
    expect(res.status).toBe(200);
    const direct = computeTraditionalOffer(
      p.profile,
      p.statementCsv,
      defaultRateCard(),
      defaultAdjustments(),
    );
    expect(res.body.offer).toEqual(direct.offer);
    expect(res.body.blocklistStatus).toBe('CLEAR');
    expect(res.body.publicId).toMatch(/^TR-/);
    expect(repo.traditional.at(-1)?.publicId).toBe(res.body.publicId);
  });

  it('flags Kavya for review', async () => {
    const p = PERSONA_BY_ID.kavya;
    const res = await request(app)
      .post('/api/traditional/precheck')
      .send({ profile: p.profile, statementCsv: p.statementCsv });
    expect(res.status).toBe(200);
    expect(res.body.blocklistStatus).toBe('REVIEW');
  });

  it('rejects bad input without echoing values', async () => {
    const p = PERSONA_BY_ID.priya;
    const res = await request(app)
      .post('/api/traditional/precheck')
      .send({ profile: { ...p.profile, pan: 'NOTAPAN123' } });
    expect(res.status).toBe(400);
    expect(res.body.details.fields).toContain('profile.pan');
    expect(JSON.stringify(res.body)).not.toContain('NOTAPAN123');
  });

  it('rejects a broken statement with 422', async () => {
    const p = PERSONA_BY_ID.priya;
    const res = await request(app)
      .post('/api/traditional/precheck')
      .send({ profile: p.profile, statementCsv: 'a,b\n1,2' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('STATEMENT_MISSING_COLUMNS');
  });
});

describe('lender routes', () => {
  it('require a token', async () => {
    expect((await request(app).get('/api/lender/applications')).status).toBe(401);
    expect((await request(app).get('/api/lender/applications/DS-SEED-001')).status).toBe(401);
    expect(
      (
        await request(app)
          .patch('/api/lender/applications/DS-SEED-001')
          .send({ status: 'APPROVED' })
      ).status,
    ).toBe(401);
  });

  it('reject wrong passwords', async () => {
    const res = await request(app)
      .post('/api/lender/login')
      .send({ email: 'lender@example.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('log in, list and update', async () => {
    const login = await request(app)
      .post('/api/lender/login')
      .send({ email: 'lender@example.com', password: 'demo-password' });
    expect(login.status).toBe(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    const list = await request(app).get('/api/lender/applications?status=PENDING').set(auth);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const patch = await request(app)
      .patch('/api/lender/applications/DS-SEED-001')
      .set(auth)
      .send({ status: 'APPROVED', lenderNote: 'Looks good' });
    expect(patch.status).toBe(200);
    expect(patch.body.status).toBe('APPROVED');

    const detail = await request(app).get('/api/lender/applications/DS-SEED-001').set(auth);
    expect(detail.body.lenderNote).toBe('Looks good');

    const missing = await request(app).get('/api/lender/applications/DS-NOPE-999').set(auth);
    expect(missing.status).toBe(404);
  });

  it('serve insights with randomized-response estimates', async () => {
    const login = await request(app)
      .post('/api/lender/login')
      .send({ email: 'lender@example.com', password: 'demo-password' });
    const auth = { Authorization: `Bearer ${login.body.token}` };
    for (let i = 0; i < 40; i++) {
      await repo.saveSignal({
        smokerBit: i % 4 === 0,
        existingLoansBit: i % 2 === 0,
        day: '2026-12-01',
      });
    }
    expect((await request(app).get('/api/lender/insights')).status).toBe(401);
    const res = await request(app).get('/api/lender/insights').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.byIncomeBand).toEqual({ INC_75K_1L: 1 });
    expect(res.body.smokers.n).toBe(40);
    expect(res.body.smokers.low).toBeLessThanOrEqual(res.body.smokers.estimate);
    expect(res.body.smokers.high).toBeGreaterThanOrEqual(res.body.smokers.estimate);
    expect(res.body.existingLoans.n).toBe(40);
  });
});
