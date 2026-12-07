import { randomBytes } from 'node:crypto';

import { defineConfig, devices } from '@playwright/test';

const PORT = 3201;
/** The installed browser channel; nothing is downloaded. */
const channel = process.env.PW_CHANNEL ?? 'msedge';
/**
 * Prompt 07: a fresh revalidation secret per run, so the tests can expire the fake stack's cached
 * CMS reads after switching the fake API's scenario (e2e/support/cms.ts). Workers inherit it.
 */
const REVALIDATE_SECRET = (process.env.E2E_REVALIDATE_SECRET ??= randomBytes(24).toString('hex'));

/**
 * Browser tests against a production build whose API is a contract-faithful fake
 * (e2e/fake-api). Nothing reaches the real backend.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // 12A A4 (D66): one production server answers every worker, so on an unloaded machine (16 cores
  // here) 4 keep its render queue short enough for the default 30 s per test; beyond five they
  // only queue behind it, and the slower hydration that follows races tests that act right after
  // a page load. On a busy, shared machine run `npm run e2e -- --workers=2` (12A ran so, beside
  // the backend's suite). A long walk is split into tests that run side by side rather than given
  // more time: one keeps `test.slow()`, with its cause written beside it. The keyboard journeys
  // (14A Q3) are the exception: a journey walked a key press at a time cannot be split, so their
  // describe gives each 90 s (written beside it).
  workers: 4,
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
      testIgnore: /(cms-home|otp-off|shop-settings|errors)\.spec\.ts/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], channel, defaultBrowserType: 'chromium' },
      grep: /@mobile/,
      testIgnore: /(cms-home|otp-off|shop-settings|errors)\.spec\.ts/,
    },
    {
      // Prompt 07: switches the fake API to its CMS home (and stores, and the cancellation page),
      // so it runs after every other project: the existing baselines stay the fallback.
      name: 'cms',
      dependencies: ['desktop', 'mobile'],
      testMatch: /cms-home\.spec\.ts/,
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
    },
    {
      // 12B-1 (A-001): `/version` reports the log OTP driver (one-time codes off) for every page,
      // so it runs last, after the `cms` project, and switches back at the end.
      name: 'otp-off',
      dependencies: ['cms'],
      testMatch: /otp-off\.spec\.ts/,
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
    },
    {
      // 12B (BC-35, BC-38): public settings the fake does not set by default (so no baseline
      // moves for them), switched on for this project only, after every other one, then off.
      name: 'shop-settings',
      dependencies: ['otp-off'],
      testMatch: /shop-settings\.spec\.ts/,
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
    },
    {
      // 14A Q6 (D88): the error matrix. The fake API fails what a test names for every page, so
      // it runs alone, after every other project, and heals after each test.
      name: 'errors',
      dependencies: ['shop-settings'],
      testMatch: /errors\.spec\.ts/,
      use: { ...devices['Desktop Edge'], channel, viewport: { width: 1440, height: 900 } },
    },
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
