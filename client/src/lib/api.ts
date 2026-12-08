import type {
  ApplicationRecordDto,
  LenderLoginResponse,
  RateCard,
  TraditionalResponse,
} from './types';
import type { RawProfile } from '@datashadow/shared';
import { useModeStore } from '../stores/mode';
import { useRequestLog } from '../stores/requestLog';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const REQUEST_TIMEOUT_MS = 15_000;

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

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
}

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

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
  const log = useRequestLog.getState();
  const id = log.add({
    time: new Date().toISOString(),
    method,
    path,
    mode: useModeStore.getState().mode,
    status: null,
    bytesSent: payload ? encoder.encode(payload).length : 0,
    bytesReceived: 0,
    body: options.body ?? null,
  });

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    log.update(id, { error: 'offline' });
    throw new NetworkUnavailableError('offline');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), REQUEST_TIMEOUT_MS);
  options.signal?.addEventListener('abort', () => controller.abort(options.signal?.reason));

  let res: Response;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (payload) headers['Content-Type'] = 'application/json';
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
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
  if (!res.ok) throw await toApiError(res);
  return (text ? JSON.parse(text) : null) as T;
}

export const api = {
  health: () => request<{ status: string }>('/api/health'),
  rateCard: () => request<RateCard>('/api/rate-card'),
  traditionalPrecheck: (profile: RawProfile, statementCsv: string | null) =>
    request<TraditionalResponse>('/api/traditional/precheck', {
      body: { profile, statementCsv },
    }),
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
