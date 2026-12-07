import { expect, test } from './support/guard';

/**
 * 13A (D82, UX_AUDIT_12 row 24): the 404 page shifted its layout once at 1024 and 1440 (CLS 0.004
 * and 0.002). It streams, and the browser painted before the parser reached the header's icons,
 * which come after the navigation's long markup; the navigation took their space, then shrank,
 * and its centred row moved 100 px. The bar's last track is now the icons' own width, so the
 * navigation keeps its place whether they have arrived or not.
 */
test('the main navigation keeps its place before the header’s icons arrive', async ({
  page,
  guard,
}) => {
  guard.allow(/status of 404/);
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/no-such-page-row-24-${width}`);
    const nav = page.locator('header nav[aria-label="Main"]');
    const icons = page.locator('[data-header-bar-inner] > :last-child');
    await expect(icons.locator('a[data-counter="cart"]')).toBeVisible();
    const placed = await nav.boundingBox();
    const row = await page.locator('[data-nav-row]').boundingBox();
    // What the first paint sees while the icons are still in the network.
    await icons.evaluate((element) => ((element as HTMLElement).style.display = 'none'));
    expect(await nav.boundingBox(), `${width}`).toEqual(placed);
    expect(await page.locator('[data-nav-row]').boundingBox(), `${width}`).toEqual(row);
  }
});
