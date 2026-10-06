import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 03 §3 definition of done, against the real local stack (production build on :3101).
 * Every expectation reads its truth from the API or the DOM; nothing is a hardcoded value.
 */
interface Card {
  slug: string;
  image: { sources: Array<{ label: string; url: string }> } | null;
  hoverImage: { sources: Array<{ label: string; url: string }> } | null;
}

async function newArrivals(page: Page): Promise<Card[]> {
  const response = await page.request.get('/api/v1/catalog/new-arrivals?limit=8');
  return ((await response.json()) as { data: Card[] }).data;
}

async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 60));
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await pause();
    }
    // Rails scroll sideways (03B): walk each one so its lazy images load too.
    for (const rail of document.querySelectorAll('ul')) {
      if (rail.scrollWidth <= rail.clientWidth + 1) continue;
      rail.scrollIntoView({ block: 'center' });
      for (let x = 0; x <= rail.scrollWidth; x += rail.clientWidth / 2) {
        rail.scrollTo({ left: x, behavior: 'instant' });
        await pause();
      }
    }
    window.scrollTo(0, 0);
  });
}

async function axe(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
}

test.describe('definition of done (real stack)', () => {
  test('a fresh visit to / makes no browser API calls; robots and sitemap load through the rewrite', async ({
    page,
  }) => {
    const apiCalls: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/')) apiCalls.push(request.url());
    });
    await page.goto('/');
    await scrollThrough(page);
    expect(apiCalls).toEqual([]);
    expect((await page.request.get('/robots.txt')).status()).toBe(200);
    expect((await page.request.get('/sitemap.xml')).status()).toBe(200);
  });

  test('every image on / and /_cw/proof loads; the card shows SQUARE', async ({ page }) => {
    for (const path of ['/', '/_cw/proof']) {
      await page.goto(path);
      await scrollThrough(page);
      await page.waitForLoadState('networkidle');
      const broken = await page.$$eval('img', (images) =>
        images
          .filter((img) => !img.src.startsWith('data:') && img.naturalWidth === 0)
          .map((img) => img.currentSrc || img.src),
      );
      expect(broken, path).toEqual([]);
    }
    const cards = await newArrivals(page);
    const square =
      cards[0]?.image?.sources
        .filter((source) => source.label === 'SQUARE')
        .map((source) => source.url) ?? [];
    await page.goto('/');
    const first = page.locator('#home-new article img').first();
    await first.scrollIntoViewIfNeeded();
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.currentSrc)).not.toBe('');
    expect(square).toContain(await first.evaluate((img: HTMLImageElement) => img.currentSrc));
  });

  test('hover swaps to the hover image on a fine pointer', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('#home-new article').first();
    await card.scrollIntoViewIfNeeded();
    const hoverImg = card.locator('img[aria-hidden="true"]');
    await expect(hoverImg).toHaveCount(1);
    expect(await hoverImg.evaluate((img) => getComputedStyle(img).opacity)).toBe('0');
    await card.locator('a').first().hover();
    await expect.poll(() => hoverImg.evaluate((img) => getComputedStyle(img).opacity)).toBe('1');
    expect(await hoverImg.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('/media/');
  });

  test('at DPR 2 the card still downloads the SQUARE rendition', async ({ browser }) => {
    const context = await browser.newContext({
      deviceScaleFactor: 2,
      viewport: { width: 1440, height: 900 },
      baseURL: 'http://localhost:3101',
    });
    const page = await context.newPage();
    const cards = await newArrivals(page);
    const square =
      cards[0]?.image?.sources
        .filter((source) => source.label === 'SQUARE')
        .map((source) => source.url) ?? [];
    await page.goto('/');
    const first = page.locator('#home-new article img').first();
    await first.scrollIntoViewIfNeeded();
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.currentSrc)).not.toBe('');
    expect(square).toContain(await first.evaluate((img: HTMLImageElement) => img.currentSrc));
    await context.close();
  });

  test('@mobile touch devices never request hover images', async ({ page }) => {
    const cards = await newArrivals(page);
    const hoverUrls = new Set(
      cards.flatMap((card) => card.hoverImage?.sources.map((source) => source.url) ?? []),
    );
    const requested: string[] = [];
    page.on('request', (request) => {
      if (hoverUrls.has(request.url())) requested.push(request.url());
    });
    await page.goto('/');
    await scrollThrough(page);
    await page.waitForLoadState('networkidle');
    expect(hoverUrls.size).toBeGreaterThan(0);
    expect(requested).toEqual([]);
  });

  test('axe is clean on /, /_cw/design and the 404 page', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    for (const path of ['/', '/_cw/design', '/no-such-page']) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
  });

  test('keyboard: skip link, mega panel disclosure, enquiry dialog', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();

    const nav = page.getByRole('navigation', { name: 'Main' });
    const trigger = nav.locator('button[aria-expanded]').first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const panel = page.locator(
      `#${(await trigger.getAttribute('aria-controls'))?.replace(/:/g, '\\:')}`,
    );
    await expect(panel).toBeVisible();
    // 03B T2: vertical tabs — arrows switch groups, Tab enters the active pane, Esc returns focus.
    const tabs = panel.getByRole('tab');
    await tabs.first().focus();
    await page.keyboard.press('ArrowDown');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByRole('tabpanel')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(panel.getByRole('tabpanel').getByRole('link').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();

    const leadForm = nav.locator(':scope > ul > li > button[aria-haspopup="dialog"]').first();
    await leadForm.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(leadForm).toBeFocused();
  });

  test('@mobile keyboard and axe: the drawer opens two levels deep and returns focus', async ({
    page,
  }) => {
    await page.goto('/');
    const hamburger = page.getByRole('button', { name: 'Open menu' });
    await hamburger.click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('navigation', { name: 'Shop' }).locator('button').first().click();
    await drawer.locator('nav button').nth(1).click();
    await expect(drawer.getByRole('link', { name: /^View all / })).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(hamburger).toBeFocused();
  });
});
