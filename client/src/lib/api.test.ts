import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRequestLog } from '../stores/requestLog';
import { ApiError, api, NetworkUnavailableError, request, toApiError } from './api';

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
});
