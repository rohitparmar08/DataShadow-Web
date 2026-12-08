import { PrismaClient, type Prisma } from '@prisma/client';
import {
  AGE_BANDS,
  BLOCKLISTED_PERSONA_PAN,
  defaultRateCard,
  EMI_RATIO_BANDS,
  EMPLOYMENT_TYPES,
  INCOME_BANDS,
  LOAN_AMOUNT_BANDS,
  normalizePan,
  PURPOSES,
  randomHex,
  randomizedResponse,
  resolveRule,
  sha256Hex,
  STATE_CODES,
  TENURES,
  toCoarseBand,
  zoneOfState,
  type AgeBand,
  type EmiRatioBand,
  type IncomeBand,
  type RepaymentFlag,
  type RiskTier,
} from '@datashadow/shared';
import bcrypt from 'bcryptjs';
import { defaultAdjustments } from '../src/services/adjustments';

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

const prisma = new PrismaClient();
const BLOCKLIST_SIZE = 50_000;
const SEED_APPLICATIONS = 120;
const SEED_SIGNALS = 120;

let state = 20261208;
function rand(): number {
  state = (state * 1103515245 + 12345) % 2147483648;
  return state / 2147483648;
}
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)]!;
}
function weighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1]![0];
}

async function seedRateCard() {
  const card = defaultRateCard();
  await prisma.rateCard.upsert({
    where: { version: card.version },
    update: {},
    create: {
      version: card.version,
      effectiveFrom: new Date(`${card.effectiveFrom}T00:00:00Z`),
      data: card.data as unknown as Prisma.InputJsonValue,
    },
  });
}

async function seedAdjustments() {
  for (const a of defaultAdjustments()) {
    await prisma.quoteAdjustment.upsert({
      where: { kind_key: { kind: a.kind, key: a.key } },
      update: { rateDeltaBps: a.rateDeltaBps, multiplierDelta: a.multiplierDelta, label: a.label },
      create: { ...a, active: true },
    });
  }
}

async function seedBlocklist() {
  const existing = await prisma.blocklistEntry.count();
  const missing = Math.max(0, BLOCKLIST_SIZE - existing);
  for (let done = 0; done < missing; done += 5000) {
    const size = Math.min(5000, missing - done);
    const data = Array.from({ length: size }, () => {
      const hash = randomHex(32);
      return { hash, prefix: hash.slice(0, 3) };
    });
    await prisma.blocklistEntry.createMany({ data, skipDuplicates: true });
  }
  const hash = await sha256Hex(normalizePan(BLOCKLISTED_PERSONA_PAN));
  await prisma.blocklistEntry.upsert({
    where: { hash },
    update: {},
    create: { hash, prefix: hash.slice(0, 3) },
  });
}

async function seedLender() {
  const email = process.env.LENDER_EMAIL?.toLowerCase();
  const password = process.env.LENDER_PASSWORD;
  if (!email || !password) {
    console.warn('LENDER_EMAIL or LENDER_PASSWORD not set; skipping lender user');
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.lenderUser.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, name: 'Demo Lender' },
  });
}

async function seedApplications() {
  const card = defaultRateCard();
  const adjustments = defaultAdjustments();
  const now = Date.now();
  const rows: Prisma.DsApplicationCreateManyInput[] = [];
  for (let i = 1; i <= SEED_APPLICATIONS; i++) {
    const strict = rand() < 0.3;
    const employmentType = weighted([
      [EMPLOYMENT_TYPES[0], 0.7],
      [EMPLOYMENT_TYPES[1], 0.3],
    ]);
    const age = 21 + Math.floor(rand() * 40);
    const income = Math.round(25_000 + rand() ** 1.8 * 275_000);
    const ratio = rand() ** 1.5 * 55;
    const state = pick(STATE_CODES.filter((s) => s !== 'APS'));
    const purpose = pick(PURPOSES);
    const repaymentFlag = weighted<RepaymentFlag>([
      ['clean', 0.8],
      ['minor', 0.15],
      ['major', 0.05],
    ]);
    const coverOptIn = rand() < 0.55;
    const riskTier = coverOptIn
      ? weighted<RiskTier>([
          [1, 0.5],
          [2, 0.3],
          [3, 0.15],
          [4, 0.05],
        ])
      : null;
    const fineAge = AGE_BANDS.find((b) => age >= b.min && age < (b.max ?? Infinity))!.id;
    const ageBand = (strict ? toCoarseBand('age', age) : fineAge) as AgeBand;
    const fineIncome = INCOME_BANDS.find(
      (b) => income >= b.min && (b.max === null || income < b.max),
    )!.id;
    const fineRatio = EMI_RATIO_BANDS.find(
      (b) => ratio >= b.min && (b.max === null || ratio < b.max),
    )!.id;
    const incomeBand = (strict ? toCoarseBand('income', income) : fineIncome) as IncomeBand;
    const emiRatioBand = (strict ? toCoarseBand('emiRatio', ratio) : fineRatio) as EmiRatioBand;
    const region = strict
      ? ({ kind: 'ZONE', code: zoneOfState(state) } as const)
      : ({ kind: 'STATE', code: state } as const);
    const rule = resolveRule(card, adjustments, {
      employmentType,
      ageBand,
      incomeBand,
      emiRatioBand,
      region,
      purpose,
      repaymentFlag,
      riskTier,
    });
    const status = weighted<'PENDING' | 'APPROVED' | 'REJECTED'>([
      ['PENDING', 0.6],
      ['APPROVED', 0.25],
      ['REJECTED', 0.15],
    ]);
    rows.push({
      publicId: `DS-SEED-${String(i).padStart(3, '0')}`,
      mode: strict ? 'STRICT' : 'BALANCED',
      ageBand,
      incomeBand,
      emiRatioBand,
      regionCode: region.code,
      employmentType,
      loanAmountBand: pick(LOAN_AMOUNT_BANDS).id,
      tenureMonths: pick(TENURES),
      purpose,
      coverOptIn,
      riskTier,
      repaymentFlag,
      panToken: randomHex(16),
      blocklistStatus: rand() < 0.04 ? 'REVIEW' : 'CLEAR',
      notesRedacted: null,
      offerSummary: {
        ruleId: rule.ruleId,
        annualRatePct: rule.annualRatePct,
        incomeMultiplier: rule.incomeMultiplier,
        maxFoir: rule.maxFoir,
        processingFeePct: rule.processingFeePct,
        premiumPerLakhPerYear: rule.premiumPerLakhPerYear,
      },
      status,
      lenderNote: status === 'REJECTED' ? 'Outside current risk appetite' : null,
      createdAt: new Date(now - Math.floor(rand() * 30 * 24 * 3600 * 1000)),
    });
  }
  await prisma.dsApplication.createMany({ data: rows, skipDuplicates: true });
}

async function seedSignals() {
  if ((await prisma.insightSignal.count()) > 0) return;
  const today = new Date();
  const data = Array.from({ length: SEED_SIGNALS }, () => {
    const hasCover = rand() < 0.6;
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - Math.floor(rand() * 30));
    return {
      smokerBit: hasCover ? randomizedResponse(rand() < 0.22, 0.75, rand) : null,
      existingLoansBit: randomizedResponse(rand() < 0.48, 0.75, rand),
      day: new Date(day.toISOString().slice(0, 10)),
    };
  });
  await prisma.insightSignal.createMany({ data });
}

async function main() {
  await seedRateCard();
  await seedAdjustments();
  await seedBlocklist();
  await seedLender();
  await seedApplications();
  await seedSignals();
  const [blocklist, apps, signals] = await Promise.all([
    prisma.blocklistEntry.count(),
    prisma.dsApplication.count(),
    prisma.insightSignal.count(),
  ]);
  console.info(`Seeded: ${blocklist} blocklist hashes, ${apps} applications, ${signals} signals`);
}

main()
  .catch((err: unknown) => {
    console.error(`Seed failed: ${err instanceof Error ? err.name : 'unknown error'}`);
    if (err instanceof Error) console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
