import {
  applicationSubmitSchema,
  blocklistRangeRequestSchema,
  quoteRequestSchema,
  scanObject,
  signalRequestSchema,
  type Mode,
} from '@datashadow/shared';
import { useEffect } from 'react';
import { create } from 'zustand';
import { ApiError, NetworkUnavailableError, request } from '../lib/api';
import { isEffectivelyOnline, useNetwork } from '../stores/network';
import { database, type OutboxRow } from '../vault/vault';

export type OutboxKind = OutboxRow['kind'];

const SCHEMAS = {
  quote: quoteRequestSchema,
  blocklist: blocklistRangeRequestSchema,
  submit: applicationSubmitSchema,
  signals: signalRequestSchema,
} as const;

const ENDPOINTS: Record<OutboxKind, string> = {
  quote: '/api/ds/quote',
  blocklist: '/api/ds/blocklist/range',
  submit: '/api/ds/applications',
  signals: '/api/ds/signals',
};

export const FLUSH_INTERVAL_MS = 15_000;
const MAX_BACKOFF_MS = 5 * 60_000;

export class OutboxRejectedError extends Error {
  constructor(reason: string) {
    super(`Not queued: ${reason}`);
    this.name = 'OutboxRejectedError';
  }
}

interface OutboxState {
  items: OutboxRow[];
  refresh: () => Promise<void>;
}

export const useOutbox = create<OutboxState>()((set) => ({
  items: [],
  refresh: async () => set({ items: await database().outbox.orderBy('id').toArray() }),
}));

export type SentEvent =
  { ok: true; item: OutboxRow; response: unknown } | { ok: false; item: OutboxRow; error: string };

const listeners = new Set<(e: SentEvent) => void>();

export function onOutboxResult(fn: (e: SentEvent) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// the queue may only ever hold payloads that already went through the transforms:
// they must match the strict schema for their kind and carry nothing a detector flags
export async function enqueue(
  kind: OutboxKind,
  payload: unknown,
  idempotencyKey: string,
): Promise<number> {
  if (!SCHEMAS[kind].safeParse(payload).success) {
    throw new OutboxRejectedError('the payload does not match its schema');
  }
  if (scanObject(payload).length > 0) {
    throw new OutboxRejectedError('the payload contains personal data');
  }
  const id = await database().outbox.add({
    kind,
    endpoint: ENDPOINTS[kind],
    payload,
    idempotencyKey,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
    nextAttemptAt: 0,
  });
  await useOutbox.getState().refresh();
  return id as number;
}

function modeOf(payload: unknown): Mode | undefined {
  const mode = (payload as { mode?: unknown } | null)?.mode;
  return mode === 'BALANCED' || mode === 'STRICT' ? mode : undefined;
}

let flushing: Promise<void> | null = null;

async function flushOnce(): Promise<void> {
  const db = database();
  const items = await db.outbox.orderBy('id').toArray();
  for (const item of items) {
    if (!isEffectivelyOnline()) break;
    if (item.nextAttemptAt > Date.now()) continue;
    try {
      const response = await request<unknown>(item.endpoint, {
        body: item.payload,
        mode: modeOf(item.payload),
        headers: item.kind === 'submit' ? { 'Idempotency-Key': item.idempotencyKey } : undefined,
      });
      await db.outbox.delete(item.id!);
      listeners.forEach((fn) => fn({ ok: true, item, response }));
    } catch (err) {
      const attempts = item.attempts + 1;
      if (err instanceof ApiError && err.status < 500) {
        // the server will never accept it as is; drop it and tell whoever queued it
        await db.outbox.delete(item.id!);
        listeners.forEach((fn) => fn({ ok: false, item, error: err.message }));
        continue;
      }
      await db.outbox.update(item.id!, {
        attempts,
        lastError: err instanceof Error ? err.name : 'Error',
        nextAttemptAt: Date.now() + Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempts),
      });
      if (err instanceof NetworkUnavailableError) break;
    }
  }
  await useOutbox.getState().refresh();
}

export function flushOutbox(): Promise<void> {
  flushing ??= flushOnce().finally(() => {
    flushing = null;
  });
  return flushing;
}

export async function clearOutbox(): Promise<void> {
  await database().outbox.clear();
  await useOutbox.getState().refresh();
}

export function useOutboxFlusher() {
  useEffect(() => {
    void useOutbox
      .getState()
      .refresh()
      .then(() => flushOutbox());
    let wasOnline = isEffectivelyOnline();
    const unsubscribe = useNetwork.subscribe((s) => {
      const online = isEffectivelyOnline(s);
      if (online && !wasOnline) {
        // a fresh connection gets a fresh try, not the backoff from the offline spell
        void database()
          .outbox.toCollection()
          .modify({ nextAttemptAt: 0 })
          .then(() => flushOutbox());
      }
      wasOnline = online;
    });
    const timer = setInterval(() => {
      if (isEffectivelyOnline()) void flushOutbox();
    }, FLUSH_INTERVAL_MS);
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, []);
}
