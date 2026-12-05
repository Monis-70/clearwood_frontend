import { randomUUID } from 'node:crypto';

import { test as base, expect, type Page } from '@playwright/test';

import { FAKE_API } from './cms';

/** RULES §8: every page is checked at these widths. */
export const WIDTHS = [320, 375, 390, 412, 480, 768, 820, 1024, 1280, 1366, 1440, 1920] as const;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);
const NETWORK_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:']);

export interface Guard {
  /**
   * Tolerate a console message the test provokes on purpose (for example a 404's resource log),
   * optionally only when it comes from a URL matching rom.
   */
  allow(pattern: RegExp, from?: RegExp): void;
  /** Tolerate a request to another host the test provokes on purpose (a video facade's frame). */
  allowRequest(pattern: RegExp): void;
}

/**
 * Prompt 12A (A2): the fake API's calls made by THIS test's page, through the storefront's `/api`
 * rewrite (each test tags its page's requests with its own scope). Server-side reads carry no
 * scope: count those before and after instead.
 */
export interface FakeCalls {
  /** How many times this test's page called `method path`, with every given query value. */
  count(method: string, path: string, query?: Record<string, string>): Promise<number>;
}

/**
 * Shared by the fake and the real configs. Every test fails on any console error or warning
 * (React hydration warnings are console errors), any uncaught page error, and any request to a
 * host other than this machine.
 */
export const test = base.extend<{ guard: Guard; calls: FakeCalls }>({
  guard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      const allowed: Array<{ pattern: RegExp; from?: RegExp }> = [];
      const allowedRequests: RegExp[] = [];
      page.on('console', (message) => {
        if (message.type() !== 'error' && message.type() !== 'warning') return;
        const text = message.text();
        const url = message.location().url;
        if (
          !allowed.some((rule) => rule.pattern.test(text) && (!rule.from || rule.from.test(url)))
        ) {
          problems.push(`console.${message.type()}: ${text}`);
        }
      });
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (
          NETWORK_PROTOCOLS.has(url.protocol) &&
          !LOCAL_HOSTS.has(url.hostname) &&
          !allowedRequests.some((pattern) => pattern.test(request.url()))
        ) {
          problems.push(`external request: ${request.url()}`);
        }
      });
      await use({
        allow: (pattern, from) => allowed.push({ pattern, from }),
        allowRequest: (pattern) => allowedRequests.push(pattern),
      });
      expect(problems, 'console errors/warnings, page errors or external requests').toEqual([]);
    },
    { auto: true },
  ],
  calls: [
    async ({ page, request }, use, testInfo) => {
      const scope = `${testInfo.testId}-${testInfo.repeatEachIndex}-${testInfo.retry}-${randomUUID().slice(0, 8)}`;
      await page.setExtraHTTPHeaders({ 'x-cw-test': scope });
      await use({
        count: async (method, path, query = {}) => {
          const response = await request.get(`${FAKE_API}/__calls`, { params: { scope } });
          const { calls } = (await response.json()) as { calls: string[] };
          return calls.filter((call) => {
            const [verb, target = ''] = call.split(' ');
            const url = new URL(target, FAKE_API);
            return (
              verb === method &&
              url.pathname === path &&
              Object.entries(query).every(([key, value]) => url.searchParams.get(key) === value)
            );
          }).length;
        },
      });
      await request.delete(`${FAKE_API}/__calls`, { params: { scope } });
    },
    { scope: 'test' },
  ],
});

export { expect };

/** Fails when the document is wider than the viewport at any of the 12 target widths. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const offenders: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 0) offenders.push(`${width}px overflows by ${overflow}px`);
  }
  expect(offenders, 'horizontal overflow').toEqual([]);
}
