import { defineConfig, devices } from '@playwright/test';

const PORT = 3101;
const OUTBOX_PORT = 3102;
const API_ORIGIN = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(API_ORIGIN)) {
  throw new Error(`Refusing to run real-backend tests against ${API_ORIGIN}: local only.`);
}
const channel = process.env.PW_CHANNEL ?? 'msedge';

/**
 * Browser tests against the REAL local stack: the storefront's production build (standalone
 * server) on :3101, calling the local API on :7181 (local MySQL and Redis). Read-only in Prompt 03.
 * 12B (BC-28): the same build also on :3102, reading the API's development outbox, so reset and
 * code sign-in are proved against the real API (`outbox.spec.ts`, the `real-outbox` project); :3101
 * stays as a shopper sees it with the `log` drivers (no reset, no codes: D65's 404).
 */
export default defineConfig({
  testDir: 'e2e-real',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [
    {
      name: 'real-desktop',
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
      grepInvert: /@mobile/,
      testIgnore: /outbox\.spec\.ts/,
    },
    {
      name: 'real-mobile',
      use: { ...devices['Pixel 7'], channel, defaultBrowserType: 'chromium' },
      grep: /@mobile/,
      testIgnore: /outbox\.spec\.ts/,
    },
    {
      name: 'real-outbox',
      testMatch: /outbox\.spec\.ts/,
      use: {
        ...devices['Desktop Edge'],
        channel,
        viewport: { width: 1440, height: 900 },
        baseURL: `http://localhost:${OUTBOX_PORT}`,
      },
    },
  ],
  webServer: [
    {
      command: 'node scripts/e2e/stack.mjs real',
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: false,
      timeout: 240_000,
      env: { CLEARWOOD_API_ORIGIN: API_ORIGIN },
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // Starts once :3101 is up (it waits for the build `real` makes), so it may take as long.
      command: 'node scripts/e2e/stack.mjs outbox',
      url: `http://localhost:${OUTBOX_PORT}/`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { CLEARWOOD_API_ORIGIN: API_ORIGIN },
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
