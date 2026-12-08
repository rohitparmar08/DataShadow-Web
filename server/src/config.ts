import { randomBytes } from 'node:crypto';
import { z } from 'zod';

try {
  process.loadEnvFile();
} catch {
  // no .env file; rely on the real environment
}

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(16).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
});

export interface AppConfig {
  jwtSecret: string;
  corsOrigins: string[];
  port: number;
  production: boolean;
}

export function loadConfig(): AppConfig {
  const env = envSchema.parse(process.env);
  const production = env.NODE_ENV === 'production';
  if (!env.JWT_SECRET && production) throw new Error('JWT_SECRET is required in production');
  if (!env.JWT_SECRET) console.warn('JWT_SECRET not set; using a throwaway secret for this run');
  return {
    jwtSecret: env.JWT_SECRET ?? randomBytes(32).toString('hex'),
    corsOrigins: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    port: env.PORT,
    production,
  };
}
