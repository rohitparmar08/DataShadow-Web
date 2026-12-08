import { FIELDS, type Mode } from '@datashadow/shared';
import type { RequestRecord } from '../stores/requestLog';

const SENSITIVE = FIELDS.filter((f) => f.level === 'HIGH' || f.level === 'MEDIUM');
const HEALTH_KEYS = new Set(['heightCm', 'weightKg', 'smoker', 'conditions', 'hospitalized2y']);

function present(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  return true;
}

export function rawSensitiveValuesIn(body: unknown): string[] {
  if (!body || typeof body !== 'object') return [];
  const record = body as Record<string, unknown>;
  const profile = record.profile as Record<string, unknown> | undefined;
  const found: string[] = [];
  if (profile && typeof profile === 'object') {
    const health = (profile.health ?? {}) as Record<string, unknown>;
    for (const f of SENSITIVE) {
      const value = HEALTH_KEYS.has(f.id) ? health[f.id] : profile[f.id];
      if (present(value)) found.push(f.id);
    }
  }
  if (typeof record.statementCsv === 'string' && record.statementCsv.length > 0) {
    found.push('statement');
  }
  return found;
}

export function rawCountFor(e: RequestRecord): number {
  if (e.blocked || e.guardTest || e.error === 'offline') return 0;
  if (e.path.startsWith('/api/traditional/')) return rawSensitiveValuesIn(e.body).length;
  return e.findings.length;
}

// labelled guard tests and requests stopped in the browser never count: nothing real left.
// DataShadow modes count only DataShadow requests, so an earlier baseline run doesn't blur the claim
export function countRawSensitive(entries: readonly RequestRecord[], mode: Mode): number {
  return entries
    .filter((e) => (mode === 'TRADITIONAL') === (e.mode === 'TRADITIONAL'))
    .reduce((n, e) => n + rawCountFor(e), 0);
}
