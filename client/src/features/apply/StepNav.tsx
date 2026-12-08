import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '../../components/ui';

export function StepNav({
  onBack,
  nextLabel = 'Next',
  busy = false,
}: {
  onBack?: () => void;
  nextLabel?: string;
  busy?: boolean;
}) {
  return (
    <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-5">
      {onBack ? (
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </Button>
      ) : (
        <span />
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Working…' : nextLabel}
        {!busy && <ArrowRight className="size-4" aria-hidden />}
      </Button>
    </div>
  );
}
