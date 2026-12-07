import type { Page } from '@playwright/test';

import { axe, heroHydrated, LAYOUT_SHIFT_SCRIPT } from './support/cms';
import { expect, expectNoHorizontalOverflow, test } from './support/guard';
import { smallTargets } from './support/targets';

/**
 * Prompt 07 on the fake API (e2e/fake-api/cms.ts), default scenario: the fallback home stays,
 * and `/fixture-blocks` carries every block type in the contracts (plus an unknown type, empty
 * blocks, a newsletter block and a scheduled one). The CMS home is e2e/cms-home.spec.ts.
 */
const SITE = 'http://localhost:3201';
const BLOCKS = '/fixture-blocks';

type Probe = Record<string, unknown>;
const ran = (page: Page, names: string[]) =>
  page.evaluate(
    (keys) => keys.filter((key) => (window as unknown as Probe)[key] !== undefined),
    names,
  );

test.describe('CMS blocks: the registry', () => {
  // A long page with every block: its traces are large, so it gets room under a busy machine.
  test.describe.configure({ timeout: 60_000 });

  test('every block type renders once in the admin order; empty, unknown, scheduled and newsletter blocks render nothing', async ({
    page,
  }) => {
    const response = await page.goto(BLOCKS);
    expect(response?.status()).toBe(200);
    const types = await page
      .locator('[data-block]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-block')));
    expect(types).toEqual([
      'HERO_SLIDER',
      'CATEGORY_CIRCLES',
      'USP_STRIP',
      'PRODUCT_CAROUSEL',
      'PRODUCT_GRID',
      'FEATURED_COLLECTION',
      'COUNTDOWN_DEAL',
      'BANNER_SPLIT',
      'BANNER_FULL',
      'RICH_TEXT',
      'IMAGE_WITH_TEXT',
      'VIDEO_EMBED',
      'TESTIMONIALS',
      'FAQ_ACCORDION',
      'TRUST_BADGES',
      'STORE_LOCATOR',
      'LEAD_FORM_CTA',
      'INSTAGRAM_GRID',
      'BRAND_STRIP',
      'SPACER',
      'CUSTOM_HTML',
    ]);
    const body = page.locator('main');
    for (const absent of [
      'An empty fixture grid',
      'A banner without a picture',
      'Scheduled fixture text.',
      'Never rendered',
      'Not featured: never shown here.',
    ]) {
      await expect(body.getByText(absent), absent).toHaveCount(0);
    }
    // One h1 (the page's title, for screen readers: the page opens with its hero).
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Every fixture block');
    await expect(page).toHaveTitle(/^Every fixture block/);
    // The one priority image is the first hero slide's.
    const priority = page.locator('img[fetchpriority="high"]');
    await expect(priority).toHaveCount(1);
    await expect(page.locator('[data-hero-slide="0"] img[fetchpriority="high"]')).toHaveCount(1);
    // The fake API sends every testimonial and store, as the backend did before BC-20 was fixed:
    // the block's own choice is still applied here (a defence against an older API).
    const quotes = page.locator('[data-block="TESTIMONIALS"] blockquote');
    await expect(quotes).toHaveCount(2);
    const stores = page.locator('[data-block="STORE_LOCATOR"] li');
    await expect(stores).toHaveCount(1);
    await expect(stores).toContainText('Fixture Second Showroom');
    // A carousel's "View all" goes to its collection.
    await expect(
      page.locator('[data-block="PRODUCT_CAROUSEL"]').getByRole('link', { name: /View all/ }),
    ).toHaveAttribute('href', '/collections/fixture-edit');
  });

  test('CMS HTML is sanitised on the server: no script, handler, javascript: link or class', async ({
    page,
  }) => {
    await page.goto(BLOCKS);
    // The images fail to decode, so a surviving `onerror` would have run by now.
    await page.waitForLoadState('networkidle');
    expect(await ran(page, ['__cmsScriptRan', '__cmsOnerrorRan', '__customOnerrorRan'])).toEqual(
      [],
    );
    await expect(page.locator('[data-cms-html] script')).toHaveCount(0);
    await expect(page.locator('[data-cms-html] [onerror], [data-cms-html] [onclick]')).toHaveCount(
      0,
    );
    await expect(page.locator('a[href^="javascript:" i]')).toHaveCount(0);
    // No admin class reaches the page (`fixed inset-0` would cover it).
    await expect(page.locator('[data-cms-html] [class]')).toHaveCount(0);
    await expect(page.locator('[data-block="CUSTOM_HTML"]')).toContainText(
      'Fixture custom markup.',
    );
    // h1 inside CMS HTML becomes h2: the page keeps one h1.
    await expect(
      page.locator('[data-block="RICH_TEXT"]').getByRole('heading', { level: 2 }),
    ).toHaveText('Fixture rich text');

    const rich = page.locator('[data-block="RICH_TEXT"]');
    const site = rich.getByRole('link', { name: 'site link' });
    await expect(site).toHaveAttribute('href', '/fixture-seating');
    await expect(site).not.toHaveAttribute('target');
    await expect(site).toHaveAttribute('data-cms-link', '');
    const external = rich.getByRole('link', { name: 'external guide' });
    await expect(external).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    await expect(external).toHaveAttribute('target', '_blank');
    const phone = rich.getByRole('link', { name: 'phone link' });
    await expect(phone).toHaveAttribute('href', 'tel:+910000000000');
    await expect(phone).not.toHaveAttribute('target');

    // A site link stays in the app: a client navigation keeps this window's state.
    await heroHydrated(page);
    await page.evaluate(() => ((window as unknown as Probe).__sameDocument = true));
    await site.click();
    await expect(page).toHaveURL(`${SITE}/fixture-seating`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture Seating');
    expect(await page.evaluate(() => (window as unknown as Probe).__sameDocument)).toBe(true);
  });
});

test.describe('CMS blocks: motion (WCAG 2.2.2)', () => {
  test.describe.configure({ timeout: 60_000 });

  test('the hero autoplays, pauses, moves by button and dot, and holds while hovered or focused', async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(BLOCKS);
    const hero = page.locator('[data-hero]');
    const slides = hero.locator('[data-hero-slide]');
    // Two slides from the block, then the HOME_HERO banner the API merges in.
    await expect(slides).toHaveCount(3);
    await expect(hero).toHaveAttribute('aria-roledescription', 'carousel');
    await expect(hero.getByRole('button', { name: 'Pause slides' })).toBeVisible();
    await heroHydrated(page);
    await expect(slides.nth(0)).toHaveAttribute('data-active', '');

    await page.clock.fastForward(6_500);
    await expect(slides.nth(1)).toHaveAttribute('data-active', '');
    await expect(slides.nth(0)).not.toHaveAttribute('data-active');

    await hero.getByRole('button', { name: 'Pause slides' }).click();
    await expect(hero.getByRole('button', { name: 'Play slides' })).toBeVisible();
    await page.mouse.move(1_400, 880);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.clock.fastForward(20_000);
    await expect(slides.nth(1)).toHaveAttribute('data-active', '');

    await hero.getByRole('button', { name: 'Next slide' }).click();
    await expect(slides.nth(2)).toHaveAttribute('data-active', '');
    await expect(hero.getByRole('button', { name: 'Show slide 3' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await hero.getByRole('button', { name: 'Show slide 1' }).click();
    await expect(slides.nth(0)).toHaveAttribute('data-active', '');
    await hero.getByRole('button', { name: 'Previous slide' }).click();
    await expect(slides.nth(2)).toHaveAttribute('data-active', '');
    await hero.getByRole('button', { name: 'Show slide 1' }).click();

    // Playing again, but the pointer and focus are on the hero: it holds.
    await hero.getByRole('button', { name: 'Play slides' }).click();
    await expect(hero.getByRole('button', { name: 'Pause slides' })).toBeVisible();
    await page.clock.fastForward(20_000);
    await expect(slides.nth(0)).toHaveAttribute('data-active', '');
    // Pointer and focus leave: it moves on.
    await page.mouse.move(1_400, 880);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.clock.fastForward(6_500);
    await expect(slides.nth(1)).toHaveAttribute('data-active', '');
    // Slides out of turn are hidden or inert: nothing in them takes focus.
    await expect(slides.nth(0)).toHaveJSProperty('inert', true);
  });

  test('under reduced motion the hero never starts by itself; play still works', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.goto(BLOCKS);
    const hero = page.locator('[data-hero]');
    await heroHydrated(page);
    const play = hero.getByRole('button', { name: 'Play slides' });
    await expect(play).toBeVisible();
    await page.clock.fastForward(30_000);
    await expect(hero.locator('[data-hero-slide="0"]')).toHaveAttribute('data-active', '');
    await play.click();
    await expect(hero.getByRole('button', { name: 'Pause slides' })).toBeVisible();
  });

  test('the countdown counts against the API clock, pauses, and holds while hovered or focused', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2045-06-01T00:00:00Z') });
    await page.goto(BLOCKS);
    const deal = page.locator('[data-block="COUNTDOWN_DEAL"]');
    await deal.scrollIntoViewIfNeeded();
    const timer = deal.getByRole('timer');
    // The deal ends in 2035: by the device's clock it would be over.
    await expect(timer).toHaveText(/^\d{3,}d \d\d:\d\d:\d\d$/);
    await expect(deal.getByText('This offer has ended')).toHaveCount(0);
    await deal.getByRole('button', { name: 'Pause the countdown' }).click();
    const frozen = await timer.textContent();
    await page.clock.fastForward(3_000);
    await expect(timer).toHaveText(frozen ?? '');
    await deal.getByRole('button', { name: 'Resume the countdown' }).click();
    await page.clock.fastForward(3_000);
    await expect(timer).not.toHaveText(frozen ?? '');

    // It holds while the pointer is on it, and shows the true time again when the pointer leaves.
    // Held means two reads 3 s of clock apart agree (a tick already in flight just retries).
    const holds = async () => {
      let shown = '';
      await expect(async () => {
        shown = (await timer.textContent()) ?? '';
        await page.clock.fastForward(3_000);
        expect(await timer.textContent()).toBe(shown);
      }).toPass({ timeout: 10_000 });
      return shown;
    };
    await page.mouse.move(5, 450);
    await timer.hover();
    const hovered = await holds();
    await page.mouse.move(5, 450);
    await expect(timer).not.toHaveText(hovered);
    // The same while keyboard focus is on its button.
    const pause = deal.getByRole('button', { name: 'Pause the countdown' });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await pause.focus();
    const focused = await holds();
    await pause.blur();
    await expect(timer).not.toHaveText(focused);
  });

  test('the video loads only when asked for, from its allow-listed host', async ({
    page,
    guard,
  }) => {
    guard.allowRequest(/^https:\/\/www\.youtube-nocookie\.com\//);
    await page.route(/^https:\/\/www\.youtube-nocookie\.com\//, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Fixture film</title>',
      }),
    );
    await page.goto(BLOCKS);
    await heroHydrated(page);
    const video = page.locator('[data-block="VIDEO_EMBED"]');
    await expect(video.locator('iframe')).toHaveCount(0);
    await expect(video.getByText('A fixture film')).toBeVisible();
    await video.getByRole('link', { name: 'Play the video: A fixture film' }).click();
    const frame = video.locator('iframe');
    await expect(frame).toHaveAttribute(
      'src',
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/fixture\?autoplay=1$/,
    );
    await expect(frame).toHaveAttribute('title', 'A fixture film');
    await expect(frame).toBeFocused();
  });

  test('a lead-form call to action opens the enquiry dialog in place', async ({ page }) => {
    await page.goto(BLOCKS);
    await heroHydrated(page);
    const cta = page
      .locator('[data-block="LEAD_FORM_CTA"]')
      .getByRole('link', { name: 'Book a fixture consultation' });
    await expect(cta).toHaveAttribute('href', '/enquiry/bulk-order');
    await cta.click();
    const dialog = page.getByRole('dialog', { name: 'A fixture consultation' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Send enquiry' })).toBeVisible();
    await expect(page).toHaveURL(`${SITE}${BLOCKS}`);
    await page.keyboard.press('Escape');
    await expect(cta).toBeFocused();
  });
});

test.describe('CMS pages without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the hero shows its first slide; the countdown prints its deadline', async ({ page }) => {
    await page.goto(BLOCKS);
    await expect(page.locator('[data-hero-slide="0"]')).toBeVisible();
    await expect(page.locator('[data-hero-slide="1"]')).toBeHidden();
    await expect(page.locator('[data-countdown]')).toHaveText(/^Ends \d+ Dec 2035/);
  });

  test('a lead-form link opens the form as a page, with the other ways to reach the shop', async ({
    page,
  }) => {
    await page.goto(BLOCKS);
    await page.getByRole('link', { name: 'Book a fixture consultation' }).click();
    await expect(page).toHaveURL(`${SITE}/enquiry/bulk-order`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture Enquiry');
    // Playwright's script-disabled Chromium still parses <noscript> as text, so read it as HTML.
    expect(await page.locator('main noscript').innerHTML()).toContain(
      'This form needs JavaScript.',
    );
    await expect(page.getByRole('link', { name: /^Call / })).toHaveAttribute('href', /^tel:/);
  });

  test('the FAQ search is a GET form; searches are not indexed', async ({ page }) => {
    await page.goto('/faq');
    await page.getByRole('searchbox', { name: 'Search the questions' }).fill('tracked');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page).toHaveURL(`${SITE}/faq?q=tracked`);
    await expect(page.locator('main').getByRole('status')).toContainText('1 answer for “tracked”.');
    await expect(page.getByText('Can a fixture delivery be tracked?')).toBeVisible();
    await expect(page.getByText('When does a fixture order ship?')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/faq`);
    await page.getByRole('searchbox', { name: 'Search the questions' }).fill('no such words');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('No answer matches those words.')).toBeVisible();
  });
});

test.describe('CMS pages: routing and SEO', () => {
  test('a live page renders with its SEO title, description and canonical; its body heading is not repeated', async ({
    page,
  }) => {
    const response = await page.goto('/fixture-story');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('The fixture story, told plainly');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      'A fixture SEO description.',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE}/fixture-story`,
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The fixture story');
    await expect(page.getByRole('heading', { name: 'The fixture story', exact: true })).toHaveCount(
      1,
    );
    await expect(page.getByText('A fixture excerpt for the story page.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The workshop' })).toBeVisible();
    // The page's own hero image is its one priority image.
    await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(1);
  });

  test('a policy page reads as a document; its HTML is sanitised', async ({ page }) => {
    await page.goto('/fixture-terms');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture terms');
    await expect(page.getByRole('heading', { name: 'Fixture terms' })).toHaveCount(1);
    await expect(page.getByText(/^Last updated/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'the questions' })).toHaveAttribute('href', '/faq');
    await expect(page.locator('a[href^="javascript:" i]')).toHaveCount(0);
    expect(await ran(page, ['__termsScriptRan'])).toEqual([]);
  });

  test('renamed and /pages/ paths 301 to the page; retired and unknown pages are the branded 404', async ({
    request,
    browser,
  }) => {
    for (const [from, to] of [
      ['/old-fixture-story', '/fixture-story'],
      ['/pages/fixture-story', '/fixture-story'],
    ]) {
      const answer = await request.get(from ?? '', { maxRedirects: 0 });
      expect(answer.status(), from).toBe(301);
      expect(new URL(answer.headers().location ?? '', SITE).pathname, from).toBe(to);
    }
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    // The API answers 404 for a page that is unpublished or retired, as for one that never was.
    for (const path of [
      '/fixture-retired',
      '/no-such-page',
      '/pages/no-such-page',
      '/cancellation-policy',
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    await context.close();
  });

  test('without a live cancellation page the made-to-order note has no terms link', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-6');
    await expect(page.getByText(/Made to order/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Cancellation terms/ })).toHaveCount(0);
  });
});

test.describe('FAQ, help centre, stores and lead-form pages', () => {
  test('the FAQ page groups questions in the admin order, with topic links and deep links', async ({
    page,
  }) => {
    await page.goto('/faq');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently asked questions');
    const topics = page.getByRole('navigation', { name: 'Topics' }).getByRole('link');
    await expect(topics).toHaveText(['Fixture delivery', 'Fixture payments', 'Other questions']);
    await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveText([
      'Fixture delivery',
      'Fixture payments',
      'Other questions',
    ]);
    // A product's own question belongs on its product page.
    await expect(page.getByText('A question only one product shows?')).toHaveCount(0);
    await expect(page.getByText('The fixture workshop makes them.')).toBeAttached();
    expect(await ran(page, ['__faqScriptRan'])).toEqual([]);
    await topics.filter({ hasText: 'Fixture payments' }).click();
    await expect(page).toHaveURL(`${SITE}/faq#faq-fixture-payments`);
    const ld = await page.$$eval('script[type="application/ld+json"]', (scripts) =>
      scripts.map((script) => JSON.parse(script.textContent ?? '{}')),
    );
    const faqPage = ld.find((entry) => entry['@type'] === 'FAQPage');
    expect(faqPage?.mainEntity).toHaveLength(4);

    await page.goto('/faq#q-f2');
    await expect(page.locator('details', { has: page.locator('#q-f2') })).toHaveAttribute(
      'open',
      '',
    );
  });

  test('the help centre lists topics and articles; an article is sanitised without embeds', async ({
    page,
  }) => {
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Help centre');
    await page.getByRole('link', { name: /^Fixture orders/ }).click();
    await expect(page).toHaveURL(`${SITE}/help/fixture-orders`);
    await expect(page.getByRole('navigation', { name: 'Related topics' })).toContainText(
      'Fixture returns',
    );
    await page.getByRole('link', { name: /^How to order a fixture/ }).click();
    await expect(page).toHaveURL(`${SITE}/help/articles/fixture-how-to-order`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('How to order a fixture');
    await expect(page.getByRole('heading', { name: 'How to order a fixture' })).toHaveCount(1);
    const body = page.locator('article [data-cms-html]');
    await expect(body.locator('ol > li')).toHaveCount(2);
    await expect(body.locator('iframe, script, [onerror]')).toHaveCount(0);
    await expect(body.getByRole('img', { name: 'A fixture diagram' })).toBeVisible();
    await expect(body.getByRole('link', { name: 'read the questions' })).toHaveAttribute(
      'data-cms-link',
      '',
    );
    await expect(body.getByRole('link', { name: 'external manual' })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
    await expect(page.locator('a[href^="javascript:" i]')).toHaveCount(0);
    expect(await ran(page, ['__helpScriptRan', '__helpOnerrorRan'])).toEqual([]);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
      'Fixture orders',
    );
  });

  test('unknown help topics and articles are the branded 404', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    for (const path of [
      '/help/nope',
      '/help/articles/nope',
      '/help/articles',
      '/enquiry/nope',
      '/enquiry',
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
    }
    await context.close();
  });

  test('the stores page says so when no showroom is listed', async ({ page }) => {
    const response = await page.goto('/stores');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Our showrooms');
    await expect(page.getByText('No showrooms are listed right now.')).toBeVisible();
  });

  test('a lead-form page with JavaScript shows the form itself', async ({ page }) => {
    await page.goto('/enquiry/bulk-order');
    await expect(page).toHaveTitle(/^Fixture Enquiry/);
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send enquiry' })).toBeVisible();
  });
});

test.describe('CMS quality', () => {
  const PAGES = [
    BLOCKS,
    '/fixture-story',
    '/fixture-terms',
    '/faq',
    '/help',
    '/help/fixture-orders',
    '/help/articles/fixture-how-to-order',
    '/stores',
    '/enquiry/bulk-order',
  ];

  // One test per page, so each has its own time budget and the pages run in parallel.
  for (const path of PAGES) {
    test(`axe is clean, and nothing is wider than the screen at any width: ${path}`, async ({
      page,
    }) => {
      test.setTimeout(60_000);
      await page.goto(path);
      if (path === BLOCKS) await heroHydrated(page);
      expect(await axe(page), path).toEqual([]);
      await expectNoHorizontalOverflow(page);
    });
  }

  test('axe is clean on the slider paused', async ({ page }) => {
    await page.goto(BLOCKS);
    await heroHydrated(page);
    await page.getByRole('button', { name: 'Pause slides' }).click();
    await expect(page.getByRole('button', { name: 'Play slides' })).toBeVisible();
    expect(await axe(page, '[data-hero]')).toEqual([]);
  });

  test('keyboard: the slider is one stop per control, and hidden slides take no focus', async ({
    page,
  }) => {
    await page.goto(BLOCKS);
    await heroHydrated(page);
    const hero = page.locator('[data-hero]');
    await hero.getByRole('link', { name: 'Shop the fixture seating' }).focus();
    await page.keyboard.press('Tab');
    await expect(hero.getByRole('button', { name: 'Show slide 1' })).toBeFocused();
    for (const name of [
      'Show slide 2',
      'Show slide 3',
      'Previous slide',
      'Pause slides',
      'Next slide',
    ]) {
      await page.keyboard.press('Tab');
      await expect(hero.getByRole('button', { name })).toBeFocused();
    }
    await page.keyboard.press('Enter');
    await expect(hero.locator('[data-hero-slide="1"]')).toHaveAttribute('data-active', '');
    await page.keyboard.press('Shift+Tab');
    await expect(hero.getByRole('button', { name: 'Pause slides' })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(hero.getByRole('button', { name: 'Play slides' })).toBeFocused();
  });

  test('keyboard: FAQ answers open with Enter and Space', async ({ page }) => {
    await page.goto('/faq');
    const first = page.locator('details').first();
    await first.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(first).not.toHaveAttribute('open');
    await page.keyboard.press('Tab');
    await expect(page.locator('details').nth(1).locator('summary')).toBeFocused();
  });
});

test.describe('CMS blocks on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('@mobile the hero keeps its frame and the page does not shift while it loads', async ({
    page,
  }) => {
    await page.addInitScript(LAYOUT_SHIFT_SCRIPT);
    await page.goto(BLOCKS);
    await heroHydrated(page);
    await page.waitForLoadState('networkidle');
    const frame = page.locator('[data-hero-frame]');
    const box = await frame.boundingBox();
    expect(box?.width).toBe(390);
    expect(Math.round((box?.height ?? 0) * 4)).toBe(Math.round(390 * 5));
    // 14A (UX_AUDIT_14 F10): below 768 the bar says "1 / 3" instead of 32 px dots, so every
    // control of the hero is a 44 px touch target.
    await expect(page.getByRole('button', { name: 'Show slide 1' })).toBeHidden();
    await expect(page.locator('[data-hero]').getByText('1 / 3')).toBeVisible();
    expect(await smallTargets(page.locator('[data-hero] button'))).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as Probe).__cls)).toBe(0);
  });
});
