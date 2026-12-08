import type {
  ApplicationRecordDto,
  LenderLoginResponse,
  RateCard,
  TraditionalResponse,
} from './types';
import {
  scanObject,
  type Mode,
  type ApplicationSubmit,
  type BlocklistRangeRequest,
  type BlocklistRangeResponse,
  type QuoteRequest,
  type QuoteResponse,
  type RawProfile,
  type SignalRequest,
  type TenureCompareRequest,
  type TenureCompareResponse,
} from '@datashadow/shared';
import { useModeStore } from '../stores/mode';
import { isEffectivelyOnline, useNetwork } from '../stores/network';
import { useRequestLog } from '../stores/requestLog';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const REQUEST_TIMEOUT_MS = 15_000;
export const SLOW_DELAY_MS = 2500;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class NetworkUnavailableError extends Error {
  constructor(public readonly reason: 'offline' | 'timeout' | 'unreachable') {
    super(
      reason === 'timeout'
        ? 'The server took too long to answer.'
        : 'Could not reach the server. Check your connection.',
    );
    this.name = 'NetworkUnavailableError';
  }
}

export interface ReceiptDto {
  applicationPublicId: string | null;
  endpoint: string;
  mode: string;
  accepted: boolean;
  bytes: number;
  payload: unknown;
  findings: { path: string; type: string }[] | null;
  createdAt: string;
}

export interface TraditionalRecordDto {
  publicId: string;
  rawProfile: Record<string, unknown>;
  result: TraditionalResponse;
  createdAt: string;
}

export interface ServerViewResponse {
  application: ApplicationRecordDto;
  receipts: ReceiptDto[];
  traditional: TraditionalRecordDto | null;
}

export interface RateEstimate {
  n: number;
  estimate: number;
  low: number;
  high: number;
}

export interface LenderInsights {
  total: number;
  byIncomeBand: Record<string, number>;
  byRegion: Record<string, number>;
  byRiskTier: Record<string, number>;
  byRepayment: Record<string, number>;
  smokers: RateEstimate;
  existingLoans: RateEstimate;
}

export class PiiBlockedError extends Error {
  constructor(public readonly findings: { path: string; type: string }[]) {
    super(`Stopped before sending: ${findings.map((f) => `${f.type} at ${f.path}`).join(', ')}.`);
    this.name = 'PiiBlockedError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  // the baseline always records itself as Traditional, even when started from a DataShadow page
  mode?: Mode;
  // the labelled "Test server guard" button is the only caller allowed past the client check
  guardTest?: boolean;
}

const DS_PREFIX = '/api/ds/';

const encoder = new TextEncoder();

export async function toApiError(res: Response): Promise<ApiError> {
  let code = `HTTP_${res.status}`;
  let message = 'Something went wrong.';
  let details: unknown;
  try {
    const data = (await res.json()) as { error?: unknown; message?: unknown; details?: unknown };
    if (typeof data.error === 'string') code = data.error;
    if (typeof data.message === 'string') message = data.message;
    details = data.details;
  } catch {
    // body was not JSON
  }
  return new ApiError(res.status, code, message, details);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
  const mode = options.mode ?? useModeStore.getState().mode;
  const findings = scanObject(options.body ?? null).map(({ path, type }) => ({ path, type }));
  const blocked =
    path.startsWith(DS_PREFIX) &&
    mode !== 'TRADITIONAL' &&
    findings.length > 0 &&
    !options.guardTest;
  const log = useRequestLog.getState();
  const id = log.add({
    time: new Date().toISOString(),
    method,
    path,
    mode,
    status: null,
    bytesSent: payload && !blocked ? encoder.encode(payload).length : 0,
    bytesReceived: 0,
    body: options.body ?? null,
    findings,
    blocked,
    guardTest: options.guardTest,
  });

  if (blocked) {
    log.update(id, { error: 'blocked' });
    throw new PiiBlockedError(findings);
  }

  if (!isEffectivelyOnline()) {
    log.update(id, { error: 'offline' });
    throw new NetworkUnavailableError('offline');
  }
  if (useNetwork.getState().sim === 'slow') {
    await new Promise((r) =>
      setTimeout(r, SLOW_DELAY_MS + Math.round((Math.random() - 0.5) * 600)),
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), REQUEST_TIMEOUT_MS);
  options.signal?.addEventListener('abort', () => controller.abort(options.signal?.reason));

  let res: Response;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (payload) headers['Content-Type'] = 'application/json';
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    Object.assign(headers, options.headers);
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });
  } catch {
    const reason =
      controller.signal.aborted && controller.signal.reason === 'timeout'
        ? 'timeout'
        : 'unreachable';
    log.update(id, { error: reason });
    throw new NetworkUnavailableError(reason);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.clone().text();
  log.update(id, { status: res.status, bytesReceived: encoder.encode(text).length });
  if (!res.ok) {
    const error = await toApiError(res);
    log.update(id, { responseBody: safeJson(text) });
    throw error;
  }
  return (text ? JSON.parse(text) : null) as T;
}

export const api = {
  health: () => request<{ status: string }>('/api/health'),
  rateCard: () => request<RateCard>('/api/rate-card'),
  traditionalPrecheck: (profile: RawProfile, statementCsv: string | null) =>
    request<TraditionalResponse>('/api/traditional/precheck', {
      body: { profile, statementCsv },
      mode: 'TRADITIONAL',
    }),
  dsQuote: (body: QuoteRequest) => request<QuoteResponse>('/api/ds/quote', { body }),
  dsBlocklistRange: (body: BlocklistRangeRequest) =>
    request<BlocklistRangeResponse>('/api/ds/blocklist/range', { body }),
  dsSubmit: (body: ApplicationSubmit) =>
    request<{ publicId: string }>('/api/ds/applications', {
      body,
      headers: { 'Idempotency-Key': body.idempotencyKey },
    }),
  dsTenureCompare: (body: TenureCompareRequest) =>
    request<TenureCompareResponse>('/api/ds/tenure-compare', { body }),
  dsSignals: (body: SignalRequest) => request<{ ok: true }>('/api/ds/signals', { body }),
  guardTest: (body: unknown) => request<unknown>('/api/ds/quote', { body, guardTest: true }),
  serverView: (publicId: string, compare?: string) =>
    request<ServerViewResponse>(
      `/api/server-view/${encodeURIComponent(publicId)}${
        compare ? `?compare=${encodeURIComponent(compare)}` : ''
      }`,
    ),
  lenderLogin: (email: string, password: string) =>
    request<LenderLoginResponse>('/api/lender/login', { body: { email, password } }),
  lenderApplications: (
    token: string,
    query: { status?: string; page: number; pageSize: number },
  ) => {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    });
    if (query.status) params.set('status', query.status);
    return request<{
      items: ApplicationRecordDto[];
      total: number;
      page: number;
      pageSize: number;
    }>(`/api/lender/applications?${params.toString()}`, { token });
  },
  lenderInsights: (token: string) => request<LenderInsights>('/api/lender/insights', { token }),
  lenderApplication: (token: string, publicId: string) =>
    request<ApplicationRecordDto>(`/api/lender/applications/${encodeURIComponent(publicId)}`, {
      token,
    }),
  lenderUpdate: (
    token: string,
    publicId: string,
    patch: { status: ApplicationRecordDto['status']; lenderNote: string | null },
  ) =>
    request<ApplicationRecordDto>(`/api/lender/applications/${encodeURIComponent(publicId)}`, {
      method: 'PATCH',
      body: patch,
      token,
    }),
};
