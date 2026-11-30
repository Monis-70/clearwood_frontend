import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 03 §3 definition of done, against the real local stack (production build on :3101).
 * Every expectation reads its truth from the API or the DOM; nothing is a hardcoded value. Since
 * Prompt 07 the home is the CMS home when its blocks render, so the cards come from whatever the
 * home shows (its CMS rails or the fallback rails), matched to their listing data in the API.
 */
interface Source {
  label: string;
  url: string;
  width: number;
  height: number;
}

interface Card {
  slug: string;
  image: { width: number; height: number; sources: Source[] } | null;
  hoverImage: { width: number; height: number; sources: Source[] } | null;
}

/** The product cards the home shows, in their order, with their listing data from the API. */
async function homeCards(page: Page): Promise<Card[]> {
  await page.goto('/');
  const slugs = await page
    .locator('main article a[href^="/products/"]')
    .evaluateAll((links) => [
      ...new Set(
        links.map((link) => decodeURIComponent(link.getAttribute('href') ?? '').slice(10)),
      ),
    ]);
  const response = await page.request.get('/api/v1/catalog/products?limit=100');
  const items = ((await response.json()) as { data: { items: Card[] } }).data.items;
  const bySlug = new Map(items.map((item) => [item.slug, item]));
  return slugs.flatMap((slug) => bySlug.get(slug) ?? []);
}

const isSquare = (width: number, height: number) => Math.abs(width / height - 1) <= 0.02;
const squareUrls = (card: Card) =>
  card.image?.sources.filter((source) => source.label === 'SQUARE').map((source) => source.url) ??
  [];
/** A non-square upload: only its SQUARE renditions fit the 1:1 card frame. */
const needsSquare = (card: Card) =>
  card.image !== null &&
  !isSquare(card.image.width, card.image.height) &&
  squareUrls(card).length > 0;
/** A room shot the square card frame can show. */
const hasHover = (card: Card) =>
  card.hoverImage?.sources.some((source) => isSquare(source.width, source.height)) ?? false;

/**
 * The first card on the home meeting a test's precondition, never blindly "the first card": local
 * QA data (a square upload without a room shot, say) must not break a test about something else.
 */
async function cardWhere(page: Page, precondition: string, meets: (card: Card) => boolean) {
  const cards = await homeCards(page);
  const card = cards.find(meets);
  if (!card) {
    const checked = cards.map((item) => item.slug).join(', ') || 'none';
    throw new Error(`No card on / ${precondition}; checked: ${checked}.`);
  }
  return card;
}

const onHome = (page: Page, card: Card) =>
  page
    .locator('main article')
    .filter({ has: page.locator(`a[href="/products/${card.slug}"]`) })
    .first();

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
      const { pathname } = new URL(request.url());
      // Prompt 07, lead decision 3: a countdown reads the API's clock (one GET /version).
      if (pathname === '/api/v1/version' && request.method() === 'GET') return;
      if (pathname.startsWith('/api/')) apiCalls.push(request.url());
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
      // Hero slides out of turn are `hidden` (Prompt 07): their images load when their turn nears.
      const broken = await page.$$eval('img', (images) =>
        images
          .filter((img) => !img.closest('[hidden]'))
          .filter((img) => !img.src.startsWith('data:') && img.naturalWidth === 0)
          .map((img) => img.currentSrc || img.src),
      );
      expect(broken, path).toEqual([]);
    }
    const card = await cardWhere(
      page,
      'with a non-square image and SQUARE renditions',
      needsSquare,
    );
    await page.goto('/');
    const first = onHome(page, card).locator('img').first();
    await first.scrollIntoViewIfNeeded();
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.currentSrc)).not.toBe('');
    expect(squareUrls(card)).toContain(
      await first.evaluate((img: HTMLImageElement) => img.currentSrc),
    );
  });

  test('hover swaps to the hover image on a fine pointer', async ({ page }) => {
    const subject = await cardWhere(page, 'with a hover image for the square frame', hasHover);
    await page.goto('/');
    const card = onHome(page, subject);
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
    const card = await cardWhere(
      page,
      'with a non-square image and SQUARE renditions',
      needsSquare,
    );
    await page.goto('/');
    const first = onHome(page, card).locator('img').first();
    await first.scrollIntoViewIfNeeded();
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.currentSrc)).not.toBe('');
    expect(squareUrls(card)).toContain(
      await first.evaluate((img: HTMLImageElement) => img.currentSrc),
    );
    await context.close();
  });

  test('@mobile touch devices never request hover images', async ({ page }) => {
    const cards = await homeCards(page);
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
    expect(hoverUrls.size, 'no card on / has a hover image').toBeGreaterThan(0);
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
