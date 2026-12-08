import { LockKeyhole, Trash2, X } from 'lucide-react';
import { useDraftUi, wipeDraft } from '../vault/draft';
import { Button } from './ui';

export function DraftBanner() {
  const restored = useDraftUi((s) => s.restored);
  const setRestored = useDraftUi((s) => s.setRestored);
  if (!restored) return null;
  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-3 rounded-card border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-soft"
    >
      <LockKeyhole className="size-4 text-accent" aria-hidden />
      <span className="flex-1 text-slate-700">
        Draft restored from encrypted storage on this device.
      </span>
      <Button variant="secondary" size="sm" onClick={() => void wipeDraft()}>
        <Trash2 className="size-4" aria-hidden />
        Wipe
      </Button>
      <Button variant="ghost" size="sm" aria-label="Dismiss" onClick={() => setRestored(false)}>
        <X className="size-4" aria-hidden />
      </Button>
    </div>
  );
}
