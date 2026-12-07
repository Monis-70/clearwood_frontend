import { randomBytes } from 'node:crypto';

import { defineConfig } from '@playwright/test';

const PORT = 3201;
const channel = process.env.PW_CHANNEL ?? 'msedge';
/** The cms project expires the stack's cached reads after switching the fake's scenario. */
const REVALIDATE_SECRET = (process.env.E2E_REVALIDATE_SECRET ??= randomBytes(24).toString('hex'));

/**
 * 14A (Q1, Q3): the width matrix and its gallery (`npm run ux:matrix`, then `npm run ux:gallery`),
 * on the same fake stack as `npm run e2e` and never part of it: every route and state at RULES
 * §8's twelve widths, signed out and in, with and without JavaScript. Captures and measurements go
 * to .artifacts/ux-14a/ (git-ignored). It cannot run beside `npm run e2e` (the same ports).
 */
export default defineConfig({
  testDir: 'ux',
  fullyParallel: true,
  workers: Number(process.env.UX_WORKERS ?? 3),
  retries: 0,
  reporter: [['list']],
  timeout: 20 * 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [
    { name: 'matrix', testMatch: /matrix\.spec\.ts/ },
    { name: 'matrix-cms', dependencies: ['matrix'], testMatch: /matrix-cms\.spec\.ts/ },
  ],
  webServer: {
    command: 'node scripts/e2e/stack.mjs fake',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { CLEARWOOD_REVALIDATE_SECRET: REVALIDATE_SECRET },
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
