import { defineConfig, devices } from '@playwright/test';

const PORT = 3301;
const API_ORIGIN = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(API_ORIGIN)) {
  throw new Error(`Refusing to run dev-console tests against ${API_ORIGIN}: local only.`);
}
const channel = process.env.PW_CHANNEL ?? 'msedge';

/**
 * RULES §11 end-of-session check: `next dev` against the local stack, because React reports
 * hydration mismatches only in development. Any console error or warning fails (e2e/support/guard).
 */
export default defineConfig({
  testDir: 'e2e-dev',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // First requests compile each route on demand.
  timeout: 180_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    navigationTimeout: 120_000,
  },
  projects: [
    {
      name: 'dev-desktop',
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
      grepInvert: /@mobile/,
    },
    {
      name: 'dev-mobile',
      use: {
        ...devices['Pixel 7'],
        channel,
        defaultBrowserType: 'chromium',
        viewport: { width: 390, height: 844 },
      },
      grep: /@mobile/,
    },
  ],
  webServer: {
    command: 'node scripts/e2e/stack.mjs dev',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { CLEARWOOD_API_ORIGIN: API_ORIGIN },
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
