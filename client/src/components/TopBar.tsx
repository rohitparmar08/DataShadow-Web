import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { DemoMenu } from './DemoMenu';
import { ModeControl } from './ModeControl';
import { NetworkPill } from './NetworkPill';
import { cx } from './ui';

const NAV = [
  { to: '/', label: 'Apply', end: true },
  { to: '/server-view', label: 'Server View' },
  { to: '/report', label: 'Report' },
  { to: '/playground', label: 'Playground' },
  { to: '/lender', label: 'Lender' },
];

export function TopBar() {
  const [open, setOpen] = useState(false);
  const links = NAV.map((n) => (
    <NavLink
      key={n.to}
      to={n.to}
      end={n.end}
      onClick={() => setOpen(false)}
      className={({ isActive }) =>
        cx(
          'rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors duration-150',
          isActive ? 'bg-primary-soft text-primary' : 'text-slate-600 hover:text-slate-900',
        )
      }
    >
      {n.label}
    </NavLink>
  ));
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
        <NavLink to="/" className="text-lg font-semibold tracking-tight text-primary">
          DataShadow
        </NavLink>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {links}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden md:block">
            <ModeControl />
          </div>
          <NetworkPill />
          <DemoMenu />
          <button
            type="button"
            className="rounded-[8px] p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-slate-200 px-4 py-3 lg:hidden">
          <nav aria-label="Main mobile" className="flex flex-col gap-1">
            {links}
          </nav>
          <div className="mt-3 md:hidden">
            <ModeControl />
          </div>
        </div>
      )}
    </header>
  );
}
