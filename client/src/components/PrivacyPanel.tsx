import { ChevronUp, ListChecks, ScanEye } from 'lucide-react';
import { useEffect, type KeyboardEvent } from 'react';
import { countRawSensitive } from '../lib/rawCount';
import { usePanel, type PanelTab } from '../stores/panel';
import { useRequestLog } from '../stores/requestLog';
import { PayloadsTab } from './PayloadsTab';
import { EmptyState, cx } from './ui';

const TABS: { id: PanelTab; label: string }[] = [
  { id: 'xray', label: 'X-ray' },
  { id: 'payloads', label: 'Payloads' },
  { id: 'decisions', label: 'Decisions' },
];

function RawCounter({ className }: { className?: string }) {
  const count = useRequestLog((s) => countRawSensitive(s.entries));
  return (
    <span
      aria-live="polite"
      className={cx('text-sm font-medium', count > 0 ? 'text-danger' : 'text-success', className)}
    >
      Raw sensitive values sent: <span className="tabular-nums">{count}</span>
    </span>
  );
}

function PanelBody() {
  const tab = usePanel((s) => s.tab);
  const setTab = usePanel((s) => s.setTab);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === tab);
    if (e.key === 'ArrowRight') setTab(TABS[(i + 1) % TABS.length]!.id);
    if (e.key === 'ArrowLeft') setTab(TABS[(i + TABS.length - 1) % TABS.length]!.id);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="tablist"
        aria-label="Privacy panel"
        className="flex gap-1 border-b border-slate-200 px-3"
        onKeyDown={onKeyDown}
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`panel-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            className={cx(
              '-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-150',
              tab === t.id
                ? 'border-accent text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`panel-tab-${tab}`}
        className="flex min-h-0 flex-1 flex-col"
      >
        {tab === 'payloads' && <PayloadsTab />}
        {tab === 'xray' && (
          <EmptyState icon={ScanEye} title="Field X-ray is coming">
            Each field’s sensitivity and where it goes will show here.
          </EmptyState>
        )}
        {tab === 'decisions' && (
          <EmptyState icon={ListChecks} title="No decisions yet">
            In Traditional mode everything is sent raw, so there is nothing to decide.
          </EmptyState>
        )}
      </div>
    </div>
  );
}

export function PrivacyPanel() {
  return (
    <aside
      aria-label="Privacy panel"
      className="sticky top-20 hidden max-h-[calc(100vh-6rem)] flex-col rounded-card border border-slate-200 bg-white shadow-soft lg:flex"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-primary">Privacy panel</h2>
        <RawCounter />
      </div>
      <PanelBody />
    </aside>
  );
}

export function PrivacySheet() {
  const open = usePanel((s) => s.sheetOpen);
  const setOpen = usePanel((s) => s.setSheetOpen);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  return (
    <div className="lg:hidden">
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}
      <section
        aria-label="Privacy panel"
        className={cx(
          'fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-card border-t border-slate-200 bg-white shadow-[0_-4px_16px_rgb(15_42_74/0.08)] transition-[height] duration-200',
          open ? 'h-[75vh]' : 'h-14',
        )}
      >
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-14 shrink-0 items-center justify-between px-4"
        >
          <span className="flex flex-col items-start">
            <span className="mb-1 h-1 w-10 rounded-full bg-slate-300" aria-hidden />
            <RawCounter />
          </span>
          <ChevronUp
            className={cx(
              'size-5 text-slate-500 transition-transform duration-200',
              open && 'rotate-180',
            )}
            aria-hidden
          />
        </button>
        {open && <PanelBody />}
      </section>
    </div>
  );
}
