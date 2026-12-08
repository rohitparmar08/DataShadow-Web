import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui';

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="fixed right-4 bottom-20 z-50 flex items-center gap-3 rounded-card border border-slate-200 bg-white px-4 py-3 text-sm shadow-soft lg:bottom-4"
    >
      <span className="text-slate-700">Update available</span>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>
        <RefreshCw className="size-4" aria-hidden />
        Reload
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
    </div>
  );
}
