import {
  bandsFromExact,
  buildApplicationSubmit,
  buildQuoteRequest,
  buildSignalRequest,
  buildTenureCompareRequest,
  COMPUTATION_BY_ID,
  computeOfferFromRule,
  decide,
  hashPrefix,
  ineligibleOffer,
  randomId,
  resolveRule,
  ruleFromQuote,
  ruleInputFromBands,
  ruleInputFromQuote,
  secureRandom,
  TENURES,
  tenureRows,
  tokenize,
  type ComputationId,
  type Decision,
  type ExactDerived,
  type LoanRequest,
  type Offer,
  type PrivateMode,
  type QuoteRequest,
  type QuoteResponse,
  type RawProfile,
  type SensitivityLevel,
  type TenureRow,
} from '@datashadow/shared';
import { api } from '../../lib/api';
import { compute } from '../../lib/compute';
import { loadRateCard } from '../../lib/rateCard';
import { enqueue } from '../../outbox/outbox';
import { useDecisions } from '../../stores/decisions';
import * as vault from '../../vault/vault';

export type LookupStatus = 'CLEAR' | 'REVIEW' | 'PENDING';
export type Pricing = 'LIVE' | 'INDICATIVE' | 'NONE';

export interface DsSubmitContext {
  quote: QuoteRequest;
  panToken: string;
  blocklistStatus: 'CLEAR' | 'REVIEW';
  loanAmount: number;
  notes: string;
  offer: Offer;
  idempotencyKey: string;
  exact: ExactDerived;
  smoker: boolean | null;
}

export interface DsResult {
  runId: string;
  mode: PrivateMode;
  offer: Offer | null;
  pricing: Pricing;
  rateCard: { version: number; fetchedAt: number } | null;
  blocklistStatus: LookupStatus;
  ruleId: string | null;
  conservative: boolean;
  verifiedIncome: number | null;
  incomeMismatch: boolean;
  monthsCovered: number | null;
  tenure: { rows: TenureRow[]; approximate: boolean } | null;
  submit: DsSubmitContext | null;
  liveUpdate: { previousRatePct: number | null; newRatePct: number } | null;
}

export interface StepContext {
  mode: PrivateMode;
  classifications: Partial<Record<string, { level: SensitivityLevel }>>;
  online: boolean;
  lowEnd: boolean;
}

export interface PreCheckInput extends StepContext {
  profile: RawProfile;
  statementText: string | null;
}

export class PreCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreCheckError';
  }
}

const encoder = new TextEncoder();
export const bytes = (v: unknown) => encoder.encode(JSON.stringify(v)).length;

export function traditionalBytesFor(profile: RawProfile, statementText: string | null): number {
  return bytes({ profile, statementCsv: statementText });
}

export function recordDecision(
  id: ComputationId,
  d: Decision,
  durationMs: number,
  bytesSent: number,
  note?: string,
) {
  useDecisions.getState().add({
    computationId: id,
    label: COMPUTATION_BY_ID[id].label,
    placement: d.placement,
    reason: note ? `${d.reason} ${note}` : d.reason,
    transforms: d.transforms,
    durationMs,
    bytesSent,
  });
}

export function decisionFor(id: ComputationId, ctx: StepContext): Decision {
  return decide(id, {
    mode: ctx.mode,
    classifications: ctx.classifications,
    online: ctx.online,
    device: { lowEnd: ctx.lowEnd },
  });
}

async function step<T>(
  id: ComputationId,
  ctx: StepContext,
  run: (d: Decision) => Promise<{ value: T; bytesSent?: number }>,
  deferred?: () => Promise<T>,
): Promise<T> {
  const d = decisionFor(id, ctx);
  if (d.placement === 'BLOCKED') {
    recordDecision(id, d, 0, 0);
    throw new PreCheckError(d.reason);
  }
  if (d.placement === 'DEFERRED') {
    if (!deferred)
      throw new PreCheckError('You are offline. Try again when the connection is back.');
    recordDecision(id, d, 0, 0);
    return deferred();
  }
  const start = performance.now();
  const out = await run(d);
  recordDecision(id, d, performance.now() - start, out.bytesSent ?? 0);
  return out.value;
}

export interface PendingRun {
  runId: string;
  ctx: StepContext;
  exact: ExactDerived;
  loan: LoanRequest;
  quote: QuoteRequest;
  prefixHash: string;
  panToken: string;
  notes: string;
  smoker: boolean | null;
  lookupItemId: number | null;
  quoteItemId: number | null;
}

// exact values for deferred steps live only in memory; a reload drops them and the queue still flushes
export const pendingRuns = new Map<string, PendingRun>();

export function exactTenure(offer: Offer): DsResult['tenure'] {
  return {
    rows: tenureRows(offer.eligibleAmount, offer.annualRatePct, TENURES),
    approximate: false,
  };
}

export function submitContextFor(
  p: Pick<PendingRun, 'quote' | 'panToken' | 'exact' | 'notes' | 'smoker' | 'loan'>,
  offer: Offer | null,
  status: LookupStatus,
  pricing: Pricing,
): DsSubmitContext | null {
  if (!offer?.eligible || pricing !== 'LIVE' || status === 'PENDING') return null;
  return {
    quote: p.quote,
    panToken: p.panToken,
    blocklistStatus: status,
    loanAmount: p.loan.loanAmount,
    notes: p.notes,
    offer,
    idempotencyKey: randomId(),
    exact: p.exact,
    smoker: p.smoker,
  };
}

export async function runPreCheck(input: PreCheckInput): Promise<DsResult> {
  const { mode, profile } = input;
  const ctx: StepContext = {
    mode,
    classifications: input.classifications,
    online: input.online,
    lowEnd: input.lowEnd,
  };
  const runId = randomId();
  useDecisions.getState().startRun({
    mode,
    startedAt: new Date().toISOString(),
    traditionalBytes: traditionalBytesFor(profile, input.statementText),
  });

  const analysis = await step('analyzeStatement', ctx, async () => {
    if (!input.statementText) return { value: null };
    const r = await compute.analyzeStatement(input.statementText, profile.employmentType);
    if (!r.ok) throw new PreCheckError(r.message);
    return { value: r.analysis };
  });

  const { exact, durationMs } = await compute.deriveExact(profile, analysis);
  for (const id of ['computeAge', 'computeEmiRatio', 'computeRiskTier', 'resolveRegion'] as const) {
    await step(id, ctx, async () => ({ value: durationMs }));
  }

  const rate = await loadRateCard();
  const loan: LoanRequest = {
    loanAmount: profile.loanAmount,
    tenureMonths: profile.tenureMonths,
    coverOptIn: profile.coverOptIn,
  };
  const base = {
    runId,
    mode,
    rateCard: rate ? { version: rate.card.version, fetchedAt: rate.fetchedAt } : null,
    conservative: mode === 'STRICT',
    verifiedIncome: exact.verifiedIncome,
    incomeMismatch: exact.incomeMismatch,
    monthsCovered: analysis?.monthsCovered ?? null,
    liveUpdate: null,
  };

  const panToken = tokenize().value;
  // the token is the only PAN stand-in the lender sees; the mapping stays in the vault
  await vault.put('pan-token', { token: panToken, pan: profile.pan });
  const prefix = await hashPrefix(profile.pan);

  const quote = buildQuoteRequest(exact, mode, rate?.card.version ?? 1);
  const pending: PendingRun | null = quote
    ? {
        runId,
        ctx,
        exact,
        loan,
        quote,
        prefixHash: prefix.hash,
        panToken,
        notes: profile.notes,
        smoker: profile.coverOptIn ? (profile.health?.smoker ?? null) : null,
        lookupItemId: null,
        quoteItemId: null,
      }
    : null;

  const lookup = await step<LookupStatus>(
    'panBlocklistCheck',
    ctx,
    async () => {
      const body = { prefix: prefix.value };
      const { hashes } = await api.dsBlocklistRange(body);
      return { value: hashes.includes(prefix.hash) ? 'REVIEW' : 'CLEAR', bytesSent: bytes(body) };
    },
    async () => {
      const id = await enqueue('blocklist', { prefix: prefix.value }, randomId());
      if (pending) pending.lookupItemId = id;
      return 'PENDING';
    },
  );

  if (!quote || !pending) {
    const check = ruleInputFromBands(
      bandsFromExact(exact, mode === 'BALANCED' ? 'FINE' : 'COARSE'),
    );
    const offer = await step('computeOffer', ctx, async () => ({
      value: ineligibleOffer(loan, check.ok ? [] : check.reasons, rate?.card.version ?? 0),
    }));
    return {
      ...base,
      offer,
      pricing: 'LIVE',
      blocklistStatus: lookup,
      ruleId: null,
      tenure: null,
      submit: null,
    };
  }

  const quoteResponse = await step<QuoteResponse | null>(
    'fetchBindingQuote',
    ctx,
    async () => ({ value: await api.dsQuote(quote), bytesSent: bytes(quote) }),
    async () => {
      pending.quoteItemId = await enqueue('quote', quote, randomId());
      return null;
    },
  );

  let pricing: Pricing = 'LIVE';
  const offer = await step('computeOffer', ctx, async () => {
    if (quoteResponse) {
      return { value: computeOfferFromRule(ruleFromQuote(quoteResponse), exact, loan) };
    }
    if (rate) {
      pricing = 'INDICATIVE';
      // public card only: the server-only adjustments arrive with the live quote
      const rule = resolveRule(rate.card, [], ruleInputFromQuote(quote));
      return { value: computeOfferFromRule(rule, exact, loan) };
    }
    pricing = 'NONE';
    return { value: null };
  });

  let tenure: DsResult['tenure'] = null;
  if (offer?.eligible) {
    tenure = await step<NonNullable<DsResult['tenure']>>('tenureComparison', ctx, async (d) => {
      if (d.placement === 'REMOTE_TRANSFORMED') {
        const body = buildTenureCompareRequest(offer.eligibleAmount, offer.annualRatePct, TENURES);
        if (body) {
          const res = await api.dsTenureCompare(body);
          return { value: { rows: res.rows, approximate: true }, bytesSent: bytes(body) };
        }
      }
      return { value: exactTenure(offer)! };
    });
  }

  if (pending.lookupItemId !== null || pending.quoteItemId !== null) {
    pendingRuns.set(runId, pending);
  }

  return {
    ...base,
    offer,
    pricing,
    blocklistStatus: lookup,
    ruleId: quoteResponse?.ruleId ?? null,
    conservative: quoteResponse?.conservative ?? mode === 'STRICT',
    tenure,
    submit: submitContextFor(pending, offer, lookup, pricing),
  };
}

export interface PendingSubmit {
  exact: ExactDerived;
  smoker: boolean | null;
  ctx: StepContext;
  runId: string;
}

export const pendingSubmits = new Map<string, PendingSubmit>();

const randomDelayMs = () => 2000 + Math.floor(secureRandom() * 8000);

// a random gap so the server can't link the signal to the submission by timing
export function scheduleSignals(p: Omit<PendingSubmit, 'runId'>) {
  setTimeout(() => {
    void step(
      'sendInsightSignals',
      p.ctx,
      async () => {
        const body = buildSignalRequest(p.exact, p.smoker);
        await api.dsSignals(body);
        return { value: null, bytesSent: bytes(body) };
      },
      async () => {
        await enqueue('signals', buildSignalRequest(p.exact, p.smoker), randomId());
        return null;
      },
    ).catch(() => undefined);
  }, randomDelayMs());
}

export async function submitToLender(
  submit: DsSubmitContext,
  ctx: StepContext,
  runId: string,
): Promise<{ publicId: string } | { queued: true }> {
  const body = buildApplicationSubmit(submit);
  if (!body) throw new PreCheckError('The loan amount is outside the allowed range.');
  const publicId = await step<string | null>(
    'submitApplication',
    ctx,
    async () => ({ value: (await api.dsSubmit(body)).publicId, bytesSent: bytes(body) }),
    async () => {
      await enqueue('submit', body, body.idempotencyKey);
      pendingSubmits.set(body.idempotencyKey, {
        exact: submit.exact,
        smoker: submit.smoker,
        ctx,
        runId,
      });
      return null;
    },
  );
  if (publicId === null) return { queued: true };
  scheduleSignals({ exact: submit.exact, smoker: submit.smoker, ctx });
  return { publicId };
}
