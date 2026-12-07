import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { crc32, deflateSync } from 'node:zlib';

import {
  FAQ_GROUPS,
  cmsHome,
  cmsPage,
  control,
  generalFaqs,
  helpArticle,
  helpCategory,
  helpOverview,
  resolvePage,
  scenario,
  stores,
} from './cms';
import {
  BROKEN_SLUG,
  announcement,
  cards,
  collections,
  landing,
  listingFor,
  menus,
  resolve,
  settings,
  tree,
  version,
} from './fixtures';
import {
  productDetail,
  productFaqs,
  productGallery,
  productPrice,
  RENAMED_PRODUCT,
  serviceability,
} from './pdp';
import { handleAccount, isAccountPath } from './account';
import { CART_PROMO, handleCart, isCartPath } from './cart';
import { handleCheckout, isCheckoutPath } from './checkout';
import {
  FAILING_SUGGEST,
  SLOW_SUGGEST,
  SLOW_SUGGEST_MS,
  queryFilter,
  searchFor,
  suggestFor,
} from './search';

/**
 * A small, contract-faithful stand-in for the ClearWood API: the same envelopes
 * (`{success, data, meta}` / `{success: false, error}`), paths and status codes, fixture data.
 * Loopback only. Unknown routes answer the API's 404 envelope, so a page that calls something
 * the fake does not know fails loudly instead of rendering a hole.
 */
const PORT = Number(process.env.FAKE_API_PORT ?? 7998);
const API = '/api/v1';

type Answer = { status: number; data: unknown; error?: string; code?: string; details?: unknown };
type Route = (url: URL) => Answer | null;

const ok = (data: unknown) => ({ status: 200, data });
const routes: Record<string, Route> = {
  '/health': () => ok({ status: 'ok' }),
  '/ready': () => ok({ status: 'ready', dependencies: {} }),
  // 12B-1 (A-001): the `otp-off` project switches the OTP driver to `log` (`POST /__control`).
  [`${API}/version`]: () => ok({ ...version, drivers: { ...version.drivers, otp: scenario.otp } }),
  [`${API}/settings/public`]: () => ok({ ...settings, ...scenario.settings }),
  [`${API}/catalog/categories/tree`]: () => ok(tree),
  [`${API}/content/announcement`]: () => ok(announcement),
  [`${API}/content/home`]: () => ok(cmsHome()),
  [`${API}/content/stores`]: () => ok(stores()),
  // Prompt 09: the cart page's promotion (BC-3 has landed); no other placement has a banner.
  [`${API}/content/banners`]: (url) =>
    ok(url.searchParams.get('placement') === 'CART_PROMO' ? CART_PROMO : []),
  [`${API}/content/faq-categories`]: () => ok(FAQ_GROUPS),
  [`${API}/content/help`]: () => ok(helpOverview),
  [`${API}/catalog/new-arrivals`]: () => ok(cards),
  [`${API}/catalog/best-sellers`]: () => ok([...cards].reverse()),
  [`${API}/catalog/resolve`]: (url) => ok(resolveWithProducts(url.searchParams.get('path') ?? '/')),
  // The product page asks for one product's FAQs; the FAQ page for all of them (Prompt 07).
  [`${API}/content/faqs`]: (url) =>
    ok(url.searchParams.has('productSlug') ? productFaqs(url) : generalFaqs(url)),
  [`${API}/catalog/products`]: (url) =>
    url.searchParams.get('categorySlug') === BROKEN_SLUG
      ? { status: 500, data: null, error: 'Fixture listing failure (raw backend text)' }
      : ok(listingFor(url, queryFilter(url))),
  // Prompt 08: one product listing for both, as the backend's `listProducts`.
  [`${API}/search`]: (url) =>
    searchFor(url, (request) => listingFor(request, queryFilter(request))),
  [`${API}/catalog/collections`]: () => ok(collections),
};

/** The resolver, plus a renamed product slug (Prompt 06): its old slug 301s to the product. */
function resolveWithProducts(path: string) {
  const page = resolvePage(path);
  if (page) return page;
  const last = path.split('/').filter(Boolean).pop() ?? '';
  if (last !== RENAMED_PRODUCT.from) return resolve(path);
  const target = productDetail(RENAMED_PRODUCT.to);
  return {
    type: 'REDIRECT',
    path,
    entity: target
      ? { id: target.id, slug: target.slug, name: target.name, type: 'PRODUCT' }
      : null,
    redirectTo: `/products/${RENAMED_PRODUCT.to}`,
    statusCode: 301,
  };
}

/** Routes with a slug in the path (Prompt 05; the product page's from Prompt 06). */
function dynamicRoute(url: URL): { status: number; data: unknown; error?: string } | null {
  const { pathname } = url;
  const product =
    /^\/api\/v1\/catalog\/products\/([^/]+)(?:\/(gallery|price|options|related))?$/.exec(pathname);
  if (product) {
    const slug = decodeURIComponent(product[1] ?? '');
    const detail = productDetail(slug);
    if (!detail) return null;
    switch (product[2]) {
      case 'gallery':
        return ok(productGallery(slug));
      case 'options':
        return ok(detail.options);
      case 'related':
        return ok(detail.related);
      case 'price': {
        const price = productPrice(slug, url);
        if (price === 'fail')
          return { status: 500, data: null, error: 'Fixture price failure (raw backend text)' };
        return price ? ok(price) : null;
      }
      default:
        return ok(detail);
    }
  }
  const pincode = /^\/api\/v1\/shipping\/serviceability\/([^/]+)$/.exec(pathname)?.[1];
  if (pincode) return ok(serviceability(pincode));
  // Prompt 07: CMS pages and the help centre.
  const pageSlug = /^\/api\/v1\/content\/pages\/([^/]+)$/.exec(pathname)?.[1];
  if (pageSlug) {
    const data = cmsPage(decodeURIComponent(pageSlug));
    return data ? ok(data) : null;
  }
  const articleSlug = /^\/api\/v1\/content\/help\/articles\/([^/]+)$/.exec(pathname)?.[1];
  if (articleSlug) {
    const data = helpArticle(decodeURIComponent(articleSlug));
    return data ? ok(data) : null;
  }
  const helpSlug = /^\/api\/v1\/content\/help\/([^/]+)$/.exec(pathname)?.[1];
  if (helpSlug) {
    const data = helpCategory(decodeURIComponent(helpSlug));
    return data ? ok(data) : null;
  }
  const landingSlug = /^\/api\/v1\/catalog\/categories\/([^/]+)\/landing$/.exec(pathname)?.[1];
  if (landingSlug) {
    const data = landing(decodeURIComponent(landingSlug));
    return data ? ok(data) : null;
  }
  const collectionSlug = /^\/api\/v1\/catalog\/collections\/([^/]+)$/.exec(pathname)?.[1];
  if (collectionSlug) {
    const collection = collections.find((item) => item.slug === collectionSlug);
    return collection ? ok({ collection, products: listingFor(url) }) : null;
  }
  return null;
}

/** A flat 16 × 16 PNG whose warm tone depends on the path, so fixture images differ but never change. */
function png(path: string): Buffer {
  const shade = [...path].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 40;
  const [r, g, b] = [196 + shade, 178 + shade, 150 + shade];
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const check = Buffer.alloc(4);
    check.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, check]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(16, 0);
  header.writeUInt32BE(16, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.from([0, ...Array.from({ length: 16 }, () => [r, g, b]).flat()]);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: 16 }, () => row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function navigation(pathname: string) {
  const key = pathname.slice(`${API}/navigation/`.length);
  const menu = menus[key];
  return menu ? ok(menu) : null;
}

/**
 * Prompt 12A (A2): every call, tagged with the test that caused it. A test's page sends
 * `x-cw-test` (the `calls` fixture in `e2e/support/guard.ts`), the storefront's `/api` rewrite
 * passes it on, and `GET /__calls?scope=` answers only that test's calls, so a reused fake stack
 * counts the same as a fresh one. Server-side reads carry no scope (the storefront never forwards
 * a browser's headers to the API).
 */
interface Call {
  scope: string;
  line: string;
}
const calls: Call[] = [];
let callCount = 0;
const SCOPE_HEADER = 'x-cw-test';
const SCOPE = /^[\w.-]{1,120}$/;

function scopeOf(request: IncomingMessage): string {
  const value = request.headers[SCOPE_HEADER];
  return typeof value === 'string' && SCOPE.test(value) ? value : '';
}

/** `GET /__calls[?scope=]` lists calls (all, or one test's); `DELETE /__calls?scope=` forgets them. */
function callLog(response: ServerResponse, method: string, url: URL) {
  const scope = url.searchParams.get('scope');
  if (method === 'DELETE') {
    if (!scope) return send(response, 400, { error: 'scope required' });
    for (let index = calls.length - 1; index >= 0; index -= 1) {
      if (calls[index]?.scope === scope) calls.splice(index, 1);
    }
    return send(response, 200, { forgotten: scope });
  }
  const own = scope === null ? calls : calls.filter((call) => call.scope === scope);
  return send(response, 200, { calls: own.map((call) => call.line), total: callCount });
}

function send(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'x-request-id': `fake-${callCount}`,
    'cache-control': 'no-store',
    ...headers,
  });
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * The product page's view beacon (Prompt 06). The cart and wishlists are `cart.ts` (Prompt 09).
 * Anything else is still 405.
 */
async function write(request: IncomingMessage, response: ServerResponse, url: URL) {
  const { pathname } = url;
  if (request.method === 'POST' && /^\/api\/v1\/catalog\/products\/[^/]+\/view$/.test(pathname)) {
    await readJson(request);
    return send(response, 202, { success: true, data: { recorded: true }, meta: null });
  }
  return send(response, 405, {
    success: false,
    error: {
      code: 'METHOD_NOT_ALLOWED',
      message: 'The fake API does not take this write',
      traceId: 'fake',
    },
  });
}

const STATUS_TEXT: Record<number, string> = {
  413: 'Request Entity Too Large',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Temporarily Unavailable',
  504: 'Gateway Time-out',
};

/**
 * 14A (Q6): one failure of the error matrix. `down` resets the connection as a stopped API
 * would; `envelope` is the API's own error (a 429 with its `Retry-After`); `html` is nginx's own
 * error page and `empty` no body at all, as a proxy answers 413, 502 and 504.
 */
function failAs(
  request: IncomingMessage,
  response: ServerResponse,
  failure: NonNullable<typeof scenario.fail>,
) {
  if (failure.status === 'down') {
    request.socket.destroy();
    return;
  }
  const { status } = failure;
  if (failure.body === 'envelope') {
    const code =
      status === 429 ? 'RATE_LIMITED' : status === 503 ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_ERROR';
    return send(
      response,
      status,
      {
        success: false,
        error: { code, message: 'Fixture failure (raw backend text)', traceId: 'fake-failure' },
      },
      status === 429 ? { 'retry-after': '30' } : {},
    );
  }
  const text = `${status} ${STATUS_TEXT[status] ?? 'Error'}`;
  response.writeHead(status, {
    'content-type': failure.body === 'html' ? 'text/html' : 'text/plain',
  });
  response.end(
    failure.body === 'html'
      ? `<html><head><title>${text}</title></head><body><center><h1>${text}</h1></center><hr><center>nginx</center></body></html>`
      : '',
  );
}

const server = createServer((request: IncomingMessage, response: ServerResponse) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/__calls') return callLog(response, request.method ?? 'GET', url);
  callCount += 1;
  calls.push({ scope: scopeOf(request), line: `${request.method} ${url.pathname}${url.search}` });
  // 14A (Q6): the error matrix's failure, before any handler (the test controls never fail).
  const failure = scenario.fail;
  if (failure && url.pathname.startsWith(API) && new RegExp(failure.match).test(url.pathname)) {
    return failAs(request, response, failure);
  }
  // Prompt 11: checkout sessions, place, tracking and the checkout test control.
  if (isCheckoutPath(url.pathname)) {
    void handleCheckout(request, response, url);
    return;
  }
  // Prompt 10: sign-in, the customer's own routes, the merge and the account test control.
  if (isAccountPath(url.pathname)) {
    void handleAccount(request, response, url);
    return;
  }
  // Prompt 09: the cart, wishlists, the product batch and the cart test control.
  if (isCartPath(url.pathname, request.method ?? 'GET')) {
    void handleCart(request, response, url);
    return;
  }
  // Prompt 08: suggest answers late or fails for its fixture queries.
  if (request.method === 'GET' && url.pathname === `${API}/search/suggest`) {
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    if (q.startsWith(FAILING_SUGGEST)) {
      return send(response, 500, {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Fixture suggest failure', traceId: 'fake' },
      });
    }
    const answer = () => send(response, 200, { success: true, data: suggestFor(url), meta: null });
    if (q.startsWith(SLOW_SUGGEST)) {
      setTimeout(answer, SLOW_SUGGEST_MS);
      return;
    }
    return answer();
  }
  // Prompt 07: the CMS scenario and the fake clock (the `cms` Playwright project); 12B-1: the OTP
  // driver `/version` reports (the `otp-off` project).
  if (url.pathname === '/__control' && request.method === 'POST') {
    void readJson(request).then((body) => send(response, 200, control(body)));
    return;
  }
  if (request.method === 'GET' && url.pathname.startsWith('/media/')) {
    response.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' });
    // Prompt 07: an image that fails to decode, so an `onerror` that survived would run.
    if (url.pathname.startsWith('/media/broken-')) return response.end('not a png');
    return response.end(png(url.pathname));
  }
  if (request.method !== 'GET') {
    void write(request, response, url);
    return;
  }
  const route = routes[url.pathname];
  const answer: Answer | null = route
    ? route(url)
    : url.pathname.startsWith(`${API}/navigation/`)
      ? navigation(url.pathname)
      : dynamicRoute(url);
  if (!answer) {
    return send(response, 404, {
      success: false,
      error: { code: 'NOT_FOUND', message: `No fixture for ${url.pathname}`, traceId: 'fake' },
    });
  }
  if (answer.error) {
    return send(response, answer.status, {
      success: false,
      error: {
        code: answer.code ?? 'INTERNAL_ERROR',
        message: answer.error,
        ...(answer.details === undefined ? {} : { details: answer.details }),
        traceId: 'fake',
      },
    });
  }
  return send(response, answer.status, { success: true, data: answer.data, meta: null });
});

server.listen(PORT, '127.0.0.1', () => {
  console.warn(`fake API listening on http://127.0.0.1:${PORT}`);
});
