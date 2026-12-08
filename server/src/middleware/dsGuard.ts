import { CONTEXT_FREE_TYPES, scanObject } from '@datashadow/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';
import type { Repo } from '../services/repo';

const MODES = new Set(['BALANCED', 'STRICT']);

export function modeOf(body: unknown): string {
  const mode = (body as { mode?: unknown } | null)?.mode;
  return typeof mode === 'string' && MODES.has(mode) ? mode : 'UNKNOWN';
}

export function bytesOf(body: unknown): number {
  return Buffer.byteLength(JSON.stringify(body ?? null));
}

// runs before schema validation so raw PII is refused even when the shape is wrong;
// only paths and detector types are kept, never the values
export function piiGuard(repo: Repo, endpoint: string): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const findings = scanObject(req.body, { types: CONTEXT_FREE_TYPES }).map(({ path, type }) => ({
      path,
      type,
    }));
    if (findings.length === 0) {
      next();
      return;
    }
    await repo.saveReceipt({
      applicationPublicId: null,
      endpoint,
      mode: modeOf(req.body),
      accepted: false,
      bytes: bytesOf(req.body),
      payload: null,
      findings,
    });
    console.warn(
      `PII rejected on ${endpoint}: ${findings.map((f) => `${f.path}:${f.type}`).join(', ')}`,
    );
    res.status(422).json({ error: 'PII_REJECTED', findings });
  };
}

const GENERIC: Record<string, string> = {
  invalid_type: 'Wrong type',
  invalid_value: 'Not an allowed value',
  invalid_union: 'Not an allowed shape',
  unrecognized_keys: 'Unexpected key',
  too_big: 'Too large',
  too_small: 'Too small',
  invalid_format: 'Wrong format',
  custom: 'Not allowed here',
};

export function schemaIssues(error: {
  issues: { code: string; path: PropertyKey[]; keys?: string[] }[];
}) {
  return error.issues.flatMap((i) => {
    const base = i.path.map(String).join('.');
    // key names are echoed only when they don't look like personal data themselves
    if (i.code === 'unrecognized_keys' && i.keys) {
      return i.keys.map((k) => {
        const safe = scanObject({ [k]: null }).length === 0 ? k : '[key]';
        return { path: base ? `${base}.${safe}` : safe, message: GENERIC.unrecognized_keys! };
      });
    }
    return [{ path: base || '(root)', message: GENERIC[i.code] ?? 'Invalid' }];
  });
}

export interface DsResult {
  body: unknown;
  applicationPublicId?: string | null;
  storeReceipt?: boolean;
}

export function dsHandler<T>(
  repo: Repo,
  endpoint: string,
  schema: ZodType<T>,
  handle: (data: T, req: Request) => Promise<DsResult>,
): RequestHandler[] {
  const validateAndRun: RequestHandler = async (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = schemaIssues(parsed.error);
      await repo.saveReceipt({
        applicationPublicId: null,
        endpoint,
        mode: modeOf(req.body),
        accepted: false,
        bytes: bytesOf(req.body),
        payload: null,
        findings: null,
      });
      res.status(400).json({ error: 'SCHEMA_REJECTED', issues });
      return;
    }
    const result = await handle(parsed.data, req);
    if (result.storeReceipt !== false) {
      await repo.saveReceipt({
        applicationPublicId: result.applicationPublicId ?? null,
        endpoint,
        mode: modeOf(req.body),
        accepted: true,
        bytes: bytesOf(req.body),
        payload: req.body,
        findings: null,
      });
    }
    res.json(result.body);
  };
  return [piiGuard(repo, endpoint), validateAndRun];
}
