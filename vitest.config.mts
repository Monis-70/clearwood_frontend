import path from 'node:path';

import { defineConfig } from 'vitest/config';

const alias = {
  '@shared': path.resolve(import.meta.dirname, 'src/contracts/shared'),
  '@': path.resolve(import.meta.dirname, 'src'),
  // `server-only` throws outside the react-server condition; the guard itself is Next's job.
  'server-only': path.resolve(import.meta.dirname, 'src/tests/empty-module.ts'),
};

export default defineConfig({
  resolve: { alias },
  test: {
    restoreMocks: true,
    unstubEnvs: true,
    testTimeout: 15_000,
    css: false,
    // A loopback origin nothing listens on: MSW answers, and an unhandled request fails the test.
    env: {
      CLEARWOOD_API_ORIGIN: 'http://127.0.0.1:7999',
      CLEARWOOD_MEDIA_ORIGINS: 'http://127.0.0.1:7999',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3001',
    },
    coverage: {
      provider: 'v8',
      include: ['src/lib/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.dom.test.ts'],
      reporter: ['text-summary', 'json-summary'],
      // The media resolver is the only code that reads media shapes: every branch is proven.
      thresholds: {
        'src/lib/media/**/*.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
          exclude: ['src/**/*.dom.test.ts'],
          setupFiles: ['./src/tests/setup.node.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          environmentOptions: { jsdom: { url: 'http://localhost:3001/' } },
          include: ['src/**/*.test.tsx', 'src/**/*.dom.test.ts'],
          setupFiles: ['./src/tests/setup.dom.ts'],
        },
      },
    ],
  },
});
