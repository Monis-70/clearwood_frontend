import fs from 'node:fs';
import path from 'node:path';

import type { Page } from '@playwright/test';

import { axe } from '../e2e/support/cms';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 07 on the real local stack (production build on :3101 against the local API). Every test
 * picks content that meets its precondition from the API (D32) and fails with a clear message only
 * when none qualifies. Read-only: nothing here writes content. If the local CMS home renders no
 * block, the home test asserts the fallback and skips the CMS-only checks, saying why.
 */
const SITE = 'http://localhost:3101';

interface ApiBlock {
  id: string;
  type: string;
}

interface ApiPage {
  slug: string;
  title: string;
  type: string;
  seo: { canonicalUrl: string | null; noIndex: boolean };
  blocks: ApiBlock[];
}

const get = async <T>(page: Page, path: string): Promise<T> => {
  const response = await page.request.get(`/api/v1${path}`);
  expect(response.ok(), path).toBe(true);
  return ((await response.json()) as { data: T }).data;
};

const renderedBlocks = (page: Page) =>
  page
    .locator('[data-block]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-block') ?? ''));

/** Whether `part` appears in `whole` in the same order (blocks may render nothing, never move). */
function inOrder(part: readonly string[], whole: readonly string[]): boolean {
  let at = 0;
  for (const item of part) {
    at = whole.indexOf(item, at);
    if (at < 0) return false;
    at += 1;
  }
  return true;
}

/** Live CMS pages other than the home, from the backend's own sitemap (D32). */
async function livePages(page: Page): Promise<ApiPage[]> {
  const xml = await (await page.request.get('/sitemap-pages.xml')).text();
  const slugs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => new URL(match[1] ?? '/').pathname.slice(1))
    .filter((slug) => slug !== '' && !slug.includes('/'));
  const pages: ApiPage[] = [];
  for (const slug of slugs) pages.push(await get<ApiPage>(page, `/content/pages/${slug}`));
  if (pages.length === 0) throw new Error('The local sitemap lists no live CMS page.');
  return pages;
}

test.describe('home and CMS content (real stack)', () => {
  test('the home renders the API’s blocks in its order, or the fallback when none renders', async ({
    page,
  }) => {
    const home = await get<ApiPage>(page, '/content/home?device=DESKTOP');
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    const rendered = await renderedBlocks(page);
    if (rendered.length === 0) {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      test.skip(
        true,
        `The local CMS home has ${home.blocks.length} block(s) and none renders: the fallback home was asserted; the CMS-only checks are skipped.`,
      );
    }
    const order = home.blocks.map((block) => block.type);
    expect(inOrder(rendered, order), `${rendered.join(',')} within ${order.join(',')}`).toBe(true);
    expect(rendered).not.toContain('NEWSLETTER_SIGNUP');
    test.info().annotations.push({
      type: 'blocks',
      description: `${rendered.length} of ${order.length} API blocks rendered: ${rendered.join(', ')}`,
    });
    // At most one priority image; when a hero slider exists, it is its first slide's.
    const priority = page.locator('img[fetchpriority="high"]');
    expect(await priority.count()).toBeLessThanOrEqual(1);
    if (rendered.includes('HERO_SLIDER')) {
      await expect(page.locator('[data-hero-slide="0"] img[fetchpriority="high"]')).toHaveCount(1);
    }
  });

  test('live CMS pages render with their titles and canonicals; /pages/ 301s; unknown paths 404', async ({
    page,
    guard,
  }) => {
    const pages = await livePages(page);
    const policy = pages.find((entry) => entry.type === 'POLICY');
    const other = pages.find((entry) => entry.type !== 'POLICY');
    for (const entry of [other, policy]) {
      if (!entry) continue;
      const response = await page.goto(`/${entry.slug}`);
      expect(response?.status(), entry.slug).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(entry.title);
      if (!entry.seo.canonicalUrl) {
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          'href',
          `${SITE}/${entry.slug}`,
        );
      }
      await expect(page.locator('[data-cms-html] script, [data-cms-html] [class]')).toHaveCount(0);
      if (entry === policy) await expect(page.getByText(/^Last updated/)).toBeVisible();
    }
    const first = pages[0]?.slug ?? '';
    const moved = await page.request.get(`/pages/${first}`, { maxRedirects: 0 });
    expect(moved.status()).toBe(301);
    expect(new URL(moved.headers().location ?? '', SITE).pathname).toBe(`/${first}`);
    guard.allow(/status of 404/);
    expect((await page.goto('/no-such-page-e2e'))?.status()).toBe(404);
  });

  test('a renamed page’s old URL 301s to its current one (BC-19, backend d75b0f7)', async ({
    page,
  }) => {
    // The public API cannot list redirects, so candidates come from the environment or from the
    // last admin proof (`.artifacts/b9-08/page-redirects.txt`); the resolver decides (D32).
    const leftovers = path.join(process.cwd(), '.artifacts', 'b9-08', 'page-redirects.txt');
    const candidates = [
      ...(process.env.E2E_REAL_PAGE_REDIRECTS ?? '').split(','),
      ...(fs.existsSync(leftovers) ? fs.readFileSync(leftovers, 'utf8').split(/\r?\n/) : []),
    ]
      .map((candidate) => candidate.trim())
      .filter((candidate) => /^\/[a-z0-9-]+$/.test(candidate));
    let found: { from: string; to: string } | null = null;
    for (const from of candidates) {
      const answer = await get<{
        type: string;
        redirectTo: string | null;
        entity: { type: string } | null;
      }>(page, `/catalog/resolve?path=${encodeURIComponent(from)}`);
      if (answer.type === 'REDIRECT' && answer.entity?.type === 'PAGE' && answer.redirectTo) {
        found = { from, to: answer.redirectTo };
        break;
      }
    }
    if (!found) {
      test.skip(
        true,
        'No renamed CMS page is known locally (the public API cannot list redirects): rename a page in the admin, then set E2E_REAL_PAGE_REDIRECTS=/its-old-slug.',
      );
      return;
    }
    const moved = await page.request.get(found.from, { maxRedirects: 0 });
    expect(moved.status(), found.from).toBe(301);
    expect(new URL(moved.headers().location ?? '', SITE).pathname).toBe(found.to);
    const response = await page.goto(found.from);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(`${SITE}${found.to}`);
  });

  test('a made-to-order product links the cancellation page exactly when it is live', async ({
    page,
  }) => {
    const items = (
      await get<{ items: Array<{ slug: string; stockStatus: string }> }>(
        page,
        '/catalog/products?limit=100',
      )
    ).items;
    const made = items.find((item) => item.stockStatus === 'MADE_TO_ORDER');
    if (!made) throw new Error(`No live made-to-order product; checked ${items.length}.`);
    const live = (await page.request.get('/api/v1/content/pages/cancellation-policy')).ok();
    await page.goto(`/products/${made.slug}`);
    const terms = page.getByRole('link', { name: /Cancellation terms/ });
    if (live) {
      await expect(terms).toHaveAttribute('href', '/cancellation-policy');
    } else {
      await expect(terms).toHaveCount(0);
    }
  });

  test('the FAQ page shows the API’s questions under its groups; a search is not indexed', async ({
    page,
  }) => {
    const [faqs, groups] = await Promise.all([
      get<Array<{ question: string; visibility: string; faqCategoryId: string | null }>>(
        page,
        '/content/faqs',
      ),
      get<Array<{ id: string; name: string; isActive: boolean }>>(page, '/content/faq-categories'),
    ]);
    const shown = faqs.filter(
      (faq) => faq.visibility !== 'PRODUCT' && faq.visibility !== 'CATEGORY',
    );
    if (shown.length === 0) throw new Error('The local data has no general FAQ to show.');
    await page.goto('/faq');
    await expect(page.locator('main details')).toHaveCount(shown.length);
    for (const group of groups.filter((entry) => entry.isActive)) {
      if (!shown.some((faq) => faq.faqCategoryId === group.id)) continue;
      await expect(
        page.locator('main').getByRole('heading', { level: 2, name: group.name }),
      ).toBeVisible();
    }
    const word = shown[0]?.question.split(/\s+/).find((part) => part.length > 4) ?? 'order';
    await page.goto(`/faq?q=${encodeURIComponent(word)}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    expect(await page.locator('main details').count()).toBeGreaterThan(0);
  });

  test('a help article renders sanitised, without embeds; unknown ones 404', async ({
    page,
    guard,
  }) => {
    const help = await get<{ featured: Array<{ slug: string; title: string }> }>(
      page,
      '/content/help',
    );
    const article = help.featured[0];
    if (!article) throw new Error('The local help centre features no article.');
    expect((await page.goto('/help'))?.status()).toBe(200);
    expect((await page.goto(`/help/articles/${article.slug}`))?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(article.title);
    await expect(page.locator('article [data-cms-html]')).toBeVisible();
    await expect(page.locator('article iframe, article script, [onerror]')).toHaveCount(0);
    guard.allow(/status of 404/);
    expect((await page.goto('/help/articles/no-such-article-e2e'))?.status()).toBe(404);
  });

  test('the stores page lists the API’s showrooms in order; the footer links it', async ({
    page,
  }) => {
    const stores = await get<Array<{ name: string }>>(page, '/content/stores');
    await page.goto('/stores');
    if (stores.length === 0) {
      await expect(page.getByText('No showrooms are listed right now.')).toBeVisible();
      return;
    }
    await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveText(
      stores.map((store) => store.name),
    );
    if (stores.length > 3) {
      await expect(
        page.locator('footer').getByRole('link', { name: /^\+\d+ more showrooms?$/ }),
      ).toHaveAttribute('href', '/stores');
    }
  });

  test('a lead form the main menu offers has its page; unknown forms 404', async ({
    page,
    guard,
  }) => {
    const menu = await get<{
      items: Array<{ type: string; label: string; leadFormKey: string | null }>;
    }>(page, '/navigation/MAIN');
    const form = menu.items.find((item) => item.type === 'LEAD_FORM' && item.leadFormKey);
    if (!form?.leadFormKey) throw new Error('The local MAIN menu offers no lead form.');
    expect((await page.goto(`/enquiry/${form.leadFormKey}`))?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByLabel('Name')).toBeVisible();
    guard.allow(/status of 404/);
    expect((await page.goto('/enquiry/no-such-form-e2e'))?.status()).toBe(404);
  });

  test('axe is clean on the home, a CMS page, the FAQ, a help article and the stores page', async ({
    page,
  }) => {
    const [first] = await livePages(page);
    const help = await get<{ featured: Array<{ slug: string }> }>(page, '/content/help');
    const paths = ['/', `/${first?.slug ?? ''}`, '/faq', '/stores'];
    if (help.featured[0]) paths.push(`/help/articles/${help.featured[0].slug}`);
    for (const path of paths) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
  });

  test('@mobile the home fits the phone and keeps one h1', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });
});
