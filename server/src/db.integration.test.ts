import { PrismaClient } from '@prisma/client';
import { PERSONA_BY_ID } from '@datashadow/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { createPrismaRepo } from './services/prismaRepo';

const url = process.env.TEST_DATABASE_URL;

if (!url) {
  console.warn('TEST_DATABASE_URL is not set, skipping database integration tests');
}

// a hosted database can take several seconds to wake from idle on the first query
describe.skipIf(!url)('database integration', { timeout: 30_000 }, () => {
  const prisma = new PrismaClient({ datasources: { db: { url: url ?? '' } } });
  const app = createApp({
    repo: createPrismaRepo(prisma),
    config: { jwtSecret: 'integration-secret-long-enough', corsOrigins: [] },
    logRequests: false,
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('serves the seeded rate card', async () => {
    const res = await request(app).get('/api/rate-card');
    expect(res.status).toBe(200);
    expect(res.body.version).toBeGreaterThanOrEqual(1);
  });

  it('flags Kavya against the seeded blocklist', async () => {
    const p = PERSONA_BY_ID.kavya;
    const res = await request(app)
      .post('/api/traditional/precheck')
      .send({ profile: p.profile, statementCsv: p.statementCsv });
    expect(res.status).toBe(200);
    expect(res.body.blocklistStatus).toBe('REVIEW');
  });
});
