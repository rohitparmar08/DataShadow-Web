import type { RequestHandler } from 'express';

// method, path, status and timing only; bodies and query strings can carry personal data
export function requestLogger(): RequestHandler {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      const path = (req.originalUrl.split('?')[0] ?? '').slice(0, 200);
      console.info(`${req.method} ${path} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    next();
  };
}
