export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Who may call an endpoint, mirroring the backend guard:
 * `pub` public · `opt` optional customer (anonymous allowed) · `cus` customer session required.
 */
export type EndpointAuth = 'pub' | 'opt' | 'cus';

/** Capability gates (RULES §3.5): the route may be called only when the capability is live. */
export type EndpointGate = 'otp' | 'mail' | 'razorpay';

/**
 * How the SERVER may cache an anonymous response (RULES §8). `tags` may contain `{param}`
 * placeholders filled from the path parameters. Browser calls are never cached.
 */
export interface CachePolicy {
  readonly ttl: number;
  readonly tags: readonly string[];
}

export interface EndpointDef<P extends string = string> {
  readonly method: HttpMethod;
  /** Relative to the API prefix (`/catalog/products`), or to the API root when `base` is `root`. */
  readonly path: P;
  readonly base: 'api' | 'root';
  readonly auth: EndpointAuth;
  /** Cookie-authenticated mutation: the double-submit header is sent when a customer cookie exists. */
  readonly csrf: boolean;
  /** The route accepts an `Idempotency-Key`. */
  readonly idempotent: boolean;
  /** The backend's named limiter for this route (10/min/IP in production), or null. */
  readonly rateLimit: string | null;
  /** Server-side cache policy; null means never cached (personal data, search, mutations). */
  readonly cache: CachePolicy | null;
  readonly gate: EndpointGate | null;
}

type ParamNames<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
  ? Name | ParamNames<Rest>
  : never;

/** `{ slug: string }` for `/catalog/products/{slug}`; `undefined` for a path without parameters. */
export type PathParams<P extends string> = [ParamNames<P>] extends [never]
  ? undefined
  : Readonly<Record<ParamNames<P>, string | number>>;

interface EndpointOptions {
  auth: EndpointAuth;
  base?: 'api' | 'root';
  csrf?: boolean;
  idempotent?: boolean;
  rateLimit?: string;
  cache?: CachePolicy;
  gate?: EndpointGate;
}

export function endpoint<const P extends string>(
  method: HttpMethod,
  path: P,
  options: EndpointOptions,
): EndpointDef<P> {
  return Object.freeze({
    method,
    path,
    base: options.base ?? 'api',
    auth: options.auth,
    csrf: options.csrf ?? false,
    idempotent: options.idempotent ?? false,
    rateLimit: options.rateLimit ?? null,
    cache: options.cache ?? null,
    gate: options.gate ?? null,
  });
}

export function cachePolicy(ttl: number, ...tags: string[]): CachePolicy {
  return Object.freeze({ ttl, tags: Object.freeze(tags) });
}

/** Fills `{name}` placeholders; every value is URL-encoded exactly once (`/` becomes `%2F`). */
export function fillPath(
  path: string,
  params: Readonly<Record<string, string | number>> | undefined,
): string {
  return path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === '') {
      throw new Error(`Missing path parameter "${name}" for ${path}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Tags with `{param}` placeholders filled from the path parameters (never URL-encoded). */
export function fillTags(
  tags: readonly string[],
  params: Readonly<Record<string, string | number>> | undefined,
): string[] {
  return tags.map((tag) =>
    tag.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => String(params?.[name] ?? '')),
  );
}
