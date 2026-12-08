import {
  blocklistRangeResponseSchema,
  computeOfferFromRule,
  quoteResponseSchema,
  ruleFromQuote,
  type ComputationId,
} from '@datashadow/shared';
import { useEffect } from 'react';
import { onOutboxResult, type SentEvent } from '../../outbox/outbox';
import { useApplication } from '../../stores/application';
import {
  bytes,
  decisionFor,
  exactTenure,
  pendingRuns,
  pendingSubmits,
  recordDecision,
  scheduleSignals,
  submitContextFor,
  type DsResult,
  type PendingRun,
} from './runPreCheck';

const QUEUE_NOTE = 'Sent from the offline queue.';

function record(id: ComputationId, run: PendingRun, payload: unknown) {
  recordDecision(id, decisionFor(id, { ...run.ctx, online: true }), 0, bytes(payload), QUEUE_NOTE);
}

function finishIfDone(run: PendingRun) {
  if (run.lookupItemId === null && run.quoteItemId === null) pendingRuns.delete(run.runId);
}

function applyLookup(run: PendingRun, e: Extract<SentEvent, { ok: true }>) {
  const parsed = blocklistRangeResponseSchema.safeParse(e.response);
  if (!parsed.success) return;
  const status = parsed.data.hashes.includes(run.prefixHash) ? 'REVIEW' : 'CLEAR';
  run.lookupItemId = null;
  record('panBlocklistCheck', run, e.item.payload);
  useApplication.getState().patchDs(run.runId, (ds) => ({
    ...ds,
    blocklistStatus: status,
    submit: submitContextFor(run, ds.offer, status, ds.pricing),
  }));
  finishIfDone(run);
}

function applyQuote(run: PendingRun, e: Extract<SentEvent, { ok: true }>) {
  const parsed = quoteResponseSchema.safeParse(e.response);
  if (!parsed.success) return;
  const offer = computeOfferFromRule(ruleFromQuote(parsed.data), run.exact, run.loan);
  run.quoteItemId = null;
  record('fetchBindingQuote', run, e.item.payload);
  recordDecision('computeOffer', decisionFor('computeOffer', run.ctx), 0, 0, QUEUE_NOTE);
  useApplication.getState().patchDs(run.runId, (ds): DsResult => {
    const previous = ds.offer?.eligible ? ds.offer.annualRatePct : null;
    return {
      ...ds,
      offer,
      pricing: 'LIVE',
      ruleId: parsed.data.ruleId,
      conservative: parsed.data.conservative,
      tenure: offer.eligible ? exactTenure(offer) : null,
      liveUpdate: { previousRatePct: previous, newRatePct: offer.annualRatePct },
      submit: submitContextFor(run, offer, ds.blocklistStatus, 'LIVE'),
    };
  });
  finishIfDone(run);
}

function handle(e: SentEvent) {
  if (e.item.kind === 'submit') {
    const pending = pendingSubmits.get(e.item.idempotencyKey);
    if (!pending) return;
    pendingSubmits.delete(e.item.idempotencyKey);
    if (!e.ok) return;
    const publicId = (e.response as { publicId?: unknown } | null)?.publicId;
    if (typeof publicId !== 'string') return;
    recordDecision(
      'submitApplication',
      decisionFor('submitApplication', { ...pending.ctx, online: true }),
      0,
      bytes(e.item.payload),
      QUEUE_NOTE,
    );
    useApplication.getState().setSubmitted(publicId, pending.runId);
    scheduleSignals({ ...pending, ctx: { ...pending.ctx, online: true } });
    return;
  }
  for (const run of pendingRuns.values()) {
    if (e.item.id === run.lookupItemId) {
      if (e.ok) applyLookup(run, e);
      return;
    }
    if (e.item.id === run.quoteItemId) {
      if (e.ok) applyQuote(run, e);
      return;
    }
  }
}

export function useDeferredResults() {
  useEffect(() => onOutboxResult(handle), []);
}
