import { toBand, toCoarseBand, type BandKind } from '../bands';
import { sha256Hex, secureRandom } from '../crypto';
import { redactText, scanText } from '../detectors/detectors';
import { normalizePan } from '../detectors/validators';
import { randomizedResponse, RR_TRUTH_PROBABILITY } from '../randomizedResponse';
import { pinToState, pinToZone, type StateCode, type Zone } from '../region';

export type TransformKind =
  | 'BAND'
  | 'COARSE_BAND'
  | 'REGION'
  | 'ZONE'
  | 'TOKEN'
  | 'HASH_PREFIX'
  | 'MASK'
  | 'REDACT'
  | 'RANDOMIZED_RESPONSE';

export interface Transformed<T> {
  value: T;
  transform: TransformKind;
  from: string;
  to: string;
}

const BAND_TARGET: Record<BandKind, string> = {
  age: 'ageBand',
  income: 'incomeBand',
  emiRatio: 'emiRatioBand',
  loanAmount: 'loanAmountBand',
};

export function bandTransform(kind: BandKind, value: number): Transformed<string | null> {
  return { value: toBand(kind, value), transform: 'BAND', from: kind, to: BAND_TARGET[kind] };
}

export function coarseBandTransform(kind: BandKind, value: number): Transformed<string | null> {
  return {
    value: toCoarseBand(kind, value),
    transform: 'COARSE_BAND',
    from: kind,
    to: `${BAND_TARGET[kind]}Coarse`,
  };
}

export function regionTransform(pin: string): Transformed<StateCode | null> {
  return { value: pinToState(pin), transform: 'REGION', from: 'pincode', to: 'regionCode' };
}

export function zoneTransform(pin: string): Transformed<Zone | null> {
  return { value: pinToZone(pin), transform: 'ZONE', from: 'pincode', to: 'zone' };
}

function base64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const TOKEN_PATTERN = /^tk_[A-Za-z0-9_-]{22}$/;

// a random token by chance could contain something shaped like a PAN or phone; draw again so the guard never trips on it
export function tokenize(from = 'pan'): Transformed<string> {
  for (;;) {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    const token = `tk_${base64url(bytes)}`;
    if (scanText(token).length === 0) {
      return { value: token, transform: 'TOKEN', from, to: 'panToken' };
    }
  }
}

export function randomId(): string {
  for (;;) {
    const id = globalThis.crypto.randomUUID();
    if (scanText(id).length === 0) return id;
  }
}

export const HASH_PREFIX_LENGTH = 3;

export async function hashPan(pan: string): Promise<string> {
  return sha256Hex(normalizePan(pan));
}

// only the first few hex chars leave the browser, so the server can't tell which PAN was checked
export async function hashPrefix(
  pan: string,
  length = HASH_PREFIX_LENGTH,
): Promise<Transformed<string> & { hash: string }> {
  const hash = await hashPan(pan);
  return {
    value: hash.slice(0, length),
    hash,
    transform: 'HASH_PREFIX',
    from: 'pan',
    to: 'prefix',
  };
}

export function mask(text: string, keepLast = 4): string {
  const chars = [...text];
  const keep = Math.max(0, Math.min(keepLast, chars.length));
  return chars.map((c, i) => (i < chars.length - keep && /\S/.test(c) ? '•' : c)).join('');
}

export function redactNotes(text: string): Transformed<string> {
  return { value: redactText(text), transform: 'REDACT', from: 'notes', to: 'notesRedacted' };
}

export function randomizedBit(
  truth: boolean,
  from: string,
  p: number = RR_TRUTH_PROBABILITY,
  random: () => number = secureRandom,
): Transformed<boolean> {
  return {
    value: randomizedResponse(truth, p, random),
    transform: 'RANDOMIZED_RESPONSE',
    from,
    to: `${from}Bit`,
  };
}

// observed yes-rate λ = pπ + (1 − p)/2, so π = (λ − (1 − p)/2) / p
export function estimateRandomizedResponse(
  yesCount: number,
  n: number,
  p: number = RR_TRUTH_PROBABILITY,
): { estimate: number; standardError: number } {
  if (n <= 0) return { estimate: 0, standardError: 0 };
  const lambda = yesCount / n;
  const estimate = (lambda - (1 - p) / 2) / p;
  const standardError = Math.sqrt((lambda * (1 - lambda)) / n) / p;
  return { estimate: Math.min(1, Math.max(0, estimate)), standardError };
}
