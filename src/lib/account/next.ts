/**
 * Prompt 10 lead decision 2: where sign-in may send the shopper afterwards. Internal paths only: a
 * single leading `/`, no `\`, no scheme or host, nothing under `/_cw` or `/api`, at most 512
 * characters, no control characters, and not back into sign-in itself or to the closed-account
 * page. Anything else is the account home. Pure (both the server handlers and the pages use it).
 */
export const ACCOUNT_HOME = '/account';
export const MAX_NEXT_LENGTH = 512;

/**
 * Never where a sign-in sends the shopper: sign-in itself, and the page after an account was
 * closed (BC-29: it says the account is gone and clears the browser's hints; 13A, D79).
 */
const NOT_AFTER_SIGN_IN =
  /^\/account\/(?:login|register|forgot-password|reset-password|otp|closed)(?:\/|$)/;
const FORBIDDEN_ROOTS = /^\/(?:_cw|api)(?:\/|$)/i;
const UNSAFE_CHARACTERS = /[\\\u0000-\u001f\u007f\s]/;

function decoded(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function safeNext(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_NEXT_LENGTH) {
    return ACCOUNT_HOME;
  }
  const plain = decoded(value);
  if (plain === null) return ACCOUNT_HOME;
  for (const candidate of [value, plain]) {
    if (!candidate.startsWith('/') || candidate.startsWith('//')) return ACCOUNT_HOME;
    if (UNSAFE_CHARACTERS.test(candidate)) return ACCOUNT_HOME;
  }
  let url: URL;
  try {
    url = new URL(value, 'http://storefront.invalid');
  } catch {
    return ACCOUNT_HOME;
  }
  if (url.origin !== 'http://storefront.invalid') return ACCOUNT_HOME;
  const path = decoded(url.pathname) ?? '';
  if (FORBIDDEN_ROOTS.test(url.pathname) || FORBIDDEN_ROOTS.test(path)) return ACCOUNT_HOME;
  if (NOT_AFTER_SIGN_IN.test(url.pathname) || NOT_AFTER_SIGN_IN.test(path)) return ACCOUNT_HOME;
  return value;
}

/** `/account/login?next=…` for a page the shopper must be signed in to see. */
export function loginPath(next: string, problem?: string): string {
  const query = new URLSearchParams({ next: safeNext(next) });
  if (problem) query.set('problem', problem);
  return `/account/login?${query.toString()}`;
}

/** Is this a page rendered per request for one shopper (where a sign-in notice can show)? */
export function isPersonalPath(path: string): boolean {
  return (
    /^\/(?:account|cart|wishlist|checkout)(?:[/?#]|$)/.test(path) &&
    !path.startsWith('/wishlist/shared')
  );
}
