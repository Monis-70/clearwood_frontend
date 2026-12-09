import { gzipSync } from 'node:zlib';

import { devices, type Page } from '@playwright/test';

import { home as fallbackHome } from './fake-api/fixtures';
import { axe, heroHydrated, LAYOUT_SHIFT_SCRIPT, setScenario } from './support/cms';
import { expect, test } from './support/guard';
import { SHOT, settle } from './support/settle';
import { layoutAudit } from '../ux/layout';

/**
 * Prompt 07, the `cms` project (playwright.config.ts): runs after every other project, switches
 * the fake API to its CMS home (with stores and a live cancellation page), expires the cached
 * reads the way an admin write does (`/_cw/revalidate`), and switches back at the end.
 */
const SITE = 'http://localhost:3201';
const HOME_ORDER = [
  'HERO_SLIDER',
  'CATEGORY_CIRCLES',
  'USP_STRIP',
  'PRODUCT_CAROUSEL',
  'IMAGE_WITH_TEXT',
  'TESTIMONIALS',
  'FAQ_ACCORDION',
  'LEAD_FORM_CTA',
];

type Probe = Record<string, unknown>;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ request }) => {
  await setScenario(request, { home: 'cms', clockOffsetMs: 0 });
});

test.afterAll(async ({ request }) => {
  await setScenario(request, { home: 'fallback', clockOffsetMs: 0 });
});

test.describe('the CMS home', () => {
  test('renders its blocks on the server in the admin order, with one h1 and one priority image', async ({
    page,
  }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    const types = await page
      .locator('[data-block]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-block')));
    expect(types).toEqual(HOME_ORDER);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Fixture home');
    await expect(page).toHaveTitle(fallbackHome.seo.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE);
    await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(1);
    await expect(page.locator('[data-hero-slide="0"] img[fetchpriority="high"]')).toHaveCount(1);
    // The fallback composition is gone; nothing empty, unknown or scheduled is drawn.
    await expect(page.locator('#home-new')).toHaveCount(0);
    for (const absent of ['An empty fixture grid', 'Scheduled fixture text.', 'Never rendered']) {
      await expect(page.locator('main').getByText(absent), absent).toHaveCount(0);
    }
    // The FAQ block keeps the anchor the admin gave it.
    await expect(page.locator('#questions')).toHaveAttribute('data-block', 'FAQ_ACCORDION');
  });

  test('a block scheduled into its window appears after revalidation, without shifting the page', async ({
    page,
    request,
  }) => {
    await setScenario(request, { clockOffsetMs: Date.parse('2030-01-01T00:00:01Z') - Date.now() });
    await page.addInitScript(LAYOUT_SHIFT_SCRIPT);
    await page.goto('/');
    await expect(page.getByText('Scheduled fixture text.')).toBeVisible();
    const types = await page
      .locator('[data-block]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-block')));
    expect(types).toEqual([...HOME_ORDER, 'RICH_TEXT']);
    await heroHydrated(page);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => (window as unknown as Probe).__cls)).toBe(0);

    await setScenario(request, { clockOffsetMs: 0 });
    await page.reload();
    await expect(page.locator('[data-block]')).toHaveCount(HOME_ORDER.length);
    await expect(page.getByText('Scheduled fixture text.')).toHaveCount(0);
  });

  test('a form only a home call to action offers has its page, titled by that call', async ({
    page,
  }) => {
    await page.goto('/');
    const cta = page.getByRole('link', { name: 'Ask the fixture workshop' });
    await expect(cta).toHaveAttribute('href', '/enquiry/fixture-consult');
    const response = await page.goto('/enquiry/fixture-consult');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('A fixture home consultation');
  });

  test('axe is clean with the slider playing and paused', async ({ page }) => {
    await page.goto('/');
    await heroHydrated(page);
    expect(await axe(page), 'playing').toEqual([]);
    await page.getByRole('button', { name: 'Pause slides' }).click();
    expect(await axe(page, '[data-hero]'), 'paused').toEqual([]);
  });

  // Fix-up 0.5: like the product page's guard (D30, D37): the served HTML at the default gzip
  // level, for each device class the proxy picks from the user agent.
  test('its HTML stays within 60 KB gzip on desktop and on a phone', async ({ request }) => {
    for (const device of ['Desktop Edge', 'Pixel 7'] as const) {
      const response = await request.get('/', {
        headers: { 'user-agent': devices[device].userAgent },
      });
      expect(response.status(), device).toBe(200);
      const html = await response.text();
      expect(html, `${device}: the CMS home, not the fallback`).toContain(
        'data-block="HERO_SLIDER"',
      );
      const kb = gzipSync(html).length / 1024;
      expect(kb, `${device}: ${kb.toFixed(1)} KB of HTML gzip`).toBeLessThanOrEqual(60);
    }
  });

  test('without JavaScript every block is there, in order, with no loading placeholder', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    const main = page.locator('main');
    await expect(main.locator('[aria-busy="true"]')).toHaveCount(0);
    const types = await main
      .locator('[data-block]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-block')));
    expect(types).toEqual(HOME_ORDER);
    await expect(main.locator('h1')).toHaveText('Fixture home');
    await expect(main.locator('[data-hero-slide="0"]')).toBeVisible();
    await context.close();
  });
});

test.describe('policy pages and showrooms', () => {
  test('the made-to-order note links the live cancellation page', async ({ page }) => {
    await page.goto('/products/fixture-card-6');
    const terms = page.getByRole('link', { name: /Cancellation terms/ });
    await expect(terms).toHaveAttribute('href', '/cancellation-policy');
    await terms.click();
    await expect(page).toHaveURL(`${SITE}/cancellation-policy`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture cancellation policy');
  });

  test('the stores page lists every showroom; the footer shows three and links the rest', async ({
    page,
  }) => {
    await page.goto('/stores');
    await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveText([
      'Fixture Flagship Showroom',
      'Fixture Second Showroom',
      'Fixture Third Showroom',
      'Fixture Fourth Showroom',
    ]);
    expect(await axe(page)).toEqual([]);
    const footer = page.locator('footer');
    await expect(footer.getByText('Fixture Flagship Showroom')).toBeVisible();
    await expect(footer.getByText('Fixture Fourth Showroom')).toHaveCount(0);
    const more = footer.getByRole('link', { name: '+1 more showroom' });
    await expect(more).toHaveAttribute('href', '/stores');
  });
});

test.describe('the floating WhatsApp button and the hero (fix-up 0.2)', () => {
  const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ userAgent, deviceScaleFactor, isMobile, hasTouch });

  type Box = { x: number; y: number; width: number; height: number };
  const fab = (page: Page) => page.getByRole('link', { name: /^Chat (with .+ )?on WhatsApp$/ });
  const corner = (box: Box | null, width: number, height: number) => ({
    right: Math.round(width - ((box?.x ?? 0) + (box?.width ?? 0))),
    bottom: Math.round(height - ((box?.y ?? 0) + (box?.height ?? 0))),
  });

  for (const width of [390, 375, 360]) {
    test(`at ${width} px the button never covers the call to action, and stays in its corner`, async ({
      page,
    }) => {
      // The phone height that puts the call to action on the button's line on the first screen
      // (the local home did it at 390 × 844, with a USP strip above the hero).
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const cta = page.locator('[data-hero-slide="0"] .cw-hero-cta');
      const atRest = await cta.boundingBox();
      const height = Math.round((atRest?.y ?? 0) + (atRest?.height ?? 0) / 2 + 16 + 28);
      await page.setViewportSize({ width, height });
      const button = await fab(page).boundingBox();
      const link = await cta.boundingBox();
      if (!button || !link) throw new Error('No WhatsApp button or hero call to action.');
      // Same line: the test is only meaningful when they share a band of the screen.
      expect(link.y < button.y + button.height && button.y < link.y + link.height).toBe(true);
      // ...yet side by side: the call to action ends before the button's lane starts.
      expect(link.x + link.width).toBeLessThanOrEqual(button.x);
      expect(corner(button, width, height)).toEqual({ right: 16, bottom: 16 });
      // The button is where it is on every other page: it was never moved.
      await page.goto('/stores');
      expect(corner(await fab(page).boundingBox(), width, height)).toEqual({
        right: 16,
        bottom: 16,
      });
    });
  }
});

test.describe('visual baselines (CMS scenario), desktop', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const [name, path] of [
    ['home-cms', '/'],
    ['stores', '/stores'],
  ] as const) {
    test(`${name} (1440)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }
});

test.describe('visual baselines (CMS scenario), phone', () => {
  const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
    viewport: { width: 390, height: 844 },
    contextOptions: { reducedMotion: 'reduce' },
  });

  for (const [name, path] of [
    ['home-cms', '/'],
    ['stores', '/stores'],
  ] as const) {
    test(`${name} (390)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-390.png`, { ...SHOT, fullPage: true });
    });
  }
});

/**
 * 14C B4 (outcome 1): every designed set fills its rows at any count, at a phone's, a tablet's
 * and a desktop's width (the fake API's `sets` steer repeats each set's items). The sets drawn
 * with the set system so far are listed; each later fix adds its own.
 */
const DESIGNED_SETS = new Set([
  'testimonials',
  'showrooms',
  'categories',
  'promises',
  'badges',
  'social',
  'brands',
]);

test.describe('every designed set fills its rows, at any count (14C B4)', () => {
  test.afterAll(async ({ request }) => {
    await setScenario(request, { sets: null });
  });

  for (const count of [1, 2, 3, 4, 5, 6, 7]) {
    test(`${count} of each: no row with a hole at 390, 768 or 1440`, async ({
      browser,
      page,
      request,
    }) => {
      await setScenario(request, { sets: count });
      const phone = await browser.newContext({ ...devices['Pixel 7'] });
      try {
        const pages: Array<[Page, number]> = [
          [await phone.newPage(), 390],
          [page, 768],
          [page, 1440],
        ];
        for (const [tab, width] of pages) {
          if (width !== 390) await tab.setViewportSize({ width, height: 900 });
          await tab.goto('/');
          const holes = ((await tab.evaluate(layoutAudit))?.holes ?? []).filter((hole) =>
            DESIGNED_SETS.has(String(hole.set)),
          );
          expect(holes, `${count} of each at ${width} px`).toEqual([]);
        }
      } finally {
        await phone.close();
      }
    });
  }
});

test.describe('one grid on the CMS home (14C B4, outcome 2)', () => {
  test('every section starts on the header’s edge, and no header action ends off its content', async ({
    page,
  }) => {
    await page.goto('/');
    const layout = await page.evaluate(layoutAudit);
    const edge = await page.evaluate(() => {
      const bar = document.querySelector('header [class*="px-(--cw-gutter)"]');
      return bar
        ? Math.round(
            bar.getBoundingClientRect().left + parseFloat(getComputedStyle(bar).paddingLeft),
          )
        : null;
    });
    expect(layout?.lefts, JSON.stringify(layout?.edges)).toEqual([edge]);
    expect(layout?.actions).toEqual([]);
  });
});

test.describe('the slider’s controls (14C B4)', () => {
  test('sit on the picture at 1440, not in a band of their own', async ({ page }) => {
    await page.goto('/');
    await heroHydrated(page);
    const [section, frame, controls] = await Promise.all([
      page.locator('[data-hero]').boundingBox(),
      page.locator('[data-hero-frame]').boundingBox(),
      page.locator('[data-hero-controls] > *').boundingBox(),
    ]);
    expect(Math.round((section?.height ?? 0) - (frame?.height ?? 0))).toBe(0);
    expect(controls?.y).toBeGreaterThanOrEqual(frame?.y ?? 0);
    expect((controls?.y ?? 0) + (controls?.height ?? 0)).toBeLessThanOrEqual(
      (frame?.y ?? 0) + (frame?.height ?? 0),
    );
  });
});

test.describe('the espresso band (14C B4, outcome 3)', () => {
  test('the block the admin marks `band-dark` is the page’s one dark band, light on dark, axe clean', async ({
    page,
  }) => {
    await page.goto('/');
    const band = page.locator('.cw-band-dark');
    await expect(band).toHaveCount(1);
    await expect(band).toHaveAttribute('data-block', 'IMAGE_WITH_TEXT');
    const colours = await band.evaluate((node) => [
      getComputedStyle(node).backgroundColor,
      getComputedStyle(node.querySelector('h2') ?? node).color,
    ]);
    expect(colours).toEqual(['rgb(42, 33, 27)', 'rgb(245, 239, 230)']);
    expect(await axe(page, '.cw-band-dark')).toEqual([]);
  });
});
