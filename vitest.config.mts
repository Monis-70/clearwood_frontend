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
