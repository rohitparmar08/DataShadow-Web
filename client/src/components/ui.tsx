import type { SensitivityCategory, SensitivityLevel } from '@datashadow/shared';
import { CATEGORY_LABELS } from '@datashadow/shared';
import {
  Fingerprint,
  HeartPulse,
  Landmark,
  MapPin,
  Phone,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import {
  forwardRef,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary/90 disabled:bg-primary/40',
  secondary:
    'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 disabled:text-slate-400',
  ghost: 'text-slate-700 hover:bg-slate-100 disabled:text-slate-400',
  danger: 'bg-danger text-white hover:bg-danger/90 disabled:bg-danger/40',
  success: 'bg-success text-white hover:bg-success/90 disabled:bg-success/40',
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' }
>(function Button({ variant = 'primary', size = 'md', className, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[8px] font-medium transition-colors duration-150 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-8 px-3 text-sm' : 'h-10 px-4',
        buttonStyles[variant],
        className,
      )}
      {...rest}
    />
  );
});

export function Card({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article' | 'aside';
}) {
  return (
    <Tag className={cx('rounded-card border border-slate-200 bg-white shadow-soft', className)}>
      {children}
    </Tag>
  );
}

export function FieldShell({
  id,
  label,
  hint,
  error,
  children,
  aside,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  'h-10 w-full rounded-[8px] border border-slate-300 bg-white px-3 text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-accent aria-[invalid=true]:border-danger';

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...rest }, ref) {
    return <input ref={ref} className={cx(inputClass, className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, ...rest }, ref) {
    return <select ref={ref} className={cx(inputClass, 'pr-8', className)} {...rest} />;
  },
);

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cx(inputClass, 'h-auto min-h-24 py-2 leading-relaxed', className)}
      {...rest}
    />
  );
});

export function Toggle({
  checked,
  onChange,
  label,
  description,
  id,
  aside,
}: {
  aside?: ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  id?: string;
}) {
  const generated = useId();
  const toggleId = id ?? generated;
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          <label htmlFor={toggleId} className="text-sm font-medium text-slate-800">
            {label}
          </label>
          {aside}
        </div>
        {description && <p className="text-sm text-slate-500">{description}</p>}
      </div>
      <button
        id={toggleId}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150',
          checked ? 'bg-accent' : 'bg-slate-300',
        )}
      >
        <span
          className={cx(
            'inline-block size-5 rounded-full bg-white shadow transition-transform duration-150',
            checked ? 'translate-x-5' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const toneStyles: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-primary-soft text-primary',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium',
        toneStyles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const CATEGORY_ICONS: Record<SensitivityCategory, LucideIcon> = {
  IDENTITY: Fingerprint,
  FINANCIAL: Landmark,
  HEALTH: HeartPulse,
  CONTACT: Phone,
  LOCATION: MapPin,
  NONE: Tag,
};

export const CATEGORY_COLORS: Record<SensitivityCategory, string> = {
  IDENTITY: 'text-cat-identity bg-cat-identity/10',
  FINANCIAL: 'text-cat-financial bg-cat-financial/10',
  HEALTH: 'text-cat-health bg-cat-health/10',
  CONTACT: 'text-cat-contact bg-cat-contact/10',
  LOCATION: 'text-cat-location bg-cat-location/10',
  NONE: 'text-cat-none bg-cat-none/10',
};

export function CategoryBadge({
  category,
  level,
}: {
  category: SensitivityCategory;
  level?: SensitivityLevel;
}) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium',
        CATEGORY_COLORS[category],
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {CATEGORY_LABELS[category]}
      {level && level !== 'NONE' && <span className="opacity-75">· {level.toLowerCase()}</span>}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <Icon className="size-6 text-slate-400" aria-hidden />
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="max-w-sm text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-semibold tracking-tight text-primary">{title}</h1>
      {children && <p className="mt-1 text-slate-600">{children}</p>}
    </header>
  );
}
