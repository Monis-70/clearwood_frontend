import { describe, expect, it } from 'vitest';

import { ApiError } from './errors';
import {
  isRetryable,
  readEnvelope,
  retryAfterSeconds,
  retryDelayMs,
  unreachableWaitMs,
} from './response';

const context = { requestId: 'req-12345678', method: 'GET', path: '/catalog/products/{slug}' };

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });

async function failure(response: Response): Promise<ApiError> {
  try {
    await readEnvelope(response, context);
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('expected a failure');
}

describe('readEnvelope', () => {
  it('unwraps data and meta', async () => {
    const result = await readEnvelope<{ id: number }, { page: number }>(
      json({ success: true, data: { id: 1 }, meta: { page: 2 } }),
      context,
    );
    expect(result).toEqual({ data: { id: 1 }, meta: { page: 2 }, status: 200 });
  });

  it('gives meta null when the envelope has none', async () => {
    const result = await readEnvelope(json({ success: true, data: [] }), context);
    expect(result.meta).toBeNull();
  });

  it('throws the API error envelope as a typed error', async () => {
    const error = await failure(
      json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid body',
            details: [{ location: 'body', path: ['email'], code: 'invalid_string' }],
            traceId: 'trace-abc',
          },
        },
        422,
      ),
    );
    expect(error).toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
      traceId: 'trace-abc',
      requestId: 'req-12345678',
      path: '/catalog/products/{slug}',
    });
    expect(error.details).toEqual([{ location: 'body', path: ['email'], code: 'invalid_string' }]);
  });

  it.each([
    [413, 'PAYLOAD_TOO_LARGE_PROXY'],
    [429, 'RATE_LIMITED_PROXY'],
    [502, 'UPSTREAM_UNAVAILABLE'],
    [503, 'UPSTREAM_UNAVAILABLE'],
    [504, 'GATEWAY_TIMEOUT'],
    [500, 'UNEXPECTED_RESPONSE'],
  ])('maps a non-JSON %i from a proxy to %s', async (status, code) => {
    const error = await failure(
      new Response('<html>Bad gateway</html>', {
        status,
        headers: { 'content-type': 'text/html' },
      }),
    );
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
  });

  it('treats a malformed body as an unexpected response', async () => {
    const error = await failure(
      new Response('{"success":tru', { headers: { 'content-type': 'application/json' } }),
    );
    expect(error.code).toBe('UNEXPECTED_RESPONSE');
    const shapeless = await failure(json({ hello: 'world' }));
    expect(shapeless.code).toBe('UNEXPECTED_RESPONSE');
  });

  it('keeps Retry-After and the x-request-id fallback trace', async () => {
    const error = await failure(
      json({ success: false, error: { code: 'RATE_LIMITED', message: 'Slow down' } }, 429, {
        'retry-after': '42',
        'x-request-id': 'trace-from-header',
      }),
    );
    expect(error.retryAfterSeconds).toBe(42);
    expect(error.traceId).toBe('trace-from-header');
  });
});

describe('retryAfterSeconds', () => {
  it('reads seconds and HTTP dates', () => {
    expect(retryAfterSeconds('5')).toBe(5);
    expect(retryAfterSeconds(null)).toBeNull();
    expect(retryAfterSeconds('soon')).toBeNull();
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(retryAfterSeconds('Thu, 01 Jan 2026 00:00:30 GMT', now)).toBe(30);
    expect(retryAfterSeconds('Wed, 31 Dec 2025 23:59:00 GMT', now)).toBe(0);
  });
});

describe('retry policy', () => {
  const error = (status: number, code = 'X') =>
    new ApiError({ status, code, message: '', ...context });

  it('retries network errors and gateway failures only', () => {
    expect(isRetryable(error(0, 'NETWORK_ERROR'))).toBe(true);
    expect(isRetryable(error(502))).toBe(true);
    expect(isRetryable(error(503))).toBe(true);
    expect(isRetryable(error(504))).toBe(true);
  });

  it('never retries 4xx, 429, 500 or a timeout', () => {
    for (const status of [400, 401, 403, 404, 409, 422, 429, 500]) {
      expect(isRetryable(error(status))).toBe(false);
    }
    expect(isRetryable(error(0, 'TIMEOUT'))).toBe(false);
  });

  it('adds jitter', () => {
    expect(retryDelayMs(() => 0)).toBe(150);
    expect(retryDelayMs(() => 1)).toBe(400);
  });

  it('waits the API’s own Retry-After for a database out of reach, never a long one (774208c)', () => {
    const unreachable = (retryAfterSeconds: number | null) =>
      new ApiError({
        status: 503,
        code: 'SERVICE_UNAVAILABLE',
        message: '',
        retryAfterSeconds,
        ...context,
      });
    expect(unreachableWaitMs(unreachable(5))).toBe(5000);
    expect(unreachableWaitMs(unreachable(0))).toBe(0);
    expect(unreachableWaitMs(unreachable(11))).toBeNull();
    expect(unreachableWaitMs(unreachable(null))).toBeNull();
    // A proxy's 503 is not the API asking for a wait.
    expect(unreachableWaitMs(error(503, 'UPSTREAM_UNAVAILABLE'))).toBeNull();
  });
});
