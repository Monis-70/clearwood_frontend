import { createHash, randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { ZodTypeAny } from 'zod';

import {
  checkoutInitSchema,
  checkoutPatchSchema,
  orderTrackSchema,
  placeOrderSchema,
} from '../../src/contracts/shared/schemas/order';
import type { AddressDto } from '../../src/contracts/shared/types/cart';
import type {
  CheckoutPaymentMethodDto,
  CheckoutSessionDto,
  OrderAddressDto,
  PlaceOrderResultDto,
} from '../../src/contracts/shared/types/order';
import type { PriceBreakdown } from '../../src/contracts/shared/types/pricing';

import { findAddress, placeFakeOrder, publicShipment, trackOrder } from './account';
import {
  activeLines,
  breakdownOf,
  convertCart,
  issuesOf,
  orderLinesOf,
  ownedCart,
  setCartPincode,
  type FakeCart,
} from './cart';
import { cookieOf } from './identity';
import { serviceability } from './pdp';

/**
 * Prompt 11 A4: checkout and tracking as backend `41c3394` answers them (docs/prompts/
 * 11-checkout-orders.md §4): sessions owned by the customer or the `cw_cart` cookie (F2, 404 for
 * anyone else); init's checks in the API's order (F3); a live breakdown on every read and
 * `priceChanged` against the agreed hash (F5); RAZORPAY advertised as on the local stack and COD
 * with its three reasons (F6); the env cap (F7); place with F8's answers and a session's own order
 * replayed as RAZORPAY and "requires payment" (A-080); PATCH re-quotes (F9); F10's idempotency;
 * tracking (F11). Online payment is refused at place (production's answer): a storefront that
 * sent it would fail its tests. Tests steer one session through `POST /__checkout`.
 */
const API = '/api/v1';
const COD_MAX_PAISE = 5_000_000;
const HOLD_MINUTES = 20;

interface Checkout {
  id: string;
  cart: FakeCart;
  customerId: string | null;
  guestId: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  shipping: OrderAddressDto;
  billing: OrderAddressDto;
  sameAsShipping: boolean;
  note: string | null;
  quoteHash: string;
  quotedTotalPaise: number;
  orderId: string | null;
  orderNumber: string | null;
  placed: PriceBreakdown | null;
  /** PLACING while another submit holds the claim (A-003); the storefront treats it as ACTIVE. */
  status: 'ACTIVE' | 'PLACING' | 'COMPLETED';
  version: number;
  expiresAt: string;
  failNext: string | null;
  /** `COUPON_NOT_ELIGIBLE`'s `details.rejectionCode` when steered (A-005). */
  failRejection: string;
  /** A COUPON_INVALID issue the session carries, by its `meta.rejectionCode` (A-005). */
  couponIssue: string | null;
  slowPlaceMs: number;
  codOff: boolean;
  /** How many orders this session made: the double-place tests expect exactly one (A-003). */
  orders: number;
  /** How many place requests reached this session: a placement in progress is sent once (A-003). */
  places: number;
}
const checkouts = new Map<string, Checkout>();
const keys = new Map<
  string,
  { principal: string | null; hash: string; running: boolean; status?: number; body?: unknown }
>();

type Reply = { status: number; body: unknown; headers?: Record<string, string> };
const ok = (data: unknown, status = 200): Reply => ({
  status,
  body: { success: true, data, meta: null },
});
const fail = (status: number, code: string, message: string, details: unknown = null): Reply => ({
  status,
  body: { success: false, error: { code, message, details, traceId: 'fake' } },
});
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * The API's validation middleware runs the shared schema on a body before the service sees it
 * (12A A3: the key-only check this replaces let a wrong type through as a 200, which the real
 * API's `.strict()` zod schemas refuse with 422).
 */
function refused(schema: ZodTypeAny, body: unknown): Reply | null {
  const parsed = schema.safeParse(body);
  if (parsed.success) return null;
  return fail(
    422,
    'VALIDATION_ERROR',
    'Request validation failed',
    // The API's validation middleware names where each issue is and its zod code (fidelity, 12B).
    parsed.error.issues.map((issue) => ({
      location: 'body',
      path: issue.path.join('.'),
      code: issue.code,
      message: issue.message,
    })),
  );
}

/** CSRF on a write that relies on customer cookies (backend `csrf.service.ts:36-61`). */
function csrfOk(request: IncomingMessage): boolean {
  if (!cookieOf(request, 'cw_cus_at') && !cookieOf(request, 'cw_cus_rt')) return true;
  const header = request.headers['x-csrf-token'];
  return typeof header === 'string' && header === cookieOf(request, 'cw_cus_csrf');
}

const hashQuote = (money: PriceBreakdown) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        money.grandTotalPaise,
        money.shippingPaise,
        money.discountPaise,
        money.lines.map((line) => [line.lineId, line.qty, line.totalPaise]),
      ]),
    )
    .digest('hex');

/* ---------------------------------------------------------------- addresses (F3, F4) */

const PHONE = /^(?:\+?91[-\s]?|0)?[6-9]\d{9}$/;
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

function inlineAddress(value: unknown, type: 'SHIPPING' | 'BILLING'): OrderAddressDto | null {
  if (typeof value !== 'object' || value === null) return null;
  const address = value as Record<string, unknown>;
  const fullName = text(address.fullName);
  const pincode = text(address.pincode);
  if (
    fullName.length < 2 ||
    !PHONE.test(text(address.phone)) ||
    text(address.line1).length < 3 ||
    !text(address.city) ||
    !text(address.state) ||
    !/^[A-Z]{2}$/.test(text(address.stateCode)) ||
    !/^[1-9][0-9]{5}$/.test(pincode)
  ) {
    return null;
  }
  return {
    type,
    fullName,
    phone: text(address.phone),
    altPhone: text(address.altPhone) || null,
    line1: text(address.line1),
    line2: text(address.line2) || null,
    landmark: text(address.landmark) || null,
    city: text(address.city),
    state: text(address.state),
    stateCode: text(address.stateCode),
    pincode,
    country: 'IN',
    deliveryInstructions: text(address.deliveryInstructions) || null,
  };
}

const fromBook = (address: AddressDto, type: 'SHIPPING' | 'BILLING'): OrderAddressDto => ({
  type,
  fullName: address.fullName,
  phone: address.phone,
  altPhone: address.altPhone,
  line1: address.line1,
  line2: address.line2,
  landmark: address.landmark,
  city: address.city,
  state: address.state,
  stateCode: address.stateCode,
  pincode: address.pincode,
  country: 'IN',
  deliveryInstructions: address.deliveryInstructions,
});

type Resolved = { shipping: OrderAddressDto; billing: OrderAddressDto } | { reply: Reply };

/** Backend `checkout.service.ts:778-822`: a saved id needs a customer and must be theirs. */
function resolveAddresses(body: Record<string, unknown>, customerId: string | null): Resolved {
  const pick = (idKey: string, inlineKey: string, type: 'SHIPPING' | 'BILLING') => {
    if (typeof body[idKey] === 'string') {
      if (!customerId) {
        return { reply: fail(401, 'AUTH_REQUIRED', 'Sign in to use a saved address') };
      }
      const saved = findAddress(customerId, body[idKey] as string);
      if (!saved) {
        return { reply: fail(404, 'NOT_FOUND', 'That address is not in your address book') };
      }
      return { address: fromBook(saved, type) };
    }
    if (body[inlineKey] !== undefined) {
      const address = inlineAddress(body[inlineKey], type);
      return address
        ? { address }
        : {
            reply: fail(422, 'VALIDATION_ERROR', 'Request validation failed', [
              { path: inlineKey },
            ]),
          };
    }
    return { address: null };
  };
  const shipping = pick('shippingAddressId', 'shippingAddress', 'SHIPPING');
  if ('reply' in shipping) return { reply: shipping.reply as Reply };
  if (!shipping.address) {
    return {
      reply: fail(422, 'VALIDATION_ERROR', 'Request validation failed', [
        { path: 'shippingAddressId', message: 'Provide a saved address id or a full address' },
      ]),
    };
  }
  if (body.sameAsShipping === false) {
    const billing = pick('billingAddressId', 'billingAddress', 'BILLING');
    if ('reply' in billing) return { reply: billing.reply as Reply };
    if (!billing.address) {
      return {
        reply: fail(422, 'VALIDATION_ERROR', 'Request validation failed', [
          { path: 'billingAddressId', message: 'Provide a billing address or set sameAsShipping' },
        ]),
      };
    }
    return { shipping: shipping.address, billing: billing.address };
  }
  return { shipping: shipping.address, billing: { ...shipping.address, type: 'BILLING' } };
}

/* ---------------------------------------------------------------- the session DTO */

function methodsOf(checkout: Checkout, amountPaise: number): CheckoutPaymentMethodDto[] {
  const place = serviceability(checkout.shipping.pincode);
  // Backend `checkout.service.ts` `methodsFor` (BC-37): the code says why, in this order.
  const refusal: [NonNullable<CheckoutPaymentMethodDto['unavailableCode']>, string] | null =
    checkout.codOff
      ? ['DISABLED', 'Cash on delivery is switched off']
      : !place.codAvailable
        ? ['PINCODE', 'Not offered at this pincode']
        : amountPaise > COD_MAX_PAISE
          ? ['LIMIT', 'This order is too large for cash on delivery']
          : null;
  // Phase 3 (`d62f98f`): each method's fee and the total when paid that way. The fake charges no
  // cash-on-delivery fee (lead decision L2: nothing is built for cash on delivery).
  return [
    {
      provider: 'RAZORPAY',
      label: 'Card, UPI, netbanking or wallet',
      isAvailable: true,
      unavailableReason: null,
      unavailableCode: null,
      feePaise: 0,
      grandTotalPaise: amountPaise,
    },
    {
      provider: 'COD',
      label: 'Cash on delivery',
      isAvailable: refusal === null,
      unavailableReason: refusal?.[1] ?? null,
      unavailableCode: refusal?.[0] ?? null,
      feePaise: 0,
      grandTotalPaise: amountPaise,
    },
  ];
}

function toDto(checkout: Checkout): CheckoutSessionDto {
  const money = checkout.placed ?? breakdownOf(checkout.cart);
  const issues = checkout.placed ? [] : issuesOf(checkout.cart);
  if (!checkout.placed && checkout.couponIssue) {
    // Backend `cartValidation.service.ts:255-270`: a WARNING naming the code and why.
    issues.push({
      code: 'COUPON_INVALID',
      severity: 'WARNING',
      message: 'This coupon is not valid for this order (raw backend text)',
      lineId: null,
      meta: { code: 'WELCOME10', rejectionCode: checkout.couponIssue },
    });
  }
  const place = serviceability(checkout.shipping.pincode);
  return {
    id: checkout.id,
    step: checkout.status === 'COMPLETED' ? 'COMPLETE' : 'REVIEW',
    cartId: checkout.cart.id,
    orderId: checkout.orderId,
    // BC-30 (`bc5b092`): the number of the order this session placed.
    orderNumber: checkout.orderNumber,
    contactEmail: checkout.contactEmail,
    contactPhone: checkout.contactPhone,
    // Phase 3 (`ec1bd75`): carried for its shape only; the fake asks no number to be confirmed.
    contactPhoneVerified: false,
    // BC-36 (`795eb82`): the shopper's note, from init, PATCH or place.
    customerNote: checkout.note,
    shippingAddress: checkout.shipping,
    billingAddress: checkout.billing,
    sameAsShipping: checkout.sameAsShipping,
    breakdown: money,
    quotedTotalPaise: checkout.quotedTotalPaise,
    quoteHash: checkout.quoteHash,
    priceChanged: hashQuote(money) !== checkout.quoteHash,
    methods: methodsOf(checkout, money.grandTotalPaise),
    issues,
    isCheckoutReady: issues.every((issue) => issue.severity !== 'BLOCKING'),
    etaMinDays: place.etaMinDays,
    etaMaxDays: place.etaMaxDays,
    codAvailable: place.codAvailable && !checkout.codOff,
    expiresAt: checkout.expiresAt,
    status: checkout.status,
    version: checkout.version,
  };
}

/** Backend `checkout.service.ts:743-754`: a miss and a mismatch are the same 404. */
function owned(request: IncomingMessage, id: string): Checkout | null {
  const checkout = checkouts.get(id);
  if (!checkout) return null;
  const { customerId, guestId } = ownedCart(request);
  const mine = customerId
    ? checkout.customerId === customerId
    : checkout.customerId === null && guestId !== null && checkout.guestId === guestId;
  return mine ? checkout : null;
}
const missing = () => fail(404, 'NOT_FOUND', 'Checkout session not found');

/* ---------------------------------------------------------------- init, patch, place */

function init(request: IncomingMessage, body: Record<string, unknown>): Reply {
  const { cart, customerId, guestId } = ownedCart(request);
  if (!cart || activeLines(cart) === 0) {
    return fail(422, 'CART_EMPTY', 'There is nothing in your cart to check out');
  }
  // BC-33 (backend `8e8f0db`): the address first, so the cart is checked against the pincode the
  // order goes to, never one typed earlier into the cart's delivery check.
  const resolved = resolveAddresses(body, customerId);
  if ('reply' in resolved) return resolved.reply;
  const contact = (body.contact ?? {}) as { email?: unknown; phone?: unknown };
  // BC-31 (backend `0f61136`): a guest order must be reachable by email or mobile number.
  if (!customerId && typeof contact.email !== 'string' && typeof contact.phone !== 'string') {
    return fail(
      422,
      'CONTACT_REQUIRED',
      'Give an email address or a mobile number so we can reach you about this order',
      { field: 'contact.email' },
    );
  }
  if (!serviceability(resolved.shipping.pincode).isServiceable) {
    // `b5bd676`: the address it refused, by the key the request named it with.
    return fail(422, 'NOT_SERVICEABLE', 'We do not deliver to that pincode yet', {
      pincode: resolved.shipping.pincode,
      field:
        typeof body.shippingAddressId === 'string'
          ? 'shippingAddressId'
          : 'shippingAddress.pincode',
    });
  }
  setCartPincode(cart, resolved.shipping.pincode);
  const issues = issuesOf(cart);
  if (issues.some((issue) => issue.severity === 'BLOCKING')) {
    return fail(
      422,
      'CART_NOT_CHECKOUT_READY',
      'Some items need attention before you can check out',
      {
        issues,
      },
    );
  }
  const money = breakdownOf(cart);
  const existing = [...checkouts.values()].find(
    (candidate) => candidate.cart === cart && candidate.status !== 'COMPLETED',
  );
  const checkout: Checkout = {
    id: existing?.id ?? `chk${randomBytes(8).toString('hex')}`,
    cart,
    customerId,
    guestId,
    contactEmail: typeof contact.email === 'string' ? contact.email.trim().toLowerCase() : null,
    contactPhone: typeof contact.phone === 'string' ? contact.phone : null,
    shipping: resolved.shipping,
    billing: resolved.billing,
    sameAsShipping: body.sameAsShipping !== false,
    note: typeof body.customerNote === 'string' ? body.customerNote : null,
    quoteHash: hashQuote(money),
    quotedTotalPaise: money.grandTotalPaise,
    orderId: null,
    orderNumber: null,
    placed: null,
    status: 'ACTIVE',
    version: (existing?.version ?? -1) + 1,
    expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString(),
    failNext: existing?.failNext ?? null,
    failRejection: existing?.failRejection ?? 'FIRST_ORDER_ONLY',
    couponIssue: existing?.couponIssue ?? null,
    slowPlaceMs: existing?.slowPlaceMs ?? 0,
    codOff: existing?.codOff ?? false,
    orders: existing?.orders ?? 0,
    places: existing?.places ?? 0,
  };
  checkouts.set(checkout.id, checkout);
  return ok(toDto(checkout), 201);
}

function patch(checkout: Checkout, body: Record<string, unknown>): Reply {
  if (checkout.orderId) {
    return fail(409, 'CHECKOUT_ALREADY_PLACED', 'This checkout already created an order');
  }
  const addressKeys = [
    'shippingAddressId',
    'shippingAddress',
    'billingAddressId',
    'billingAddress',
  ];
  if (addressKeys.some((key) => body[key] !== undefined)) {
    const resolved = resolveAddresses(
      { ...body, sameAsShipping: body.sameAsShipping ?? checkout.sameAsShipping },
      checkout.customerId,
    );
    if ('reply' in resolved) return resolved.reply;
    // BC-33 (backend `checkout.service.ts` `patch`): a new delivery pincode is refused here.
    if (
      resolved.shipping.pincode !== checkout.shipping.pincode &&
      !serviceability(resolved.shipping.pincode).isServiceable
    ) {
      return fail(422, 'NOT_SERVICEABLE', 'We do not deliver to that pincode yet', {
        pincode: resolved.shipping.pincode,
        field:
          typeof body.shippingAddressId === 'string'
            ? 'shippingAddressId'
            : 'shippingAddress.pincode',
      });
    }
    checkout.shipping = resolved.shipping;
    checkout.billing = resolved.billing;
    setCartPincode(checkout.cart, resolved.shipping.pincode);
  }
  if (typeof body.sameAsShipping === 'boolean') checkout.sameAsShipping = body.sameAsShipping;
  const contact = (body.contact ?? {}) as { email?: unknown; phone?: unknown };
  if (typeof contact.email === 'string') checkout.contactEmail = contact.email.toLowerCase();
  if (typeof contact.phone === 'string') checkout.contactPhone = contact.phone;
  if (typeof body.customerNote === 'string') checkout.note = body.customerNote;
  // F9: any valid body re-quotes and stores the new agreed hash.
  const money = breakdownOf(checkout.cart);
  checkout.quoteHash = hashQuote(money);
  checkout.quotedTotalPaise = money.grandTotalPaise;
  checkout.version += 1;
  return ok(toDto(checkout));
}

/**
 * The 409s a test can steer onto the next place, as backend `dcd74fa` says them: another submit
 * still placing after the wait (A-003, `checkout.service.ts:428`), a coupon switched off or out of
 * its window (A-004) or not this buyer's (A-005, `coupon.redemption.service.ts:45`, `:110`), a
 * coupon used up, stock gone.
 */
function placeRefusal(code: string, checkout: Checkout): Reply {
  switch (code) {
    case 'CHECKOUT_PLACEMENT_IN_PROGRESS':
      return fail(
        409,
        code,
        'Your order is still being placed. Check your orders in a moment before trying again.',
        { sessionId: checkout.id },
      );
    case 'COUPON_NOT_ACTIVE':
      return fail(409, code, 'This coupon can no longer be used', { couponId: 'cpn-fixture' });
    case 'COUPON_NOT_ELIGIBLE':
      return fail(409, code, 'This coupon cannot be used on this order (raw backend text)', {
        couponId: 'cpn-fixture',
        rejectionCode: checkout.failRejection,
      });
    case 'COUPON_EXHAUSTED':
      return fail(409, code, 'This coupon has been fully claimed', {
        couponId: 'cpn-fixture',
        usageLimit: 100,
      });
    default:
      return fail(409, code, 'Not enough stock');
  }
}

async function place(checkout: Checkout, body: Record<string, unknown>): Promise<Reply> {
  checkout.places += 1;
  if (checkout.orderId && checkout.orderNumber) {
    // Backend `checkout.service.ts:935-949`: the session's own order, said as RAZORPAY (A-080).
    const result: PlaceOrderResultDto = {
      orderId: checkout.orderId,
      orderNumber: checkout.orderNumber,
      status: 'CONFIRMED',
      paymentStatus: 'PENDING',
      provider: 'RAZORPAY',
      providerOrderId: null,
      amountPaise: checkout.placed?.grandTotalPaise ?? checkout.quotedTotalPaise,
      currency: 'INR',
      keyId: null,
      prefill: { name: null, email: null, contact: null },
      requiresPayment: true,
    };
    return ok(result, 201);
  }
  if (checkout.slowPlaceMs > 0) await sleep(checkout.slowPlaceMs);
  // A-003: another submit still holds the claim; the API waits for it, then says so.
  if (checkout.status === 'PLACING')
    return placeRefusal('CHECKOUT_PLACEMENT_IN_PROGRESS', checkout);
  const issues = issuesOf(checkout.cart);
  if (issues.some((issue) => issue.severity === 'BLOCKING')) {
    return fail(422, 'CART_NOT_CHECKOUT_READY', 'Some items need attention', { issues });
  }
  const money = breakdownOf(checkout.cart);
  if (hashQuote(money) !== checkout.quoteHash) {
    return fail(409, 'PRICE_CHANGED', 'The price changed while you were checking out', {
      previousTotalPaise: checkout.quotedTotalPaise,
      currentTotalPaise: money.grandTotalPaise,
      breakdown: money,
    });
  }
  const provider = typeof body.paymentProvider === 'string' ? body.paymentProvider : 'RAZORPAY';
  if (provider !== 'COD') {
    return fail(
      422,
      'ONLINE_PAYMENT_UNAVAILABLE',
      'Online payment is not available yet — please choose cash on delivery',
    );
  }
  if (checkout.codOff) return fail(422, 'COD_UNAVAILABLE', 'Cash on delivery is switched off');
  if (money.grandTotalPaise > COD_MAX_PAISE) {
    return fail(422, 'COD_LIMIT_EXCEEDED', 'This order is too large for cash on delivery', {
      maxPaise: COD_MAX_PAISE,
      amountPaise: money.grandTotalPaise,
    });
  }
  const place = serviceability(checkout.shipping.pincode);
  if (!place.codAvailable) {
    return fail(422, 'COD_UNAVAILABLE', 'Cash on delivery is not offered at that pincode');
  }
  if (checkout.failNext) {
    const code = checkout.failNext;
    checkout.failNext = null;
    return placeRefusal(code, checkout);
  }
  const order = placeFakeOrder({
    customerId: checkout.customerId,
    guestEmail: checkout.contactEmail,
    guestPhone: checkout.contactPhone,
    lines: orderLinesOf(checkout.cart),
    breakdown: money,
    shipping: checkout.shipping,
    billing: checkout.billing,
    etaMinDays: place.etaMinDays,
    etaMaxDays: place.etaMaxDays,
    note: checkout.note,
  });
  checkout.orderId = order.id;
  checkout.orderNumber = order.orderNumber;
  checkout.orders += 1;
  checkout.placed = money;
  checkout.status = 'COMPLETED';
  convertCart(checkout.cart);
  const result: PlaceOrderResultDto = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: 'CONFIRMED',
    paymentStatus: 'PENDING',
    provider: 'COD',
    providerOrderId: null,
    amountPaise: order.grandTotalPaise,
    currency: 'INR',
    keyId: null,
    prefill: { name: null, email: null, contact: null },
    requiresPayment: false,
  };
  return ok(result, 201);
}

/** F10 (backend `middleware/idempotency.ts`): replay, reused, in progress; failures release. */
async function idempotent(
  request: IncomingMessage,
  url: URL,
  body: Record<string, unknown>,
  run: () => Promise<Reply>,
): Promise<Reply> {
  const key = request.headers['idempotency-key'];
  if (typeof key !== 'string') return run();
  if (key.length < 8 || key.length > 200) {
    return fail(422, 'VALIDATION_ERROR', 'Idempotency-Key must be between 8 and 200 characters');
  }
  const scoped = `checkout-place:${key}`;
  const principal = ownedCart(request).customerId;
  // The hash covers the body and the query, not the path (F10).
  const hash = JSON.stringify([body, url.search]);
  const row = keys.get(scoped);
  if (row) {
    if (row.principal !== principal || row.hash !== hash) {
      return fail(
        409,
        'IDEMPOTENCY_KEY_REUSED',
        'This Idempotency-Key was already used with a different request',
      );
    }
    for (let waited = 0; row.running && waited < 2_000; waited += 25) await sleep(25);
    if (row.running) {
      return fail(409, 'IDEMPOTENCY_IN_PROGRESS', 'An identical request is still being processed');
    }
    return {
      status: row.status ?? 200,
      body: row.body,
      headers: { 'idempotent-replay': 'true' },
    };
  }
  const entry: {
    principal: string | null;
    hash: string;
    running: boolean;
    status?: number;
    body?: unknown;
  } = { principal, hash, running: true };
  keys.set(scoped, entry);
  const reply = await run();
  if (reply.status >= 200 && reply.status < 300) {
    entry.running = false;
    entry.status = reply.status;
    entry.body = reply.body;
  } else {
    keys.delete(scoped);
  }
  return reply;
}

/* ---------------------------------------------------------------- HTTP */

export function isCheckoutPath(pathname: string): boolean {
  return (
    pathname.startsWith(`${API}/checkout/`) ||
    pathname === `${API}/orders/track` ||
    pathname.startsWith(`${API}/track/shipments/`) ||
    pathname === '/__checkout'
  );
}

/**
 * 13A (D80): `GET /track/shipments/{awb}` as backend `550a715` answers it: the params schema first
 * (`z.string().trim().min(3).max(60)`: 400 VALIDATION_ERROR), its own limiter (BC-32: 429
 * RATE_LIMITED; here the fixture AWB `RATELIMITED`), then a fixture shipment or 404. `UNAVAILABLE`
 * answers 503, so a test can see the API down.
 */
function trackShipment(raw: string): Reply {
  let awb: string;
  try {
    awb = decodeURIComponent(raw).trim();
  } catch {
    awb = '';
  }
  if (awb.length < 3 || awb.length > 60) {
    return fail(400, 'VALIDATION_ERROR', 'Invalid request', [
      {
        path: ['awb'],
        message: 'The tracking number must have 3 to 60 characters',
        location: 'params',
        code: awb.length < 3 ? 'too_small' : 'too_big',
      },
    ]);
  }
  if (awb.toUpperCase() === 'RATELIMITED') {
    return fail(429, 'RATE_LIMITED', 'Too many attempts — try again in 60s.');
  }
  if (awb.toUpperCase() === 'UNAVAILABLE') {
    return fail(503, 'SERVICE_UNAVAILABLE', 'The service is not ready');
  }
  const found = publicShipment(awb);
  return found ? ok(found) : fail(404, 'NOT_FOUND', 'No shipment with that tracking number');
}

async function route(request: IncomingMessage, url: URL): Promise<Reply> {
  const method = request.method ?? 'GET';
  const { pathname } = url;
  const shipment = /^\/api\/v1\/track\/shipments\/([^/]+)$/.exec(pathname);
  if (shipment) {
    return method === 'GET'
      ? trackShipment(shipment[1] ?? '')
      : fail(405, 'METHOD_NOT_ALLOWED', 'The fake API does not take this request');
  }
  const body = method === 'GET' ? {} : await readJson(request);

  // Test control: steer one session.
  if (pathname === '/__checkout' && method === 'POST') {
    const checkout = checkouts.get(String(body.session));
    if (!checkout) return fail(404, 'NOT_FOUND', 'No such fixture checkout');
    if (typeof body.failPlace === 'string') checkout.failNext = body.failPlace;
    if (typeof body.failRejection === 'string') checkout.failRejection = body.failRejection;
    if (typeof body.couponIssue === 'string' || body.couponIssue === null) {
      checkout.couponIssue = body.couponIssue as string | null;
    }
    if (typeof body.placing === 'boolean' && !checkout.orderId) {
      checkout.status = body.placing ? 'PLACING' : 'ACTIVE';
    }
    if (typeof body.slowPlaceMs === 'number') checkout.slowPlaceMs = body.slowPlaceMs;
    if (typeof body.codOff === 'boolean') checkout.codOff = body.codOff;
    return ok({
      steered: checkout.id,
      orderNumber: checkout.orderNumber,
      orders: checkout.orders,
      places: checkout.places,
    });
  }

  if (pathname === `${API}/orders/track` && method === 'POST') {
    const bad = refused(orderTrackSchema, body);
    if (bad) return bad;
    const orderNumber = text(body.orderNumber).toUpperCase();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : undefined;
    const phone =
      typeof body.phone === 'string'
        ? body.phone.replace(/[\s()-]/g, '').replace(/^\+/, '')
        : undefined;
    if (!/^[A-Z0-9/-]{4,40}$/.test(orderNumber) || (!email && !phone)) {
      return fail(422, 'VALIDATION_ERROR', 'Provide the email or phone on the order');
    }
    if (email === 'ratelimited@example.com') {
      return fail(429, 'RATE_LIMITED', 'Too many requests, please slow down');
    }
    const found = trackOrder({ orderNumber, email, phone });
    return found
      ? ok(found)
      : fail(404, 'NOT_FOUND', 'We could not find an order with those details');
  }

  if (method !== 'GET' && !csrfOk(request)) {
    return fail(403, 'CSRF_TOKEN_INVALID', 'Invalid CSRF token');
  }
  if (pathname === `${API}/checkout/init` && method === 'POST') {
    return refused(checkoutInitSchema, body) ?? init(request, body);
  }

  const match = /^\/api\/v1\/checkout\/([^/]+)(\/place)?$/.exec(pathname);
  if (!match) return fail(404, 'NOT_FOUND', 'Route not found');
  const id = decodeURIComponent(match[1] ?? '');
  if (match[2] && method === 'POST') {
    return idempotent(request, url, body, async () => {
      const bad = refused(placeOrderSchema, body);
      if (bad) return bad;
      const checkout = owned(request, id);
      return checkout ? place(checkout, body) : missing();
    });
  }
  if (method === 'PATCH') {
    const bad = refused(checkoutPatchSchema, body);
    if (bad) return bad;
  }
  const checkout = owned(request, id);
  if (!checkout) return missing();
  if (method === 'GET') return ok(toDto(checkout));
  if (method === 'PATCH') return patch(checkout, body);
  return fail(405, 'METHOD_NOT_ALLOWED', 'The fake API does not take this request');
}

export async function handleCheckout(request: IncomingMessage, response: ServerResponse, url: URL) {
  const reply = await route(request, url);
  response.writeHead(reply.status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(reply.headers ?? {}),
  });
  response.end(JSON.stringify(reply.body));
}
