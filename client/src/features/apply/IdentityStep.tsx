import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { FieldMarker } from '../../components/FieldMarker';
import { FieldShell, TextInput } from '../../components/ui';
import { useLiveReport } from '../../lib/useLiveReport';
import { fieldMeta, formatAadhaarInput, formatPanInput } from './fieldMeta';
import { identitySchema, type IdentityValues } from './schemas';
import { StepNav } from './StepNav';

const today = new Date().toISOString().slice(0, 10);

export function IdentityStep({
  defaults,
  onNext,
}: {
  defaults: Partial<IdentityValues>;
  onNext: (values: IdentityValues) => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<IdentityValues>({ resolver: zodResolver(identitySchema), defaultValues: defaults });
  useLiveReport(watch);

  const text = (
    key: keyof IdentityValues,
    opts: { type?: string; placeholder?: string; hint?: string } = {},
  ) => {
    const meta = fieldMeta(key);
    const error = errors[key]?.message;
    return (
      <FieldShell
        id={meta.id}
        label={meta.label}
        error={error}
        hint={opts.hint}
        aside={<FieldMarker id={key} />}
      >
        <TextInput
          id={meta.id}
          type={opts.type ?? 'text'}
          autoComplete={meta.autoComplete}
          placeholder={opts.placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${meta.id}-error` : opts.hint ? `${meta.id}-hint` : undefined}
          max={opts.type === 'date' ? today : undefined}
          {...register(key)}
        />
      </FieldShell>
    );
  };

  const pan = register('pan');
  const aadhaar = register('aadhaar');
  const panMeta = fieldMeta('pan');
  const aadhaarMeta = fieldMeta('aadhaar');

  return (
    <form onSubmit={handleSubmit(onNext)} noValidate aria-label="Identity">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {text('fullName', { placeholder: 'As on your PAN card' })}
        </div>
        <FieldShell
          id={panMeta.id}
          label={panMeta.label}
          error={errors.pan?.message}
          hint="10 characters, like ABCPE1234F"
          aside={<FieldMarker id="pan" />}
        >
          <TextInput
            id={panMeta.id}
            autoComplete={panMeta.autoComplete}
            spellCheck={false}
            className="font-mono uppercase"
            aria-invalid={errors.pan ? true : undefined}
            aria-describedby={errors.pan ? `${panMeta.id}-error` : `${panMeta.id}-hint`}
            {...pan}
            onChange={(e) => {
              e.target.value = formatPanInput(e.target.value);
              void pan.onChange(e);
            }}
          />
        </FieldShell>
        <FieldShell
          id={aadhaarMeta.id}
          label={aadhaarMeta.label}
          error={errors.aadhaar?.message}
          hint="12 digits"
          aside={<FieldMarker id="aadhaar" />}
        >
          <TextInput
            id={aadhaarMeta.id}
            inputMode="numeric"
            autoComplete={aadhaarMeta.autoComplete}
            className="font-mono"
            aria-invalid={errors.aadhaar ? true : undefined}
            aria-describedby={errors.aadhaar ? `${aadhaarMeta.id}-error` : `${aadhaarMeta.id}-hint`}
            {...aadhaar}
            onChange={(e) => {
              const formatted = formatAadhaarInput(e.target.value);
              setValue('aadhaar', formatted);
              e.target.value = formatted;
              void aadhaar.onChange(e);
            }}
          />
        </FieldShell>
        {text('dob', { type: 'date' })}
        {text('pincode', { placeholder: '560034' })}
        {text('phone', { type: 'tel', placeholder: '10-digit mobile' })}
        {text('email', { type: 'email', placeholder: 'you@example.com' })}
      </div>
      <StepNav />
    </form>
  );
}
