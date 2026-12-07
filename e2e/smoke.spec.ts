import { home, settings, version } from './fake-api/fixtures';
import { expect, expectNoHorizontalOverflow, test } from './support/guard';
import { smallTargets } from './support/targets';

test.describe('smoke (fake API)', () => {
  test('every footer link is a 44 px touch target at 1024 and 1440 (UX_AUDIT_12 row 17)', async ({
    page,
  }) => {
    for (const width of [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      expect(await smallTargets(page.locator('footer a[href]')), `${width}`).toEqual([]);
    }
  });

  test('@mobile at 320 the announcement says its whole message, its link beside or under it (UX_AUDIT_14 F7)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/');
    const bar = page.locator('[data-announcement]');
    const message = bar.locator('p > span').first();
    await expect(message).toHaveText('A fixture announcement.');
    expect(await message.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await expect(bar.getByRole('link', { name: 'Fixture link' })).toBeInViewport({ ratio: 1 });
  });

  test('the home page shows the headline the API sent', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(home.seo.description);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-IN');
    await expect(
      page
        .getByRole('banner')
        .getByRole('link', { name: `${String(settings['site.name'])}, home` }),
    ).toBeVisible();
  });

  test('no horizontal overflow at the 12 target widths', async ({ page }) => {
    await page.goto('/');
    await expectNoHorizontalOverflow(page);
  });

  test('an unknown path is the branded 404', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('/c/{slug} answers 301 with the canonical path', async ({ request }) => {
    const response = await request.get('/c/fixture-seating', { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(new URL(response.headers().location ?? '', 'http://x').pathname).toBe(
      '/fixture-seating',
    );
  });

  test('/_cw/status reports the API it is talking to', async ({ page }) => {
    await page.goto('/_cw/status');
    await expect(page.getByText(`${version.name} ${version.version}`)).toBeVisible();
  });

  test('a request that brings the SSR token header is never forwarded to the API (BC-5)', async ({
    request,
  }) => {
    expect((await request.get('/api/v1/version')).status()).toBe(200);
    expect((await request.get('/health')).status()).toBe(200);
    const forged = { 'x-cw-internal': 'f'.repeat(48) };
    expect((await request.get('/api/v1/version', { headers: forged })).status()).toBe(404);
    expect((await request.get('/health', { headers: forged })).status()).toBe(404);
  });

  test('@mobile the home page renders on a phone', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(home.seo.description);
  });

  test('without JavaScript the home shows its sections, not a loading placeholder', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    const main = page.locator('main');
    await expect(main.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(home.seo.description);
    await expect(main.locator('[data-product-card]').first()).toBeVisible();
    await context.close();
  });
});
