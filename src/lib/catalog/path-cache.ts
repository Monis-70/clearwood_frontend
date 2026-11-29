import type { ResolveResultDto } from '@shared/types/storefront';

import { catalogRoutes } from '@/lib/api/endpoints';
import { proxyGet } from '@/lib/api/proxy-client';

/**
 * What the proxy knows about catalog paths before a page renders (DECISIONS D27): the backend
 * resolver's answer per path and whether a collection exists, each kept 60 s. The store lives on
 * `globalThis`, so `POST /_cw/revalidate` (same Node process, one instance in production) clears
 * it the moment the backend reports a catalog change. Failures are never cached.
 */
const TTL_MS = 60_000;
const MAX_ENTRIES = 1_000;

type Store = Map<string, { at: number; value: unknown }>;

function store(): Store {
  const holder = globalThis as typeof globalThis & { __cwPathCache?: Store };
  holder.__cwPathCache ??= new Map();
  return holder.__cwPathCache;
}

export function clearPathCache(): void {
  store().clear();
}

async function remembered<T>(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
  const entries = store();
  const hit = entries.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.value as T;
  const value = await load();
  if (entries.size >= MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
  entries.set(key, { at: now, value });
  return value;
}

/** The backend resolver's answer for a path (it resolves by the last segment). */
export function resolvePath(apiOrigin: string, path: string): Promise<ResolveResultDto | null> {
  return remembered(`resolve ${path}`, () =>
    proxyGet<ResolveResultDto>(apiOrigin, catalogRoutes.resolve, undefined, { path }),
  );
}

/** Whether `/collections/{slug}` exists right now (live and in its window). */
export function collectionExists(apiOrigin: string, slug: string): Promise<boolean> {
  return remembered(
    `collection ${slug}`,
    async () =>
      (await proxyGet(apiOrigin, catalogRoutes.collection, { slug }, { limit: 1 })) !== null,
  );
}
