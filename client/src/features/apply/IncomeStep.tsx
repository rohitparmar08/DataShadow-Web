import { EMPLOYMENT_LABELS, EMPLOYMENT_TYPES } from '@datashadow/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FieldMarker } from '../../components/FieldMarker';
import { FieldShell, Select, TextArea } from '../../components/ui';
import { useLiveReport } from '../../lib/useLiveReport';
import { useModeStore } from '../../stores/mode';
import { fieldMeta } from './fieldMeta';
import { MoneyInput } from './MoneyInput';
import { incomeSchema, type IncomeValues } from './schemas';
import { NotesInsight } from './NotesInsight';
import { StatementSummary, StatementUpload } from './StatementUpload';
import { StepNav } from './StepNav';

export function IncomeStep({
  defaults,
  onNext,
  onBack,
}: {
  defaults: Partial<IncomeValues>;
  onNext: (values: IncomeValues) => void;
  onBack: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<IncomeValues>({ resolver: zodResolver(incomeSchema), defaultValues: defaults });
  useLiveReport(watch);
  const declaredIncome = watch('monthlyIncome');

  const emp = fieldMeta('employmentType');
  const income = fieldMeta('monthlyIncome');
  const emi = fieldMeta('existingEmi');
  const notes = fieldMeta('notes');
  const mode = useModeStore((s) => s.mode);

  return (
    <form onSubmit={handleSubmit(onNext)} noValidate aria-label="Income">
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldShell
          id={emp.id}
          label={emp.label}
          error={errors.employmentType?.message}
          aside={<FieldMarker id="employmentType" />}
        >
          <Select id={emp.id} {...register('employmentType')}>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {EMPLOYMENT_LABELS[t]}
              </option>
            ))}
          </Select>
        </FieldShell>
        <FieldShell
          id={income.id}
          label={income.label}
          error={errors.monthlyIncome ? 'Enter your monthly income' : undefined}
          hint="Take-home, per month"
          aside={<FieldMarker id="monthlyIncome" />}
        >
          <Controller
            control={control}
            name="monthlyIncome"
            render={({ field }) => (
              <MoneyInput
                id={income.id}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={!!errors.monthlyIncome}
              />
            )}
          />
        </FieldShell>
        <FieldShell
          id={emi.id}
          label={emi.label}
          error={errors.existingEmi ? 'Enter 0 if you have none' : undefined}
          hint="Total of all current loan EMIs"
          aside={<FieldMarker id="existingEmi" />}
        >
          <Controller
            control={control}
            name="existingEmi"
            render={({ field }) => (
              <MoneyInput
                id={emi.id}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={!!errors.existingEmi}
              />
            )}
          />
        </FieldShell>
        <div className="sm:col-span-2">
          <StatementUpload />
          <div className="mt-2">
            <StatementSummary declaredIncome={declaredIncome} />
          </div>
        </div>
        <div className="sm:col-span-2">
          <FieldShell
            id={notes.id}
            label={notes.label}
            error={errors.notes?.message}
            hint={
              mode === 'STRICT'
                ? 'Notes stay on this device in Strict mode'
                : mode === 'BALANCED'
                  ? 'Optional, up to 500 characters. Personal details are redacted before sending.'
                  : 'Optional, up to 500 characters'
            }
            aside={<FieldMarker id="notes" />}
          >
            <TextArea id={notes.id} maxLength={500} rows={3} {...register('notes')} />
          </FieldShell>
          <div className="mt-2">
            <NotesInsight />
          </div>
        </div>
      </div>
      <StepNav onBack={onBack} />
    </form>
  );
}
