import { describe, expect, it } from 'vitest';
import { DETECTOR_BY_TYPE, redactText, scanObject, scanText, scanValue } from './detectors';
import { luhnValid } from './luhn';

const types = (text: string, hint?: string) => scanText(text, { hint }).map((s) => s.type);

describe('luhn', () => {
  it('accepts the standard vector', () => {
    expect(luhnValid('79927398713')).toBe(true);
    expect(luhnValid('79927398710')).toBe(false);
    expect(luhnValid('4111111111111111')).toBe(true);
  });
});

describe('single detectors', () => {
  it.each([
    ['PAN', 'BQWPS4821K'],
    ['AADHAAR', '4821 3067 5129'],
    ['AADHAAR', '4821-3067-5129'],
    ['PHONE', '+91 90000 00001'],
    ['PHONE', '9000000001'],
    ['EMAIL', 'a.b@example.com'],
    ['IFSC', 'HDFC0001234'],
    ['CARD', '4111 1111 1111 1111'],
  ] as const)('%s matches %s', (type, value) => {
    expect(DETECTOR_BY_TYPE[type].test(value)).toBe(true);
  });

  it.each([
    ['PAN', 'BQWXS4821K'],
    ['AADHAAR', '4821 3067 5128'],
    ['AADHAAR', '1821 3067 5129'],
    ['PHONE', '5000000001'],
    ['IFSC', 'HDFC1001234'],
    ['CARD', '4111 1111 1111 1112'],
  ] as const)('%s rejects %s', (type, value) => {
    expect(DETECTOR_BY_TYPE[type].test(value)).toBe(false);
  });
});

describe('scanText', () => {
  it('needs context for account numbers, PIN codes and dates of birth', () => {
    expect(types('ref 123456789012345')).toEqual([]);
    expect(types('my account 123456789012345')).toEqual(['BANK_ACCOUNT']);
    expect(types('a/c no. 50100123456')).toEqual(['BANK_ACCOUNT']);
    expect(types('room 560034')).toEqual([]);
    expect(types('pincode 560034')).toEqual(['PINCODE']);
    expect(types('due 15/03/1994')).toEqual([]);
    expect(types('born 15/03/1994')).toEqual(['DOB']);
    expect(types('DOB: 15 March 1994')).toEqual(['DOB']);
  });

  it('lets a hint stand in for nearby words', () => {
    expect(types('560034', 'pincode')).toEqual(['PINCODE']);
    expect(types('1994-03-15', 'dob')).toEqual(['DOB']);
    expect(types('50100123456', 'account_no')).toEqual(['BANK_ACCOUNT']);
  });

  it('keeps a Luhn-valid number as an account when account is the nearer keyword', () => {
    expect(types('account 50100123456789')).toEqual(['BANK_ACCOUNT']);
    expect(types('card 4111111111111111')).toEqual(['CARD']);
    expect(types('account 1234, card 4111111111111111')).toEqual(['CARD']);
    expect(types('4111111111111111', 'card_no')).toEqual(['CARD']);
  });

  it('prefers Aadhaar over account numbers and phones over accounts', () => {
    expect(types('account 482130675129')).toEqual(['AADHAAR']);
    expect(types('account 9000000001')).toEqual(['PHONE']);
  });

  it('finds several spans in order', () => {
    const text = 'Call 9000000001, mail me@example.com, PAN BQWPS4821K';
    expect(types(text)).toEqual(['PHONE', 'EMAIL', 'PAN']);
  });

  it('ignores digits glued to letters', () => {
    expect(types('token ab9000000001cd4111111111111111')).toEqual([]);
  });

  it('redacts spans', () => {
    expect(redactText('Call 9000000001 or me@example.com')).toBe('Call [PHONE] or [EMAIL]');
  });
});

describe('scanValue and scanObject', () => {
  it('handles numbers', () => {
    expect(scanValue(9000000001).map((s) => s.type)).toEqual(['PHONE']);
    expect(scanValue(true)).toEqual([]);
  });

  it('reports paths and types but never values', () => {
    const findings = scanObject({
      profile: { pan: 'BQWPS4821K', health: { smoker: false }, pincode: '560034' },
      items: [{ note: 'ok' }, { note: 'x' }, { note: 'call 9000000001' }],
      tenureMonths: 36,
    });
    expect(findings).toEqual([
      { path: 'profile.pan', type: 'PAN', category: 'IDENTITY', level: 'HIGH' },
      { path: 'profile.pincode', type: 'PINCODE', category: 'LOCATION', level: 'LOW' },
      { path: 'items[2].note', type: 'PHONE', category: 'CONTACT', level: 'MEDIUM' },
    ]);
    expect(JSON.stringify(findings)).not.toContain('BQWPS4821K');
  });

  it('finds nothing in band-only payloads', () => {
    expect(
      scanObject({
        ageBand: 'AGE_31_35',
        incomeBand: 'INC_75K_1L',
        regionCode: 'KA',
        tenureMonths: 36,
      }),
    ).toEqual([]);
  });
});
