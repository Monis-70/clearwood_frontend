import type { Page } from '@playwright/test';

import { expect, test } from '../e2e/support/guard';

const PAGES = [
  '/',
  '/_cw/design',
  '/_cw/proof',
  '/no-such-page',
  // Prompt 05: a landing, a filtered landing, the full listing and the collections.
  '/sofas',
  '/sofas?inStockOnly=true&sort=PRICE_ASC',
  '/products?page=2',
  '/collections',
  '/collections/best-sellers',
];

/** Loads a page, scrolls it so lazy images load, and leaves time for hydration to report. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
}

test.describe('dev console (next dev, local stack)', () => {
  test('pages, the mega panel and the enquiry dialog log nothing', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    // next dev only: global-not-found preloads its own globals.css chunk while the page uses the
    // app's combined chunk (Turbopack); production 404s are checked clean in e2e-real (D27).
    guard.allow(/src_app_globals_[a-z0-9]+\.css was preloaded using link preload but not used/);
    for (const path of PAGES) await visit(page, path);

    await visit(page, '/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    const trigger = nav.locator('button[aria-expanded]').first();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await nav.locator(':scope > ul > li > button[aria-haspopup="dialog"]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('@mobile pages, the drawer and the enquiry dialog log nothing', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    guard.allow(/src_app_globals_[a-z0-9]+\.css was preloaded using link preload but not used/);
    for (const path of PAGES) await visit(page, path);

    await visit(page, '/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    await page.locator('main button[aria-haspopup="dialog"]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
