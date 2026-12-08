import { gzipSync } from 'node:zlib';

import type { Page } from '@playwright/test';

import { axe } from './support/cms';
import { expect, expectNoHorizontalOverflow, test } from './support/guard';

/**
 * 13A (D80): `/track-order/shipment`, a parcel by its tracking number (`GET /track/shipments/{awb}`,
 * BC-32). The fake API's fixture shipments: `FX000118IN` on its way, `FX000123IN` delivered;
 * `RATELIMITED` answers the API's 429 and `UNAVAILABLE` its 503 (e2e/fake-api/checkout.ts).
 */
const ON_ITS_WAY = 'FX000118IN';
const DELIVERED = 'FX000123IN';
const PATH = '/track-order/shipment';

const field = (page: Page) => page.getByLabel('Tracking number', { exact: true });
const result = (page: Page) => page.locator('[data-shipment-result]');
const formProblem = (page: Page) => page.locator('#shipment-problem');

async function track(page: Page, awb: string) {
  await field(page).fill(awb);
  await page.getByRole('button', { name: 'Track shipment', exact: true }).click();
  await page.waitForURL((url) => url.pathname === PATH && url.searchParams.get('awb') === awb);
}

test.describe('tracking a shipment without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('from /track-order, a GET form whose answer is the page: noindex, never cached', async ({
    page,
  }) => {
    await page.goto('/track-order');
    await page.getByRole('link', { name: 'Track a shipment', exact: true }).click();
    await expect(page).toHaveURL(PATH);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Track a shipment');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await track(page, ` ${ON_ITS_WAY} `);
    await expect(page).toHaveURL(`${PATH}?awb=+${ON_ITS_WAY}+`);
    await expect(result(page).getByRole('heading', { level: 2 })).toHaveText(
      `Tracking number ${ON_ITS_WAY}`,
    );
    await expect(result(page).locator('[data-shipment-status]')).toHaveText('On its way');
    await expect(result(page).locator('dl')).toHaveText(
      /Courier\s*Fixture Couriers\s*Expected\s*24 Nov 2026/,
    );
    await expect(result(page).locator('[data-shipment-events] li')).toHaveText([
      'Picked up from our workshop · Jodhpur · 21 Nov 2026',
    ]);
    await expect(field(page)).toHaveValue(ON_ITS_WAY);

    await track(page, DELIVERED);
    await expect(result(page).locator('[data-shipment-status]')).toHaveText('Delivered');
    await expect(result(page).locator('dl')).toHaveText(
      /Courier\s*Fixture Couriers\s*Delivered\s*23 Nov 2026/,
    );
    await expect(result(page).locator('[data-shipment-events] li')).toHaveText([
      'Picked up from our workshop · Jodhpur · 21 Nov 2026',
      'Delivered · Bengaluru · 23 Nov 2026',
    ]);
    const response = await page.request.get(`${PATH}?awb=${DELIVERED}`);
    expect(response.headers()['cache-control']).toMatch(/no-store/);
    expect(response.headers()['cache-control']).not.toMatch(/public|s-maxage/);
  });

  test('a wrong number at the field, which takes the keyboard; the limit and the API down above the form', async ({
    page,
  }) => {
    // Checked against the API's rule before any call (shipment.test.ts proves no call is made).
    await page.goto(`${PATH}?awb=ab`);
    await expect(field(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page)).toHaveAccessibleDescription(
      'Please enter the tracking number: 3 to 60 characters.',
    );
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue('ab');
    await expect(result(page)).toHaveCount(0);

    await track(page, 'NOPE-404-0001');
    await expect(field(page)).toHaveAccessibleDescription(
      'We couldn’t find a shipment with that tracking number. Please check it and try again.',
    );
    await expect(field(page)).toBeFocused();

    await track(page, 'RATELIMITED');
    await expect(formProblem(page)).toHaveText(
      'That was a lot of tries in a minute. Please wait a moment and try again.',
    );
    await expect(field(page)).not.toHaveAttribute('aria-invalid', 'true');

    await track(page, 'UNAVAILABLE');
    // 774208c: the API's own 503 (its database out of reach) in the handoff's words, never waited
    // for on the server.
    await expect(formProblem(page)).toHaveText(
      'We couldn’t reach our shop just now. Please try again in a moment.',
    );
  });
});

test.describe('tracking a shipment with JavaScript', () => {
  test('keyboard: from /track-order to the answer; axe is clean in every state', async ({
    page,
  }) => {
    await page.goto('/track-order');
    await page.getByRole('link', { name: 'Track a shipment', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname === PATH);
    expect(await axe(page)).toEqual([]);
    await field(page).focus();
    await page.keyboard.type(ON_ITS_WAY);
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.searchParams.get('awb') === ON_ITS_WAY);
    await expect(result(page).locator('[data-shipment-status]')).toHaveText('On its way');
    expect(await axe(page)).toEqual([]);
    // The field keeps the number; a wrong one is said there and the keyboard is back on it.
    await field(page).focus();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('NOPE-404-0002');
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.searchParams.get('awb') === 'NOPE-404-0002');
    await expect(field(page)).toBeFocused();
    expect(await axe(page)).toEqual([]);
    await page.goto(`${PATH}?awb=RATELIMITED`);
    await expect(formProblem(page)).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });

  test('a phone at 390: the answer fits, and nothing overflows at any width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PATH}?awb=${DELIVERED}`);
    await expect(result(page).locator('[data-shipment-status]')).toHaveText('Delivered');
    const box = await result(page).boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(390);
    expect(await axe(page)).toEqual([]);
    await page.goto(`${PATH}?awb=${'W'.repeat(60)}`);
    await expectNoHorizontalOverflow(page);
  });

  test('budgets: JS within / + 2 KB, HTML within 40 KB; private, never cached', async ({
    page,
  }) => {
    const sizes = new Map<string, number>();
    const measure = async (path: string) => {
      const response = await page.request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      const scripts = new Set(
        [...html.matchAll(/<script\b[^>]*\bsrc="(\/_next\/static\/[^"]+\.js)"[^>]*>/g)]
          .filter((match) => !/\bnoModule\b/i.test(match[0]))
          .map((match) => match[1] ?? ''),
      );
      let js = 0;
      for (const src of scripts) {
        let size = sizes.get(src);
        if (size === undefined) {
          size = gzipSync(await (await page.request.get(src)).body(), { level: 9 }).length / 1024;
          sizes.set(src, size);
        }
        js += size;
      }
      return { js, html: gzipSync(html).length / 1024, cache: response.headers()['cache-control'] };
    };
    const home = await measure('/');
    for (const path of [PATH, `${PATH}?awb=${DELIVERED}`]) {
      const row = await measure(path);
      const summary = `${path} ${row.js.toFixed(1)} KB JS (/ ${home.js.toFixed(1)} KB), ${row.html.toFixed(1)} KB HTML`;
      console.log(summary);
      expect(row.js, summary).toBeLessThanOrEqual(home.js + 2);
      expect(row.html, summary).toBeLessThanOrEqual(40);
      expect(row.cache ?? '', path).toMatch(/no-store/);
    }
  });
});
