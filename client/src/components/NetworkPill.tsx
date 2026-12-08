import { Gauge, Wifi, WifiOff } from 'lucide-react';
import { useOutbox } from '../outbox/outbox';
import { useEffectiveOnline, useNetwork } from '../stores/network';
import { cx } from './ui';

export function NetworkPill() {
  const online = useEffectiveOnline();
  const slow = useNetwork((s) => s.sim === 'slow');
  const queued = useOutbox((s) => s.items.length);
  const state = !online ? 'Offline' : slow ? 'Slow' : 'Online';
  const Icon = !online ? WifiOff : slow ? Gauge : Wifi;
  return (
    <span
      role="status"
      aria-live="polite"
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap',
        state === 'Online' ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning',
      )}
    >
      <Icon className="size-4" aria-hidden />
      {state}
      {queued > 0 && <span className="font-normal">· {queued} queued</span>}
    </span>
  );
}
