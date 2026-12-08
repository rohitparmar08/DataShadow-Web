import { TriangleAlert } from 'lucide-react';
import { useModeStore } from '../stores/mode';

export function TraditionalBanner() {
  const mode = useModeStore((s) => s.mode);
  if (mode !== 'TRADITIONAL') return null;
  return (
    <div
      role="note"
      className="mb-4 flex items-start gap-3 rounded-card border-2 border-danger bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">Baseline mode:</strong> raw data is sent to the server.
        Demo data only.
      </p>
    </div>
  );
}
