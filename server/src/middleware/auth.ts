import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { HttpError } from './errors';

const claimsSchema = z.object({ sub: z.string(), email: z.string(), name: z.string() });
export type LenderClaims = z.infer<typeof claimsSchema>;

export function signLenderToken(secret: string, claims: LenderClaims): string {
  return jwt.sign({ email: claims.email, name: claims.name }, secret, {
    subject: claims.sub,
    expiresIn: '8h',
  });
}

export function requireLender(secret: string): RequestHandler {
  return (req, res, next) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(new HttpError(401, 'UNAUTHORIZED', 'Sign in to continue.'));
    try {
      const claims = claimsSchema.parse(jwt.verify(token, secret));
      res.locals.lender = claims;
      next();
    } catch {
      next(new HttpError(401, 'UNAUTHORIZED', 'Your session has expired. Sign in again.'));
    }
  };
}
