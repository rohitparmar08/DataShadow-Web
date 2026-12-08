import { describe, expect, it } from 'vitest';
import { MODES, type Mode } from '../fields';
import { decide, type Placement } from './decide';
import { COMPUTATIONS, COMPUTATION_BY_ID, type Computation, type ComputationId } from './registry';

type Row = [
  onlineNormal: Placement,
  onlineLowEnd: Placement,
  offline: Placement,
  offlineLowEnd: Placement,
];

const L = 'LOCAL';
const R = 'REMOTE_TRANSFORMED';
const P = 'PRIVATE_LOOKUP';
const D = 'DEFERRED';

const PRIVATE_TABLE: Record<ComputationId, Row> = {
  analyzeStatement: [L, L, L, L],
  computeAge: [L, L, L, L],
  computeEmiRatio: [L, L, L, L],
  computeRiskTier: [L, L, L, L],
  resolveRegion: [L, L, L, L],
  panBlocklistCheck: [P, P, D, D],
  fetchBindingQuote: [R, R, D, D],
  computeOffer: [L, L, L, L],
  tenureComparison: [L, R, L, L],
  submitApplication: [R, R, D, D],
  sendInsightSignals: [R, R, D, D],
};

const ctx = (mode: Mode, online: boolean, lowEnd: boolean) => ({
  mode,
  online,
  device: { lowEnd },
});

describe('decision table', () => {
  it('covers every registry entry', () => {
    expect(Object.keys(PRIVATE_TABLE).sort()).toEqual(COMPUTATIONS.map((c) => c.id).sort());
  });

  for (const c of COMPUTATIONS) {
    for (const mode of MODES) {
      it(`${c.id} in ${mode}`, () => {
        const cases: [boolean, boolean][] = [
          [true, false],
          [true, true],
          [false, false],
          [false, true],
        ];
        cases.forEach(([online, lowEnd], i) => {
          const d = decide(c.id as ComputationId, ctx(mode, online, lowEnd));
          const expected =
            mode === 'TRADITIONAL' ? 'REMOTE_RAW' : PRIVATE_TABLE[c.id as ComputationId][i];
          expect(d.placement, `online=${online} lowEnd=${lowEnd}`).toBe(expected);
          expect(d.reason.length).toBeGreaterThan(10);
        });
      });
    }
  }
});

describe('reasons and transforms', () => {
  it('explains the low-end paths', () => {
    expect(decide('analyzeStatement', ctx('BALANCED', true, true)).reason).toMatch(
      /High sensitivity/,
    );
    const tenure = decide('tenureComparison', ctx('BALANCED', true, true));
    expect(tenure.reason).toMatch(/Low-end device/);
    expect(tenure.transforms).toEqual([
      expect.objectContaining({ field: 'eligibleAmount', to: 'amountBand' }),
    ]);
  });

  it('lists per-field transforms for the mode', () => {
    const balanced = decide('fetchBindingQuote', ctx('BALANCED', true, false));
    const strict = decide('fetchBindingQuote', ctx('STRICT', true, false));
    const to = (d: typeof balanced, f: string) => d.transforms.find((t) => t.field === f)?.to;
    expect(to(balanced, 'dob')).toBe('ageBand');
    expect(to(strict, 'dob')).toBe('ageBandCoarse');
    expect(to(balanced, 'pincode')).toBe('regionCode');
    expect(to(strict, 'pincode')).toBe('zone');
    expect(to(balanced, 'smoker')).toBe('riskTier');
  });

  it('redacts notes in Balanced and drops them in Strict', () => {
    const notes = (mode: Mode) =>
      decide('submitApplication', ctx(mode, true, false)).transforms.find(
        (t) => t.field === 'notes',
      );
    expect(notes('BALANCED')).toMatchObject({ handling: 'REDACTED', to: 'notesRedacted' });
    expect(notes('STRICT')).toMatchObject({ handling: 'OMITTED', to: null });
  });

  it('randomizes insight signals', () => {
    const d = decide('sendInsightSignals', ctx('BALANCED', true, false));
    expect(d.transforms.map((t) => t.handling)).toEqual([
      'RANDOMIZED_RESPONSE',
      'RANDOMIZED_RESPONSE',
    ]);
  });

  it('blocks a computation that tries to send a field with no allowed handling', () => {
    const leaky: Computation = {
      ...COMPUTATION_BY_ID.submitApplication,
      id: 'leakyContact',
      sends: [{ field: 'phone' }],
    };
    for (const mode of ['BALANCED', 'STRICT'] as const) {
      const d = decide(leaky, ctx(mode, true, false));
      expect(d.placement).toBe('BLOCKED');
      expect(d.reason).toMatch(/Mobile number/);
    }
    expect(decide(leaky, ctx('BALANCED', false, false)).placement).toBe('BLOCKED');
  });
});
