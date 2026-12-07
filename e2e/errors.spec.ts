import { expect, test, type Page } from '@playwright/test';

import { setScenario } from './support/cms';

/**
 * 14A Q6 (D88): the error matrix's rows for each page type, with and without JavaScript. When the
 * API cannot give a page its content, the page says so in the glossary's words where that content
 * goes: what could not be loaded, "Please try again in a moment.", and a "Try again" link to the
 * same address, inside the shop's frame. Never a blank page, Next's error document, a 500 or a
 * raw message. The fake's failure is global, so this project runs alone, after every other one.
 */
test.describe.configure({ mode: 'serial' });

type Failure = { match: string; status: number | 'down'; body?: 'envelope' | 'html' | 'empty' };

const RAW =
  /Fixture failure|raw backend|nginx|Bad Gateway|Gateway Time|Too Many Requests|Entity Too Large|Internal Server Error|INTERNAL_ERROR|RATE_LIMITED|SERVICE_UNAVAILABLE/;

const ROWS: Array<{
  name: string;
  path: string;
  failure: Failure;
  heading: string;
  problem: string;
  retry: string;
}> = [
  {
    name: 'a product page (500)',
    path: '/products/fixture-card-3',
    failure: { match: '^/api/v1/catalog/products/fixture-card-3$', status: 500 },
    heading: 'We couldn’t load this piece',
    problem: 'Please try again in a moment.',
    retry: '/products/fixture-card-3',
  },
  {
    name: 'a product page with the whole API down',
    path: '/products/fixture-card-3',
    failure: { match: '^/api/v1/', status: 'down' },
    heading: 'We couldn’t load this piece',
    problem: 'Please try again in a moment.',
    retry: '/products/fixture-card-3',
  },
  {
    name: 'search results (a proxy’s 502)',
    path: '/search?q=fixture',
    failure: { match: '^/api/v1/search$', status: 502, body: 'html' },
    heading: 'Results for “fixture”',
    problem: 'We couldn’t load the results',
    retry: '/search?q=fixture',
  },
  {
    name: 'a listing (a proxy’s 413)',
    path: '/fixture-seating',
    failure: { match: '^/api/v1/catalog/products$', status: 413, body: 'html' },
    heading: 'Fixture Seating',
    problem: 'We couldn’t load these products',
    retry: '/fixture-seating',
  },
  {
    name: 'the collections (429)',
    path: '/collections',
    failure: { match: '^/api/v1/catalog/collections$', status: 429 },
    heading: 'Collections',
    problem: 'We couldn’t load the collections',
    retry: '/collections',
  },
  {
    name: 'the questions (the API down)',
    path: '/faq',
    failure: { match: '^/api/v1/content/faq', status: 'down' },
    heading: 'Frequently asked questions',
    problem: 'We couldn’t load the questions',
    retry: '/faq',
  },
  {
    name: 'the help centre (a gateway’s 504)',
    path: '/help',
    failure: { match: '^/api/v1/content/help', status: 504, body: 'empty' },
    heading: 'Help centre',
    problem: 'We couldn’t load the help centre',
    retry: '/help',
  },
  {
    name: 'a CMS page (503)',
    path: '/fixture-story',
    failure: { match: '^/api/v1/content/pages/', status: 503 },
    heading: 'We couldn’t load this page',
    problem: 'Please try again in a moment.',
    retry: '/fixture-story',
  },
];

async function expectCalm(page: Page): Promise<void> {
  await expect(page.locator('#__next_error__')).toHaveCount(0);
  await expect(page.locator('header').first()).toBeVisible();
  await expect(page.locator('footer').first()).toBeVisible();
  expect(await page.locator('body').innerText()).not.toMatch(RAW);
}

test.afterEach(async ({ request }) => {
  await setScenario(request, { fail: null });
});

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? 'with JavaScript' : 'without JavaScript', () => {
    test.use({ javaScriptEnabled });

    for (const row of ROWS) {
      test(`${row.name} says what it could not load, with a way to try again`, async ({
        page,
        request,
      }) => {
        await setScenario(request, { fail: row.failure });
        const answer = await page.goto(row.path);
        expect(answer?.status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1, name: row.heading })).toBeVisible();
        await expect(page.getByRole('alert').filter({ hasText: row.problem })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Try again' })).toHaveAttribute(
          'href',
          row.retry,
        );
        await expectCalm(page);
      });
    }

    test('the home falls back to its own sections when its content can’t be read', async ({
      page,
      request,
    }) => {
      await setScenario(request, { fail: { match: '^/api/v1/content/home$', status: 500 } });
      const answer = await page.goto('/');
      expect(answer?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/\S/);
      await expect(page.getByRole('heading', { name: 'Shop by category' })).toBeVisible();
      await expectCalm(page);
    });

    test('a shipment’s read refused by a proxy (413) is our side’s failure, not a file', async ({
      page,
      request,
    }) => {
      await setScenario(request, {
        fail: { match: '^/api/v1/track/shipments/', status: 413, body: 'html' },
      });
      await page.goto('/track-order/shipment?awb=FX000118IN');
      const said = page.getByRole('alert').filter({ hasText: 'Something went wrong' });
      await expect(said).toContainText(
        'Something went wrong on our side. It isn’t you. Please try again in a moment.',
      );
      await expect(page.getByText(/\bfiles?\b/i)).toHaveCount(0);
      await expectCalm(page);
    });
  });
}
