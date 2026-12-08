import { describe, expect, it } from 'vitest';

import {
  ApiError,
  describeError,
  isAbortError,
  lengthIssueOf,
  limitWords,
  safeServerText,
  STORE_UNREACHABLE,
} from './errors';

const make = (
  status: number,
  code: string,
  extra: Partial<ConstructorParameters<typeof ApiError>[0]> = {},
) =>
  new ApiError({
    status,
    code,
    message: 'developer text that must never reach a customer',
    requestId: 'req-00000001',
    method: 'POST',
    path: '/enquiries',
    ...extra,
  });

describe('describeError', () => {
  it.each([
    [400, 'VALIDATION_ERROR', 'validation', 'fix-fields', 'Please check the highlighted details'],
    [422, 'VALIDATION_ERROR', 'validation', 'fix-fields', 'Please check the highlighted details'],
    [401, 'UNAUTHENTICATED', 'unauthenticated', 'sign-in', 'Please sign in again'],
    [403, 'FORBIDDEN', 'forbidden', 'go-back', 'You don’t have access to this'],
    [404, 'NOT_FOUND', 'not-found', 'not-found', 'We couldn’t find that'],
    [409, 'CONFLICT', 'conflict', 'refresh', 'This changed while you were here'],
    [
      413,
      'PAYLOAD_TOO_LARGE_PROXY',
      'too-large',
      'fix-fields',
      'That was too much to send at once',
    ],
    [
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'unsupported-type',
      'fix-fields',
      'That file type isn’t supported',
    ],
    // 14A (docs/COPY_GLOSSARY.md): one sentence for a limit, wherever it is met.
    [429, 'RATE_LIMITED', 'rate-limited', 'wait', 'That was a lot of tries in a minute'],
    [500, 'INTERNAL_ERROR', 'server', 'retry', 'Something went wrong on our side'],
    [502, 'UPSTREAM_UNAVAILABLE', 'server', 'retry', 'Something went wrong on our side'],
    [503, 'UPSTREAM_UNAVAILABLE', 'server', 'retry', 'Something went wrong on our side'],
    [504, 'GATEWAY_TIMEOUT', 'timeout', 'retry', 'This is taking longer than usual'],
    [0, 'TIMEOUT', 'timeout', 'retry', 'This is taking longer than usual'],
    [0, 'NETWORK_ERROR', 'server', 'retry', 'Something went wrong on our side'],
    [0, 'OFFLINE', 'offline', 'wait-for-connection', 'You’re offline'],
  ])('%i %s → %s / %s', (status, code, kind, action, title) => {
    const described = describeError(make(status, code));
    expect(described).toMatchObject({ kind, action, title });
    expect(described.message).not.toContain('developer text');
  });

  it('shows the trace id as the reference, falling back to the request id', () => {
    expect(describeError(make(500, 'X', { traceId: 'trace-9' })).reference).toBe('trace-9');
    expect(describeError(make(500, 'X')).reference).toBe('req-00000001');
  });

  it('says a 413 on a read is our side’s failure: nothing the shopper sent can be shortened (14A Q6)', () => {
    expect(describeError(make(413, 'PAYLOAD_TOO_LARGE_PROXY', { method: 'GET' }))).toMatchObject({
      kind: 'server',
      title: 'Something went wrong on our side',
    });
  });

  it('tells a rate-limited shopper how long to wait', () => {
    expect(describeError(make(429, 'RATE_LIMITED', { retryAfterSeconds: 30 }))).toMatchObject({
      message: 'Please wait 30 seconds and try again.',
      retryAfterSeconds: 30,
    });
    expect(describeError(make(429, 'RATE_LIMITED', { retryAfterSeconds: 1 })).message).toBe(
      'Please wait 1 second and try again.',
    );
    expect(describeError(make(429, 'RATE_LIMITED')).message).toBe(
      'Please wait a moment and try again.',
    );
  });

  it('maps validation details to calm per-field messages', () => {
    const described = describeError(
      make(422, 'VALIDATION_ERROR', {
        details: [
          { location: 'body', path: ['email'], code: 'invalid_string', message: 'Invalid email' },
          {
            location: 'body',
            path: ['phone'],
            code: 'custom',
            message: 'Provide an email or phone',
          },
          { location: 'body', path: ['phone'], code: 'too_small', message: 'second issue ignored' },
          { location: 'body', path: 'name', code: 'never_seen_before' },
          'not an issue',
          { location: 'body', code: 'too_small' },
        ],
      }),
    );
    expect(described.fields).toEqual({
      email: 'This doesn’t look right.',
      phone: 'Please check this.',
      name: 'Please check this.',
    });
    expect(
      describeError(make(422, 'VALIDATION_ERROR', { details: { not: 'a list' } })).fields,
    ).toEqual({});
  });

  it('only fills fields for validation errors', () => {
    const described = describeError(
      make(409, 'CONFLICT', { details: [{ path: ['email'], code: 'too_small' }] }),
    );
    expect(described.fields).toEqual({});
  });

  it('says a database out of reach in the handoff’s words, and offers to try again (774208c)', () => {
    expect(describeError(make(503, 'SERVICE_UNAVAILABLE', { retryAfterSeconds: 5 }))).toMatchObject(
      {
        kind: 'server',
        title: 'We couldn’t reach our shop just now',
        message: 'Please try again in a moment.',
        action: 'retry',
      },
    );
    expect(STORE_UNREACHABLE).toBe(
      'We couldn’t reach our shop just now. Please try again in a moment.',
    );
  });

  it('says a limit with the issue’s own number, by what was too long or short (A-195)', () => {
    const issue = (extra: Record<string, unknown>) => ({ location: 'body', path: 'x', ...extra });
    const big = { code: 'too_big', inclusive: true };
    const small = { code: 'too_small', inclusive: true };
    expect(limitWords(issue({ ...big, type: 'string', maximum: 191 }))).toBe(
      'This is too long: at most 191 characters.',
    );
    expect(limitWords(issue({ ...small, type: 'string', minimum: 10 }))).toBe(
      'This is too short: at least 10 characters.',
    );
    expect(limitWords(issue({ ...small, type: 'string', minimum: 1 }))).toBe(
      'Please fill this in.',
    );
    expect(limitWords(issue({ ...big, type: 'string', maximum: 21_845 }))).toBe(
      'This is too long: at most 21,845 characters.',
    );
    expect(limitWords(issue({ ...big, type: 'array', maximum: 20 }))).toBe('Choose at most 20.');
    expect(limitWords(issue({ ...small, type: 'set', minimum: 1 }))).toBe('Choose at least 1.');
    expect(limitWords(issue({ ...big, type: 'number', maximum: 99 }))).toBe('Enter at most 99.');
    expect(limitWords(issue({ ...small, type: 'number', minimum: 0, inclusive: false }))).toBe(
      'Enter more than 0.',
    );
    // Dates, big integers and an older answer carry no limit: the calm general words.
    expect(limitWords(issue({ ...big, type: 'date' }))).toBeNull();
    expect(limitWords(issue({ ...big }))).toBeNull();
    const described = describeError(
      make(422, 'VALIDATION_ERROR', {
        details: [
          issue({ path: 'email', ...big, type: 'string', maximum: 191 }),
          issue({ path: 'message', ...big }),
        ],
      }),
    );
    expect(described.fields).toEqual({
      email: 'This is too long: at most 191 characters.',
      message: 'This is too long.',
    });
    // What a form answering with a 303 carries: the field's path and the limit.
    expect(
      lengthIssueOf([issue({ path: 'contact.email', ...big, type: 'string', maximum: 191 })]),
    ).toEqual({ path: 'contact.email', code: 'too_big', limit: 191 });
    expect(lengthIssueOf([issue({ ...big, type: 'array', maximum: 2 })])).toBeNull();
  });

  it('treats anything unknown as our fault, without a reference', () => {
    expect(describeError(new Error('boom'))).toMatchObject({
      kind: 'server',
      action: 'retry',
      reference: null,
    });
  });
});

describe('safe server text', () => {
  it('passes only the allow-listed customer-facing strings', () => {
    expect(safeServerText('coupon.message', '  Coupon applied  ')).toBe('Coupon applied');
    expect(safeServerText('delivery.message', '')).toBeNull();
    expect(safeServerText('checkout.method.unavailableReason', 42)).toBeNull();
  });
});

describe('isAbortError', () => {
  it('recognises aborts only', () => {
    expect(isAbortError(new DOMException('stop', 'AbortError'))).toBe(true);
    expect(isAbortError(new Error('stop'))).toBe(false);
    expect(isAbortError(null)).toBe(false);
  });

  it('marks network failures', () => {
    expect(make(0, 'NETWORK_ERROR').isNetworkFailure).toBe(true);
    expect(make(500, 'X').isNetworkFailure).toBe(false);
  });
});
