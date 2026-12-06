import type { CategoryNode, NavigationMenuDto } from '@shared/types/catalog';
import type { ResolveResultDto } from '@shared/types/storefront';
import { ASSISTED_ENQUIRY_FORM_SETTING } from '@shared/schemas/cms';

import { catalogRoutes, contentRoutes, systemRoutes } from '@/lib/api/endpoints';
import { proxyGet } from '@/lib/api/proxy-client';
import { parseBlocks } from '@/lib/cms/blocks';
import { FORM_MENUS, offeredForms } from '@/lib/cms/forms';
import { outboxCounts } from '@/lib/config/env';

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

/** Whether `/{slug}` is a live CMS page right now (Prompt 07): drafts and expired pages 404. */
export function pageExists(apiOrigin: string, slug: string): Promise<boolean> {
  return remembered(
    `page ${slug}`,
    async () =>
      (await proxyGet(apiOrigin, contentRoutes.page, { slug }, { device: 'DESKTOP' })) !== null,
  );
}

/** Whether a help category or a published help article exists. */
export function helpExists(
  apiOrigin: string,
  kind: 'category' | 'article',
  slug: string,
): Promise<boolean> {
  return remembered(`help ${kind} ${slug}`, async () =>
    kind === 'category'
      ? (await proxyGet(apiOrigin, contentRoutes.helpCategory, { categorySlug: slug })) !== null
      : (await proxyGet(apiOrigin, contentRoutes.helpArticle, { slug })) !== null,
  );
}

/** The enquiry form keys a live surface offers now (menus, categories, the home's CTA blocks). */
export function offeredFormKeys(apiOrigin: string): Promise<ReadonlySet<string>> {
  return remembered('forms', async () => {
    const [tree, home, settings, ...menus] = await Promise.all([
      proxyGet<CategoryNode[]>(apiOrigin, catalogRoutes.tree),
      proxyGet<{ blocks?: unknown }>(apiOrigin, contentRoutes.home, undefined, {
        device: 'DESKTOP',
      }),
      // BC-35: the assisted-order panel's form, from the public settings.
      proxyGet<Record<string, unknown>>(apiOrigin, systemRoutes.settings).catch(() => null),
      ...FORM_MENUS.map((key) =>
        proxyGet<NavigationMenuDto>(apiOrigin, systemRoutes.navigation, { key }),
      ),
    ]);
    const assisted = settings?.[ASSISTED_ENQUIRY_FORM_SETTING];
    const forms = offeredForms({
      menus,
      tree: Array.isArray(tree) ? tree : [],
      blocks: parseBlocks(home?.blocks),
      assisted: typeof assisted === 'string' ? assisted : null,
    });
    return new Set(forms.keys());
  });
}

/**
 * Prompt 10 (lead decision 1, RULES §3.5): whether `/version` reports an OTP driver other than
 * `log`, so `/account/otp` exists only when a code can really reach the shopper.
 */
export function otpLive(apiOrigin: string): Promise<boolean> {
  return remembered('otp', async () => {
    const version = await proxyGet<{ drivers?: { otp?: unknown }; env?: unknown }>(
      apiOrigin,
      systemRoutes.version,
    );
    // BC-28: a development API whose outbox the tests read (as `getCapabilities` decides).
    if (outboxCounts(process.env, version?.env)) return true;
    const otp = version?.drivers?.otp;
    return typeof otp === 'string' && otp !== 'log';
  });
}
