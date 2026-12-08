import { PERSONAS } from '@datashadow/shared';
import {
  Check,
  ChevronDown,
  Cpu,
  Download,
  Eraser,
  FlaskConical,
  RotateCcw,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { resetDemo, wipeLocalData } from '../features/demo/resetDemo';
import { runGuardTest } from '../features/precheck/guardTest';
import { useApplication } from '../stores/application';
import { useDevice } from '../stores/device';
import { useNetwork, type NetworkSim } from '../stores/network';
import { ConfirmDialog } from './ConfirmDialog';
import { Button, cx } from './ui';

const NETWORK_OPTIONS: { id: NetworkSim; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'slow', label: 'Slow' },
  { id: 'offline', label: 'Offline' },
];

const itemClass =
  'flex w-full items-center gap-3 rounded-[8px] px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:bg-slate-50';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="border-t border-slate-200 pt-2 mt-2">
      <p className="px-2 pb-1 text-xs font-medium text-slate-500">{title}</p>
      {children}
    </div>
  );
}

export function DemoMenu() {
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const loadPersona = useApplication((s) => s.loadPersona);
  const sim = useNetwork((s) => s.sim);
  const setSim = useNetwork((s) => s.setSim);
  const lowEnd = useDevice((s) => s.lowEnd);
  const setLowEnd = useDevice((s) => s.setLowEnd);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <div ref={ref} className="relative">
      <Button
        variant="secondary"
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <FlaskConical className="size-4" aria-hidden />
        Demo
        <ChevronDown className="size-4" aria-hidden />
      </Button>
      <p role="status" aria-live="polite" className="sr-only">
        {notice}
      </p>
      {notice && (
        <p className="absolute right-0 z-40 mt-2 w-max rounded-[8px] border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-md">
          {notice}
        </p>
      )}
      {open && (
        <div
          role="menu"
          aria-label="Demo"
          className="absolute right-0 z-50 mt-2 max-h-[calc(100vh-5rem)] w-80 overflow-y-auto rounded-card border border-slate-200 bg-white p-2 shadow-lg"
        >
          <p className="px-2 pt-1 pb-2 text-sm text-slate-500">
            Fill the form as a test persona. All data is fake.
          </p>
          {PERSONAS.map((p) => (
            <button
              key={p.id}
              role="menuitem"
              type="button"
              className="flex w-full items-start gap-3 rounded-[8px] px-2 py-2 text-left hover:bg-slate-50 focus-visible:bg-slate-50"
              onClick={() => {
                loadPersona(p);
                setOpen(false);
                navigate('/');
              }}
            >
              <UserRound className="mt-0.5 size-4 text-slate-500" aria-hidden />
              <span>
                <span className="block font-medium text-slate-900">{p.name}</span>
                <span className="block text-sm text-slate-600">{p.summary}</span>
                <span className="block text-xs text-slate-500">Expect: {p.expected}</span>
              </span>
            </button>
          ))}

          <Section title="Sample statements">
            {PERSONAS.map((p) => (
              <a
                key={p.id}
                role="menuitem"
                href={`/samples/${p.statementFileName}`}
                download
                className={itemClass}
              >
                <Download className="size-4 text-slate-500" aria-hidden />
                {p.name.split(' ')[0]}’s statement (CSV)
              </a>
            ))}
          </Section>

          <Section title="Network">
            <div className="flex gap-1 px-2 pb-1">
              {NETWORK_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  role="menuitemradio"
                  aria-checked={sim === o.id}
                  type="button"
                  onClick={() => setSim(o.id)}
                  className={cx(
                    'h-8 flex-1 rounded-[8px] border text-sm font-medium transition-colors duration-150',
                    sim === o.id
                      ? 'border-primary bg-primary text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Device and server">
            <button
              role="menuitemcheckbox"
              aria-checked={lowEnd}
              type="button"
              className={itemClass}
              onClick={() => setLowEnd(!lowEnd)}
            >
              <Cpu className="size-4 text-slate-500" aria-hidden />
              <span className="flex-1">Low-end device</span>
              {lowEnd && <Check className="size-4 text-accent" aria-hidden />}
            </button>
            <button
              role="menuitem"
              type="button"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                void runGuardTest();
              }}
            >
              <ShieldAlert className="size-4 text-slate-500" aria-hidden />
              Test server guard
            </button>
          </Section>

          <Section title="Data on this device">
            <button
              role="menuitem"
              type="button"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                void wipeLocalData().then(() => {
                  setNotice('Local data wiped.');
                  navigate('/');
                });
              }}
            >
              <Eraser className="size-4 text-slate-500" aria-hidden />
              Wipe local data
            </button>
            <button
              role="menuitem"
              type="button"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                setConfirmReset(true);
              }}
            >
              <RotateCcw className="size-4 text-slate-500" aria-hidden />
              Reset demo…
            </button>
          </Section>
        </div>
      )}
      <ConfirmDialog
        open={confirmReset}
        title="Reset the demo?"
        confirmLabel="Reset"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          void resetDemo().then(() => {
            setNotice('Demo reset.');
            navigate('/');
          });
        }}
      >
        This clears the form, the encrypted vault, the offline queue, the request log and the
        decisions on this device. Applications already on the server stay there.
      </ConfirmDialog>
    </div>
  );
}
