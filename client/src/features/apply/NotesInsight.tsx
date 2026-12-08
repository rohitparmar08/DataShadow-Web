import { DETECTOR_BY_TYPE, redactText, type Span } from '@datashadow/shared';
import { ShieldCheck } from 'lucide-react';
import { Fragment } from 'react';
import { useClassification } from '../../stores/classification';

export function HighlightedText({ text, spans }: { text: string; spans: Span[] }) {
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  spans.forEach((s, i) => {
    parts.push(<Fragment key={`t${i}`}>{text.slice(cursor, s.start)}</Fragment>);
    parts.push(
      <mark key={`m${i}`} className="rounded bg-warning-soft px-0.5 text-slate-900">
        {text.slice(s.start, s.end)}
        <span className="ml-1 rounded bg-warning px-1 align-middle font-sans text-[10px] font-semibold text-white">
          {s.type}
        </span>
      </mark>,
    );
    cursor = s.end;
  });
  parts.push(<Fragment key="end">{text.slice(cursor)}</Fragment>);
  return <>{parts}</>;
}

export function NotesInsight() {
  const text = useClassification((s) => s.notesText);
  const spans = useClassification((s) => s.fields.notes?.spans ?? []);
  if (!text.trim()) return null;
  if (spans.length === 0) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-success" aria-live="polite">
        <ShieldCheck className="size-4" aria-hidden />
        No personal data spotted in your note.
      </p>
    );
  }
  const labels = [...new Set(spans.map((s) => DETECTOR_BY_TYPE[s.type].label))];
  return (
    <div
      className="space-y-2 rounded-[8px] border border-warning/30 bg-white p-3 text-sm"
      aria-live="polite"
    >
      <p className="text-warning">Personal data spotted: {labels.join(', ')}.</p>
      <p className="leading-relaxed whitespace-pre-wrap text-slate-700">
        <HighlightedText text={text} spans={spans} />
      </p>
      <div>
        <p className="text-xs text-slate-500">Redacted preview</p>
        <p className="font-mono text-xs whitespace-pre-wrap text-slate-700">
          {redactText(text, spans)}
        </p>
      </div>
    </div>
  );
}
