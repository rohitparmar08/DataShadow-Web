import { createApp } from './app';
import { loadConfig } from './config';
import { getPrisma } from './db';
import { createPrismaRepo } from './services/prismaRepo';

const config = loadConfig();
const prisma = getPrisma();
const app = createApp({ repo: createPrismaRepo(prisma), config });

const server = app.listen(config.port, () => {
  console.info(`DataShadow API listening on port ${config.port}`);
});

const shutdown = () => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
