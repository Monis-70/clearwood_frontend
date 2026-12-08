import { ApiError } from './errors';

export interface CallContext {
  requestId: string;
  method: string;
  /** The endpoint template, never the filled path. */
  path: string;
}

export interface ApiResult<T, M> {
  data: T;
  meta: M;
  status: number;
}

/** `Retry-After` as seconds (delta or HTTP date); null when absent or unreadable. */
export function retryAfterSeconds(header: string | null, now: number = Date.now()): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds));
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, Math.round((date - now) / 1000));
}

/** Non-JSON answers come from a proxy or a crashed upstream, never from the API's error handler. */
function proxyErrorCode(status: number): string {
  if (status === 413) return 'PAYLOAD_TOO_LARGE_PROXY';
  if (status === 429) return 'RATE_LIMITED_PROXY';
  if (status === 504) return 'GATEWAY_TIMEOUT';
  if (status === 502 || status === 503) return 'UPSTREAM_UNAVAILABLE';
  return 'UNEXPECTED_RESPONSE';
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * Unwraps `{success, data, meta}` or throws a typed ApiError for `{success:false, error}`, for a
 * proxy's non-JSON answer, and for a malformed payload. The single place where JSON meets a
 * vendored DTO type: the backend contract, pinned in src/contracts, is the type's authority.
 */
export async function readEnvelope<T, M>(
  response: Response,
  context: CallContext,
): Promise<ApiResult<T, M>> {
  const traceId = response.headers.get('x-request-id');
  const retryAfter = retryAfterSeconds(response.headers.get('retry-after'));
  const fail = (
    code: string,
    message: string,
    extra: { details?: unknown; traceId?: string | null } = {},
  ) =>
    new ApiError({
      status: response.status,
      code,
      message,
      traceId: extra.traceId ?? traceId,
      details: extra.details ?? null,
      retryAfterSeconds: retryAfter,
      ...context,
    });

  const isJson = (response.headers.get('content-type') ?? '').includes('application/json');
  let payload: unknown = null;
  if (isJson) {
    try {
      payload = await response.json();
    } catch {
      throw fail('UNEXPECTED_RESPONSE', 'The server sent an unreadable answer.');
    }
  }

  if (isRecord(payload) && payload.success === true && 'data' in payload) {
    return {
      data: payload.data as T,
      meta: (payload.meta ?? null) as M,
      status: response.status,
    };
  }
  if (isRecord(payload) && payload.success === false && isRecord(payload.error)) {
    const error = payload.error;
    throw fail(
      typeof error.code === 'string' ? error.code : 'UNEXPECTED_RESPONSE',
      typeof error.message === 'string' ? error.message : 'The request failed.',
      {
        details: error.details ?? null,
        traceId: typeof error.traceId === 'string' ? error.traceId : traceId,
      },
    );
  }
  throw fail(
    response.ok ? 'UNEXPECTED_RESPONSE' : proxyErrorCode(response.status),
    response.ok
      ? 'The server sent an unexpected answer.'
      : `The server answered ${response.status}.`,
  );
}

/** Matches the backend's accepted `X-Request-Id` shape (`^[A-Za-z0-9_-]{8,64}$`). */
export function newRequestId(): string {
  return crypto.randomUUID();
}

/** A retry delay with jitter so parallel renders don't retry in lockstep. */
export function retryDelayMs(random: () => number = Math.random): number {
  return 150 + Math.round(random() * 250);
}

/** Network errors and gateway failures are worth one retry for an idempotent GET. */
export function isRetryable(error: ApiError): boolean {
  if (error.code === 'TIMEOUT') return false;
  return error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504;
}

/** The longest `Retry-After` a shopper's action waits out by itself; longer is said at once. */
export const MAX_RETRY_AFTER_SECONDS = 10;

/**
 * Backend `774208c` (A-053): the API's database is briefly out of reach (503
 * SERVICE_UNAVAILABLE) and it says how long to wait (`Retry-After`): that wait in milliseconds,
 * for one automatic retry of the shopper's own action; null for any other failure, or a wait too
 * long to sit through.
 */
export function unreachableWaitMs(error: ApiError): number | null {
  if (error.status !== 503 || error.code !== 'SERVICE_UNAVAILABLE') return null;
  const seconds = error.retryAfterSeconds;
  if (seconds === null || seconds > MAX_RETRY_AFTER_SECONDS) return null;
  return seconds * 1000;
}
