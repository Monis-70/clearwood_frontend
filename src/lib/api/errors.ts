import { formatNumber, plural } from '@/lib/format/number';

/** Codes the client layer produces when there is no usable API error envelope. */
export type ClientErrorCode =
  | 'NETWORK_ERROR'
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'PAYLOAD_TOO_LARGE_PROXY'
  | 'UPSTREAM_UNAVAILABLE'
  | 'GATEWAY_TIMEOUT'
  | 'RATE_LIMITED_PROXY'
  | 'UNEXPECTED_RESPONSE';

export interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  details?: unknown;
  traceId?: string | null;
  requestId: string;
  method: string;
  path: string;
  retryAfterSeconds?: number | null;
}

/**
 * Every failure of the API layer. `path` is the endpoint template (`/catalog/products/{slug}`),
 * so diagnostics never carry identifiers, and headers or cookies are never kept. `message` is the
 * backend's developer text: it is for logs, never for customers (see `describeError`).
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  readonly traceId: string | null;
  readonly requestId: string;
  readonly method: string;
  readonly path: string;
  readonly retryAfterSeconds: number | null;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.status = init.status;
    this.code = init.code;
    this.details = init.details ?? null;
    this.traceId = init.traceId ?? null;
    this.requestId = init.requestId;
    this.method = init.method;
    this.path = init.path;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }

  /** No HTTP response at all (offline, DNS, refused, timeout). */
  get isNetworkFailure(): boolean {
    return this.status === 0;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Aborted by the caller (navigation, a superseded request): never shown to anyone. */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/* ------------------------------------------------------------------ customer copy (A7) */

/** What the interface does next. */
export type RecoveryAction =
  | 'fix-fields'
  | 'sign-in'
  | 'go-back'
  | 'not-found'
  | 'refresh'
  | 'wait'
  | 'retry'
  | 'wait-for-connection'
  | 'none';

export type ErrorKind =
  | 'validation'
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'too-large'
  | 'unsupported-type'
  | 'rate-limited'
  | 'server'
  | 'timeout'
  | 'offline';

export interface CustomerError {
  kind: ErrorKind;
  title: string;
  message: string;
  action: RecoveryAction;
  /** Shown as "Reference: …" so support can find the request in the logs. */
  reference: string | null;
  retryAfterSeconds: number | null;
  /** Field name → calm message, for 400/422 answers. */
  fields: Record<string, string>;
}

const COPY: Record<ErrorKind, { title: string; message: string; action: RecoveryAction }> = {
  validation: {
    title: 'Please check the highlighted details',
    message: 'Some details need another look before we can continue.',
    action: 'fix-fields',
  },
  unauthenticated: {
    title: 'Please sign in again',
    message: 'Your session has ended. Sign in again to continue.',
    action: 'sign-in',
  },
  forbidden: {
    title: 'You don’t have access to this',
    message: 'This isn’t available to your account.',
    action: 'go-back',
  },
  'not-found': {
    title: 'We couldn’t find that',
    message: 'It may have moved or is no longer available.',
    action: 'not-found',
  },
  conflict: {
    title: 'This changed while you were here',
    message: 'Refresh to see the latest details.',
    action: 'refresh',
  },
  // 14A Q6: the storefront sends no files; a form's text is what could be too much (a read's 413
  // is a proxy's failure, said as our side's: `kindOf`).
  'too-large': {
    title: 'That was too much to send at once',
    message: 'Please shorten it and try again.',
    action: 'fix-fields',
  },
  'unsupported-type': {
    title: 'That file type isn’t supported',
    message: 'Please choose a different file.',
    action: 'fix-fields',
  },
  // 14A (docs/COPY_GLOSSARY.md): the limit in the words every flow uses (BC-32's).
  'rate-limited': {
    title: 'That was a lot of tries in a minute',
    message: 'Please wait a moment and try again.',
    action: 'wait',
  },
  server: {
    title: 'Something went wrong on our side',
    message: 'It isn’t you. Please try again in a moment.',
    action: 'retry',
  },
  timeout: {
    title: 'This is taking longer than usual',
    message: 'Please try again.',
    action: 'retry',
  },
  offline: {
    title: 'You’re offline',
    message: 'We’ll carry on as soon as your connection is back.',
    action: 'wait-for-connection',
  },
};

/**
 * Backend `774208c` (A-053): the API's database is briefly out of reach (503
 * SERVICE_UNAVAILABLE, with `Retry-After`), in the handoff's words. Every form's own table says
 * the same sentence (`STORE_UNREACHABLE`).
 */
export const isStoreUnreachable = (error: unknown): boolean => {
  const { status, code } = (error ?? {}) as { status?: unknown; code?: unknown };
  return status === 503 && code === 'SERVICE_UNAVAILABLE';
};
const STORE_UNREACHABLE_COPY = {
  title: 'We couldn’t reach our shop just now',
  message: 'Please try again in a moment.',
  action: 'retry',
} as const;
export const STORE_UNREACHABLE = `${STORE_UNREACHABLE_COPY.title}. ${STORE_UNREACHABLE_COPY.message}`;

/** Calm copy for the validation issues the shared zod schemas raise (never the raw text). */
const FIELD_COPY: Record<string, string> = {
  too_small: 'This is too short.',
  too_big: 'This is too long.',
  invalid_string: 'This doesn’t look right.',
  invalid_type: 'Please fill this in.',
  invalid_enum_value: 'Please choose one of the options.',
  custom: 'Please check this.',
};
const DEFAULT_FIELD_COPY = 'Please check this.';

const CHARACTERS = { one: 'character', other: 'characters' } as const;

/**
 * A-195 (backend `d4b5daa`): a value too long, too short, too many or too few, in words built
 * from the issue's own limit (`type`, `maximum` or `minimum`, `inclusive`), never a copied one;
 * null when the issue carries none (a date, a big integer, an older answer).
 */
export function limitWords(issue: unknown): string | null {
  if (typeof issue !== 'object' || issue === null) return null;
  const { code, type, maximum, minimum, inclusive } = issue as Record<string, unknown>;
  const big = code === 'too_big';
  if (!big && code !== 'too_small') return null;
  const limit = big ? maximum : minimum;
  if (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0) return null;
  if (type === 'string') {
    if (!big && limit <= 1) return 'Please fill this in.';
    return big
      ? `This is too long: at most ${plural(limit, CHARACTERS)}.`
      : `This is too short: at least ${plural(limit, CHARACTERS)}.`;
  }
  const count = formatNumber(limit);
  if (type === 'array' || type === 'set') {
    return big ? `Choose at most ${count}.` : `Choose at least ${count}.`;
  }
  if (type === 'number') {
    if (inclusive === false) return big ? `Enter less than ${count}.` : `Enter more than ${count}.`;
    return big ? `Enter at most ${count}.` : `Enter at least ${count}.`;
  }
  return null;
}

/** A text's limit in words (A-195), for a form whose address carried only the API's number. */
export const textLimitWords = (code: 'too_big' | 'too_small', limit: number): string | null =>
  limitWords({ code, type: 'string', [code === 'too_big' ? 'maximum' : 'minimum']: limit });

/**
 * The first issue a 422's `details` holds about a text too long or too short, with a field name
 * and the API's limit (A-195): what a form that answers with a 303 can carry in its address.
 */
export function lengthIssueOf(
  details: unknown,
): { path: string; code: 'too_big' | 'too_small'; limit: number } | null {
  if (!Array.isArray(details)) return null;
  for (const issue of details) {
    if (typeof issue !== 'object' || issue === null) continue;
    const { path, code, type, maximum, minimum } = issue as Record<string, unknown>;
    if ((code !== 'too_big' && code !== 'too_small') || type !== 'string') continue;
    const name = Array.isArray(path) ? path.join('.') : typeof path === 'string' ? path : '';
    const limit = code === 'too_big' ? maximum : minimum;
    if (!/^[A-Za-z][A-Za-z0-9.]{0,79}$/.test(name)) continue;
    if (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 1) continue;
    return { path: name, code, limit };
  }
  return null;
}

function kindOf(error: ApiError): ErrorKind {
  if (error.code === 'OFFLINE') return 'offline';
  if (error.code === 'TIMEOUT' || error.code === 'GATEWAY_TIMEOUT') return 'timeout';
  if (error.status === 0) return 'server';
  if (error.status === 400 || error.status === 422) return 'validation';
  if (error.status === 401) return 'unauthenticated';
  if (error.status === 403) return 'forbidden';
  if (error.status === 404) return 'not-found';
  if (error.status === 409) return 'conflict';
  if (error.status === 413) return error.method === 'GET' ? 'server' : 'too-large';
  if (error.status === 415) return 'unsupported-type';
  if (error.status === 429) return 'rate-limited';
  return 'server';
}

function fieldsOf(details: unknown): Record<string, string> {
  if (!Array.isArray(details)) return {};
  const fields: Record<string, string> = {};
  for (const issue of details) {
    if (typeof issue !== 'object' || issue === null) continue;
    const { path, code } = issue as { path?: unknown; code?: unknown };
    const name = Array.isArray(path) ? path.join('.') : typeof path === 'string' ? path : '';
    if (!name || fields[name]) continue;
    fields[name] =
      limitWords(issue) ?? ((typeof code === 'string' && FIELD_COPY[code]) || DEFAULT_FIELD_COPY);
  }
  return fields;
}

/** Maps any failure to what a customer sees. Unknown errors are treated as our fault. */
export function describeError(error: unknown): CustomerError {
  if (!isApiError(error)) {
    return { kind: 'server', ...COPY.server, reference: null, retryAfterSeconds: null, fields: {} };
  }
  const kind = kindOf(error);
  const copy = isStoreUnreachable(error) ? STORE_UNREACHABLE_COPY : COPY[kind];
  const retryAfterSeconds = kind === 'rate-limited' ? error.retryAfterSeconds : null;
  const message =
    kind === 'rate-limited' && retryAfterSeconds !== null
      ? `Please wait ${retryAfterSeconds} ${retryAfterSeconds === 1 ? 'second' : 'seconds'} and try again.`
      : copy.message;
  return {
    kind,
    title: copy.title,
    message,
    action: copy.action,
    reference: error.traceId ?? error.requestId,
    retryAfterSeconds,
    fields: kind === 'validation' ? fieldsOf(error.details) : {},
  };
}

/**
 * The only backend-authored strings a customer may read: written for customers by design.
 * Everything else the backend says is developer text and stays in the logs.
 */
export const SAFE_SERVER_TEXT = [
  'coupon.message',
  'checkout.method.unavailableReason',
  'delivery.message',
] as const;
export type SafeServerTextField = (typeof SAFE_SERVER_TEXT)[number];

export function safeServerText(field: SafeServerTextField, text: unknown): string | null {
  if (!SAFE_SERVER_TEXT.includes(field)) return null;
  return typeof text === 'string' && text.trim().length > 0 ? text.trim() : null;
}
