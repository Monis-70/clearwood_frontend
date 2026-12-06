import { describe, expect, it } from 'vitest';

import { cachePolicy, endpoint, type EndpointDef } from './endpoint';
import { UMBRELLA_TAGS, endpoints } from './endpoints';

type Registry = Readonly<Record<string, Readonly<Record<string, EndpointDef>>>>;

/** Cached entries that no backend-driven revalidation could ever expire. */
function withoutUmbrellaTag(registry: Registry): string[] {
  const umbrella = new Set<string>(UMBRELLA_TAGS);
  return Object.entries(registry).flatMap(([group, defs]) =>
    Object.entries(defs)
      .filter(([, def]) => def.cache && !def.cache.tags.some((tag) => umbrella.has(tag)))
      .map(([name]) => `${group}.${name}`),
  );
}

describe('cache tags and the backend revalidation webhook', () => {
  it('gives every cached endpoint at least one of catalog, nav, cms, settings', () => {
    const cached = Object.values(endpoints).flatMap((defs) =>
      Object.values(defs as Record<string, EndpointDef>).filter((def) => def.cache),
    );
    expect(cached.length).toBeGreaterThan(20);
    expect(withoutUmbrellaTag(endpoints)).toEqual([]);
  });

  it('catches a cached endpoint tagged only with its own entity tag', () => {
    const registry = {
      catalog: {
        good: endpoint('GET', '/catalog/attributes', {
          auth: 'pub',
          cache: cachePolicy(300, 'catalog'),
        }),
        bad: endpoint('GET', '/catalog/deals', { auth: 'opt', cache: cachePolicy(60, 'deals') }),
        uncached: endpoint('GET', '/search', { auth: 'opt' }),
      },
    };
    expect(withoutUmbrellaTag(registry)).toEqual(['catalog.bad']);
  });
});

describe('personalised answers are never cached (BC-7, SYSTEM_DESIGN §2)', () => {
  it('no customer route and no write carries a cache policy', () => {
    const cachedPersonal = Object.entries(endpoints as Registry).flatMap(([group, defs]) =>
      Object.entries(defs)
        .filter(([, def]) => def.cache && (def.auth === 'cus' || def.method !== 'GET'))
        .map(([name]) => `${group}.${name}`),
    );
    expect(cachedPersonal).toEqual([]);
  });
});
