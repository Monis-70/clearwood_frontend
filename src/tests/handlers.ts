import { http, HttpResponse } from 'msw';

import type { CategoryNode, NavigationMenuDto } from '@shared/types/catalog';
import type { ProductCardDto } from '@shared/types/storefront';

/** The tests' fake loopback API (vitest.config.mts `env`). */
export const TEST_API = 'http://127.0.0.1:7999/api/v1';

export const envelope = <T>(data: T, meta: unknown = null, init?: ResponseInit) =>
  HttpResponse.json({ success: true, data, meta }, init);

export const errorEnvelope = (status: number, code: string, details: unknown = null) =>
  HttpResponse.json(
    { success: false, error: { code, message: `${code} (test)`, details, traceId: 'trace-test' } },
    { status },
  );

/** Handlers typed from the vendored DTOs, so a fixture that drifts from the contract fails tsc. */
export const handlers = {
  settings: (data: Record<string, unknown>) =>
    http.get(`${TEST_API}/settings/public`, () => envelope(data)),
  navigation: (menu: NavigationMenuDto) =>
    http.get(`${TEST_API}/navigation/${menu.key}`, () => envelope(menu)),
  missingNavigation: (key: string) =>
    http.get(`${TEST_API}/navigation/${key}`, () => errorEnvelope(404, 'NOT_FOUND')),
  tree: (nodes: CategoryNode[]) =>
    http.get(`${TEST_API}/catalog/categories/tree`, () => envelope(nodes)),
  newArrivals: (items: ProductCardDto[]) =>
    http.get(`${TEST_API}/catalog/new-arrivals`, () => envelope(items)),
};
