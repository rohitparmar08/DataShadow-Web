import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { AppConfig } from './config';
import { errorHandler, notFound } from './middleware/errors';
import { requestLogger } from './middleware/requestLogger';
import { healthRouter } from './routes/health';
import { lenderRouter } from './routes/lender';
import { rateCardRouter } from './routes/rateCard';
import { traditionalRouter } from './routes/traditional';
import type { Repo } from './services/repo';

export interface AppDeps {
  repo: Repo;
  config: Pick<AppConfig, 'jwtSecret' | 'corsOrigins'>;
  logRequests?: boolean;
}

export function createApp({ repo, config, logRequests = true }: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, maxAge: 600 }));
  if (logRequests) app.use(requestLogger());
  app.use(express.json({ limit: '2mb' }));
  app.use(
    '/api',
    rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }),
  );

  app.use('/api', healthRouter());
  app.use('/api', rateCardRouter(repo));
  app.use('/api', traditionalRouter(repo));
  app.use('/api', lenderRouter(repo, config.jwtSecret));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
