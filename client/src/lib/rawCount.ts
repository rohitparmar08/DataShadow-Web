import { FIELDS } from '@datashadow/shared';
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

export function countRawSensitive(entries: readonly RequestRecord[]): number {
  return entries.reduce((n, e) => n + rawSensitiveValuesIn(e.body).length, 0);
}
