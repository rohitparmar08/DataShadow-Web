import { defineConfig } from 'vitest/config';

try {
  process.loadEnvFile();
} catch {
  // no .env file; integration tests skip themselves
}

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 20000,
  },
});
