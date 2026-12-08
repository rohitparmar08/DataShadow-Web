import { describe, expect, it } from 'vitest';
import { pinToState, pinToZone, statesInZone, zoneOfState } from './region';

describe('region', () => {
  it.each([
    ['560034', 'KA', 'SOUTH'],
    ['411014', 'MH', 'WEST'],
    ['800001', 'BR', 'EAST'],
    ['110001', 'DL', 'NORTH'],
    ['781001', 'AS', 'NORTH_EAST'],
    ['600001', 'TN', 'SOUTH'],
    ['999001', 'APS', 'APS'],
  ])('%s -> %s / %s', (pin, state, zone) => {
    expect(pinToState(pin)).toBe(state);
    expect(pinToZone(pin)).toBe(zone);
  });

  it('rejects invalid PINs', () => {
    expect(pinToState('012345')).toBeNull();
    expect(pinToZone('12345')).toBeNull();
  });

  it('keeps state and PIN zones consistent', () => {
    expect(zoneOfState('KA')).toBe('SOUTH');
    expect(statesInZone('EAST')).toEqual(expect.arrayContaining(['BR', 'WB', 'OR', 'JH']));
  });
});
