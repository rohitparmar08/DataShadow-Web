import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useModeStore } from '../stores/mode';
import { useRequestLog } from '../stores/requestLog';
import { countRawSensitive } from './rawCount';
import {
  ApiError,
  api,
  NetworkUnavailableError,
  PiiBlockedError,
  request,
  toApiError,
} from './api';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api', () => {
  beforeEach(() => useRequestLog.getState().clear());
  afterEach(() => vi.unstubAllGlobals());

  it('maps error bodies to ApiError', async () => {
    const err = await toApiError(
      jsonResponse(422, { error: 'STATEMENT_TOO_LARGE', message: 'Too big.' }),
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.code).toBe('STATEMENT_TOO_LARGE');
    expect(err.message).toBe('Too big.');
  });

  it('falls back when the error body is not JSON', async () => {
    const err = await toApiError(new Response('nope', { status: 502 }));
    expect(err.code).toBe('HTTP_502');
  });

  it('throws ApiError on 4xx and records the request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(401, { error: 'UNAUTHORIZED', message: 'Sign in.' })),
    );
    await expect(api.lenderApplications('t', { page: 1, pageSize: 20 })).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    const [entry] = useRequestLog.getState().entries;
    expect(entry?.status).toBe(401);
    expect(entry?.path).toContain('/api/lender/applications');
  });

  it('turns fetch failures into NetworkUnavailableError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api.health()).rejects.toBeInstanceOf(NetworkUnavailableError);
    expect(useRequestLog.getState().entries[0]?.error).toBe('unreachable');
  });

  it('records the body exactly as sent with its size', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { ok: true })));
    await request('/api/x', { body: { a: 'é' } });
    const [entry] = useRequestLog.getState().entries;
    expect(entry?.body).toEqual({ a: 'é' });
    expect(entry?.bytesSent).toBe(new TextEncoder().encode(JSON.stringify({ a: 'é' })).length);
  });

  it('keeps only the last 100 requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => jsonResponse(200, {})),
    );
    for (let i = 0; i < 105; i++) await api.health();
    expect(useRequestLog.getState().entries).toHaveLength(100);
  });

  it('stops DataShadow requests carrying personal data before fetch', async () => {
    useModeStore.getState().setMode('BALANCED');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const err = await request('/api/ds/quote', {
      body: { mode: 'BALANCED', nested: [{ id: 'ABCPE1234F' }] },
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PiiBlockedError);
    expect(fetchMock).not.toHaveBeenCalled();
    const [entry] = useRequestLog.getState().entries;
    expect(entry).toMatchObject({ blocked: true, bytesSent: 0 });
    expect(entry?.findings).toEqual([{ path: 'nested[0].id', type: 'PAN' }]);
    expect(countRawSensitive(useRequestLog.getState().entries, 'BALANCED')).toBe(0);
  });

  it('lets only the labelled guard test through, and does not count it', async () => {
    useModeStore.getState().setMode('BALANCED');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(422, { error: 'PII_REJECTED', findings: [{ path: 'x', type: 'PAN' }] }),
        ),
    );
    await expect(api.guardTest({ x: 'ABCPE1234F' })).rejects.toMatchObject({ status: 422 });
    const [entry] = useRequestLog.getState().entries;
    expect(entry).toMatchObject({ guardTest: true, status: 422 });
    expect(entry?.responseBody).toEqual({
      error: 'PII_REJECTED',
      findings: [{ path: 'x', type: 'PAN' }],
    });
    expect(countRawSensitive(useRequestLog.getState().entries, 'BALANCED')).toBe(0);
  });
});
