import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidated = vi.hoisted(() => [] as Array<[string, unknown]>);
vi.mock('next/cache', () => ({
  revalidateTag: (tag: string, profile: unknown) => revalidated.push([tag, profile]),
}));

const pathCacheClears = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/lib/catalog/path-cache', () => ({
  clearPathCache: () => {
    pathCacheClears.count += 1;
  },
}));

const forgotten = vi.hoisted(() => [] as string[][]);
vi.mock('@/lib/api/server', () => ({
  forgetKeptAnswers: (tags: string[]) => forgotten.push(tags),
}));

const SECRET = 'a-test-secret-that-is-at-least-32-chars';

async function load(secret: string | undefined) {
  vi.resetModules();
  if (secret) vi.stubEnv('CLEARWOOD_REVALIDATE_SECRET', secret);
  return import('./route');
}

const post = (body: string, secret?: string) =>
  new NextRequest('http://localhost:3001/_cw/revalidate', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json',
      ...(secret === undefined ? {} : { 'x-cw-revalidate-secret': secret }),
    },
  });

beforeEach(() => {
  revalidated.length = 0;
  pathCacheClears.count = 0;
  forgotten.length = 0;
});

describe('POST /_cw/revalidate', () => {
  it('does not exist without a configured secret', async () => {
    const { POST } = await load(undefined);
    const response = await POST(post('{"tags":["settings"]}', SECRET));
    expect(response.status).toBe(404);
    expect(revalidated).toEqual([]);
  });

  it('rejects a missing or wrong secret', async () => {
    const { POST } = await load(SECRET);
    expect((await POST(post('{"tags":["settings"]}'))).status).toBe(401);
    expect((await POST(post('{"tags":["settings"]}', `${SECRET}x`))).status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it('rejects bad bodies', async () => {
    const { POST } = await load(SECRET);
    expect((await POST(post('not json', SECRET))).status).toBe(400);
    expect((await POST(post('{"tags":[]}', SECRET))).status).toBe(400);
    expect((await POST(post('{"tags":["has space"]}', SECRET))).status).toBe(400);
    expect(revalidated).toEqual([]);
  });

  it('expires each distinct tag immediately', async () => {
    const { POST } = await load(SECRET);
    const response = await POST(post('{"tags":["settings","nav:MAIN","settings"]}', SECRET));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: ['settings', 'nav:MAIN'] });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(revalidated).toEqual([
      ['settings', { expire: 0 }],
      ['nav:MAIN', { expire: 0 }],
    ]);
    // 14A Q6 (D88): the old answers stop standing in for the changed content.
    expect(forgotten).toEqual([['settings', 'nav:MAIN']]);
  });

  it("clears the proxy's path cache for catalog, nav and cms, never for settings alone", async () => {
    const { POST } = await load(SECRET);
    await POST(post('{"tags":["settings"]}', SECRET));
    expect(pathCacheClears.count).toBe(0);
    for (const tag of ['catalog', 'nav', 'cms']) {
      await POST(post(`{"tags":["${tag}"]}`, SECRET));
    }
    expect(pathCacheClears.count).toBe(3);
  });
});
