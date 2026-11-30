import { defineConfig, devices } from '@playwright/test';

const PORT = 3201;
/** The installed browser channel; nothing is downloaded. */
const channel = process.env.PW_CHANNEL ?? 'msedge';

/**
 * Browser tests against a production build whose API is a contract-faithful fake
 * (e2e/fake-api). Nothing reaches the real backend.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // One production server answers every worker: beyond five they only queue behind it, and the
  // slower hydration that follows races tests that act right after a page load.
  workers: 5,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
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
      name: 'desktop',
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
      grepInvert: /@mobile/,
      testIgnore: /cms-home\.spec\.ts/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], channel, defaultBrowserType: 'chromium' },
      grep: /@mobile/,
      testIgnore: /cms-home\.spec\.ts/,
    },
    {
      // Prompt 07: switches the fake API to its CMS home (and stores, and the cancellation page),
      // so it runs after every other project: the existing baselines stay the fallback.
      name: 'cms',
      dependencies: ['desktop', 'mobile'],
      testMatch: /cms-home\.spec\.ts/,
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: 'node scripts/e2e/stack.mjs fake',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
