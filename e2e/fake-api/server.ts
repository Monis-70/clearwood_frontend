import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

import { announcement, home, menus, settings, tree, version } from './fixtures';

/**
 * A small, contract-faithful stand-in for the ClearWood API: the same envelopes
 * (`{success, data, meta}` / `{success: false, error}`), paths and status codes, fixture data.
 * Loopback only. Unknown routes answer the API's 404 envelope, so a page that calls something
 * the fake does not know fails loudly instead of rendering a hole.
 */
const PORT = Number(process.env.FAKE_API_PORT ?? 7998);
const API = '/api/v1';

type Route = (url: URL) => { status: number; data: unknown } | null;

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
  [`${API}/catalog/new-arrivals`]: () => ok([]),
  [`${API}/catalog/best-sellers`]: () => ok([]),
};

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
      : null;
  if (!answer) {
    return send(response, 404, {
      success: false,
      error: { code: 'NOT_FOUND', message: `No fixture for ${url.pathname}`, traceId: 'fake' },
    });
  }
  return send(response, answer.status, { success: true, data: answer.data, meta: null });
});

server.listen(PORT, '127.0.0.1', () => {
  console.warn(`fake API listening on http://127.0.0.1:${PORT}`);
});
