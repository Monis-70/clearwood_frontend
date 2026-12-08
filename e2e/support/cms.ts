import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

/** The fake API (scripts/e2e/stack.mjs); the run's revalidation secret comes from playwright.config.ts. */
export const FAKE_API = 'http://127.0.0.1:7998';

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
  change: {
    home?: 'fallback' | 'cms';
    clockOffsetMs?: number;
    otp?: 'sms' | 'log';
    settings?: Record<string, unknown> | null;
    /** 14C B4: every CMS set at this many items (e2e/fake-api/cms.ts `sized`); null as authored. */
    sets?: number | null;
    /** 14A Q6: API paths matching `match` fail so (e2e/fake-api/server.ts `failAs`); null heals. */
    fail?: {
      match: string;
      status: number | 'down';
      body?: 'envelope' | 'html' | 'empty';
    } | null;
  },
): Promise<void> {
  const answer = await request.post(`${FAKE_API}/__control`, { data: change });
  if (!answer.ok()) throw new Error(`fake API control failed: ${answer.status()}`);
  const secret = process.env.E2E_REVALIDATE_SECRET;
  if (!secret) throw new Error('E2E_REVALIDATE_SECRET is not set (playwright.config.ts sets it)');
  const revalidated = await request.post('/_cw/revalidate', {
    headers: { 'x-cw-revalidate-secret': secret },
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
