import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { STORE_UNREACHABLE } from '@/lib/api/errors';
import { sessionFrom } from '@/lib/api/personal';
import { problemOf as cartProblemOf } from '@/lib/cart/actions';
import { PROBLEM_WORDS } from '@/lib/cart/words';
import { checkoutProblemText } from '@/lib/checkout/words';
import { server } from '@/tests/msw';

import { contactStepOf, contactStepPath, contactStepTitle } from './contact';
import { isPersonalPath, loginPath, safeNext } from './next';
import { resultOf } from './page';
import { accountOrderTarget } from './paths';
import { resolveCustomer } from './session';
import {
  accountProblemOf,
  cancelBlockedWords,
  cancelNotice,
  cancelUntilWords,
  isAccountProblem,
  mergeCodes,
  parseMergeCodes,
  problemText,
  welcomeWords,
} from './words';

vi.mock('next/cache', () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));
vi.mock('next/headers', () => ({ cookies: vi.fn(), headers: vi.fn() }));

const API = 'http://127.0.0.1:7999/api/v1';
const jar = (pairs: Record<string, string>) =>
  Object.entries(pairs).map(([name, value]) => ({ name, value }));

describe('safeNext (lead decision 2)', () => {
  it('keeps an internal path, its query and its hash', () => {
    expect(safeNext('/cart')).toBe('/cart');
    expect(safeNext('/products/oak-bed?colour=walnut#reviews')).toBe(
      '/products/oak-bed?colour=walnut#reviews',
    );
    expect(safeNext('/account/orders/CW%2F2026-27%2F000123')).toBe(
      '/account/orders/CW%2F2026-27%2F000123',
    );
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['not a string', ['/cart']],
    ['protocol-relative', '//evil.example/path'],
    ['a backslash', '/\\evil.example'],
    ['a leading backslash', '\\\\evil.example'],
    ['a scheme', 'https://evil.example/'],
    ['javascript', 'javascript:alert(1)'],
    ['a relative path', 'cart'],
    ['an encoded double slash', '/%2F%2Fevil.example'],
    ['an encoded backslash', '/%5Cevil.example'],
    ['a header break', '/cart%0D%0ASet-Cookie:x=1'],
    ['a space', '/cart page'],
    ['a storefront tool', '/_cw/auth/login'],
    ['the tool root', '/_cw'],
    ['the API', '/api/v1/auth/me'],
    ['the API in capitals', '/API/v1/cart'],
    ['an encoded tool path', '/%5Fcw/status'],
    ['malformed encoding', '/cart%E0%A4%A'],
    ['too long', `/${'a'.repeat(512)}`],
    ['back into sign-in', '/account/login?next=/cart'],
    // 13A (D79): the page after closing an account would greet a signed-in shopper with "Your
    // account is closed" and clear their hints.
    ['the closed-account page', '/account/closed'],
    ['the closed-account page, encoded', '/account/%63losed?x=1'],
  ])('refuses %s', (_label, value) => {
    expect(safeNext(value)).toBe('/account');
  });

  it('builds the login address and tells personal pages apart', () => {
    expect(loginPath('/account')).toBe('/account/login?next=%2Faccount');
    expect(loginPath('//evil.example', 'disabled')).toBe(
      '/account/login?next=%2Faccount&problem=disabled',
    );
    expect(isPersonalPath('/account/orders')).toBe(true);
    expect(isPersonalPath('/cart?done=quantity')).toBe(true);
    expect(isPersonalPath('/wishlist/shared/abc')).toBe(false);
    expect(isPersonalPath('/accounting')).toBe(false);
  });
});

describe('account words (lead decisions 6 and 7)', () => {
  it('maps the API’s failures to our codes without saying whether an account exists', () => {
    expect(accountProblemOf({ status: 401, code: 'INVALID_CREDENTIALS' }, 'login')).toBe(
      'credentials',
    );
    expect(accountProblemOf({ status: 401, code: 'INVALID_CREDENTIALS' }, 'password')).toBe(
      'current-password',
    );
    expect(accountProblemOf({ status: 403, code: 'ACCOUNT_DISABLED' })).toBe('disabled');
    expect(accountProblemOf({ status: 401, code: 'ACCOUNT_LOCKED' })).toBe('locked');
    expect(accountProblemOf({ status: 429, code: 'RATE_LIMITED' })).toBe('rate-limited');
    expect(accountProblemOf({ status: 409, code: 'CONFLICT' }, 'register')).toBe('exists');
    expect(accountProblemOf({ status: 409, code: 'CONFLICT' }, 'profile')).toBe('contact-taken');
    expect(
      accountProblemOf({
        status: 422,
        code: 'VALIDATION_ERROR',
        details: { field: 'password', issues: ['is too common'] },
      }),
    ).toBe('password-weak');
    expect(accountProblemOf({ status: 422, code: 'ADDRESS_LIMIT_REACHED' }, 'address-create')).toBe(
      'address-limit',
    );
    expect(accountProblemOf({ status: 0, code: 'CAPABILITY_OFF' })).toBe('unavailable');
    expect(accountProblemOf(new Error('boom'))).toBe('failed');
    expect(isAccountProblem('toString')).toBe(false);
  });

  it('says the code limits of A-002 in our words, before any other limit', () => {
    expect(accountProblemOf({ status: 429, code: 'OTP_ATTEMPTS_EXCEEDED' }, 'otp-verify')).toBe(
      'otp-attempts',
    );
    // 13A (D82): a new code asked too soon has its own words, with the API's seconds.
    const soon = { status: 429, code: 'OTP_RESEND_TOO_SOON', details: { resendAfterSeconds: 31 } };
    expect(accountProblemOf(soon, 'otp-request')).toBe('otp-resend');
    expect(problemText('otp-resend')).toBe(
      'Please wait a few seconds before asking for another code.',
    );
    expect(problemText('otp-resend', 31)).toBe(
      'Please wait 31 seconds before asking for another code.',
    );
    expect(problemText('otp-resend', 1)).toBe(
      'Please wait 1 second before asking for another code.',
    );
    expect(resultOf({ problem: 'otp-resend', wait: '31' }).message).toBe(
      'Please wait 31 seconds before asking for another code.',
    );
    for (const wait of ['0', '-3', '3601', 'soon', '2.5']) {
      expect(resultOf({ problem: 'otp-resend', wait }).message, wait).toBe(
        'Please wait a few seconds before asking for another code.',
      );
    }
    expect(problemText('otp-attempts')).toBe('Too many wrong codes. Please ask for a new code.');
    expect(accountProblemOf({ status: 429, code: 'OTP_RATE_LIMITED' }, 'otp-request')).toBe(
      'otp-requests',
    );
    expect(problemText('otp-requests')).toBe(
      'You’ve asked for several codes already. Please wait a few minutes and try again.',
    );
    // A wrong code is 400 OTP_INVALID now (it was 401 INVALID_CREDENTIALS), wherever it is checked.
    const wrong = { status: 400, code: 'OTP_INVALID', details: { attemptsRemaining: 4 } };
    expect(accountProblemOf(wrong, 'otp-verify')).toBe('otp-code');
    expect(accountProblemOf(wrong, 'contact')).toBe('otp-code');
  });

  it('says A-001’s answers: a claimed sign-in, a password left out, a new email or number', () => {
    const claimed =
      'You’re signed in. For your safety we signed you out everywhere else and removed the old password. You can choose a new one in Security.';
    expect(welcomeWords([], false, true)).toBe(claimed);
    expect(resultOf({ welcome: 'claimed' }).text).toBe(claimed);
    expect(resultOf({ welcome: 'claimed.saved' }).text).toBe(
      `${claimed} The pieces you saved are in your wishlist.`,
    );
    // A new account is never "claimed": its own welcome wins.
    expect(welcomeWords([], true, true)).toBe('Welcome to ClearWood. Your account is ready.');
    expect(accountProblemOf({ status: 422, code: 'PASSWORD_REQUIRED' }, 'register')).toBe(
      'password-required',
    );
    expect(problemText('password-required')).toBe(
      'Please choose a password to create your account.',
    );
    const verify = {
      status: 422,
      code: 'CONTACT_VERIFICATION_REQUIRED',
      details: { field: 'email', purpose: 'CONTACT_CHANGE' },
    };
    expect(accountProblemOf(verify, 'profile')).toBe('contact-verify');
    expect(problemText('contact-verify')).toBe(
      'To change your email or mobile number, we need to confirm it’s yours with a code sent to the new one.',
    );
    expect(problemText('contact-change-off')).toBe(
      'Changing your email or mobile number isn’t available online right now. Please contact us and we’ll help.',
    );
    expect(accountProblemOf({ status: 409, code: 'CONFLICT' }, 'contact')).toBe('contact-taken');
  });

  it('says a database out of reach in one sentence, on every form (774208c)', () => {
    const unreachable = { status: 503, code: 'SERVICE_UNAVAILABLE' };
    expect(accountProblemOf(unreachable, 'profile')).toBe('store-unreachable');
    expect(problemText('store-unreachable')).toBe(STORE_UNREACHABLE);
    expect(checkoutProblemText('store-unreachable')).toBe(STORE_UNREACHABLE);
    expect(cartProblemOf(unreachable)).toBe('store-unreachable');
    expect(PROBLEM_WORDS['store-unreachable']).toBe(STORE_UNREACHABLE);
    // A proxy's 503 is our side's general failure, as before.
    expect(accountProblemOf({ status: 503, code: 'UPSTREAM_UNAVAILABLE' }, 'profile')).toBe(
      'failed',
    );
  });

  it('says a cancel that crossed a payment in our words (A-016)', () => {
    const changed = {
      status: 409,
      code: 'ORDER_CHANGED',
      details: { from: 'PENDING_PAYMENT', to: 'CANCELLED', actual: 'CONFIRMED' },
    };
    expect(accountProblemOf(changed, 'cancel')).toBe('payment-arrived');
    expect(problemText('payment-arrived')).toBe(
      'Your payment has just come through, so the order is confirmed. You can still cancel it.',
    );
  });

  it('says why an order cannot be cancelled in the handoff’s words, beside its status only where it helps (BC-9)', () => {
    expect(cancelBlockedWords('DISPATCHED')).toBe(
      'This order is already with our courier, or about to be, so it can’t be cancelled online. Please contact us and we’ll help.',
    );
    expect(cancelBlockedWords('DELIVERED')).toBe(
      'This order has been delivered. If something isn’t right, please contact us about a return.',
    );
    expect(cancelBlockedWords('PAYMENT_FAILED')).toBe(
      'This order is waiting for payment and will close by itself if none arrives.',
    );
    expect(cancelBlockedWords('CANCELLED')).toBe('This order is already cancelled.');
    expect(cancelBlockedWords('REFUNDED')).toBe('This order has been refunded.');
    expect(cancelBlockedWords('EXPIRED')).toBe('This order expired before it was paid.');
    expect(cancelBlockedWords(null)).toBeNull();
    // The order page's status line already says these three.
    for (const reason of ['CANCELLED', 'REFUNDED', 'EXPIRED', 'NOT_PLACED'] as const) {
      expect(cancelBlockedWords(reason, 'order'), reason).toBeNull();
    }
    expect(cancelBlockedWords('DELIVERED', 'order')).toBe(cancelBlockedWords('DELIVERED'));
    expect(problemText('cancel-confirm')).toBe('Please type CANCEL to confirm.');
  });

  it('says the end of the cancellation window, and its close, in our words with no number (A-037)', () => {
    // 13B (lead decision L4): the window's length is a setting the API does not publish.
    expect(cancelBlockedWords('WINDOW_CLOSED')).toBe(
      'The time to cancel this order online has passed. Please contact us and we’ll help.',
    );
    expect(cancelBlockedWords('WINDOW_CLOSED', 'order')).toBe(cancelBlockedWords('WINDOW_CLOSED'));
    // In IST, whatever the server's own zone.
    expect(
      cancelUntilWords({ cancellable: true, cancellableUntil: '2026-12-05T00:00:00.000Z' }),
    ).toBe('You can cancel until 5 Dec 2026, 5:30 am');
    // Nothing while the API sets no end (waiting for payment), or the order can't be cancelled.
    expect(cancelUntilWords({ cancellable: true, cancellableUntil: null })).toBeNull();
    expect(
      cancelUntilWords({ cancellable: false, cancellableUntil: '2026-12-05T00:00:00.000Z' }),
    ).toBeNull();
    expect(cancelUntilWords({ cancellable: true, cancellableUntil: 'soon' })).toBeNull();
  });

  it('says a payment arrived only when the order, read again, is paid and still cancellable (BC-9, A-016)', () => {
    const paid = {
      cancellable: true,
      cancelBlockedReason: null,
      paymentStatus: 'CAPTURED',
    } as const;
    const dispatched = {
      cancellable: false,
      cancelBlockedReason: 'DISPATCHED',
      paymentStatus: 'PENDING',
    } as const;
    const unpaid = {
      cancellable: true,
      cancelBlockedReason: null,
      paymentStatus: 'PENDING',
    } as const;
    expect(cancelNotice(paid, 'payment-arrived', false)).toEqual({
      text: problemText('payment-arrived'),
      refused: false,
      changed: true,
    });
    // 409 ORDER_CHANGED is any lost race (a dispatch too): an order that can no longer be
    // cancelled says why, like a refusal, never that a payment came through.
    expect(cancelNotice(dispatched, 'payment-arrived', false)).toEqual({
      text: cancelBlockedWords('DISPATCHED'),
      refused: true,
      changed: true,
    });
    expect(cancelNotice(unpaid, 'payment-arrived', false)).toEqual({
      text: 'This order just changed. Reload it and try again.',
      refused: false,
      changed: true,
    });
    // A-037: a change that closed the window says so, like the API's refusal.
    const pastWindow = {
      cancellable: false,
      cancelBlockedReason: 'WINDOW_CLOSED',
      paymentStatus: 'PENDING',
    } as const;
    expect(cancelNotice(pastWindow, 'payment-arrived', false)).toEqual({
      text: cancelBlockedWords('WINDOW_CLOSED'),
      refused: true,
      changed: true,
    });
    expect(cancelNotice(dispatched, null, true)).toEqual({
      text: cancelBlockedWords('DISPATCHED'),
      refused: true,
      changed: false,
    });
    expect(cancelNotice(paid, 'cancel-confirm', false)).toEqual({
      text: null,
      refused: false,
      changed: false,
    });
  });

  it('finds an order’s cancel page in the address, whichever way its number is written (BC-9)', () => {
    expect(accountOrderTarget(['CW%2F2026-27%2F000123', 'cancel'])).toEqual({
      number: 'CW/2026-27/000123',
      view: 'cancel',
    });
    expect(accountOrderTarget(['cw', '2026-27', '000123', 'cancel'])).toEqual({
      number: 'CW/2026-27/000123',
      view: 'cancel',
    });
    expect(accountOrderTarget(['CW%2F2026-27%2F000123'])).toEqual({
      number: 'CW/2026-27/000123',
      view: 'order',
    });
    // Only the lower-case word the storefront links is the page; a lone `cancel` is a number.
    expect(accountOrderTarget(['CW%2F2026-27%2F000123', 'CANCEL'])?.view).toBe('order');
    expect(accountOrderTarget(['cancel'])).toEqual({ number: 'CANCEL', view: 'order' });
    expect(accountOrderTarget(['ab', 'cancel'])).toBeNull();
  });

  it('opens the contact step only for well-formed details named in the address', () => {
    expect(contactStepOf({ confirm: 'email', email: 'New@Example.com' })).toEqual({
      email: 'new@example.com',
      phone: null,
    });
    expect(
      contactStepOf({ confirm: 'email.phone', email: 'new@example.com', phone: '919812345678' }),
    ).toEqual({ email: 'new@example.com', phone: '919812345678' });
    expect(contactStepOf({ email: 'new@example.com' })).toBeNull();
    expect(contactStepOf({ confirm: 'email', email: '<b>@x' })).toBeNull();
    expect(contactStepOf({ confirm: 'phone', phone: '0123' })).toBeNull();
    expect(contactStepOf({ confirm: 'phone', phone: ['919812345678'] })).toBeNull();
    expect(contactStepPath({ email: 'new@example.com', phone: '919812345678' })).toBe(
      '/account/profile?confirm=email.phone&email=new%40example.com&phone=919812345678',
    );
    expect(contactStepTitle({ email: 'new@example.com', phone: null })).toBe(
      'Confirm your new email',
    );
    expect(contactStepTitle({ email: null, phone: '919812345678' })).toBe(
      'Confirm your new mobile number',
    );
  });

  it('turns a merge report into codes, never numbers', () => {
    expect(
      mergeCodes({
        merged: true,
        added: 2,
        incremented: 0,
        clamped: [{ lineKey: 'k', requestedQty: 9, finalQty: 3, reason: 'STOCK' }],
        skipped: [],
        couponOutcome: 'DROPPED',
        wishlistItemsMoved: 1,
      }),
    ).toEqual(['added', 'lowered', 'coupon-dropped', 'saved']);
    expect(mergeCodes({ merged: false, added: 3 })).toEqual([]);
    expect(mergeCodes(null)).toEqual([]);
    expect(parseMergeCodes('saved.added.evil')).toEqual(['added', 'saved']);
    expect(parseMergeCodes('1')).toEqual([]);
    expect(parseMergeCodes(['added'])).toBeNull();
    expect(welcomeWords(['added'])).toBe(
      'Welcome back. You’re signed in. We added the pieces from your earlier visit to your cart.',
    );
  });
});

describe('resolveCustomer (lead decision 4)', () => {
  const customer = { id: 'c1', name: 'Asha', status: 'ACTIVE' };

  it('a guest makes no call; a refresh cookie alone is the trap', async () => {
    expect((await resolveCustomer(sessionFrom([]))).kind).toBe('guest');
    expect((await resolveCustomer(sessionFrom(jar({ cw_cus_rt: 'r' })))).kind).toBe('refresh');
  });

  it('asks /auth/me when the access cookie is there and reads its answer', async () => {
    const answers = [
      HttpResponse.json({ success: true, data: { customer }, meta: null }),
      HttpResponse.json(
        { success: false, error: { code: 'TOKEN_EXPIRED', message: 'x' } },
        { status: 401 },
      ),
      HttpResponse.json(
        { success: false, error: { code: 'ACCOUNT_DISABLED', message: 'x' } },
        { status: 401 },
      ),
      HttpResponse.json(
        { success: false, error: { code: 'TOKEN_INVALID', message: 'x' } },
        { status: 401 },
      ),
    ];
    server.use(http.get(`${API}/auth/me`, () => answers.shift()));
    const both = sessionFrom(jar({ cw_cus_at: 'a.b.c', cw_cus_rt: 'r', cw_cus_csrf: 't' }));
    expect(await resolveCustomer(both)).toMatchObject({ kind: 'customer', customer });
    expect((await resolveCustomer(both)).kind).toBe('refresh');
    expect(await resolveCustomer(both)).toMatchObject({ kind: 'blocked', problem: 'disabled' });
    expect((await resolveCustomer(sessionFrom(jar({ cw_cus_at: 'a.b.c' })))).kind).toBe('guest');
  });
});
