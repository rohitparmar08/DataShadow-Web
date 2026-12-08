import { clearOutbox } from '../../outbox/outbox';
import { useDecisions } from '../../stores/decisions';
import { useDevice } from '../../stores/device';
import { useLocalResults } from '../../stores/localResults';
import { useModeStore } from '../../stores/mode';
import { useNetwork } from '../../stores/network';
import { useReferences } from '../../stores/references';
import { useRequestLog } from '../../stores/requestLog';
import { wipeDraft } from '../../vault/draft';
import { pendingRuns, pendingSubmits } from '../precheck/runPreCheck';

export async function wipeLocalData(): Promise<void> {
  await wipeDraft();
  useReferences.getState().clear();
  useLocalResults.getState().setStatement({ state: 'idle' });
}

export async function resetDemo(): Promise<void> {
  await wipeLocalData();
  await clearOutbox();
  pendingRuns.clear();
  pendingSubmits.clear();
  useRequestLog.getState().clear();
  useDecisions.getState().clear();
  useNetwork.getState().setSim('auto');
  useDevice.getState().setLowEnd(false);
  useModeStore.getState().setMode('BALANCED');
}
