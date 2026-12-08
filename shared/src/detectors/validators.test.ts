import { describe, expect, it } from 'vitest';
import {
  isPersonPan,
  isValidAadhaar,
  isValidEmail,
  isValidMobile,
  isValidPan,
  isValidPin,
  normalizeMobile,
} from './validators';
import { verhoeffCheckDigit, verhoeffValid } from './verhoeff';
import { PERSONAS } from '../personas';

describe('verhoeff', () => {
  it('matches the standard test vector', () => {
    expect(verhoeffCheckDigit('236')).toBe(3);
    expect(verhoeffValid('2363')).toBe(true);
    expect(verhoeffValid('2364')).toBe(false);
  });

  it('catches an adjacent swap', () => {
    expect(verhoeffValid('482130675129')).toBe(true);
    expect(verhoeffValid('481230675129')).toBe(false);
  });
});

describe('PAN', () => {
  it('accepts valid PANs', () => {
    expect(isValidPan('BQWPS4821K')).toBe(true);
    expect(isValidPan(' bqwps4821k ')).toBe(true);
    expect(isValidPan('AAACT1234F')).toBe(true);
  });

  it('rejects malformed PANs', () => {
    expect(isValidPan('BQWXS4821K')).toBe(false);
    expect(isValidPan('BQWPS482K')).toBe(false);
    expect(isValidPan('1QWPS4821K')).toBe(false);
  });

  it('recognises person PANs', () => {
    expect(isPersonPan('BQWPS4821K')).toBe(true);
    expect(isPersonPan('AAACT1234F')).toBe(false);
  });
});

describe('Aadhaar', () => {
  it('accepts plain, spaced and hyphenated numbers', () => {
    expect(isValidAadhaar('482130675129')).toBe(true);
    expect(isValidAadhaar('4821 3067 5129')).toBe(true);
    expect(isValidAadhaar('4821-3067-5129')).toBe(true);
  });

  it('rejects bad checksums, leading 0 or 1, and mixed separators', () => {
    expect(isValidAadhaar('482130675128')).toBe(false);
    expect(isValidAadhaar('4821 3067-5129')).toBe(false);
    expect(isValidAadhaar('1' + '82130675129')).toBe(false);
    expect(isValidAadhaar('48213067512')).toBe(false);
  });

  it('accepts every persona number', () => {
    for (const p of PERSONAS) expect(isValidAadhaar(p.profile.aadhaar)).toBe(true);
  });
});

describe('mobile, PIN and email', () => {
  it('handles mobile prefixes', () => {
    expect(isValidMobile('9000000001')).toBe(true);
    expect(isValidMobile('+91 90000 00001')).toBe(true);
    expect(isValidMobile('09000000001')).toBe(true);
    expect(isValidMobile('5000000001')).toBe(false);
    expect(normalizeMobile('+91-9000000001')).toBe('9000000001');
  });

  it('checks PIN codes', () => {
    expect(isValidPin('560034')).toBe(true);
    expect(isValidPin('060034')).toBe(false);
    expect(isValidPin('56003')).toBe(false);
  });

  it('checks emails', () => {
    expect(isValidEmail('priya.sharma@example.com')).toBe(true);
    expect(isValidEmail('priya@example')).toBe(false);
  });
});
