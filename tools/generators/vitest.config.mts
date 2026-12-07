import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/tools/generators',
  test: {
    name: 'generators',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    testTimeout: 60_000,
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../coverage/tools/generators',
      provider: 'v8' as const,
    },
  },
}));
