import * as Comlink from 'comlink';
import { computeApi, type ComputeApi } from '../workers/computeApi';

let remote: Comlink.Remote<ComputeApi> | null = null;

function worker(): Comlink.Remote<ComputeApi> | null {
  if (typeof Worker === 'undefined') return null;
  remote ??= Comlink.wrap<ComputeApi>(
    new Worker(new URL('../workers/compute.worker.ts', import.meta.url), { type: 'module' }),
  );
  return remote;
}

export const compute = {
  analyzeStatement: (...args: Parameters<ComputeApi['analyzeStatement']>) => {
    const [csv, emp, onProgress] = args;
    const w = worker();
    return w
      ? w.analyzeStatement(csv, emp, onProgress ? Comlink.proxy(onProgress) : undefined)
      : computeApi.analyzeStatement(csv, emp, onProgress);
  },
  deriveExact: (...args: Parameters<ComputeApi['deriveExact']>) => {
    const w = worker();
    return w ? w.deriveExact(...args) : computeApi.deriveExact(...args);
  },
};
