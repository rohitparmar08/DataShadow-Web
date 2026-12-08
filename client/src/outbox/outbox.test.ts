// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { database } from '../vault/vault';
import { clearOutbox, enqueue, OutboxRejectedError } from './outbox';

describe('outbox', () => {
  beforeEach(async () => {
    await clearOutbox();
  });

  it('queues a payload that matches its schema', async () => {
    await enqueue('signals', { existingLoansBit: true, smokerBit: false }, 'k1');
    const rows = await database().outbox.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'signals', endpoint: '/api/ds/signals', attempts: 0 });
  });

  it('refuses a payload with an extra key', async () => {
    await expect(
      enqueue('signals', { existingLoansBit: true, pan: 'BQWPS4821K' }, 'k2'),
    ).rejects.toBeInstanceOf(OutboxRejectedError);
    expect(await database().outbox.count()).toBe(0);
  });

  it('refuses a quote that is not a transformed quote', async () => {
    await expect(
      enqueue('quote', { mode: 'BALANCED', note: 'mail priya.sharma@example.com' }, 'k3'),
    ).rejects.toBeInstanceOf(OutboxRejectedError);
    expect(await database().outbox.count()).toBe(0);
  });
});
