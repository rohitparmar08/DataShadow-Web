import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function validationError(error: ZodError): HttpError {
  // paths only, never the offending values
  const fields = [...new Set(error.issues.map((i) => i.path.join('.') || '(root)'))];
  return new HttpError(400, 'INVALID_INPUT', 'Some fields are missing or invalid.', { fields });
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'NOT_FOUND', 'Not found.'));
};

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.code, message: err.message, details: err.details });
    return;
  }
  const type = (err as { type?: string } | null)?.type;
  if (type === 'entity.parse.failed') {
    res.status(400).json({ error: 'INVALID_JSON', message: 'The request body is not valid JSON.' });
    return;
  }
  if (type === 'entity.too.large') {
    res.status(413).json({ error: 'TOO_LARGE', message: 'The request body is too large.' });
    return;
  }
  const name = err instanceof Error ? err.name : 'UnknownError';
  if (name === 'PrismaClientInitializationError') {
    console.error('Database unavailable');
    res.status(503).json({ error: 'DB_UNAVAILABLE', message: 'The database is not reachable.' });
    return;
  }
  console.error(`Unhandled error: ${name}`);
  res.status(500).json({ error: 'INTERNAL', message: 'Something went wrong.' });
};
