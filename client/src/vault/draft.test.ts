import { describe, expect, it } from 'vitest';
import { EMPTY_COVER } from '../stores/application';
import { mergeLive } from './draft';

describe('mergeLive', () => {
  it('puts typed values into the right section', () => {
    const merged = mergeLive(
      {
        step: 2,
        personaId: null,
        identity: { fullName: 'A' },
        income: {},
        loan: {},
        cover: EMPTY_COVER,
        statement: null,
      },
      { pan: 'BQWPS4821K', notes: 'hi', heightCm: 170, statement: 'x.csv' },
    );
    expect(merged.identity).toEqual({ fullName: 'A', pan: 'BQWPS4821K' });
    expect(merged.income).toEqual({ notes: 'hi' });
    expect(merged.cover.heightCm).toBe(170);
    expect(merged.statement).toBeNull();
  });
});
