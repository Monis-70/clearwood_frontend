import type { APIRequestContext, Page } from '@playwright/test';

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

/**
 * The home's h1 (Prompt 07): the CMS home page's title when its blocks render, otherwise the
 * fallback hero's headline, the home page's SEO description (PAGE_BLUEPRINTS §3b).
 */
async function homeHeading(request: APIRequestContext, cmsRendered: boolean): Promise<string> {
  const response = await request.get('/api/v1/content/home?device=DESKTOP');
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as {
    data: { title: string; seo: { description: string }; blocks: unknown[] };
  };
  if (cmsRendered) expect(body.data.blocks.length, 'CMS blocks rendered').toBeGreaterThan(0);
  return cmsRendered ? body.data.title : body.data.seo.description;
}

const rendersCms = async (page: Page) => (await page.locator('[data-block]').count()) > 0;

test.describe('smoke (real local stack)', () => {
  test('the home page shows what the admin set', async ({ page, request }) => {
    const name = await siteName(request);
    await page.goto('/');
    const headline = await homeHeading(request, await rendersCms(page));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);
    await expect(
      page.getByRole('banner').getByRole('link', { name: `${name}, home` }),
    ).toBeVisible();
    // BC-4 (12B): the API's menu links a category at `/{slug}`; nothing relies on `/c/` (kept
    // only as a 301 for old links).
    const hrefs = await page
      .getByRole('banner')
      .locator('a[href^="/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.filter((href) => href.startsWith('/c/'))).toEqual([]);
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
    await page.goto('/');
    const headline = await homeHeading(request, await rendersCms(page));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);
  });
});
