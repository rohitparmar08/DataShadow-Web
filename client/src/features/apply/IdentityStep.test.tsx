import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IdentityStep } from './IdentityStep';

const valid = {
  fullName: 'Priya Sharma',
  pan: 'BQWPS4821K',
  aadhaar: '4821 3067 5129',
  dob: '1994-03-15',
  phone: '9000000001',
  email: 'priya.sharma@example.com',
  pincode: '560034',
};

describe('IdentityStep', () => {
  it('blocks Next on an invalid PAN', async () => {
    const onNext = vi.fn();
    render(<IdentityStep defaults={{ ...valid, pan: '' }} onNext={onNext} />);
    await userEvent.type(screen.getByLabelText('PAN'), 'abc12');
    expect(screen.getByLabelText('PAN')).toHaveProperty('value', 'ABC12');
    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByText('Enter a valid PAN')).toBeTruthy();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('moves on with valid details', async () => {
    const onNext = vi.fn();
    render(<IdentityStep defaults={valid} onNext={onNext} />);
    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(onNext).toHaveBeenCalledOnce();
  });
});
