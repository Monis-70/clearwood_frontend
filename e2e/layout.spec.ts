import { layoutAudit } from '../ux/layout';

import { expect, test } from './support/guard';

/**
 * 14C B4: the grid, measured in the page (ux/layout.ts, the same checks `npm run ux:check` runs
 * on the width matrix), so it stays true. Outcome 2: on every page type the sections share one
 * edge, the header's.
 */
const PAGES: Array<[string, string]> = [
  ['the fallback home', '/'],
  ['a listing', '/fixture-seating'],
  ['a product', '/products/fixture-card-6'],
  ['search results', '/search?q=fixture'],
  ['a help article', '/help/articles/fixture-how-to-order'],
  ['a content page', '/fixture-story'],
  ['the questions', '/faq'],
  ['the showrooms', '/stores'],
];

/** The header's content edge: where its first container's padding ends. */
const headerEdge = () => {
  const bar = document.querySelector('header [class*="px-(--cw-gutter)"]');
  if (!bar) return null;
  return Math.round(
    bar.getBoundingClientRect().left + parseFloat(getComputedStyle(bar).paddingLeft),
  );
};

test.describe('one grid (14C B4, outcome 2)', () => {
  for (const [name, path] of PAGES) {
    test(`${name}: every section starts on the header’s edge`, async ({ page }) => {
      await page.goto(path);
      const [layout, edge] = await Promise.all([
        page.evaluate(layoutAudit),
        page.evaluate(headerEdge),
      ]);
      expect(edge).not.toBeNull();
      expect(layout?.lefts, JSON.stringify(layout?.edges)).toEqual([edge]);
      expect(layout?.actions).toEqual([]);
    });
  }
});

test.describe('card rows without dead space (14C B4, outcome 6)', () => {
  for (const path of ['/fixture-seating', '/products', '/search?q=fixture']) {
    for (const tag of ['', ' @mobile']) {
      test(`${path}: no more than the row gap between card rows${tag}`, async ({ page }) => {
        await page.goto(path);
        const layout = await page.evaluate(layoutAudit);
        expect(layout?.dead).toEqual([]);
      });
    }
  }
});

test.describe('related categories as a designed set (14C B4, outcome 1)', () => {
  for (const tag of ['', ' @mobile']) {
    test(`a listing’s related categories are cards that fill their rows${tag}`, async ({
      page,
    }) => {
      await page.goto('/fixture-seating');
      const related = page.getByRole('navigation', { name: 'Related categories' });
      await expect(related.getByRole('heading', { level: 2 })).toBeVisible();
      await expect(related.locator('[data-set="related-categories"] > li').first()).toBeVisible();
      const holes = ((await page.evaluate(layoutAudit))?.holes ?? []).filter(
        (hole) => hole.set === 'related-categories',
      );
      expect(holes).toEqual([]);
    });
  }
});
