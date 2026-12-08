import { CONDITION_LABELS, CONDITIONS, type Condition } from '@datashadow/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FieldMarker } from '../../components/FieldMarker';
import { FieldShell, TextInput, Toggle, cx } from '../../components/ui';
import { useLiveReport } from '../../lib/useLiveReport';
import { fieldMeta } from './fieldMeta';
import { coverSchema, type CoverValues } from './schemas';
import { StepNav } from './StepNav';

export function CoverStep({
  defaults,
  onSubmit,
  onBack,
  busy,
}: {
  defaults: CoverValues;
  onSubmit: (values: CoverValues) => void;
  onBack: () => void;
  busy: boolean;
}) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CoverValues>({ resolver: zodResolver(coverSchema), defaultValues: defaults });
  useLiveReport(watch);
  const optedIn = watch('coverOptIn');
  const height = fieldMeta('heightCm');
  const weight = fieldMeta('weightKg');

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Cover">
      <Controller
        control={control}
        name="coverOptIn"
        render={({ field }) => (
          <Toggle
            id={fieldMeta('coverOptIn').id}
            checked={field.value}
            onChange={field.onChange}
            label="Add loan cover"
            aside={<FieldMarker id="coverOptIn" />}
            description="Pays off the loan if something happens to you. A few health questions set the premium."
          />
        )}
      />
      {optedIn && (
        <div className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
          <FieldShell
            id={height.id}
            label={height.label}
            error={errors.heightCm?.message}
            aside={<FieldMarker id="heightCm" />}
          >
            <TextInput
              id={height.id}
              type="number"
              inputMode="numeric"
              min={100}
              max={250}
              aria-invalid={errors.heightCm ? true : undefined}
              {...register('heightCm', {
                setValueAs: (v: string) => (v === '' ? undefined : Number(v)),
              })}
            />
          </FieldShell>
          <FieldShell
            id={weight.id}
            label={weight.label}
            error={errors.weightKg?.message}
            aside={<FieldMarker id="weightKg" />}
          >
            <TextInput
              id={weight.id}
              type="number"
              inputMode="numeric"
              min={25}
              max={250}
              aria-invalid={errors.weightKg ? true : undefined}
              {...register('weightKg', {
                setValueAs: (v: string) => (v === '' ? undefined : Number(v)),
              })}
            />
          </FieldShell>
          <div className="sm:col-span-2">
            <Controller
              control={control}
              name="smoker"
              render={({ field }) => (
                <Toggle
                  id={fieldMeta('smoker').id}
                  checked={field.value}
                  onChange={field.onChange}
                  label="Tobacco use"
                  aside={<FieldMarker id="smoker" />}
                  description="Any tobacco in the last 12 months"
                />
              )}
            />
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-800">
              Existing conditions <FieldMarker id="conditions" />
            </legend>
            <Controller
              control={control}
              name="conditions"
              render={({ field }) => (
                <div className="flex flex-wrap gap-2">
                  {CONDITIONS.map((c: Condition) => {
                    const on = field.value.includes(c);
                    return (
                      <label
                        key={c}
                        className={cx(
                          'flex cursor-pointer items-center gap-2 rounded-[8px] border px-3 py-1.5 text-sm transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                          on
                            ? 'border-accent bg-accent-soft text-slate-900'
                            : 'border-slate-300 bg-white text-slate-700',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="accent-accent"
                          checked={on}
                          onChange={() =>
                            field.onChange(
                              on ? field.value.filter((x) => x !== c) : [...field.value, c],
                            )
                          }
                        />
                        {CONDITION_LABELS[c]}
                      </label>
                    );
                  })}
                </div>
              )}
            />
          </fieldset>
          <div className="sm:col-span-2">
            <Controller
              control={control}
              name="hospitalized2y"
              render={({ field }) => (
                <Toggle
                  id={fieldMeta('hospitalized2y').id}
                  checked={field.value}
                  onChange={field.onChange}
                  label="Hospitalised in the last 2 years"
                  aside={<FieldMarker id="hospitalized2y" />}
                />
              )}
            />
          </div>
        </div>
      )}
      <StepNav onBack={onBack} nextLabel="Check my offer" busy={busy} />
    </form>
  );
}
