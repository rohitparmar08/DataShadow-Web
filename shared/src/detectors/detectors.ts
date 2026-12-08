import type { SensitivityCategory, SensitivityLevel } from '../fields';
import { luhnValid } from './luhn';
import { isValidAadhaar, isValidEmail, normalizeMobile, PAN_PATTERN } from './validators';

export const DETECTOR_TYPES = [
  'PAN',
  'AADHAAR',
  'PHONE',
  'EMAIL',
  'IFSC',
  'CARD',
  'BANK_ACCOUNT',
  'PINCODE',
  'DOB',
] as const;
export type DetectorType = (typeof DETECTOR_TYPES)[number];

export interface Span {
  start: number;
  end: number;
  type: DetectorType;
}

export interface Detector {
  type: DetectorType;
  category: SensitivityCategory;
  level: SensitivityLevel;
  label: string;
  context: RegExp | null;
  test: (value: string) => boolean;
  find: (text: string) => Span[];
}

export interface Finding {
  path: string;
  type: DetectorType;
  category: SensitivityCategory;
  level: SensitivityLevel;
}

const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';
// digit runs must not touch letters or digits, so ids like "a1b2..." or random tokens don't match
const NB = '(?<![A-Za-z0-9])';
const NA = '(?![A-Za-z0-9])';

function collect(
  text: string,
  pattern: RegExp,
  type: DetectorType,
  accept: (match: string) => boolean,
): Span[] {
  const spans: Span[] = [];
  const re = new RegExp(
    pattern.source,
    pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`,
  );
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) continue;
    if (accept(m[0])) spans.push({ start: m.index, end: m.index + m[0].length, type });
  }
  return spans;
}

const digitsOnly = (s: string) => s.replace(/\D/g, '');

function wholeMatch(find: (t: string) => Span[], value: string): boolean {
  const v = value.trim();
  return find(v).some((s) => s.start === 0 && s.end === v.length);
}

function makeDetector(d: Omit<Detector, 'test'> & { test?: (value: string) => boolean }): Detector {
  return { ...d, test: d.test ?? ((v) => wholeMatch(d.find, v)) };
}

const PAN_RE = new RegExp(`${NB}[A-Za-z]{3}[ABCFGHLJPTabcfghljpt][A-Za-z]\\d{4}[A-Za-z]${NA}`);
const AADHAAR_RE = new RegExp(`${NB}[2-9]\\d{3}([ -]?)\\d{4}\\1\\d{4}${NA}`);
const PHONE_RE = new RegExp(`(?<![A-Za-z0-9+])(?:\\+91[\\s-]?|0)?[6-9]\\d{4}[\\s-]?\\d{5}${NA}`);
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const IFSC_RE = new RegExp(`${NB}[A-Za-z]{4}0[A-Za-z0-9]{6}${NA}`);
const CARD_RE = new RegExp(`${NB}\\d(?:[ -]?\\d){12,18}${NA}`);
const ACCOUNT_RE = new RegExp(`${NB}\\d{9,18}${NA}`);
const PIN_RE = new RegExp(`${NB}[1-9]\\d{5}${NA}`);
const DOB_RE = new RegExp(
  `${NB}(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})[a-z]*,?\\s+\\d{4}|(?:${MONTHS})[a-z]*\\s+\\d{1,2},?\\s+\\d{4})${NA}`,
  'i',
);

export const DETECTORS: readonly Detector[] = [
  makeDetector({
    type: 'PAN',
    category: 'IDENTITY',
    level: 'HIGH',
    label: 'PAN',
    context: null,
    find: (t) => collect(t, PAN_RE, 'PAN', (m) => PAN_PATTERN.test(m.toUpperCase())),
  }),
  makeDetector({
    type: 'AADHAAR',
    category: 'IDENTITY',
    level: 'HIGH',
    label: 'Aadhaar',
    context: null,
    find: (t) => collect(t, AADHAAR_RE, 'AADHAAR', (m) => isValidAadhaar(m)),
  }),
  makeDetector({
    type: 'PHONE',
    category: 'CONTACT',
    level: 'MEDIUM',
    label: 'Phone',
    context: null,
    find: (t) => collect(t, PHONE_RE, 'PHONE', (m) => normalizeMobile(m) !== null),
  }),
  makeDetector({
    type: 'EMAIL',
    category: 'CONTACT',
    level: 'MEDIUM',
    label: 'Email',
    context: null,
    find: (t) => collect(t, EMAIL_RE, 'EMAIL', (m) => isValidEmail(m)),
  }),
  makeDetector({
    type: 'IFSC',
    category: 'FINANCIAL',
    level: 'HIGH',
    label: 'IFSC',
    context: null,
    find: (t) => collect(t, IFSC_RE, 'IFSC', (m) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(m.toUpperCase())),
  }),
  makeDetector({
    type: 'CARD',
    category: 'FINANCIAL',
    level: 'HIGH',
    label: 'Card number',
    context: null,
    find: (t) =>
      collect(t, CARD_RE, 'CARD', (m) => {
        const d = digitsOnly(m);
        return d.length >= 13 && d.length <= 19 && luhnValid(d);
      }),
  }),
  makeDetector({
    type: 'BANK_ACCOUNT',
    category: 'FINANCIAL',
    level: 'HIGH',
    label: 'Bank account',
    context: /a\/c|account|acct/i,
    find: (t) => collect(t, ACCOUNT_RE, 'BANK_ACCOUNT', () => true),
  }),
  makeDetector({
    type: 'PINCODE',
    category: 'LOCATION',
    level: 'LOW',
    label: 'PIN code',
    context: /\bpin|pincode|postal/i,
    find: (t) => collect(t, PIN_RE, 'PINCODE', () => true),
  }),
  makeDetector({
    type: 'DOB',
    category: 'IDENTITY',
    level: 'MEDIUM',
    label: 'Date of birth',
    context: /dob|born|birth|bday/i,
    find: (t) => collect(t, DOB_RE, 'DOB', () => true),
  }),
];

export const DETECTOR_BY_TYPE: Record<DetectorType, Detector> = Object.fromEntries(
  DETECTORS.map((d) => [d.type, d]),
) as Record<DetectorType, Detector>;

// earlier wins when two detectors claim overlapping text
const PRIORITY: DetectorType[] = [
  'EMAIL',
  'PAN',
  'AADHAAR',
  'CARD',
  'IFSC',
  'PHONE',
  'BANK_ACCOUNT',
  'DOB',
  'PINCODE',
];

const CONTEXT_WINDOW = 40;

function hasNearbyContext(text: string, span: Span, context: RegExp): boolean {
  const before = text.slice(Math.max(0, span.start - CONTEXT_WINDOW), span.start);
  const after = text.slice(span.end, span.end + 12);
  return context.test(before) || context.test(after);
}

export interface ScanOptions {
  // field name or label; lets context-dependent detectors fire without nearby words
  hint?: string;
}

const CARD_WORD = /card|credit|debit/gi;
const ACCOUNT_WORD = /a\/c|account|acct/gi;

function lastIndexOf(re: RegExp, text: string): number {
  let last = -1;
  for (const m of text.matchAll(re)) last = m.index ?? last;
  return last;
}

// some account numbers pass Luhn by chance; if "account" is the closer keyword, it isn't a card
function accountBeatsCard(text: string, span: Span, hint: string): boolean {
  if (hint) return lastIndexOf(ACCOUNT_WORD, hint) >= 0 && lastIndexOf(CARD_WORD, hint) < 0;
  const before = text.slice(Math.max(0, span.start - CONTEXT_WINDOW), span.start);
  return lastIndexOf(ACCOUNT_WORD, before) > lastIndexOf(CARD_WORD, before);
}

export function scanText(text: string, options: ScanOptions = {}): Span[] {
  if (!text) return [];
  const hint = options.hint ?? '';
  const hinted = new Set<DetectorType>();
  let candidates: Span[] = [];
  for (const d of DETECTORS) {
    for (const span of d.find(text)) {
      if (d.context) {
        const fromHint = hint !== '' && d.context.test(hint);
        if (!fromHint && !hasNearbyContext(text, span, d.context)) continue;
        if (fromHint) hinted.add(d.type);
      }
      candidates.push(span);
    }
  }
  const accounts = candidates.filter(
    (s) => s.type === 'BANK_ACCOUNT' && accountBeatsCard(text, s, hint),
  );
  candidates = candidates.filter(
    (c) => c.type !== 'CARD' || !accounts.some((a) => c.start < a.end && a.start < c.end),
  );
  const rank = (t: DetectorType) => (hinted.has(t) ? -1 : PRIORITY.indexOf(t));
  candidates.sort(
    (a, b) =>
      rank(a.type) - rank(b.type) || b.end - b.start - (a.end - a.start) || a.start - b.start,
  );
  const accepted: Span[] = [];
  for (const c of candidates) {
    if (!accepted.some((a) => c.start < a.end && a.start < c.end)) accepted.push(c);
  }
  return accepted.sort((a, b) => a.start - b.start);
}

export function scanValue(value: unknown, hint?: string): Span[] {
  if (value === null || value === undefined) return [];
  if (typeof value !== 'string' && typeof value !== 'number') return [];
  return scanText(String(value), { hint });
}

const LEVEL_RANK: Record<SensitivityLevel, number> = { NONE: 0, LOW: 1, MEDIUM: 2, HIGH: 3 };

export function levelRank(level: SensitivityLevel): number {
  return LEVEL_RANK[level];
}

export function maxLevel(levels: SensitivityLevel[]): SensitivityLevel {
  return levels.reduce<SensitivityLevel>((m, l) => (LEVEL_RANK[l] > LEVEL_RANK[m] ? l : m), 'NONE');
}

function joinPath(base: string, key: string | number): string {
  if (typeof key === 'number') return `${base}[${key}]`;
  return base ? `${base}.${key}` : key;
}

// detectors that need no nearby words; the server guard uses only these so it can't be talked around
export const CONTEXT_FREE_TYPES: readonly DetectorType[] = [
  'PAN',
  'AADHAAR',
  'PHONE',
  'EMAIL',
  'IFSC',
  'CARD',
];

export interface ScanObjectOptions {
  types?: readonly DetectorType[];
}

function findingsFor(spans: Span[], path: string): Finding[] {
  const seen = new Set<DetectorType>();
  return spans
    .filter((s) => (seen.has(s.type) ? false : (seen.add(s.type), true)))
    .map((s) => {
      const d = DETECTOR_BY_TYPE[s.type];
      return { path: path || '(root)', type: s.type, category: d.category, level: d.level };
    });
}

// findings carry the path and type only, never the matched value; a key that itself
// looks like personal data shows up as [key] so the path can't leak it either
export function scanObject(value: unknown, options: ScanObjectOptions = {}): Finding[] {
  const allowed = options.types ? new Set(options.types) : null;
  const keep = (spans: Span[]) => (allowed ? spans.filter((s) => allowed.has(s.type)) : spans);
  const walk = (v: unknown, path: string, hint: string): Finding[] => {
    if (Array.isArray(v)) return v.flatMap((item, i) => walk(item, joinPath(path, i), hint));
    if (v !== null && typeof v === 'object') {
      return Object.entries(v as Record<string, unknown>).flatMap(([k, child]) => {
        const keySpans = keep(scanText(k));
        const safeKey = keySpans.length ? '[key]' : k;
        const childPath = joinPath(path, safeKey);
        return [...findingsFor(keySpans, childPath), ...walk(child, childPath, safeKey)];
      });
    }
    return findingsFor(keep(scanValue(v, allowed ? undefined : hint)), path);
  };
  return walk(value, '', '');
}

const REDACTION_TAG: Record<DetectorType, string> = {
  PAN: 'PAN',
  AADHAAR: 'AADHAAR',
  PHONE: 'PHONE',
  EMAIL: 'EMAIL',
  IFSC: 'IFSC',
  CARD: 'CARD',
  BANK_ACCOUNT: 'ACCOUNT',
  PINCODE: 'PIN',
  DOB: 'DOB',
};

export function redactText(text: string, spans: Span[] = scanText(text)): string {
  let out = '';
  let cursor = 0;
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    out += text.slice(cursor, s.start) + `[${REDACTION_TAG[s.type]}]`;
    cursor = s.end;
  }
  return out + text.slice(cursor);
}
