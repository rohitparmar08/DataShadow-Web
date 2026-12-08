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
  secureRandom,
  ruleFromQuote,
  ruleInputFromBands,
  TENURES,
  tenureRows,
  tokenize,
  type ComputationId,
  type Decision,
  type ExactDerived,
  type Offer,
  type PrivateMode,
  type QuoteRequest,
  type RawProfile,
  type SensitivityLevel,
  type TenureRow,
} from '@datashadow/shared';
import { api } from '../../lib/api';
import { compute } from '../../lib/compute';
import { useDecisions } from '../../stores/decisions';
import * as vault from '../../vault/vault';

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
  mode: PrivateMode;
  offer: Offer;
  blocklistStatus: 'CLEAR' | 'REVIEW';
  ruleId: string | null;
  conservative: boolean;
  verifiedIncome: number | null;
  incomeMismatch: boolean;
  monthsCovered: number | null;
  tenure: { rows: TenureRow[]; approximate: boolean } | null;
  submit: DsSubmitContext | null;
}

export interface PreCheckInput {
  mode: PrivateMode;
  profile: RawProfile;
  statementText: string | null;
  classifications: Partial<Record<string, { level: SensitivityLevel }>>;
  online: boolean;
  lowEnd: boolean;
}

export class PreCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreCheckError';
  }
}

const encoder = new TextEncoder();
const bytes = (v: unknown) => encoder.encode(JSON.stringify(v)).length;

let rateCardVersion: number | null = null;

async function currentRateCardVersion(): Promise<number> {
  rateCardVersion ??= (await api.rateCard()).version;
  return rateCardVersion;
}

export function traditionalBytesFor(profile: RawProfile, statementText: string | null): number {
  return bytes({ profile, statementCsv: statementText });
}

interface StepContext {
  mode: PrivateMode;
  classifications: PreCheckInput['classifications'];
  online: boolean;
  lowEnd: boolean;
}

async function step<T>(
  id: ComputationId,
  ctx: StepContext,
  run: (d: Decision) => Promise<{ value: T; bytesSent?: number }>,
): Promise<T> {
  const d = decide(id, {
    mode: ctx.mode,
    classifications: ctx.classifications,
    online: ctx.online,
    device: { lowEnd: ctx.lowEnd },
  });
  const record = (durationMs: number, bytesSent: number) =>
    useDecisions.getState().add({
      computationId: id,
      label: COMPUTATION_BY_ID[id].label,
      placement: d.placement,
      reason: d.reason,
      transforms: d.transforms,
      durationMs,
      bytesSent,
    });
  if (d.placement === 'BLOCKED') {
    record(0, 0);
    throw new PreCheckError(d.reason);
  }
  if (d.placement === 'DEFERRED') {
    record(0, 0);
    throw new PreCheckError('You are offline. Try again when the connection is back.');
  }
  const start = performance.now();
  const out = await run(d);
  record(performance.now() - start, out.bytesSent ?? 0);
  return out.value;
}

export async function runPreCheck(input: PreCheckInput): Promise<DsResult> {
  const { mode, profile } = input;
  const ctx: StepContext = input;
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

  const lookup = await step('panBlocklistCheck', ctx, async () => {
    const prefix = await hashPrefix(profile.pan);
    const body = { prefix: prefix.value };
    const { hashes } = await api.dsBlocklistRange(body);
    const status: 'CLEAR' | 'REVIEW' = hashes.includes(prefix.hash) ? 'REVIEW' : 'CLEAR';
    return { value: status, bytesSent: bytes(body) };
  });

  const panToken = tokenize().value;
  // the token is the only PAN stand-in the lender sees; the mapping stays in the vault
  await vault.put('pan-token', { token: panToken, pan: profile.pan });

  const loan = {
    loanAmount: profile.loanAmount,
    tenureMonths: profile.tenureMonths,
    coverOptIn: profile.coverOptIn,
  };
  const version = await currentRateCardVersion();
  const quote = buildQuoteRequest(exact, mode, version);

  if (!quote) {
    const bands = bandsFromExact(exact, mode === 'BALANCED' ? 'FINE' : 'COARSE');
    const check = ruleInputFromBands(bands);
    const offer = await step('computeOffer', ctx, async () => ({
      value: ineligibleOffer(loan, check.ok ? [] : check.reasons, version),
    }));
    return {
      mode,
      offer,
      blocklistStatus: lookup,
      ruleId: null,
      conservative: mode === 'STRICT',
      verifiedIncome: exact.verifiedIncome,
      incomeMismatch: exact.incomeMismatch,
      monthsCovered: analysis?.monthsCovered ?? null,
      tenure: null,
      submit: null,
    };
  }

  const quoteResponse = await step('fetchBindingQuote', ctx, async () => ({
    value: await api.dsQuote(quote),
    bytesSent: bytes(quote),
  }));

  const offer = await step('computeOffer', ctx, async () => ({
    value: computeOfferFromRule(ruleFromQuote(quoteResponse), exact, loan),
  }));

  let tenure: DsResult['tenure'] = null;
  if (offer.eligible) {
    tenure = await step<NonNullable<DsResult['tenure']>>('tenureComparison', ctx, async (d) => {
      if (d.placement === 'REMOTE_TRANSFORMED') {
        const body = buildTenureCompareRequest(offer.eligibleAmount, offer.annualRatePct, TENURES);
        if (body) {
          const res = await api.dsTenureCompare(body);
          return { value: { rows: res.rows, approximate: true }, bytesSent: bytes(body) };
        }
      }
      return {
        value: {
          rows: tenureRows(offer.eligibleAmount, offer.annualRatePct, TENURES),
          approximate: false,
        },
      };
    });
  }

  return {
    mode,
    offer,
    blocklistStatus: lookup,
    ruleId: quoteResponse.ruleId,
    conservative: quoteResponse.conservative,
    verifiedIncome: exact.verifiedIncome,
    incomeMismatch: exact.incomeMismatch,
    monthsCovered: analysis?.monthsCovered ?? null,
    tenure,
    submit: offer.eligible
      ? {
          quote,
          panToken,
          blocklistStatus: lookup,
          loanAmount: profile.loanAmount,
          notes: profile.notes,
          offer,
          idempotencyKey: randomId(),
          exact,
          smoker: profile.coverOptIn ? (profile.health?.smoker ?? null) : null,
        }
      : null,
  };
}

const randomDelayMs = () => 2000 + Math.floor(secureRandom() * 8000);

export async function submitToLender(
  submit: DsSubmitContext,
  ctx: Omit<StepContext, 'mode'> & { mode: PrivateMode },
): Promise<string> {
  const publicId = await step('submitApplication', ctx, async () => {
    const body = buildApplicationSubmit(submit);
    if (!body) throw new PreCheckError('The loan amount is outside the allowed range.');
    const res = await api.dsSubmit(body);
    return { value: res.publicId, bytesSent: bytes(body) };
  });

  // a random gap so the server can't link the signal to the submission by timing
  setTimeout(() => {
    void step('sendInsightSignals', ctx, async () => {
      const body = buildSignalRequest(submit.exact, submit.smoker);
      await api.dsSignals(body);
      return { value: null, bytesSent: bytes(body) };
    }).catch(() => undefined);
  }, randomDelayMs());

  return publicId;
}
