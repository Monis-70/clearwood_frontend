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
  // Prompt 07: the content pages (CMS pages and a help article are picked from the API below).
  '/faq',
  '/faq?q=delivery',
  '/help',
  '/stores',
];

/**
 * The media resolver's dev hint when an uploaded image is cropped to its slot's ratio (it still
 * renders): guidance about local data (a QA store photo at 1.6 in the 3:2 store frame), not a
 * code fault. Its other hint (no usable rendition at all) still fails the test.
 */
const MEDIA_HINT = /no rendition matches the [\d.]+ frame; cropping the [\d.]+ image to it/;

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

/** A product with options and a customisable one, from the API (whatever the local data is). */
async function productSlugs(page: Page): Promise<string[]> {
  const response = await page.request.get('/api/v1/catalog/products?limit=100');
  const items = (
    (await response.json()) as {
      data: { items: Array<{ slug: string; variantCount: number; allowCustomization: boolean }> };
    }
  ).data.items;
  const withOptions = items.find((item) => item.variantCount > 1);
  const customisable = items.find((item) => item.allowCustomization);
  if (!withOptions || !customisable) {
    throw new Error('No live product with options, or none customisable, in the local data.');
  }
  return [...new Set([withOptions.slug, customisable.slug])];
}

/** Two live CMS pages (from the sitemap), a featured help article and an offered lead form. */
async function contentPaths(page: Page): Promise<string[]> {
  const xml = await (await page.request.get('/sitemap-pages.xml')).text();
  const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => new URL(match[1] ?? '/').pathname)
    .filter((path) => path !== '/')
    .slice(0, 2);
  const help = (
    (await (await page.request.get('/api/v1/content/help')).json()) as {
      data: { featured: Array<{ slug: string }> };
    }
  ).data.featured[0];
  const menu = (
    (await (await page.request.get('/api/v1/navigation/MAIN')).json()) as {
      data: { items: Array<{ leadFormKey: string | null }> };
    }
  ).data.items.find((item) => item.leadFormKey);
  if (pages.length === 0 || !help || !menu?.leadFormKey) {
    throw new Error('No live CMS page, featured help article or offered lead form locally.');
  }
  return [...pages, `/help/articles/${help.slug}`, `/enquiry/${menu.leadFormKey}`];
}

/** A word from a live product's name that the suggestions answer (D32: whatever the data is). */
async function searchWord(page: Page): Promise<string> {
  const response = await page.request.get('/api/v1/catalog/products?limit=20');
  const items = ((await response.json()) as { data: { items: Array<{ name: string }> } }).data
    .items;
  for (const word of items.flatMap((item) => item.name.toLowerCase().split(/[^\p{L}\p{N}]+/u))) {
    if (word.length < 4) continue;
    const suggest = await page.request.get(`/api/v1/search/suggest?q=${encodeURIComponent(word)}`);
    if (((await suggest.json()) as { data: unknown[] }).data.length > 0) return word;
  }
  throw new Error('No live product name that search suggests anything for, in the local data.');
}

test.describe('dev console (next dev, local stack)', () => {
  test('pages, the mega panel and the enquiry dialog log nothing', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    // The dev stack's origin (:3301) is not in the local backend's CORS allowlist (:3001 and
    // :3101 are), so the product view beacon is refused there; e2e:real checks it on :3101.
    guard.allow(/status of 403/, /\/catalog\/products\/[^/]+\/view$/);
    // next dev only: global-not-found preloads its own globals.css chunk while the page uses the
    // app's combined chunk (Turbopack); production 404s are checked clean in e2e-real (D27).
    guard.allow(/src_app_globals_[a-z0-9]+\.css was preloaded using link preload but not used/);
    guard.allow(MEDIA_HINT);
    for (const path of PAGES) await visit(page, path);
    for (const path of await contentPaths(page)) await visit(page, path);

    // Prompt 08: search for a word from a live product's name (D32), zero results, the panel.
    const word = await searchWord(page);
    for (const path of [`/search?q=${encodeURIComponent(word)}`, '/search?q=zzqxv', '/search']) {
      await visit(page, path);
    }
    await page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first().click();
    await page.getByRole('combobox', { name: 'Search furniture' }).pressSequentially(word);
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();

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

    // Prompt 06: product pages (picked from the API, D32), a variant change and the lightbox.
    for (const slug of await productSlugs(page)) {
      await visit(page, `/products/${slug}`);
      const option = page.locator('[role="radio"][aria-checked="false"]:not([aria-disabled])');
      if ((await option.count()) > 0) {
        await option.first().click();
        await expect(page).toHaveURL(/variant=/);
      }
      const photo = page.getByRole('button', { name: /^Open photo 1 of/ });
      if ((await photo.count()) > 0) {
        await photo.click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
      }
    }
  });

  test('@mobile pages, the drawer and the enquiry dialog log nothing', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    // The dev stack's origin (:3301) is not in the local backend's CORS allowlist (:3001 and
    // :3101 are), so the product view beacon is refused there; e2e:real checks it on :3101.
    guard.allow(/status of 403/, /\/catalog\/products\/[^/]+\/view$/);
    guard.allow(/src_app_globals_[a-z0-9]+\.css was preloaded using link preload but not used/);
    guard.allow(MEDIA_HINT);
    for (const path of PAGES) await visit(page, path);
    for (const slug of await productSlugs(page)) await visit(page, `/products/${slug}`);
    for (const path of await contentPaths(page)) await visit(page, path);

    await visit(page, '/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    // An enquiry call in the page: the fallback home's button, or a CMS lead-form link (Prompt 07).
    await page.locator('main [aria-haspopup="dialog"]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
