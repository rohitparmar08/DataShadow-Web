// comlink lets the worker expose plain async functions instead of postMessage plumbing
import * as Comlink from 'comlink';
import { computeApi } from './computeApi';

Comlink.expose(computeApi);
