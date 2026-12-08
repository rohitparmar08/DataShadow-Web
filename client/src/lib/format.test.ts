import { formatInr } from '@datashadow/shared';
import { describe, expect, it } from 'vitest';

describe('formatInr', () => {
  it('uses Indian digit grouping', () => {
    expect(formatInr(500000)).toBe('₹5,00,000');
    expect(formatInr(2500000)).toBe('₹25,00,000');
    expect(formatInr(1234)).toBe('₹1,234');
    expect(formatInr(0)).toBe('₹0');
  });
});
