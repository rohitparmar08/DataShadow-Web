import { EMPLOYMENT_LABELS, EMPLOYMENT_TYPES } from '@datashadow/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FieldShell, Select, TextArea } from '../../components/ui';
import { readStatement, useApplication } from '../../stores/application';
import { fieldMeta } from './fieldMeta';
import { MoneyInput } from './MoneyInput';
import { incomeSchema, type IncomeValues } from './schemas';
import { StatementUpload } from './StatementUpload';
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
  const employmentType = watch('employmentType');
  const statement = useApplication((s) => s.statement);
  const setStatement = useApplication((s) => s.setStatement);

  const submit = (values: IncomeValues) => {
    // employment type decides which credits count as income, so re-read the statement if it changed
    if (statement && values.employmentType !== defaults.employmentType) {
      setStatement(readStatement(statement.name, statement.text, values.employmentType));
    }
    onNext(values);
  };

  const emp = fieldMeta('employmentType');
  const income = fieldMeta('monthlyIncome');
  const emi = fieldMeta('existingEmi');
  const notes = fieldMeta('notes');

  return (
    <form onSubmit={handleSubmit(submit)} noValidate aria-label="Income">
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldShell id={emp.id} label={emp.label} error={errors.employmentType?.message}>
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
          <StatementUpload employmentType={employmentType} />
        </div>
        <div className="sm:col-span-2">
          <FieldShell
            id={notes.id}
            label={notes.label}
            error={errors.notes?.message}
            hint="Optional, up to 500 characters"
          >
            <TextArea id={notes.id} maxLength={500} rows={3} {...register('notes')} />
          </FieldShell>
        </div>
      </div>
      <StepNav onBack={onBack} />
    </form>
  );
}
