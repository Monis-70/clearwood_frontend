import { randomUUID } from 'node:crypto';

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from '../e2e/support/guard';

/**
 * 13A (D80): `/track-order/shipment` on the real API (`GET /track/shipments/{awb}`, backend
 * `550a715`, BC-32). The local stack may hold no shipment with a tracking number, so this proves
 * the page reaches the API and says its miss, and that a number the API's rule refuses is never
 * sent. The found answer's words are proved by the fake e2e and the shape by the fidelity run.
 */
const PATH = '/track-order/shipment';
const field = (page: Page) => page.getByLabel('Tracking number', { exact: true });
const axe = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations.map((violation) => violation.id);

test.describe('a shipment by its tracking number (real stack)', () => {
  test('from /track-order: a number nobody has is a miss in our words, asked of the real API', async ({
    page,
  }) => {
    await page.goto('/track-order');
    await page.getByRole('link', { name: 'Track a shipment', exact: true }).click();
    await expect(page).toHaveURL(PATH);
    const awb = `E2E-NONE-${randomUUID().slice(0, 8)}`;
    await field(page).fill(awb);
    const answered = page.waitForResponse((response) => response.url().includes(`awb=${awb}`));
    await page.getByRole('button', { name: 'Track shipment', exact: true }).click();
    expect((await answered).status()).toBe(200);
    await expect(field(page)).toHaveAccessibleDescription(
      'We couldn’t find a shipment with that tracking number. Please check it and try again.',
    );
    await expect(page.locator('#shipment-problem')).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
    await page.goto(`${PATH}?awb=ab`);
    await expect(field(page)).toHaveAccessibleDescription(
      'Please enter the tracking number: 3 to 60 characters.',
    );
  });
});
