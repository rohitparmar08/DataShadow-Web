import { PERSONAS } from '@datashadow/shared';
import { ChevronDown, Download, FlaskConical, RotateCcw, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApplication } from '../stores/application';
import { Button } from './ui';

export function DemoMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const loadPersona = useApplication((s) => s.loadPersona);
  const reset = useApplication((s) => s.reset);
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
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-80 rounded-card border border-slate-200 bg-white p-2 shadow-lg"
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
          <div className="my-2 border-t border-slate-200" />
          {PERSONAS.map((p) => (
            <a
              key={p.id}
              role="menuitem"
              href={`/samples/${p.statementFileName}`}
              download
              className="flex items-center gap-3 rounded-[8px] px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              <Download className="size-4 text-slate-500" aria-hidden />
              {p.name.split(' ')[0]}’s statement (CSV)
            </a>
          ))}
          <div className="my-2 border-t border-slate-200" />
          <button
            role="menuitem"
            type="button"
            className="flex w-full items-center gap-3 rounded-[8px] px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50"
            onClick={() => {
              reset();
              setOpen(false);
              navigate('/');
            }}
          >
            <RotateCcw className="size-4 text-slate-500" aria-hidden />
            Clear the form
          </button>
        </div>
      )}
    </div>
  );
}
