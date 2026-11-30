import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { crc32, deflateSync } from 'node:zlib';

import {
  BROKEN_SLUG,
  announcement,
  cards,
  collections,
  home,
  landing,
  listingFor,
  menus,
  resolve,
  settings,
  tree,
  version,
} from './fixtures';

/**
 * A small, contract-faithful stand-in for the ClearWood API: the same envelopes
 * (`{success, data, meta}` / `{success: false, error}`), paths and status codes, fixture data.
 * Loopback only. Unknown routes answer the API's 404 envelope, so a page that calls something
 * the fake does not know fails loudly instead of rendering a hole.
 */
const PORT = Number(process.env.FAKE_API_PORT ?? 7998);
const API = '/api/v1';

type Route = (url: URL) => { status: number; data: unknown; error?: string } | null;

const ok = (data: unknown) => ({ status: 200, data });
const routes: Record<string, Route> = {
  '/health': () => ok({ status: 'ok' }),
  '/ready': () => ok({ status: 'ready', dependencies: {} }),
  [`${API}/version`]: () => ok(version),
  [`${API}/settings/public`]: () => ok(settings),
  [`${API}/catalog/categories/tree`]: () => ok(tree),
  [`${API}/content/announcement`]: () => ok(announcement),
  [`${API}/content/home`]: () => ok(home),
  [`${API}/content/stores`]: () => ok([]),
  [`${API}/content/banners`]: () => ok([]),
  [`${API}/catalog/new-arrivals`]: () => ok(cards),
  [`${API}/catalog/best-sellers`]: () => ok([...cards].reverse()),
  [`${API}/catalog/resolve`]: (url) => ok(resolve(url.searchParams.get('path') ?? '/')),
  [`${API}/catalog/products`]: (url) =>
    url.searchParams.get('categorySlug') === BROKEN_SLUG
      ? { status: 500, data: null, error: 'Fixture listing failure (raw backend text)' }
      : ok(listingFor(url)),
  [`${API}/catalog/collections`]: () => ok(collections),
};

/** Routes with a slug in the path (Prompt 05). */
function dynamicRoute(url: URL): { status: number; data: unknown } | null {
  const { pathname } = url;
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

const calls: string[] = [];

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'x-request-id': `fake-${calls.length}`,
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

const server = createServer((request: IncomingMessage, response: ServerResponse) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${PORT}`);
  calls.push(`${request.method} ${url.pathname}`);
  if (url.pathname === '/__calls') return send(response, 200, { calls });
  if (request.method === 'GET' && url.pathname.startsWith('/media/')) {
    response.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' });
    return response.end(png(url.pathname));
  }
  if (request.method !== 'GET') {
    return send(response, 405, {
      success: false,
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'The fake API only answers GET',
        traceId: 'fake',
      },
    });
  }
  const route = routes[url.pathname];
  const answer = route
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
  if ('error' in answer && answer.error) {
    return send(response, answer.status, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: answer.error, traceId: 'fake' },
    });
  }
  return send(response, answer.status, { success: true, data: answer.data, meta: null });
});

server.listen(PORT, '127.0.0.1', () => {
  console.warn(`fake API listening on http://127.0.0.1:${PORT}`);
});
