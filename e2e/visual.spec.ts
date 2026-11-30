import type { Page } from '@playwright/test';

import { EMPTY_FINISH } from './fake-api/fixtures';
import { expect, test } from './support/guard';

/**
 * 03B T6 visual baselines on the fake API: the structure this prompt fixed (header and mega
 * panel, drawer, home, and the card in each density with and without an image), and the
 * Prompt 05 listing states.
 */
const SHOT = { animations: 'disabled', maxDiffPixelRatio: 0.01 } as const;

/** Prompt 05 B12: the listing states (fake API: a 40-piece pool, 12 per page). */
const LISTINGS = [
  ['listing', '/fixture-seating'],
  ['listing-filtered', '/fixture-seating?attributeValueIds=fin-oak&inStockOnly=true'],
  ['listing-zero', `/fixture-seating?attributeValueIds=${EMPTY_FINISH}`],
  ['service', '/fixture-interiors'],
] as const;

/** Loads every lazy image (down the page, and across each rail), then returns to the top. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 50));
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await pause();
    }
    for (const rail of document.querySelectorAll('ul')) {
      if (rail.scrollWidth <= rail.clientWidth + 1) continue;
      rail.scrollIntoView({ block: 'center' });
      for (let x = 0; x <= rail.scrollWidth; x += rail.clientWidth / 2) {
        rail.scrollTo({ left: x, behavior: 'instant' });
        await pause();
      }
      rail.scrollTo({ left: 0, behavior: 'instant' });
    }
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  await page.waitForLoadState('networkidle');
}

test.describe('visual baselines, desktop', () => {
  test('the header with the mega panel open (1440)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    const trigger = page
      .getByRole('navigation', { name: 'Main' })
      .locator('button[aria-expanded]')
      .first();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page).toHaveScreenshot('header-mega-1440.png', SHOT);
  });

  test('the home page (1440)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page).toHaveScreenshot('home-1440.png', { ...SHOT, fullPage: true });
  });

  test('cards at full density, with and without an image (1440)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page.locator('#home-new')).toHaveScreenshot('cards-full-1440.png', SHOT);
  });

  test('cards at mid density, with and without an image (768)', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1000 });
    await page.goto('/');
    await settle(page);
    await expect(page.locator('#home-new')).toHaveScreenshot('cards-mid-768.png', SHOT);
  });

  // Prompt 05 B12: listings (from 1024 the filters are a rail, so there is no sheet state).
  for (const [name, path] of LISTINGS) {
    test(`listing: ${name} (1440)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }
});

test.describe('visual baselines, phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('@mobile the drawer open (390)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    await expect(page).toHaveScreenshot('drawer-390.png', SHOT);
  });

  test('@mobile the home page (390)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page).toHaveScreenshot('home-390.png', { ...SHOT, fullPage: true });
  });

  test('@mobile cards at minimal density, with and without an image (390)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page.locator('#home-new')).toHaveScreenshot('cards-min-390.png', SHOT);
  });

  for (const [name, path] of LISTINGS) {
    test(`@mobile listing: ${name} (390)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-390.png`, { ...SHOT, fullPage: true });
    });
  }

  test('@mobile listing: the filter sheet open (390)', async ({ page }) => {
    await page.goto('/fixture-seating?inStockOnly=true');
    await settle(page);
    await page.locator('[data-open-filters]').click();
    await expect(page.locator('[data-filters]')).toHaveAttribute('data-open', '');
    await expect(page).toHaveScreenshot('listing-sheet-390.png', SHOT);
  });
});
