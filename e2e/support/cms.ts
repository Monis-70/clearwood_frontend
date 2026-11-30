import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

/** The fake API (scripts/e2e/stack.mjs) and the fake stack's test-only revalidate secret. */
export const FAKE_API = 'http://127.0.0.1:7998';
const REVALIDATE_SECRET = 'e2e-fake-stack-revalidate-secret-not-a-real-one';

/** axe at WCAG 2.2 AA, as the catalog and product specs run it. */
export async function axe(page: Page, include?: string): Promise<string[]> {
  const builder = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
  ]);
  if (include) builder.include(include);
  return (await builder.analyze()).violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
}

/** The hero's island primes its second slide as soon as the page has hydrated. */
export const heroHydrated = (page: Page) =>
  page.waitForFunction(
    () => (document.querySelector('[data-hero-slide="1"]') as HTMLElement | null)?.inert === true,
  );

/**
 * Switches the fake API's CMS scenario or fake clock (e2e/fake-api/cms.ts), then expires the
 * storefront's cached reads the way the backend does after an admin write (`/_cw/revalidate`).
 */
export async function setScenario(
  request: APIRequestContext,
  change: { home?: 'fallback' | 'cms'; clockOffsetMs?: number },
): Promise<void> {
  const answer = await request.post(`${FAKE_API}/__control`, { data: change });
  if (!answer.ok()) throw new Error(`fake API control failed: ${answer.status()}`);
  const revalidated = await request.post('/_cw/revalidate', {
    headers: { 'x-cw-revalidate-secret': REVALIDATE_SECRET },
    data: { tags: ['cms', 'catalog', 'nav', 'settings'] },
  });
  if (!revalidated.ok()) throw new Error(`revalidation failed: ${revalidated.status()}`);
}

/** Layout shifts on the page so far (the CLS sum of shifts without recent input). */
export const LAYOUT_SHIFT_SCRIPT = () => {
  const holder = window as typeof window & { __cls?: number };
  holder.__cls = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[]) {
      if (!entry.hadRecentInput) holder.__cls = (holder.__cls ?? 0) + entry.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
};
