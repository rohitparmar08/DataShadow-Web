import { describe, expect, it } from 'vitest';
import { BLOCKLISTED_PERSONA_PAN } from '../personas';
import { sha256Hex } from '../crypto';
import { scanText } from '../detectors/detectors';
import {
  bandTransform,
  coarseBandTransform,
  estimateRandomizedResponse,
  hashPrefix,
  mask,
  randomId,
  randomizedBit,
  redactNotes,
  regionTransform,
  TOKEN_PATTERN,
  tokenize,
  zoneTransform,
} from './index';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('band transforms', () => {
  it('describes what was turned into what', () => {
    expect(bandTransform('income', 92_000)).toEqual({
      value: 'INC_75K_1L',
      transform: 'BAND',
      from: 'income',
      to: 'incomeBand',
    });
    expect(coarseBandTransform('income', 92_000).value).toBe('INC_75K_1_5L');
    expect(coarseBandTransform('age', 32).to).toBe('ageBandCoarse');
    expect(bandTransform('age', 70).value).toBeNull();
  });

  it('maps PIN codes to state and zone', () => {
    expect(regionTransform('560034').value).toBe('KA');
    expect(zoneTransform('560034').value).toBe('SOUTH');
    expect(zoneTransform('781001').value).toBe('NORTH_EAST');
  });
});

describe('tokens and ids', () => {
  it('makes 128-bit base64url tokens that never look like personal data', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const t = tokenize().value;
      expect(t).toMatch(TOKEN_PATTERN);
      expect(scanText(t)).toEqual([]);
      tokens.add(t);
    }
    expect(tokens.size).toBe(500);
  });

  it('makes uuids that never look like personal data', () => {
    for (let i = 0; i < 200; i++) expect(scanText(randomId())).toEqual([]);
  });
});

describe('hash prefix', () => {
  it('normalises the PAN and sends only 3 hex chars', async () => {
    const a = await hashPrefix(` ${BLOCKLISTED_PERSONA_PAN.toLowerCase()} `);
    expect(a.hash).toBe(await sha256Hex(BLOCKLISTED_PERSONA_PAN));
    expect(a.value).toMatch(/^[0-9a-f]{3}$/);
    expect(a.value).toBe(a.hash.slice(0, 3));
  });
});

describe('mask and redact', () => {
  it('masks all but the last characters', () => {
    expect(mask('9000000001', 4)).toBe('••••••0001');
    expect(mask('ab', 4)).toBe('ab');
  });

  it('redacts every detected span with a type tag', () => {
    const out = redactNotes(
      'PAN ABCPE1234F, call 9000000009, mail a@example.com, account 50100123456789, pincode 600001',
    ).value;
    expect(out).toBe('PAN [PAN], call [PHONE], mail [EMAIL], account [ACCOUNT], pincode [PIN]');
  });
});

describe('randomized response', () => {
  it('reports the truth or a coin flip', () => {
    expect(randomizedBit(true, 'smoker', 0.75, () => 0.1).value).toBe(true);
    const rng = [0.9, 0.2];
    expect(randomizedBit(true, 'smoker', 0.75, () => rng.shift()!).value).toBe(true);
    const rng2 = [0.9, 0.8];
    expect(randomizedBit(true, 'smoker', 0.75, () => rng2.shift()!).value).toBe(false);
  });

  it('recovers the true rate within 2 points over 10,000 answers', () => {
    const random = seeded(42);
    const n = 10_000;
    const trueRate = 0.3;
    let yes = 0;
    let truthYes = 0;
    for (let i = 0; i < n; i++) {
      const truth = random() < trueRate;
      if (truth) truthYes++;
      if (randomizedBit(truth, 'smoker', 0.75, random).value) yes++;
    }
    const { estimate, standardError } = estimateRandomizedResponse(yes, n, 0.75);
    expect(Math.abs(estimate - truthYes / n)).toBeLessThan(0.02);
    expect(standardError).toBeGreaterThan(0);
    expect(standardError).toBeLessThan(0.01);
  });
});
