import { verhoeffValid } from './verhoeff';

export const PAN_PATTERN = /^[A-Z]{3}[ABCFGHLJPT][A-Z][0-9]{4}[A-Z]$/;
export const PIN_PATTERN = /^[1-9][0-9]{5}$/;
export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function normalizePan(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidPan(value: string): boolean {
  return PAN_PATTERN.test(normalizePan(value));
}

export function isPersonPan(value: string): boolean {
  const pan = normalizePan(value);
  return PAN_PATTERN.test(pan) && pan[3] === 'P';
}

export function normalizeAadhaar(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{12}$/.test(trimmed)) return trimmed;
  if (/^\d{4}([ -])\d{4}\1\d{4}$/.test(trimmed)) return trimmed.replace(/[ -]/g, '');
  return null;
}

export function isValidAadhaar(value: string): boolean {
  const digits = normalizeAadhaar(value);
  if (!digits) return false;
  if (!/^[2-9]/.test(digits)) return false;
  return verhoeffValid(digits);
}

export function normalizeMobile(value: string): string | null {
  const compact = value.replace(/[\s-]/g, '');
  const match = /^(?:\+91|0)?([6-9]\d{9})$/.exec(compact);
  return match ? match[1]! : null;
}

export function isValidMobile(value: string): boolean {
  return normalizeMobile(value) !== null;
}

export function isValidPin(value: string): boolean {
  return PIN_PATTERN.test(value.trim());
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}
