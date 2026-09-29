import { defineConfig, devices } from '@playwright/test';

const PORT = 3101;
const API_ORIGIN = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(API_ORIGIN)) {
  throw new Error(`Refusing to run real-backend tests against ${API_ORIGIN}: local only.`);
}
const channel = process.env.PW_CHANNEL ?? 'msedge';

/**
 * Browser tests against the REAL local stack: the storefront's production build (standalone
 * server) on :3101, calling the local API on :7181 (local MySQL and Redis). Read-only in Prompt 03.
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
    },
    {
      name: 'real-mobile',
      use: { ...devices['Pixel 7'], channel, defaultBrowserType: 'chromium' },
      grep: /@mobile/,
    },
  ],
  webServer: {
    command: 'node scripts/e2e/stack.mjs real',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { CLEARWOOD_API_ORIGIN: API_ORIGIN },
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
