import 'server-only';

import { NextResponse } from 'next/server';

import type { AddressDto } from '@shared/types/cart';
import type { CheckoutSessionDto, PlaceOrderResultDto } from '@shared/types/order';
import type { PriceBreakdown, ServiceabilityResult } from '@shared/types/pricing';

import { addressBody } from '@/lib/account/forms';
import { accountRoutes, checkoutRoutes, pricingRoutes } from '@/lib/api/endpoints';
import { isStoreUnreachable, lengthIssueOf } from '@/lib/api/errors';
import { currentSession, personalRequest, type PersonalSession } from '@/lib/api/personal';
import { serverGet } from '@/lib/api/server';
import { isSameOrigin } from '@/lib/cart/forms';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { CART_PATH, CHECKOUT_PATH, checkoutPath, placedPath } from '@/lib/urls';

import { changedLines, PLACE_KEY, sessionIdOf, tenDigitMobile } from './model';
import { oneAtATime } from './place-lock';
import { checkoutProblemText, type CheckoutProblem } from './words';

/**
 * Prompt 11 A3 (decisions 1, 3, 4, 9; D58–D60): `POST /_cw/checkout/{details|place|accept}`.
 * Same-origin only; the API through the personal client (`X-Forwarded-For` forwarded,
 * `Set-Cookie` relayed); a 303 with closed codes, or JSON when the page's island asks for it.
 * A shopper whose access cookie is gone but whose refresh cookie is there never reaches the API
 * as a guest: the answer sends them to the page, which signs them in again (the trap, D54).
 */
export const CHECKOUT_ACTIONS = ['details', 'place', 'accept'] as const;

type Fields = Readonly<Record<string, string | undefined>>;
const MAX_BODY = 16_384;
const PLACE_TIMEOUT_MS = 15_000;
const BUSY_RETRIES = 3;
const BUSY_WAIT_MS = 1_500;

interface Outcome {
  location: string;
  setCookies: string[];
  problem?: CheckoutProblem;
  field?: string;
  maxPaise?: number | null;
  /** A-195: the API's limit of a text it found too long or too short. */
  limit?: number | null;
  /** The island should send the same attempt again (decision 9). */
  retry?: boolean;
}

const reviewPath = checkoutPath;

/** A-195: the checkout form's field for a path the API named (`contact.email`, `billingAddress.line1`…). */
function checkoutFieldOf(path: string): string | undefined {
  const [head, leaf, ...rest] = path.split('.');
  if (rest.length > 0) return undefined;
  if (!leaf) {
    if (head === 'customerNote') return 'note';
    return /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(head) ? head : undefined;
  }
  if (!/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(leaf)) return undefined;
  if (head === 'contact') {
    return leaf === 'email' ? 'contactEmail' : leaf === 'phone' ? 'contactPhone' : undefined;
  }
  if (head === 'billingAddress') return `billing-${leaf}`;
  return head === 'shippingAddress' ? leaf : undefined;
}

function withQuery(path: string, params: Record<string, string | undefined>): string {
  const url = new URL(path, 'http://storefront.invalid');
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value);
  }
  return `${url.pathname}${url.search}`;
}

async function readFields(request: Request): Promise<Fields | null> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('application/x-www-form-urlencoded')) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  const fields: Record<string, string> = {};
  for (const [name, value] of new URLSearchParams(text)) fields[name] = value;
  return fields;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailOf = (value: string | undefined) => {
  const trimmed = (value ?? '').trim().toLowerCase();
  return trimmed.length <= EMAIL_MAX_LENGTH && EMAIL.test(trimmed) ? trimmed : null;
};
const ADDRESS_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** The fields of one address section (`billing-line1` → `line1`), phones as ten digits. */
function section(fields: Fields, prefix: string, fallbackPhone: string | null): Fields {
  const picked: Record<string, string | undefined> = {};
  for (const [name, value] of Object.entries(fields)) {
    if (name.startsWith(prefix)) picked[name.slice(prefix.length)] = value;
  }
  const typed = picked.phone?.trim();
  picked.phone = typed ? (tenDigitMobile(typed) ?? typed) : (fallbackPhone ?? '');
  const alt = picked.altPhone?.trim();
  if (alt) picked.altPhone = tenDigitMobile(alt) ?? alt;
  return picked;
}

const trapped = (session: PersonalSession) => session.customer.refresh && !session.customer.access;
const errorOf = (error: unknown) =>
  (error ?? {}) as { status?: number; code?: string; details?: unknown };
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/* ------------------------------------------------------------------ details (decisions 1, 2) */

/** The public check init itself makes; unknown (the call failed) counts as yes: init decides. */
async function deliversTo(pincode: string): Promise<boolean> {
  try {
    const { data } = await serverGet<ServiceabilityResult>(pricingRoutes.serviceability, {
      params: { pincode },
    });
    return data.isServiceable !== false;
  } catch {
    return true;
  }
}

/**
 * BC-33: the details "Change" sends to the session it came from. Null when that session is gone,
 * not this shopper's, or already placed its order: init then starts one (any other refusal is
 * the details' to say, as init's are).
 */
async function patchSession(
  session: PersonalSession,
  sessionId: string,
  body: Record<string, unknown>,
) {
  try {
    return await personalRequest<CheckoutSessionDto>(checkoutRoutes.update, session, {
      params: { sessionId },
      body,
    });
  } catch (error) {
    const { status, code } = errorOf(error);
    if (status === 404 || code === 'CHECKOUT_ALREADY_PLACED') return null;
    throw error;
  }
}

async function detailsOutcome(fields: Fields, session: PersonalSession): Promise<Outcome> {
  const fail = (problem: CheckoutProblem, field?: string, extra: Record<string, string> = {}) => ({
    location: withQuery(CHECKOUT_PATH, { problem, ...extra }),
    setCookies: [],
    problem,
    field,
  });
  if (trapped(session))
    return { location: CHECKOUT_PATH, setCookies: [], problem: 'session-ended' };
  const customer = session.customer.access;

  const contact = customer
    ? null
    : { email: emailOf(fields.contactEmail), phone: tenDigitMobile(fields.contactPhone) };
  if (contact && !contact.email) return fail('contact', 'contactEmail');
  if (contact && !contact.phone) return fail('contact', 'contactPhone');

  const chosen = customer ? (fields.addressId ?? 'new') : 'new';
  if (chosen !== 'new' && !ADDRESS_ID.test(chosen)) return fail('invalid', 'addressId');
  const shipping =
    chosen === 'new' ? addressBody(section(fields, '', contact?.phone ?? null)) : null;
  if (shipping && 'field' in shipping) return fail('invalid', shipping.field);

  const same = fields.billingSame === 'on' || fields.billingSame === 'true';
  let billing: { billingAddressId: string } | { billingAddress: Record<string, unknown> } | null =
    null;
  if (!same) {
    if (customer) {
      const id = fields.billingAddressId ?? '';
      if (!ADDRESS_ID.test(id)) return fail('invalid', 'billingAddressId');
      billing = { billingAddressId: id };
    } else {
      const parsed = addressBody(section(fields, 'billing-', contact?.phone ?? null));
      if ('field' in parsed) return fail('invalid', `billing-${parsed.field}`);
      billing = { billingAddress: parsed.body };
    }
  }
  const note = (fields.note ?? '').trim();
  if (note.length > 1000) return fail('invalid', 'note');

  const setCookies: string[] = [];
  let shippingAddressId = chosen === 'new' ? null : chosen;
  try {
    if (customer && shipping && 'body' in shipping) {
      // "Or adds one to it" (decision 1): a customer's new address joins the book first, unless
      // init would refuse its pincode anyway (the same `shippingService.serviceability`, F9).
      const key = PLACE_KEY.test(fields.key ?? '') ? fields.key : undefined;
      if (!key) return fail('failed');
      if (!(await deliversTo(String(shipping.body.pincode ?? '')))) {
        return fail('not-serviceable', 'pincode');
      }
      const created = await personalRequest<AddressDto>(accountRoutes.createAddress, session, {
        body: shipping.body,
        idempotencyKey: key,
      });
      setCookies.push(...created.setCookies);
      shippingAddressId = created.data.id;
    }
    const address = shippingAddressId
      ? { shippingAddressId }
      : { shippingAddress: (shipping as { body: Record<string, unknown> }).body };
    // BC-33 (backend `8e8f0db`): back from the review with "Change", the session itself takes the
    // new details, and PATCH checks the pincode as init does. An empty note clears the old one.
    const back = sessionIdOf(fields.sessionId);
    const patched = back
      ? await patchSession(session, back, {
          ...(contact ? { contact } : {}),
          ...address,
          sameAsShipping: same,
          ...(billing ?? {}),
          customerNote: note,
        })
      : null;
    if (patched) {
      setCookies.push(...patched.setCookies);
      return { location: reviewPath(patched.data.id), setCookies };
    }
    const result = await personalRequest<CheckoutSessionDto>(checkoutRoutes.init, session, {
      body: {
        ...(contact ? { contact } : {}),
        ...address,
        sameAsShipping: same,
        ...(billing ?? {}),
        ...(note ? { customerNote: note } : {}),
      },
    });
    setCookies.push(...result.setCookies);
    return { location: reviewPath(result.data.id), setCookies };
  } catch (error) {
    const { status, code, details } = errorOf(error);
    if (code === 'CART_EMPTY') return { location: CART_PATH, setCookies };
    if (code === 'CART_NOT_CHECKOUT_READY') {
      return { location: withQuery(CART_PATH, { problem: 'checkout-issues' }), setCookies };
    }
    if (code === 'NOT_SERVICEABLE') {
      // b5bd676: the API names the address it refused (`shippingAddress.pincode`, or
      // `shippingAddressId` for a saved one); before it did, the request said which.
      const named = (details as { field?: unknown } | null)?.field;
      const saved =
        named === 'shippingAddressId' || (named !== 'shippingAddress.pincode' && shippingAddressId);
      return fail('not-serviceable', saved ? 'addressId' : 'pincode');
    }
    // BC-31 (backend `0f61136`): a guest names neither an email nor a mobile number. The form
    // always sends both, so this is said, in the `contact` words, only if that ever changes.
    if (code === 'CONTACT_REQUIRED') return fail('contact', 'contactEmail');
    if (code === 'AUTH_REQUIRED' || status === 401) {
      return { location: CHECKOUT_PATH, setCookies, problem: 'session-ended' };
    }
    if (code === 'ADDRESS_LIMIT_REACHED') return fail('address-limit', 'addressId');
    if (status === 404) return fail('address-missing', 'addressId');
    if (status === 429) return fail('rate-limited');
    if (status === 400 || status === 422) {
      // A-195 (backend `d4b5daa`): a text too long or too short, beside its field with the
      // API's own limit.
      const length = lengthIssueOf(details);
      if (length) {
        const problem = length.code === 'too_big' ? 'too-long' : 'too-short';
        return {
          ...fail(problem, checkoutFieldOf(length.path), { max: String(length.limit) }),
          limit: length.limit,
        };
      }
      const path = (Array.isArray(details) ? details : [])
        .map((issue) => (issue as { path?: unknown })?.path)
        .find((value): value is string => typeof value === 'string');
      return fail('invalid', path ? checkoutFieldOf(path) : undefined);
    }
    if (isStoreUnreachable(error)) return fail('store-unreachable');
    return fail('failed');
  }
}

/* ------------------------------------------------------------------ place (decisions 3, 4, 9) */

const PLACE_BODY = { paymentProvider: 'COD' } as const;

/** One attempt, with the same key for every retry: a busy twin, or no answer in time. */
async function placeOnce(session: PersonalSession, sessionId: string, key: string) {
  let timeouts = 0;
  for (let busy = 0; ;) {
    try {
      return await personalRequest<PlaceOrderResultDto>(checkoutRoutes.place, session, {
        params: { sessionId },
        body: PLACE_BODY,
        idempotencyKey: key,
        timeoutMs: PLACE_TIMEOUT_MS,
      });
    } catch (error) {
      const { code } = errorOf(error);
      if (code === 'IDEMPOTENCY_IN_PROGRESS' && busy < BUSY_RETRIES) {
        busy += 1;
        await sleep(BUSY_WAIT_MS);
        continue;
      }
      if ((code === 'TIMEOUT' || code === 'NETWORK_ERROR') && timeouts < 1) {
        timeouts += 1;
        continue;
      }
      throw error;
    }
  }
}

function placeFailure(error: unknown, sessionId: string, key: string, shown: unknown): Outcome {
  const { status, code, details } = errorOf(error);
  const review = reviewPath(sessionId);
  const at = (problem: CheckoutProblem, extra: Record<string, string | undefined> = {}) => ({
    location: withQuery(review, { problem, ...extra }),
    setCookies: [],
    problem,
  });
  if (code === 'PRICE_CHANGED') {
    const breakdown = (details as { breakdown?: PriceBreakdown } | null)?.breakdown;
    const changed =
      breakdown && Array.isArray(breakdown.lines) ? changedLines(shown, breakdown) : [];
    return at('price-changed', { changed: changed.join('.') || undefined });
  }
  if (code === 'COD_LIMIT_EXCEEDED') {
    const max = Number((details as { maxPaise?: unknown } | null)?.maxPaise);
    const maxPaise = Number.isInteger(max) && max > 0 ? max : null;
    return { ...at('cod-limit', { max: maxPaise ? String(maxPaise) : undefined }), maxPaise };
  }
  if (code === 'COD_UNAVAILABLE') return at('cod-unavailable');
  // A-003: another submit still holds this checkout after the API's wait. Said, never resent:
  // the order may appear in a moment (no `retry`, so the island does not send it again).
  if (code === 'CHECKOUT_PLACEMENT_IN_PROGRESS') return at('in-progress');
  if (code === 'INSUFFICIENT_STOCK') {
    return { location: withQuery(CART_PATH, { problem: 'checkout-stock' }), setCookies: [] };
  }
  // A-004: the review reloads at the new total (no coupon) and a new key places it again.
  if (code === 'COUPON_NOT_ACTIVE') return at('coupon-inactive');
  if (code === 'COUPON_EXHAUSTED') {
    return { location: withQuery(CART_PATH, { problem: 'checkout-coupon' }), setCookies: [] };
  }
  // A-005: placement rechecked the coupon for this buyer (a race, a returning guest); the cart
  // is where it is removed.
  if (code === 'COUPON_NOT_ELIGIBLE') {
    return {
      location: withQuery(CART_PATH, { problem: 'checkout-coupon-ineligible' }),
      setCookies: [],
    };
  }
  if (code === 'CART_NOT_CHECKOUT_READY') {
    return { location: withQuery(CART_PATH, { problem: 'checkout-issues' }), setCookies: [] };
  }
  if (code === 'ADDRESS_REQUIRED') {
    return {
      location: withQuery(CHECKOUT_PATH, { problem: 'invalid' }),
      setCookies: [],
      problem: 'invalid',
    };
  }
  if (status === 404) {
    return {
      location: withQuery(CHECKOUT_PATH, { problem: 'session-ended' }),
      setCookies: [],
      problem: 'session-ended',
    };
  }
  if (status === 401) return { location: review, setCookies: [], problem: 'session-ended' };
  if (status === 429) return at('rate-limited');
  // Still running, or no answer: the same key may already have made the order (F8, A-080).
  if (code === 'IDEMPOTENCY_IN_PROGRESS' || code === 'TIMEOUT' || code === 'NETWORK_ERROR') {
    return { ...at('placing', { key }), retry: true };
  }
  // Backend `774208c`: nothing was placed (the database was out of reach); never sent again by
  // itself from here.
  if (isStoreUnreachable(error)) return at('store-unreachable');
  return at('failed');
}

async function placeOutcome(
  action: 'place' | 'accept',
  fields: Fields,
  session: PersonalSession,
): Promise<Outcome> {
  const sessionId = sessionIdOf(fields.sessionId);
  if (!sessionId) {
    return {
      location: withQuery(CHECKOUT_PATH, { problem: 'failed' }),
      setCookies: [],
      problem: 'failed',
    };
  }
  const key = fields.key && PLACE_KEY.test(fields.key) ? fields.key : null;
  if (!key) {
    return {
      location: withQuery(reviewPath(sessionId), { problem: 'failed' }),
      setCookies: [],
      problem: 'failed',
    };
  }
  if (trapped(session))
    return { location: reviewPath(sessionId), setCookies: [], problem: 'session-ended' };

  return oneAtATime(sessionId, async () => {
    if (action === 'accept') {
      // Decision 4: accepting the new total re-quotes the session (F9); placed already is fine.
      try {
        await personalRequest(checkoutRoutes.update, session, { params: { sessionId }, body: {} });
      } catch (error) {
        if (errorOf(error).code !== 'CHECKOUT_ALREADY_PLACED') {
          return placeFailure(error, sessionId, key, fields.shown);
        }
      }
    }
    try {
      const placed = await placeOnce(session, sessionId, key);
      // Only the number matters: a replay says RAZORPAY and "requires payment" (A-080).
      return {
        location: placedPath(sessionId, placed.data.orderNumber),
        setCookies: placed.setCookies,
      };
    } catch (error) {
      return placeFailure(error, sessionId, key, fields.shown);
    }
  });
}

/* ------------------------------------------------------------------ the handler */

function answer(request: Request, outcome: Outcome): NextResponse {
  const json = (request.headers.get('accept') ?? '').includes('application/json');
  const response = json
    ? NextResponse.json(
        outcome.problem
          ? {
              ok: false,
              problem: outcome.problem,
              message: checkoutProblemText(
                outcome.problem,
                outcome.maxPaise ?? null,
                outcome.limit ?? null,
              ),
              field: outcome.field ?? null,
              location: outcome.location,
              retry: outcome.retry ?? false,
            }
          : { ok: true, location: outcome.location },
        { headers: { 'cache-control': 'no-store' } },
      )
    : new NextResponse(null, {
        status: 303,
        headers: {
          location: outcome.field
            ? withQuery(outcome.location, { field: outcome.field })
            : outcome.location,
          'cache-control': 'no-store',
        },
      });
  for (const cookie of outcome.setCookies) response.headers.append('set-cookie', cookie);
  return response;
}

export async function handleCheckoutForm(request: Request, action: string): Promise<NextResponse> {
  if (!isSameOrigin(request.headers)) {
    return new NextResponse('Forbidden', { status: 403, headers: { 'cache-control': 'no-store' } });
  }
  if (!(CHECKOUT_ACTIONS as readonly string[]).includes(action)) {
    return new NextResponse('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const fields = await readFields(request);
  if (!fields) {
    return answer(request, {
      location: withQuery(CHECKOUT_PATH, { problem: 'invalid' }),
      setCookies: [],
      problem: 'invalid',
    });
  }
  const session = await currentSession();
  const outcome =
    action === 'details'
      ? await detailsOutcome(fields, session)
      : await placeOutcome(action as 'place' | 'accept', fields, session);
  return answer(request, outcome);
}
