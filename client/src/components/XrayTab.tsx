import {
  CATEGORY_LABELS,
  FIELDS,
  FORM_STEPS,
  type FieldClassification,
  type FieldDef,
} from '@datashadow/shared';
import { useClassification } from '../stores/classification';
import { useModeStore } from '../stores/mode';
import { CATEGORY_COLORS, CATEGORY_ICONS, cx } from './ui';

function statusOf(c: FieldClassification | undefined, traditional: boolean) {
  if (!c?.hasValue) return { text: 'Empty', tone: 'text-slate-400' };
  return traditional
    ? { text: 'Collected · sent raw when you submit in Traditional', tone: 'text-danger' }
    : { text: 'Collected · stays in this browser', tone: 'text-success' };
}

function Chip({
  field,
  c,
  traditional,
}: {
  field: FieldDef;
  c: FieldClassification | undefined;
  traditional: boolean;
}) {
  const category = c?.category ?? field.category;
  const level = c?.level ?? field.level;
  const Icon = CATEGORY_ICONS[category];
  const status = statusOf(c, traditional);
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
          <span className={cx('block text-xs', status.tone)}>{status.text}</span>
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
  const traditional = useModeStore((s) => s.mode === 'TRADITIONAL');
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
              <Chip key={f.id} field={f} c={fields[f.id]} traditional={traditional} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
