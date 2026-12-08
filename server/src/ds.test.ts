import {
  BLOCKLISTED_PERSONA_PAN,
  buildApplicationSubmit,
  buildQuoteRequest,
  computeOfferFromRule,
  defaultRateCard,
  deriveExact,
  analyzeStatementCsv,
  hashPrefix,
  PERSONA_BY_ID,
  randomId,
  ruleFromQuote,
  sha256Hex,
  tokenize,
  type QuoteResponse,
} from '@datashadow/shared';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { MIN_BUCKET_SIZE } from './routes/ds';
import { createMemoryRepo, type MemoryRepo } from './testing/memoryRepo';

const config = { jwtSecret: 'test-secret-that-is-long-enough', corsOrigins: [] };

let repo: MemoryRepo;
let app: ReturnType<typeof createApp>;

const priya = PERSONA_BY_ID.priya;
const priyaExact = deriveExact(
  priya.profile,
  analyzeStatementCsv(priya.statementCsv, priya.profile.employmentType),
);
const balancedQuote = buildQuoteRequest(priyaExact, 'BALANCED', 1)!;
const strictQuote = buildQuoteRequest(priyaExact, 'STRICT', 1)!;

beforeAll(async () => {
  const others = await Promise.all(['a', 'b', 'c'].map((s) => sha256Hex(s)));
  repo = createMemoryRepo({ blocklist: [await sha256Hex(BLOCKLISTED_PERSONA_PAN), ...others] });
  app = createApp({ repo, config, logRequests: false });
});

describe('PII guard', () => {
  it('rejects a raw PAN in a nested path with 422 and the path', async () => {
    const res = await request(app)
      .post('/api/ds/quote')
      .send({ ...balancedQuote, extra: { applicant: [{ id: priya.profile.pan }] } });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({
      error: 'PII_REJECTED',
      findings: [{ path: 'extra.applicant[0].id', type: 'PAN' }],
    });
  });

  it('rejects an Aadhaar written with spaces', async () => {
    const res = await request(app)
      .post('/api/ds/quote')
      .send({ ...balancedQuote, note: `id ${priya.profile.aadhaar}` });
    expect(res.status).toBe(422);
    expect(res.body.findings).toEqual([{ path: 'note', type: 'AADHAAR' }]);
  });

  it('rejects an email anywhere, even as a key', async () => {
    const a = await request(app)
      .post('/api/ds/tenure-compare')
      .send({ x: [priya.profile.email] });
    expect(a.status).toBe(422);
    expect(a.body.findings).toEqual([{ path: 'x[0]', type: 'EMAIL' }]);
    const b = await request(app)
      .post('/api/ds/signals')
      .send({ [priya.profile.email]: true });
    expect(b.status).toBe(422);
    expect(b.body.findings).toEqual([{ path: '[key]', type: 'EMAIL' }]);
  });

  it('accepts a clean Balanced quote', async () => {
    const res = await request(app).post('/api/ds/quote').send(balancedQuote);
    expect(res.status).toBe(200);
    expect(res.body.ruleId).toMatch(/^v1\|SALARIED\|INC_/);
    expect(res.body.conservative).toBe(false);
  });

  it('rejects an extra key with 400 and no values', async () => {
    const res = await request(app)
      .post('/api/ds/quote')
      .send({ ...balancedQuote, monthlyIncome: 92_000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('SCHEMA_REJECTED');
    expect(res.body.issues).toEqual([{ path: 'monthlyIncome', message: 'Unexpected key' }]);
    expect(JSON.stringify(res.body)).not.toContain('92000');
  });

  it('stores rejected receipts with paths and types only', async () => {
    await request(app)
      .post('/api/ds/quote')
      .send({ ...balancedQuote, deep: { pan: priya.profile.pan, phone: priya.profile.phone } });
    const receipt = repo.receipts.filter((r) => !r.accepted && r.findings).at(-1)!;
    expect(receipt.payload).toBeNull();
    expect(receipt.findings).toEqual([
      { path: 'deep.pan', type: 'PAN' },
      { path: 'deep.phone', type: 'PHONE' },
    ]);
    const stored = JSON.stringify(repo.receipts);
    expect(stored).not.toContain(priya.profile.pan);
    expect(stored).not.toContain(priya.profile.phone);
  });
});

describe('quote', () => {
  it('is more conservative for Strict bands and zone', async () => {
    const b = (await request(app).post('/api/ds/quote').send(balancedQuote)).body as QuoteResponse;
    const s = (await request(app).post('/api/ds/quote').send(strictQuote)).body as QuoteResponse;
    expect(s.conservative).toBe(true);
    expect(s.annualRatePct).toBeGreaterThanOrEqual(b.annualRatePct);
    expect(s.incomeMultiplier).toBeLessThanOrEqual(b.incomeMultiplier);
  });

  it('keeps an accepted receipt with the payload as received', async () => {
    const before = repo.receipts.length;
    await request(app).post('/api/ds/quote').send(balancedQuote);
    const r = repo.receipts.at(-1)!;
    expect(repo.receipts.length).toBe(before + 1);
    expect(r).toMatchObject({ accepted: true, endpoint: 'quote', mode: 'BALANCED' });
    expect(r.payload).toEqual(balancedQuote);
    expect(r.bytes).toBe(Buffer.byteLength(JSON.stringify(balancedQuote)));
  });
});

describe('blocklist range', () => {
  it("finds Kavya's PAN in its bucket but not Priya's", async () => {
    const kavya = await hashPrefix(PERSONA_BY_ID.kavya.profile.pan);
    const kRes = await request(app).post('/api/ds/blocklist/range').send({ prefix: kavya.value });
    expect(kRes.status).toBe(200);
    expect(kRes.body.hashes).toContain(kavya.hash);
    expect(kRes.body.hashes.length).toBeGreaterThanOrEqual(MIN_BUCKET_SIZE);

    const p = await hashPrefix(priya.profile.pan);
    const pRes = await request(app).post('/api/ds/blocklist/range').send({ prefix: p.value });
    expect(pRes.body.hashes).not.toContain(p.hash);
    expect(pRes.body.hashes.length).toBeGreaterThanOrEqual(MIN_BUCKET_SIZE);
    for (const h of pRes.body.hashes as string[])
      expect(h).toMatch(new RegExp(`^${p.value}[0-9a-f]{61}$`));
  });

  it('rejects anything but a 3-char prefix', async () => {
    const res = await request(app).post('/api/ds/blocklist/range').send({ prefix: 'abcd' });
    expect(res.status).toBe(400);
  });
});

describe('applications, tenure and signals', () => {
  const submit = () => {
    const rule = ruleFromQuote({
      ruleId: 'r',
      rateCardVersion: 1,
      annualRatePct: 11.65,
      incomeMultiplier: 12,
      maxFoir: 0.5,
      feePct: 1.5,
      premiumRatePerLakh: 370,
      adjustmentsApplied: [],
      conservative: false,
    });
    const offer = computeOfferFromRule(rule, priyaExact, {
      loanAmount: priya.profile.loanAmount,
      tenureMonths: priya.profile.tenureMonths,
      coverOptIn: true,
    });
    return buildApplicationSubmit({
      quote: balancedQuote,
      panToken: tokenize().value,
      blocklistStatus: 'CLEAR',
      loanAmount: priya.profile.loanAmount,
      notes: 'Call me on 9000000001',
      offer,
      idempotencyKey: randomId(),
    })!;
  };

  it('stores derived fields only and honours the idempotency key', async () => {
    const body = submit();
    const first = await request(app)
      .post('/api/ds/applications')
      .set('Idempotency-Key', body.idempotencyKey)
      .send(body);
    expect(first.status).toBe(200);
    expect(first.body.publicId).toMatch(/^DS-/);
    const again = await request(app)
      .post('/api/ds/applications')
      .set('Idempotency-Key', body.idempotencyKey)
      .send(body);
    expect(again.body.publicId).toBe(first.body.publicId);
    const stored = repo.applications.filter((a) => a.publicId === first.body.publicId);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      regionCode: 'KA',
      panToken: body.panToken,
      notesRedacted: 'Call me on [PHONE]',
    });
    expect(JSON.stringify(stored)).not.toContain(priya.profile.pan);

    const view = await request(app).get(`/api/server-view/${first.body.publicId}`);
    expect(view.status).toBe(200);
    expect(view.body.application.publicId).toBe(first.body.publicId);
    expect(view.body.receipts.length).toBe(2);
    expect(view.body.traditional).toBeNull();
  });

  it('rejects a mismatched idempotency header', async () => {
    const body = submit();
    const res = await request(app)
      .post('/api/ds/applications')
      .set('Idempotency-Key', randomId())
      .send(body);
    expect(res.status).toBe(400);
  });

  it('compares tenures from the band midpoint', async () => {
    const res = await request(app)
      .post('/api/ds/tenure-compare')
      .send({ amountBand: 'LOAN_3L_5L', annualRatePct: 12, tenures: [12, 24] });
    expect(res.status).toBe(200);
    expect(res.body.approximate).toBe(true);
    expect(res.body.rows).toHaveLength(2);
    expect(res.body.rows[0].tenureMonths).toBe(12);
  });

  it('stores signals with the day only and no receipt', async () => {
    const receipts = repo.receipts.length;
    const res = await request(app)
      .post('/api/ds/signals')
      .send({ existingLoansBit: true, smokerBit: false });
    expect(res.status).toBe(200);
    expect(repo.receipts.length).toBe(receipts);
    expect(repo.signals.at(-1)).toEqual({
      smokerBit: false,
      existingLoansBit: true,
      day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it('server view validates ids', async () => {
    expect((await request(app).get('/api/server-view/nope')).status).toBe(400);
    expect((await request(app).get('/api/server-view/DS-ZZZZZZ')).status).toBe(404);
  });
});

describe('rate card version', () => {
  it('answers with the current card', () => {
    expect(defaultRateCard().version).toBe(1);
  });
});
