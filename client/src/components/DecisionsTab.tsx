import { MODE_LABELS, type Placement } from '@datashadow/shared';
import {
  ArrowRightLeft,
  Ban,
  Clock,
  Hash,
  ListChecks,
  Lock,
  Send,
  type LucideIcon,
} from 'lucide-react';
import { useDecisions } from '../stores/decisions';
import { useModeStore } from '../stores/mode';
import { formatBytes } from './PayloadsTab';
import { EmptyState, cx } from './ui';

export const PLACEMENT_STYLE: Record<Placement, { label: string; icon: LucideIcon; tone: string }> =
  {
    LOCAL: { label: 'In this browser', icon: Lock, tone: 'bg-success-soft text-success' },
    REMOTE_TRANSFORMED: {
      label: 'Server, transformed',
      icon: ArrowRightLeft,
      tone: 'bg-primary-soft text-primary',
    },
    PRIVATE_LOOKUP: { label: 'Private lookup', icon: Hash, tone: 'bg-accent/10 text-accent' },
    DEFERRED: { label: 'Queued', icon: Clock, tone: 'bg-warning-soft text-warning' },
    REMOTE_RAW: { label: 'Sent raw', icon: Send, tone: 'bg-danger-soft text-danger' },
    BLOCKED: { label: 'Blocked', icon: Ban, tone: 'bg-danger-soft text-danger' },
  };

export function DecisionsTab() {
  const run = useDecisions((s) => s.run);
  const records = useDecisions((s) => s.records);
  const mode = useModeStore((s) => s.mode);

  if (!run || records.length === 0) {
    return (
      <EmptyState icon={ListChecks} title="No decisions yet">
        {mode === 'TRADITIONAL'
          ? 'In Traditional mode everything is sent raw, so there is nothing to decide.'
          : 'Submit the application and every computation shows up here with where it ran and why.'}
      </EmptyState>
    );
  }

  return (
    <div className="overflow-auto px-4 py-3">
      <p className="mb-3 text-sm text-slate-600">
        Last run in {MODE_LABELS[run.mode]} mode,{' '}
        {new Date(run.startedAt).toLocaleTimeString('en-IN')}.
      </p>
      <ol className="relative space-y-3 border-l border-slate-200 pl-4">
        {records.map((r) => {
          const style = PLACEMENT_STYLE[r.placement];
          const Icon = style.icon;
          return (
            <li key={r.id} className="relative">
              <span
                className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-white bg-slate-300"
                aria-hidden
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-800">{r.label}</span>
                <span
                  className={cx(
                    'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium',
                    style.tone,
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {style.label}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-600">{r.reason}</p>
              {r.transforms.length > 0 && (
                <ul className="mt-1 flex flex-wrap gap-1">
                  {r.transforms.map((t) => (
                    <li
                      key={`${t.field}-${t.handling}`}
                      className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                    >
                      {t.field} → {t.to ?? 'not sent'}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {r.durationMs < 1 ? '<1' : Math.round(r.durationMs)} ms ·{' '}
                {r.bytesSent > 0 ? `${formatBytes(r.bytesSent)} sent` : 'nothing sent'}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
