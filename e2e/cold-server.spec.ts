import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

import { expect, test } from './support/guard';

/**
 * Fix-up 0.1 (after fda9e15): a gated island must never hide server HTML. A freshly started
 * server renders a page before the island's server chunk has loaded: its first answer streams the
 * Suspense fallback and puts the island's HTML in a hidden chunk that only JavaScript reveals, and
 * the product page then kept serving that same HTML (measured on 2026-12-03: four requests in a
 * row, the related products and the delivery check hidden in each). So this file starts its own
 * server from the e2e build (a second process, where every route is cold) and reads each gated
 * island's page without JavaScript.
 */
const PORT = 3202;
const ORIGIN = `http://localhost:${PORT}`;
let server: ChildProcess | null = null;

test.describe.configure({ mode: 'serial' });
test.use({ javaScriptEnabled: false, baseURL: ORIGIN });

test.beforeAll(async () => {
  server = spawn(
    process.execPath,
    [path.join(process.cwd(), '.next-e2e', 'standalone', 'server.js')],
    {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(PORT),
        HOSTNAME: 'localhost',
        CLEARWOOD_API_ORIGIN: 'http://127.0.0.1:7998',
        CLEARWOOD_MEDIA_ORIGINS: 'http://127.0.0.1:7998',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3201',
      },
      stdio: 'ignore',
    },
  );
  // Ready once it answers at all (an API rewrite): no page, so no island, is rendered before the
  // tests.
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      await fetch(`${ORIGIN}/api/v1/version`);
      return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The cold server on :${PORT} did not start.`);
});

test.afterAll(() => {
  server?.kill();
});

test("a product page's first render shows its related products and its delivery check", async ({
  page,
}) => {
  await page.goto('/products/fixture-card-1');
  const rail = page.locator('[data-lazy-rail] ul');
  await expect(rail).toBeVisible();
  await expect(rail.locator('a[href^="/products/"]').first()).toBeVisible();
  // The live form streams in too, inside the hidden chunk only JavaScript would swap in.
  const delivery = page.locator('form[data-delivery]:visible');
  await expect(delivery).toHaveCount(1);
  await expect(delivery.getByText('Check delivery to your pincode')).toBeVisible();
  await expect(delivery.getByRole('button', { name: 'Check' })).toBeVisible();
});

test("a CMS page's first render prints the countdown's deadline", async ({ page }) => {
  await page.goto('/fixture-blocks');
  await expect(page.locator('[data-countdown]')).toHaveText(/^Ends \d+ Dec 2035/);
});
