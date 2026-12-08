import { MODE_LABELS, MODES, type Mode } from '@datashadow/shared';
import { AVAILABLE_MODES, useModeStore } from '../stores/mode';
import { cx } from './ui';

export function ModeControl() {
  const mode = useModeStore((s) => s.mode);
  const setMode = useModeStore((s) => s.setMode);
  return (
    <div
      role="radiogroup"
      aria-label="Privacy mode"
      className="flex rounded-[8px] border border-slate-200 bg-slate-100 p-0.5"
    >
      {MODES.map((m: Mode) => {
        const available = AVAILABLE_MODES.includes(m);
        const active = mode === m;
        return (
          <div key={m} className="group relative">
            <button
              type="button"
              role="radio"
              aria-checked={active}
              aria-disabled={!available || undefined}
              aria-describedby={!available ? `mode-tip-${m}` : undefined}
              onClick={() => available && setMode(m)}
              className={cx(
                'h-8 rounded-[6px] px-3 text-sm font-medium transition-colors duration-150',
                active
                  ? m === 'TRADITIONAL'
                    ? 'bg-white text-danger shadow-soft'
                    : 'bg-white text-primary shadow-soft'
                  : available
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'cursor-not-allowed text-slate-400',
              )}
            >
              {MODE_LABELS[m]}
            </button>
            {!available && (
              <span
                id={`mode-tip-${m}`}
                role="tooltip"
                className="pointer-events-none absolute top-full left-1/2 z-50 mt-1 -translate-x-1/2 rounded-md bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
              >
                Not ready yet
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
