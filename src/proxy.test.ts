import { http, HttpResponse } from 'msw';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResolveResultDto } from '@shared/types/storefront';

import { clearPathCache } from '@/lib/catalog/path-cache';
import { TEST_API } from '@/tests/handlers';
import { server } from '@/tests/msw';

import { proxy } from './proxy';

const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/140.0';
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Mobile Safari/537.36';

const run = (path: string, userAgent = DESKTOP_UA) =>
  proxy(new NextRequest(`http://localhost:3001${path}`, { headers: { 'user-agent': userAgent } }));

const rewrittenTo = (response: Response) => {
  const target = response.headers.get('x-middleware-rewrite');
  return target ? new URL(target).pathname : null;
};

const answer = (overrides: Partial<ResolveResultDto>): ResolveResultDto => ({
  type: 'NOT_FOUND',
  path: '/',
  entity: null,
  redirectTo: null,
  statusCode: 404,
  ...overrides,
});

const entity = (slug: string, type: 'CATEGORY' | 'PRODUCT') => ({
  id: slug,
  slug,
  name: slug,
  type,
});

/** The backend resolver, answering by the LAST segment like the real one. */
const RESOLVER: Record<string, ResolveResultDto> = {
  sofas: answer({ type: 'CATEGORY', entity: entity('sofas', 'CATEGORY') }),
  'fabric-sofas': answer({ type: 'CATEGORY', entity: entity('fabric-sofas', 'CATEGORY') }),
  'teak-bed': answer({ type: 'PRODUCT', entity: entity('teak-bed', 'PRODUCT') }),
  'old-sofas': answer({ type: 'CATEGORY', redirectTo: '/sofas', statusCode: 301 }),
  evil: answer({ type: 'CATEGORY', redirectTo: '//evil.example/x', statusCode: 301 }),
  'old-bed': answer({
    type: 'REDIRECT',
    entity: entity('teak-bed', 'PRODUCT'),
    redirectTo: '/products/teak-bed',
    statusCode: 301,
  }),
};

let resolverCalls = 0;
let pageCalls = 0;
const notFoundEnvelope = () =>
  HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 });
beforeEach(() => {
  clearPathCache();
  resolverCalls = 0;
  pageCalls = 0;
  server.use(
    http.get(`${TEST_API}/catalog/resolve`, ({ request }) => {
      resolverCalls += 1;
      const path = new URL(request.url).searchParams.get('path') ?? '';
      const last = path.split('/').filter(Boolean).pop() ?? '';
      if (last === 'broken') return new HttpResponse(null, { status: 503 });
      return HttpResponse.json({ success: true, data: RESOLVER[last] ?? answer({ path }) });
    }),
    http.get(`${TEST_API}/catalog/collections/:slug`, ({ params }) =>
      params.slug === 'festive'
        ? HttpResponse.json({ success: true, data: { collection: {}, products: {} } })
        : HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 }),
    ),
    // Prompt 07: one live CMS page, one help category and article, and the surfaces that offer
    // enquiry forms (a MAIN lead-form item, a SERVICE category and a CTA block on the home).
    http.get(`${TEST_API}/content/pages/:slug`, ({ params }) => {
      pageCalls += 1;
      return params.slug === 'about-us'
        ? HttpResponse.json({ success: true, data: { id: 'p1', slug: 'about-us', blocks: [] } })
        : notFoundEnvelope();
    }),
    http.get(`${TEST_API}/content/help/articles/:slug`, ({ params }) =>
      params.slug === 'how-to-order'
        ? HttpResponse.json({ success: true, data: { id: 'a1', slug: 'how-to-order' } })
        : notFoundEnvelope(),
    ),
    http.get(`${TEST_API}/content/help/:categorySlug`, ({ params }) =>
      params.categorySlug === 'ordering'
        ? HttpResponse.json({ success: true, data: { id: 'h1', slug: 'ordering' } })
        : notFoundEnvelope(),
    ),
    http.get(`${TEST_API}/navigation/:key`, ({ params }) =>
      params.key === 'MAIN'
        ? HttpResponse.json({
            success: true,
            data: {
              key: 'MAIN',
              name: 'Main',
              items: [
                {
                  type: 'LEAD_FORM',
                  label: 'Bulk orders',
                  leadFormKey: 'bulk-order',
                  children: [],
                },
              ],
            },
          })
        : notFoundEnvelope(),
    ),
    http.get(`${TEST_API}/catalog/categories/tree`, () =>
      HttpResponse.json({
        success: true,
        data: [
          {
            name: 'Contract work',
            leadFormKey: 'contract-work',
            isActive: true,
            children: [],
          },
          { name: 'Retired service', leadFormKey: 'old-service', isActive: false, children: [] },
        ],
      }),
    ),
    http.get(`${TEST_API}/content/home`, () =>
      HttpResponse.json({
        success: true,
        data: {
          blocks: [
            {
              id: 'cta',
              type: 'LEAD_FORM_CTA',
              config: { leadFormKey: 'home-interiors', headline: 'Furnishing a home?' },
              data: {},
            },
          ],
        },
      }),
    ),
  );
});

describe('proxy', () => {
  it('rewrites pages to the device segment from the user agent', async () => {
    expect(rewrittenTo(await run('/'))).toBe('/desktop');
    expect(rewrittenTo(await run('/', MOBILE_UA))).toBe('/mobile');
    expect(rewrittenTo(await run('/products/teak-bed?variant=2', MOBILE_UA))).toBe(
      '/mobile/products/teak-bed',
    );
  });

  it('serves a live category from the internal landing route, keeping the query', async () => {
    const response = await run('/sofas?sort=NEWEST');
    expect(rewrittenTo(response)).toBe('/desktop/c/sofas');
    expect(new URL(response.headers.get('x-middleware-rewrite') ?? '').search).toBe('?sort=NEWEST');
    expect(rewrittenTo(await run('/sofas', MOBILE_UA))).toBe('/mobile/c/sofas');
  });

  it('307s the no-JavaScript rupee fields to paise, keeping an expanded facet group', async () => {
    for (const [query, location] of [
      ['?priceMinRupees=20000&priceMaxRupees=', '/products?priceMin=2000000'],
      ['?priceMinRupees=&priceMaxRupees=&more=COLOUR', '/products?more=COLOUR'],
      [
        '?inStockOnly=true&priceMinRupees=5&more=COLOUR',
        '/products?inStockOnly=true&priceMin=500&more=COLOUR',
      ],
      ['?priceMinRupees=&more=../x', '/products'],
    ]) {
      const response = await run(`/products${query}`);
      expect(response.status, query).toBe(307);
      expect(response.headers.get('location'), query).toBe(`http://localhost:3001${location}`);
    }
  });

  it('301s nested paths, product slugs at the root and renamed slugs, keeping filters', async () => {
    for (const [path, location] of [
      ['/sofas/fabric-sofas', 'http://localhost:3001/fabric-sofas'],
      ['/teak-bed', 'http://localhost:3001/products/teak-bed'],
      ['/old-sofas?inStockOnly=true', 'http://localhost:3001/sofas?inStockOnly=true'],
    ]) {
      const response = await run(path ?? '');
      expect(response.status, path).toBe(301);
      expect(response.headers.get('location')).toBe(location);
    }
  });

  it('leaves unknown paths and unsafe redirect targets unmatched: the server-rendered 404', async () => {
    expect(rewrittenTo(await run('/no-such-thing'))).toBe('/desktop/no-such-thing');
    expect(rewrittenTo(await run('/a/b/no-such-thing'))).toBe('/desktop/a/b/no-such-thing');
    const unsafe = await run('/evil');
    expect(unsafe.status).not.toBe(301);
    expect(rewrittenTo(unsafe)).toBe('/desktop/evil');
  });

  it('asks the resolver once per path per minute, and tries the landing when it is down', async () => {
    await run('/sofas');
    await run('/sofas?page=2');
    expect(resolverCalls).toBe(1);
    expect(rewrittenTo(await run('/broken'))).toBe('/desktop/c/broken');
    expect(rewrittenTo(await run('/x/broken'))).toBe('/desktop/x/broken');
  });

  it('never resolves reserved first segments, and 404s an unknown collection', async () => {
    expect(rewrittenTo(await run('/products'))).toBe('/desktop/products');
    expect(rewrittenTo(await run('/collections'))).toBe('/desktop/collections');
    expect(rewrittenTo(await run('/collections/festive'))).toBe('/desktop/collections/festive');
    expect(rewrittenTo(await run('/collections/gone'))).toBe('/desktop/collections/gone/-');
    expect(resolverCalls).toBe(0);
  });

  it('decides product pages before rendering: live, renamed (301), unknown (404), API down', async () => {
    expect(rewrittenTo(await run('/products/teak-bed', MOBILE_UA))).toBe(
      '/mobile/products/teak-bed',
    );
    const renamed = await run('/products/old-bed?variant=v2');
    expect(renamed.status).toBe(301);
    expect(renamed.headers.get('location')).toBe(
      'http://localhost:3001/products/teak-bed?variant=v2',
    );
    expect(rewrittenTo(await run('/products/no-such-bed'))).toBe('/desktop/products/no-such-bed/-');
    // A category slug or a category redirect under /products is not a product page.
    expect(rewrittenTo(await run('/products/sofas'))).toBe('/desktop/products/sofas/-');
    expect(rewrittenTo(await run('/products/old-sofas'))).toBe('/desktop/products/old-sofas/-');
    expect(rewrittenTo(await run('/products/broken'))).toBe('/desktop/products/broken');
    expect(rewrittenTo(await run('/products/teak-bed/extra'))).toBe(
      '/desktop/products/teak-bed/extra',
    );
  });

  it('301s /c/{slug} to the canonical category path (last segment)', async () => {
    for (const [path, location] of [
      ['/c/sofas', 'http://localhost:3001/sofas'],
      ['/c/furniture/sofas', 'http://localhost:3001/sofas'],
      ['/c/caf%C3%A9-tables', 'http://localhost:3001/caf%C3%A9-tables'],
      ['/c', 'http://localhost:3001/'],
      ['/c/%E0%A4%A', 'http://localhost:3001/'],
    ]) {
      const response = await run(path ?? '');
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(location);
    }
  });

  it('passes API-owned and file paths through untouched', async () => {
    for (const path of [
      '/health',
      '/ready',
      '/robots.txt',
      '/sitemap.xml',
      '/sitemap-products.xml',
      '/favicon.ico',
      '/icon.png',
    ]) {
      const response = await run(path);
      expect(rewrittenTo(response)).toBeNull();
      expect(response.headers.get('x-middleware-next')).toBe('1');
    }
  });

  it('serves diagnostics only with preview tools, but always serves /_cw/revalidate', async () => {
    expect((await run('/_cw/status')).headers.get('x-middleware-next')).toBe('1');
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLEARWOOD_PREVIEW_TOOLS', '');
    expect(rewrittenTo(await run('/_cw/status'))).toBe('/desktop/_cw/status');
    expect((await run('/_cw/revalidate')).headers.get('x-middleware-next')).toBe('1');
    // Prompt 09: the cart's and wishlist's no-JavaScript forms post here in production too.
    expect((await run('/_cw/cart/quantity')).headers.get('x-middleware-next')).toBe('1');
    expect((await run('/_cw/wishlist/unshare')).headers.get('x-middleware-next')).toBe('1');
    // Prompt 10: so do the sign-in and account forms.
    expect((await run('/_cw/auth/login')).headers.get('x-middleware-next')).toBe('1');
    expect((await run('/_cw/account/address-create')).headers.get('x-middleware-next')).toBe('1');
    expect(rewrittenTo(await run('/_cw/cart'))).toBe('/desktop/_cw/cart');
    vi.stubEnv('CLEARWOOD_PREVIEW_TOOLS', '1');
    expect((await run('/_cw/status')).headers.get('x-middleware-next')).toBe('1');
  });

  it('the code sign-in exists only while /version reports an OTP driver that is not log', async () => {
    for (const [otp, page] of [
      ['log', '/desktop/-/account/otp'],
      ['sms', '/desktop/account/otp'],
    ] as const) {
      clearPathCache();
      server.use(
        http.get(`${TEST_API}/version`, () =>
          HttpResponse.json({ success: true, data: { drivers: { mail: 'log', otp } } }),
        ),
      );
      expect(rewrittenTo(await run('/account/otp'))).toBe(page);
    }
  });
  it('the account without any customer cookie is a 307 to the login; sign-in pages stay open', async () => {
    const guest = await run('/account/orders?status=DELIVERED');
    expect(guest.status).toBe(307);
    expect(guest.headers.get('cache-control')).toBe('private, no-store');
    expect(new URL(guest.headers.get('location') ?? '').pathname).toBe('/account/login');
    expect(new URL(guest.headers.get('location') ?? '').searchParams.get('next')).toBe(
      '/account/orders?status=DELIVERED',
    );
    expect(rewrittenTo(await run('/account/login?next=%2Fcart'))).toBe('/desktop/account/login');
    for (const name of ['cw_cus_at', 'cw_cus_rt']) {
      const signedIn = await proxy(
        new NextRequest('http://localhost:3001/account', {
          headers: { 'user-agent': DESKTOP_UA, cookie: `${name}=value` },
        }),
      );
      expect(rewrittenTo(signedIn)).toBe('/desktop/account');
    }
  });

  it('an account address naming an id or order number the API never accepts is a real 404', async () => {
    const signedIn = (path: string) =>
      proxy(
        new NextRequest(`http://localhost:3001${path}`, {
          headers: { 'user-agent': DESKTOP_UA, cookie: 'cw_cus_at=value' },
        }),
      );
    // Unmatched, so `global-not-found` answers 404 on the server, signed in or not (12A, D65).
    for (const path of [
      '/account/addresses/bad!id',
      '/account/orders/ab',
      '/account/orders/%E0%A4',
      '/account/orders/ab/cancel',
    ]) {
      expect(rewrittenTo(await signedIn(path)), path).toBe(`/desktop/-${path}`);
      expect(rewrittenTo(await run(path)), path).toBe(`/desktop/-${path}`);
    }
    // Well-formed ones are the page's question (the API knows the customer's own records).
    expect(rewrittenTo(await signedIn('/account/addresses/addr_1'))).toBe(
      '/desktop/account/addresses/addr_1',
    );
    expect(rewrittenTo(await signedIn('/account/addresses/new'))).toBe(
      '/desktop/account/addresses/new',
    );
    for (const path of [
      '/account/orders/CW%2F2026-27%2F000123',
      '/account/orders/cw/2026-27/000123',
      // BC-9: an order's cancel page.
      '/account/orders/CW%2F2026-27%2F000123/cancel',
    ]) {
      expect(rewrittenTo(await signedIn(path)), path).toBe(`/desktop${path}`);
    }
  });

  it('checkout without a cart or customer cookie is a 307 to the cart; with one it renders', async () => {
    const visitor = await run('/checkout/sess_1/placed?order=CW%2F2026-27%2F000001');
    expect(visitor.status).toBe(307);
    expect(visitor.headers.get('cache-control')).toBe('private, no-store');
    expect(new URL(visitor.headers.get('location') ?? '').pathname).toBe('/cart');
    for (const name of ['cw_cart', 'cw_cus_at', 'cw_cus_rt']) {
      const shopper = await proxy(
        new NextRequest('http://localhost:3001/checkout', {
          headers: { 'user-agent': DESKTOP_UA, cookie: `${name}=value` },
        }),
      );
      expect(rewrittenTo(shopper)).toBe('/desktop/checkout');
    }
    expect(rewrittenTo(await run('/track-order'))).toBe('/desktop/track-order');
  });

  it('renders a live CMS page from the internal route; categories win; others stay 404s', async () => {
    expect(rewrittenTo(await run('/about-us', MOBILE_UA))).toBe('/mobile/pages/about-us');
    expect(rewrittenTo(await run('/no-such-page'))).toBe('/desktop/no-such-page');
    // A category answer never asks the page API; a nested path is never a page.
    pageCalls = 0;
    expect(rewrittenTo(await run('/sofas'))).toBe('/desktop/c/sofas');
    expect(rewrittenTo(await run('/x/about-us'))).toBe('/desktop/x/about-us');
    expect(pageCalls).toBe(0);
    // Remembered for a minute, like every answer the proxy caches.
    clearPathCache();
    await run('/about-us');
    await run('/about-us');
    expect(pageCalls).toBe(1);
  });

  it('301s the internal page route to the canonical path', async () => {
    const response = await run('/pages/about-us?x=1');
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('http://localhost:3001/about-us?x=1');
  });

  it('404s unknown help categories and articles before rendering', async () => {
    expect(rewrittenTo(await run('/help'))).toBe('/desktop/help');
    expect(rewrittenTo(await run('/help/ordering'))).toBe('/desktop/help/ordering');
    expect(rewrittenTo(await run('/help/articles/how-to-order'))).toBe(
      '/desktop/help/articles/how-to-order',
    );
    expect(rewrittenTo(await run('/help/nothing'))).toBe('/desktop/-/help/nothing');
    expect(rewrittenTo(await run('/help/articles/nothing'))).toBe(
      '/desktop/-/help/articles/nothing',
    );
    expect(rewrittenTo(await run('/help/articles'))).toBe('/desktop/-/help/articles');
  });

  it('serves /enquiry/{formKey} only for a form a live surface offers', async () => {
    for (const key of ['bulk-order', 'contract-work', 'home-interiors']) {
      expect(rewrittenTo(await run(`/enquiry/${key}`)), key).toBe(`/desktop/enquiry/${key}`);
    }
    for (const key of ['old-service', 'anything']) {
      expect(rewrittenTo(await run(`/enquiry/${key}`)), key).toBe(`/desktop/-/enquiry/${key}`);
    }
  });
});
