import { Wifi, WifiOff } from 'lucide-react';
import { useOnline } from '../lib/useOnline';
import { cx } from './ui';

export function NetworkPill() {
  const online = useOnline();
  const Icon = online ? Wifi : WifiOff;
  return (
    <span
      role="status"
      aria-live="polite"
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium',
        online ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning',
      )}
    >
      <Icon className="size-4" aria-hidden />
      {online ? 'Online' : 'Offline'}
    </span>
  );
}
