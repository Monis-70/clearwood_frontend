import type { APIRequestContext } from '@playwright/test';

import manifest from '../contracts/manifest.json' with { type: 'json' };
import { expect, expectNoHorizontalOverflow, test } from '../e2e/support/guard';

/**
 * Against the REAL local stack: the production build on :3101 and the local API on :7181. Every
 * expectation reads its truth from the API first, so nothing here is a hardcoded business value.
 */
async function siteName(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/v1/settings/public');
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { data: Record<string, unknown> };
  const name = body.data['site.name'];
  expect(typeof name).toBe('string');
  return String(name);
}

/** The typographic hero's headline is the home page's SEO description (PAGE_BLUEPRINTS §3b). */
async function homeHeadline(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/v1/content/home?device=DESKTOP');
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { data: { seo: { description: string } } };
  return body.data.seo.description;
}

test.describe('smoke (real local stack)', () => {
  test('the home page shows what the admin set', async ({ page, request }) => {
    const [name, headline] = await Promise.all([siteName(request), homeHeadline(request)]);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);
    await expect(
      page.getByRole('banner').getByRole('link', { name: `${name}, home` }),
    ).toBeVisible();
  });

  test('no horizontal overflow at the 12 target widths', async ({ page }) => {
    await page.goto('/');
    await expectNoHorizontalOverflow(page);
  });

  test('/_cw/status: API ready, pinned contract, settings counted', async ({ page }) => {
    await page.goto('/_cw/status');
    await expect(page.getByText(/^ready \(\d+ ms\)$/)).toBeVisible();
    await expect(page.getByText(manifest.backend.shortCommit, { exact: false })).toBeVisible();
    await expect(page.getByText(/^\d+ keys$/)).toBeVisible();
  });

  test('@mobile the home page renders on a phone', async ({ page, request }) => {
    const headline = await homeHeadline(request);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);
  });
});
