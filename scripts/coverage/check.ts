import { API_PREFIX } from '../../src/lib/api/prefix';
import type { EndpointAuth, EndpointDef } from '../../src/lib/api/endpoint';

export interface InventoryRoute {
  method: string;
  path: string;
  auth: string;
  csrf: boolean;
  idempotency: boolean;
  rateLimit: string | null;
}

export interface Inventory {
  duplicates: string[];
  routes: InventoryRoute[];
}

export interface NamedEndpoint {
  name: string;
  def: EndpointDef;
}

/** Routes the storefront must never call (RULES §1, §3.5). */
export const FORBIDDEN: readonly { pattern: RegExp; reason: string }[] = [
  { pattern: /^\/api\/v1\/admin(\/|$)/, reason: 'admin API' },
  { pattern: /\/webhooks(\/|$)/, reason: 'provider webhook' },
  { pattern: /^\/api\/v1\/me\/orders\/[^/]+\/return/, reason: 'customer returns are frozen' },
];

const AUTH_OF: Record<EndpointAuth, string> = {
  pub: 'public',
  opt: 'optional-customer',
  cus: 'customer',
};

const key = (method: string, path: string): string => `${method} ${path}`;

export function fullPath(def: EndpointDef): string {
  return def.base === 'root' ? def.path : `${API_PREFIX}${def.path}`;
}

/** Flattens `{ group: { name: def } }` into named entries. */
export function flattenRegistry(
  registry: Readonly<Record<string, Readonly<Record<string, EndpointDef>>>>,
): NamedEndpoint[] {
  return Object.entries(registry).flatMap(([group, defs]) =>
    Object.entries(defs).map(([name, def]) => ({ name: `${group}.${name}`, def })),
  );
}

export interface CoverageResult {
  failures: string[];
  unused: string[];
  checked: number;
}

export function checkCoverage(inventory: Inventory, registry: NamedEndpoint[]): CoverageResult {
  const failures: string[] = [];
  const byKey = new Map(inventory.routes.map((route) => [key(route.method, route.path), route]));
  const methodsByPath = new Map<string, string[]>();
  for (const route of inventory.routes) {
    methodsByPath.set(route.path, [...(methodsByPath.get(route.path) ?? []), route.method]);
  }
  for (const duplicate of inventory.duplicates) {
    failures.push(`backend registers ${duplicate} more than once`);
  }

  const seen = new Map<string, string>();
  for (const { name, def } of registry) {
    const path = fullPath(def);
    const routeKey = key(def.method, path);
    const first = seen.get(routeKey);
    if (first) failures.push(`${name} duplicates ${first} (${routeKey}); declare each endpoint once`);
    seen.set(routeKey, name);

    const forbidden = FORBIDDEN.find((rule) => rule.pattern.test(path));
    if (forbidden) {
      failures.push(`${name}: ${routeKey} is forbidden (${forbidden.reason})`);
      continue;
    }

    const route = byKey.get(routeKey);
    if (!route) {
      const others = methodsByPath.get(path);
      failures.push(
        others
          ? `${name}: method mismatch, ${routeKey} is not mounted (the backend has ${others.join('/')})`
          : `${name}: ${routeKey} is not in the pinned route inventory`,
      );
      continue;
    }
    if (AUTH_OF[def.auth] !== route.auth) {
      failures.push(`${name}: registry auth "${def.auth}" but the backend guard is "${route.auth}"`);
    }
    if (def.csrf !== route.csrf) {
      failures.push(
        `${name}: CSRF ${def.csrf ? 'declared' : 'not declared'} but the backend ${route.csrf ? 'requires' : 'does not check'} it`,
      );
    }
    if (def.idempotent !== route.idempotency) {
      failures.push(
        `${name}: Idempotency-Key ${def.idempotent ? 'declared' : 'not declared'} but the backend ${route.idempotency ? 'supports' : 'does not support'} it`,
      );
    }
    if ((def.rateLimit ?? null) !== (route.rateLimit || null)) {
      failures.push(
        `${name}: rate limit "${def.rateLimit ?? 'none'}" but the backend uses "${route.rateLimit || 'none'}"`,
      );
    }
    if (def.cache && def.method !== 'GET') {
      failures.push(`${name}: only GET responses may be cached`);
    }
    if (def.cache && def.auth === 'cus') {
      failures.push(`${name}: a customer-only response must never be cached`);
    }
  }

  const unused = inventory.routes
    .map((route) => key(route.method, route.path))
    .filter((routeKey) => !seen.has(routeKey));
  return { failures, unused, checked: registry.length };
}
