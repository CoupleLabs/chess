import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    globals: true,
    pool: 'threads',
    maxWorkers: 1,
    setupFiles: ['./src/testSetup.ts'],
    environment: 'jsdom',
  },
});
