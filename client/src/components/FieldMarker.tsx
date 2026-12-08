import { CATEGORY_LABELS, type FieldId } from '@datashadow/shared';
import { useClassification } from '../stores/classification';
import { CATEGORY_COLORS, CATEGORY_ICONS, cx } from './ui';

export function FieldMarker({ id }: { id: FieldId }) {
  const c = useClassification((s) => s.fields[id]);
  if (!c) return null;
  const Icon = CATEGORY_ICONS[c.category];
  const level = c.level === 'NONE' ? 'not sensitive' : c.level.toLowerCase();
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs',
        CATEGORY_COLORS[c.category],
      )}
      title={c.reason}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      <Icon className="size-3" aria-hidden />
      <span>
        <span className="sr-only">{CATEGORY_LABELS[c.category]}, </span>
        {level}
      </span>
    </span>
  );
}
