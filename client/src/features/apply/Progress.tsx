import { FORM_STEPS, type FormStep } from '@datashadow/shared';
import { Check } from 'lucide-react';
import { cx } from '../../components/ui';

export function Progress({ current }: { current: FormStep }) {
  return (
    <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Application progress">
      {FORM_STEPS.map(({ step, title }) => {
        const done = step < current;
        const active = step === current;
        return (
          <li key={step} aria-current={active ? 'step' : undefined} className="flex flex-col gap-2">
            <span
              className={cx(
                'h-1 rounded-full transition-colors duration-200',
                done || active ? 'bg-accent' : 'bg-slate-200',
              )}
            />
            <span
              className={cx(
                'flex items-center gap-1.5 text-sm',
                active ? 'font-medium text-primary' : done ? 'text-slate-700' : 'text-slate-500',
              )}
            >
              {done ? (
                <Check className="size-3.5 text-accent" aria-hidden />
              ) : (
                <span className="tabular-nums">{step}.</span>
              )}
              {title}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
