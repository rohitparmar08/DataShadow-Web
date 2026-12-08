import {
  CATEGORY_LABELS,
  FIELDS,
  FORM_STEPS,
  type FieldClassification,
  type FieldDef,
  type Mode,
} from '@datashadow/shared';
import { ArrowRight, EyeOff, Hash, Lock, Send, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useApplication } from '../stores/application';
import { useClassification } from '../stores/classification';
import { useModeStore } from '../stores/mode';
import { CATEGORY_COLORS, CATEGORY_ICONS, cx } from './ui';

interface Status {
  text: string;
  tone: string;
  icon: LucideIcon | null;
}

function statusOf(
  field: FieldDef,
  c: FieldClassification | undefined,
  mode: Mode,
  sentRaw: boolean,
): Status {
  if (!c?.hasValue) return { text: 'Empty', tone: 'text-slate-400', icon: null };
  if (mode === 'TRADITIONAL') {
    return sentRaw
      ? { text: 'Sent raw', tone: 'text-danger', icon: TriangleAlert }
      : { text: 'Will be sent raw on submit', tone: 'text-danger', icon: TriangleAlert };
  }
  const h = field.handling[mode];
  switch (h.kind) {
    case 'STAYS_LOCAL':
      return { text: 'Stays local', tone: 'text-success', icon: Lock };
    case 'DERIVED':
    case 'REDACTED':
      return { text: `Transformed → ${h.sends}`, tone: 'text-primary', icon: ArrowRight };
    case 'PRIVATE_LOOKUP':
      return { text: 'Private lookup', tone: 'text-accent', icon: Hash };
    case 'NOT_SENT':
      return { text: 'Not sent', tone: 'text-slate-500', icon: EyeOff };
    case 'SENT':
      return { text: 'Sent as is, not sensitive', tone: 'text-slate-500', icon: Send };
  }
}

function Chip({
  field,
  c,
  mode,
  sentRaw,
}: {
  field: FieldDef;
  c: FieldClassification | undefined;
  mode: Mode;
  sentRaw: boolean;
}) {
  const category = c?.category ?? field.category;
  const level = c?.level ?? field.level;
  const Icon = CATEGORY_ICONS[category];
  const status = statusOf(field, c, mode, sentRaw);
  const StatusIcon = status.icon;
  return (
    <li className="group relative">
      <div
        tabIndex={0}
        className="flex items-center gap-3 rounded-[8px] border border-slate-200 px-3 py-2 focus-visible:border-accent"
        aria-describedby={`xray-${field.id}`}
      >
        <span
          className={cx(
            'flex size-7 shrink-0 items-center justify-center rounded-md',
            CATEGORY_COLORS[category],
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-slate-800">{field.label}</span>
          <span
            key={status.text}
            className={cx('status-flash flex items-center gap-1 rounded text-xs', status.tone)}
          >
            {StatusIcon && <StatusIcon className="size-3 shrink-0" aria-hidden />}
            {status.text}
          </span>
        </span>
        <span className="text-right text-xs">
          <span className="block font-medium text-slate-700">{CATEGORY_LABELS[category]}</span>
          <span className="block text-slate-500">
            {level === 'NONE' ? 'not sensitive' : level.toLowerCase()}
          </span>
        </span>
      </div>
      <div
        id={`xray-${field.id}`}
        role="tooltip"
        className="pointer-events-none absolute top-full right-0 left-0 z-20 mt-1 hidden rounded-[8px] bg-slate-900 p-3 text-xs text-slate-100 shadow-lg group-focus-within:block group-hover:block"
      >
        <p className="font-medium">{c?.reason ?? 'Declared in the field registry'}</p>
        {c && c.signals.length > 0 && (
          <ul className="mt-1 space-y-0.5 text-slate-300">
            {c.signals.map((s, i) => (
              <li key={i}>
                {s.source}: {s.detail} → {CATEGORY_LABELS[s.category].toLowerCase()} /{' '}
                {s.level.toLowerCase()}
              </li>
            ))}
          </ul>
        )}
        {c && <p className="mt-1 text-slate-400">Confidence {Math.round(c.confidence * 100)}%</p>}
      </div>
    </li>
  );
}

export function XrayTab() {
  const fields = useClassification((s) => s.fields);
  const mode = useModeStore((s) => s.mode);
  const sentRaw = useApplication((s) => s.result?.mode === 'TRADITIONAL');
  return (
    <div className="space-y-4 overflow-auto px-4 py-3">
      <p className="text-sm text-slate-600">
        Every field, classified live as you type. Hover or focus a field to see why.
      </p>
      {FORM_STEPS.map(({ step, title }) => (
        <section key={step}>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">
            {step}. {title}
          </h3>
          <ul className="space-y-1.5">
            {FIELDS.filter((f) => f.step === step).map((f) => (
              <Chip key={f.id} field={f} c={fields[f.id]} mode={mode} sentRaw={sentRaw} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
