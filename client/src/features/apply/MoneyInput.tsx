import { formatIndianNumber, parseIndianNumber } from '@datashadow/shared';
import { forwardRef, useState } from 'react';
import { cx, inputClass } from '../../components/ui';

interface MoneyInputProps {
  id: string;
  name: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
  placeholder?: string;
}

export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput(
  { id, name, value, onChange, onBlur, invalid, describedBy, placeholder },
  ref,
) {
  const [text, setText] = useState(value === undefined ? '' : formatIndianNumber(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== parseIndianNumber(text))
      setText(value === undefined ? '' : formatIndianNumber(value));
  }
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-500">
        ₹
      </span>
      <input
        ref={ref}
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cx(inputClass, 'pl-7 tabular-nums')}
        value={text}
        onBlur={onBlur}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 10);
          const n = digits === '' ? undefined : Number(digits);
          setText(n === undefined ? '' : formatIndianNumber(n));
          setLastValue(n);
          onChange(n);
        }}
      />
    </div>
  );
});
