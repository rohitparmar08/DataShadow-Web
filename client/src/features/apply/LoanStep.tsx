import { PURPOSE_LABELS, PURPOSES, TENURES } from '@datashadow/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FieldMarker } from '../../components/FieldMarker';
import { FieldShell, Select } from '../../components/ui';
import { useLiveReport } from '../../lib/useLiveReport';
import { fieldMeta } from './fieldMeta';
import { MoneyInput } from './MoneyInput';
import { loanSchema, type LoanValues } from './schemas';
import { StepNav } from './StepNav';

export function LoanStep({
  defaults,
  onNext,
  onBack,
}: {
  defaults: Partial<LoanValues>;
  onNext: (values: LoanValues) => void;
  onBack: () => void;
}) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<LoanValues>({ resolver: zodResolver(loanSchema), defaultValues: defaults });
  useLiveReport(watch);
  const amount = fieldMeta('loanAmount');
  const tenure = fieldMeta('tenureMonths');
  const purpose = fieldMeta('purpose');

  return (
    <form onSubmit={handleSubmit(onNext)} noValidate aria-label="Loan">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FieldShell
            id={amount.id}
            label={amount.label}
            error={errors.loanAmount ? 'Enter an amount from ₹50,000 to ₹25,00,000' : undefined}
            hint="₹50,000 to ₹25,00,000"
            aside={<FieldMarker id="loanAmount" />}
          >
            <Controller
              control={control}
              name="loanAmount"
              render={({ field }) => (
                <MoneyInput
                  id={amount.id}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={!!errors.loanAmount}
                />
              )}
            />
          </FieldShell>
        </div>
        <FieldShell
          id={tenure.id}
          label={tenure.label}
          error={errors.tenureMonths ? 'Pick a tenure' : undefined}
          aside={<FieldMarker id="tenureMonths" />}
        >
          <Controller
            control={control}
            name="tenureMonths"
            render={({ field }) => (
              <Select
                id={tenure.id}
                name={field.name}
                value={field.value ?? ''}
                onBlur={field.onBlur}
                onChange={(e) => field.onChange(Number(e.target.value))}
              >
                {TENURES.map((t) => (
                  <option key={t} value={t}>
                    {t} months
                  </option>
                ))}
              </Select>
            )}
          />
        </FieldShell>
        <FieldShell
          id={purpose.id}
          label={purpose.label}
          error={errors.purpose ? 'Pick a purpose' : undefined}
          aside={<FieldMarker id="purpose" />}
        >
          <Select id={purpose.id} {...register('purpose')} defaultValue={defaults.purpose ?? ''}>
            <option value="" disabled>
              Choose one
            </option>
            {PURPOSES.map((p) => (
              <option key={p} value={p}>
                {PURPOSE_LABELS[p]}
              </option>
            ))}
          </Select>
        </FieldShell>
      </div>
      <StepNav onBack={onBack} />
    </form>
  );
}
