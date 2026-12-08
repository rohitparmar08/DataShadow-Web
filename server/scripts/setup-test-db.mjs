import { spawnSync } from 'node:child_process';

try {
  process.loadEnvFile();
} catch {
  // rely on the real environment
}

if (!process.env.TEST_DATABASE_URL) {
  console.error('TEST_DATABASE_URL is not set');
  process.exit(1);
}

// point Prisma at the test database for this process only
const env = { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL };
for (const args of [
  ['prisma', 'migrate', 'deploy'],
  ['tsx', 'prisma/seed.ts'],
]) {
  const run = spawnSync('npx', args, { env, stdio: 'inherit', shell: true });
  if (run.status !== 0) process.exit(run.status ?? 1);
}
