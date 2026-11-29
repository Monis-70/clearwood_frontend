import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { endpoint } from '../../src/lib/api/endpoint';

import { checkCoverage, type Inventory } from './check';

const pinned = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'contracts', 'route-inventory.json'), 'utf8'),
) as Inventory;

const inventory: Inventory = {
  duplicates: [],
  routes: [
    {
      method: 'GET',
      path: '/api/v1/catalog/products',
      auth: 'optional-customer',
      csrf: false,
      idempotency: false,
      rateLimit: null,
    },
    {
      method: 'POST',
      path: '/api/v1/cart/items',
      auth: 'optional-customer',
      csrf: true,
      idempotency: true,
      rateLimit: 'cart-write',
    },
    {
      method: 'POST',
      path: '/api/v1/webhooks/razorpay',
      auth: 'public',
      csrf: false,
      idempotency: false,
      rateLimit: null,
    },
  ],
};

describe('checkCoverage', () => {
  it('accepts entries that mirror the backend guard', () => {
    const result = checkCoverage(inventory, [
      { name: 'catalog.products', def: endpoint('GET', '/catalog/products', { auth: 'opt' }) },
      {
        name: 'cart.addItem',
        def: endpoint('POST', '/cart/items', {
          auth: 'opt',
          csrf: true,
          idempotent: true,
          rateLimit: 'cart-write',
        }),
      },
    ]);
    expect(result.failures).toEqual([]);
    expect(result.unused).toEqual(['POST /api/v1/webhooks/razorpay']);
  });

  it('fails on a deliberately bad entry: unknown route, wrong flags, forbidden route', () => {
    const result = checkCoverage(inventory, [
      { name: 'bad.missing', def: endpoint('GET', '/catalog/reviews', { auth: 'pub' }) },
      { name: 'bad.method', def: endpoint('PUT', '/catalog/products', { auth: 'opt' }) },
      {
        name: 'bad.flags',
        def: endpoint('POST', '/cart/items', { auth: 'pub', idempotent: false }),
      },
      { name: 'bad.webhook', def: endpoint('POST', '/webhooks/razorpay', { auth: 'pub' }) },
      { name: 'bad.admin', def: endpoint('GET', '/admin/users', { auth: 'pub' }) },
      {
        name: 'bad.returns',
        def: endpoint('GET', '/me/orders/{orderNumber}/returns', { auth: 'cus' }),
      },
    ]);
    const text = result.failures.join('\n');
    expect(text).toContain('bad.missing: GET /api/v1/catalog/reviews is not in the pinned route inventory');
    expect(text).toContain('bad.method: method mismatch');
    expect(text).toContain('bad.flags: registry auth "pub" but the backend guard is "optional-customer"');
    expect(text).toContain('bad.flags: CSRF not declared but the backend requires it');
    expect(text).toContain('bad.flags: Idempotency-Key not declared');
    expect(text).toContain('bad.flags: rate limit "none" but the backend uses "cart-write"');
    expect(text).toContain('bad.webhook: POST /api/v1/webhooks/razorpay is forbidden (provider webhook)');
    expect(text).toContain('bad.admin: GET /api/v1/admin/users is forbidden (admin API)');
    expect(text).toContain('bad.returns: GET /api/v1/me/orders/{orderNumber}/returns is forbidden');
  });

  it('classifies the admin-only resolved category attributes route as not-for-storefront', () => {
    const resolved = '/api/v1/admin/catalog/categories/{id}/attributes/resolved';
    expect(pinned.routes.some((route) => route.path.startsWith('/api/v1/admin/'))).toBe(false);
    expect(pinned.routes.some((route) => route.path.endsWith('/attributes/resolved'))).toBe(false);

    const result = checkCoverage(pinned, [
      {
        name: 'catalog.resolvedAttributes',
        def: endpoint('GET', '/admin/catalog/categories/{id}/attributes/resolved', { auth: 'pub' }),
      },
    ]);
    expect(result.failures).toEqual([
      `catalog.resolvedAttributes: GET ${resolved} is forbidden (admin API)`,
    ]);
  });

  it('refuses to cache mutations or customer-only responses', () => {
    const cached = { ttl: 60, tags: ['x'] };
    const result = checkCoverage(inventory, [
      {
        name: 'bad.cachedPost',
        def: endpoint('POST', '/cart/items', {
          auth: 'opt',
          csrf: true,
          idempotent: true,
          rateLimit: 'cart-write',
          cache: cached,
        }),
      },
    ]);
    expect(result.failures).toEqual(['bad.cachedPost: only GET responses may be cached']);
  });
});
