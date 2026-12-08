import type { IncomingMessage, ServerResponse } from 'node:http';

import { buildPaginationMeta } from '../../src/contracts/shared/types/api';
import { changePasswordSchema, closeAccountSchema } from '../../src/contracts/shared/schemas/auth';
import { orderCancelSchema } from '../../src/contracts/shared/schemas/order';
import type { CustomerDto, SessionDto } from '../../src/contracts/shared/types/auth';
import type { AddressDto, PincodeLookupDto } from '../../src/contracts/shared/types/cart';
import type { ShipmentTrackingDto } from '../../src/contracts/shared/types/fulfilment';
import type {
  OrderDto,
  OrderItemDto,
  OrderSummaryDto,
  OrderTimelineEntryDto,
} from '../../src/contracts/shared/types/order';
import type { PriceBreakdown } from '../../src/contracts/shared/types/pricing';

import { forgetCustomerCart, mergeGuestCart, seedCustomerCart } from './cart';
import {
  ACCESS_TTL_SECONDS,
  accessTokens,
  checkAccess,
  cookieOf,
  customers,
  families,
  refreshTokens,
  revokedFamilies,
  token,
  type Customer,
} from './identity';

/**
 * Prompt 10 A5: the customer routes as backend `bf82c0b` answers them (docs/prompts/
 * 10-auth-account.md §4): register, login (wrong, locked, blocked, rate-limited), refresh with
 * rotation and reuse detection without a grace window, logout, `/auth/me`, change password,
 * forgot and reset (`/version` reports mail `smtp` here), OTP (`sms`), addresses (limit, default,
 * versions, pincode lookup), orders (numbers with `/`), the explicit merge, CSRF on cookie writes.
 * The test control `POST /__account` reads the fake outbox (reset tokens, OTP codes) and steers
 * one customer (block, expire the access cookie, an address limit, a cart, an order's status).
 */
const API = '/api/v1';
const DAY = 86_400_000;
const NOW = '2026-12-04T00:00:00.000Z';
/** The refresh answer takes this long, so two tabs that do not wait for each other overlap. */
const REFRESH_DELAY_MS = 150;

type Reply = {
  status: number;
  body: unknown;
  cookies?: string[];
  raw?: { type: string; body: Buffer; disposition?: string };
};
const ok = (data: unknown, status = 200, cookies: string[] = []): Reply => ({
  status,
  body: { success: true, data, meta: null },
  cookies,
});
const fail = (status: number, code: string, message: string, details: unknown = null): Reply => ({
  status,
  body: { success: false, error: { code, message, details, traceId: 'fake' } },
});
/** The API's validation answer: its middleware names where each issue is and its zod code. */
const invalidBody = (
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; code: string; message: string }>,
): Reply =>
  fail(
    422,
    'VALIDATION_ERROR',
    'Request validation failed',
    issues.map((issue) => ({
      location: 'body',
      path: issue.path.map(String).join('.'),
      code: issue.code,
      message: issue.message,
    })),
  );

/* ---------------------------------------------------------------- fixtures */

export const FIXTURE_PASSWORD = 'fixture-password-1';
export const FIXTURE_ORDER = 'CW/2026-27/000123';

function addCustomer(
  email: string,
  name: string,
  status: CustomerDto['status'],
  extra: Partial<Customer> = {},
) {
  const id = `cus-${customers.size + 1}`;
  const customer: Customer = {
    dto: {
      id,
      name,
      email,
      phone: null,
      status,
      emailVerified: true,
      phoneVerified: false,
      marketingOptIn: false,
      acceptsWhatsapp: true,
      avatarMediaId: null,
      referralCode: null,
      createdAt: NOW,
      // BC-43 (backend `66d7056`): false for an account a one-time code made, until it sets one.
      get hasPassword() {
        return customer.password !== null;
      },
    },
    password: FIXTURE_PASSWORD,
    locked: false,
    addressMax: 20,
    ...extra,
  };
  customers.set(id, customer);
  return customer;
}

const asha = addCustomer('asha@example.com', 'Asha Rao', 'ACTIVE');
asha.dto.phone = '919876543210';
addCustomer('blocked@example.com', 'Blocked Fixture', 'BLOCKED');
addCustomer('locked@example.com', 'Locked Fixture', 'ACTIVE', { locked: true });
const RATE_LIMITED = 'ratelimited@example.com';
const COMMON = new Set(['password123', 'qwertyuiop', '1234567890']);

const addresses = new Map<string, AddressDto[]>();
const idempotent = new Map<string, Reply>();
const outbox = new Map<string, string>();
const resetTokens = new Map<string, string>();

/**
 * One-time codes as backend `dcd74fa` answers them (`otp.service.ts:40-152`, A-002): one challenge
 * per destination and purpose; every guess spends an attempt before the code is compared; past the
 * cap the code is burnt (429 OTP_ATTEMPTS_EXCEEDED); a wrong or missing code is 400 OTP_INVALID.
 * Asking for more codes than the hour allows is 429 OTP_RATE_LIMITED: the fixture destination
 * `otp-limit@example.com` is always past it, so a test can meet it without spending anyone's hour.
 */
const OTP_MAX_ATTEMPTS = 5;
const OTP_LIMITED = 'otp-limit@example.com';
const challenges = new Map<string, { code: string; attempts: number }>();
const challengeKey = (purpose: string, destination: string) =>
  `${purpose}:${destination.trim().toLowerCase()}`;

/** Backend `c2ec7b5`: a wrong code names its field (`code`; `emailCode`/`phoneCode` on a contact change). */
function verifyCode(
  destination: string,
  code: string,
  purpose: string,
  field = 'code',
): Reply | null {
  const key = challengeKey(purpose, destination);
  const challenge = challenges.get(key);
  if (!challenge) return fail(400, 'OTP_INVALID', 'That code is invalid or has expired', { field });
  challenge.attempts += 1;
  if (challenge.code === code) {
    challenges.delete(key);
    return null;
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    challenges.delete(key);
    return fail(429, 'OTP_ATTEMPTS_EXCEEDED', 'Too many attempts — request a new code');
  }
  return fail(400, 'OTP_INVALID', 'That code is invalid or has expired', {
    field,
    attemptsRemaining: OTP_MAX_ATTEMPTS - challenge.attempts,
  });
}

const PLACES: Record<string, Pick<PincodeLookupDto, 'city' | 'state' | 'stateCode'>> = {
  '560001': { city: 'Bengaluru', state: 'Karnataka', stateCode: 'KA' },
  '110001': { city: 'New Delhi', state: 'Delhi', stateCode: 'DL' },
  '400001': { city: 'Mumbai', state: 'Maharashtra', stateCode: 'MH' },
};

function lookup(pincode: string): PincodeLookupDto {
  const place = PLACES[pincode];
  return {
    pincode,
    city: place?.city ?? null,
    state: place?.state ?? null,
    stateCode: place?.stateCode ?? null,
    isServiceable: Boolean(place),
    codAvailable: Boolean(place),
    etaMinDays: place ? 3 : null,
    etaMaxDays: place ? 6 : null,
    zoneCode: place ? 'Z1' : null,
    zoneName: place ? 'Fixture zone' : null,
    matchedBy: place ? 'PINCODE' : 'NONE',
  };
}

function address(id: string, fields: Partial<AddressDto>): AddressDto {
  return {
    id,
    label: null,
    type: 'HOME',
    usage: 'BOTH',
    fullName: 'Asha Rao',
    phone: '9876543210',
    altPhone: null,
    line1: '12 Lake Road',
    line2: null,
    landmark: null,
    city: 'Bengaluru',
    state: 'Karnataka',
    stateCode: 'KA',
    pincode: '560001',
    country: 'IN',
    isDefaultShipping: false,
    isDefaultBilling: false,
    deliveryInstructions: null,
    isVerified: false,
    serviceability: null,
    version: 0,
    ...fields,
  };
}
addresses.set(asha.dto.id, [
  address('addr-1', { label: 'Home', isDefaultShipping: true, isDefaultBilling: true }),
  address('addr-2', {
    label: 'Office',
    type: 'OFFICE',
    line1: '4th Floor, 21 MG Road',
    pincode: '400001',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: 'MH',
  }),
]);

const item = (position: number, name: string, unit: number, qty: number): OrderItemDto => ({
  id: `oi-${position}`,
  productId: `prod-${position}`,
  variantId: null,
  sku: `CW-FIX-${position}`,
  productName: name,
  variantName: null,
  brandName: null,
  imageUrl: null,
  optionLabels: [{ label: 'Finish', value: 'Walnut' }],
  qty,
  unitPricePaise: unit,
  baseUnitPricePaise: unit,
  lineSubtotalPaise: unit * qty,
  lineDiscountPaise: 0,
  taxablePaise: unit * qty,
  taxPaise: 0,
  taxRateBp: 1800,
  cgstPaise: 0,
  sgstPaise: 0,
  igstPaise: 0,
  hsnCode: null,
  lineTotalPaise: unit * qty,
  components: [],
  isMadeToOrder: false,
  leadTimeDays: null,
  fulfilledQty: 0,
  cancelledQty: 0,
  refundedQty: 0,
  refundedAmountPaise: 0,
  position,
});

interface FixtureOrder {
  /** Null for a guest's order (Prompt 11): tracked by its contact instead (F11). */
  customerId: string | null;
  guestEmail: string | null;
  guestPhone: string | null;
  dto: OrderDto;
  timeline: OrderTimelineEntryDto[];
  /** As `GET /me/orders/{n}/shipments` answers: the shared type since BC-34 (`29227b1`). */
  shipments: ShipmentTrackingDto[];
  /** A TAX_INVOICE was issued (`GET /me/orders/{n}/documents`, `/invoice`). */
  invoice: string | null;
  /** A-016: the next cancel crosses a payment that just came through (test control). */
  payNextCancel?: boolean;
}
const orders = new Map<string, FixtureOrder>();

/** Backend `cancelRule.ts` (BC-9, `3fab82c`): the one rule behind `OrderDto.cancellable`. */
const CANCEL_BLOCKED: Record<OrderDto['status'], OrderDto['cancelBlockedReason']> = {
  DRAFT: 'NOT_PLACED',
  PENDING_PAYMENT: null,
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  CONFIRMED: null,
  PROCESSING: null,
  READY_TO_SHIP: 'DISPATCHED',
  SHIPPED: 'DISPATCHED',
  OUT_FOR_DELIVERY: 'DISPATCHED',
  DELIVERED: 'DELIVERED',
  RETURN_REQUESTED: 'DELIVERED',
  RETURNED: 'DELIVERED',
  PARTIALLY_REFUNDED: 'REFUNDED',
  REFUNDED: 'REFUNDED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
};

/**
 * Backend `d62f98f` (A-037): a shopper may cancel a CONFIRMED or PROCESSING order until `placedAt`
 * plus the payment settings' window (24 hours by default); PENDING_PAYMENT is not bound by it. The
 * fake's clock is its fixture date (`NOW`), so an order placed at `NOW` stays inside the window on
 * any day the suite runs, and one placed 30 hours before it is always past it.
 */
const CANCELLATION_WINDOW_MS = 24 * 60 * 60 * 1000;
const WINDOW_CLOSED_MESSAGE =
  'Orders can be cancelled online within 24 hours of being placed, and this one is past that. Contact us and we will help.';

export function cancelFlags(
  status: OrderDto['status'],
  fulfillmentStatus: OrderDto['fulfillmentStatus'],
  placedAt: string | null = null,
): Pick<OrderDto, 'cancellable' | 'cancelBlockedReason' | 'cancellableUntil'> {
  const blocked = CANCEL_BLOCKED[status] ?? null;
  if (blocked) return { cancellable: false, cancelBlockedReason: blocked, cancellableUntil: null };
  if (fulfillmentStatus === 'PARTIALLY_FULFILLED' || fulfillmentStatus === 'FULFILLED') {
    return { cancellable: false, cancelBlockedReason: 'DISPATCHED', cancellableUntil: null };
  }
  if ((status === 'CONFIRMED' || status === 'PROCESSING') && placedAt) {
    const until = Date.parse(placedAt) + CANCELLATION_WINDOW_MS;
    if (Date.parse(NOW) > until) {
      return { cancellable: false, cancelBlockedReason: 'WINDOW_CLOSED', cancellableUntil: null };
    }
    return {
      cancellable: true,
      cancelBlockedReason: null,
      cancellableUntil: new Date(until).toISOString(),
    };
  }
  return { cancellable: true, cancelBlockedReason: null, cancellableUntil: null };
}

/** An order's move to a new status, with its timeline row and the cancel rule asked again. */
function moveOrder(
  order: FixtureOrder,
  status: OrderDto['status'],
  actorType: OrderTimelineEntryDto['actorType'] = 'ADMIN_USER',
  note: string | null = null,
) {
  order.timeline.push({
    id: `tl-${order.dto.id}-${order.timeline.length + 1}`,
    fromStatus: order.dto.status,
    toStatus: status,
    note,
    actorType,
    actorName: null,
    isCustomerVisible: true,
    createdAt: NOW,
  });
  order.dto.status = status;
  order.dto.version += 1;
  Object.assign(order.dto, cancelFlags(status, order.dto.fulfillmentStatus, order.dto.placedAt));
}

/**
 * BC-9 (backend `order.service.ts:327-375`): the shopper's cancel. The body is validated first
 * (`orderCancelSchema`, strict); somebody else's order is 404; the one rule refuses with 409
 * ORDER_NOT_CANCELLABLE `{status, reason, cancellable}` (the list of cancellable statuses). A-016:
 * a payment that came through as the shopper cancelled (the fixture's `payNextCancel`) answers
 * 409 ORDER_CHANGED, and the order is CONFIRMED.
 */
function cancelOrder(customer: Customer, raw: string, body: Record<string, unknown>): Reply {
  const parsed = orderCancelSchema.safeParse(body);
  if (!parsed.success) return invalidBody(parsed.error.issues);
  const number = decodeURIComponent(raw).toUpperCase();
  const order = orders.get(number);
  if (!order || order.customerId !== customer.dto.id) {
    return fail(404, 'NOT_FOUND', 'Order not found', { orderNumber: number });
  }
  if (order.payNextCancel) {
    order.payNextCancel = false;
    order.dto.paymentStatus = 'CAPTURED';
    moveOrder(order, 'CONFIRMED', 'SYSTEM');
    return fail(
      409,
      'ORDER_CHANGED',
      'This order changed while you were working on it — reload and try again',
      { from: 'PENDING_PAYMENT', to: 'CANCELLED', actual: 'CONFIRMED' },
    );
  }
  const { cancellable, cancelBlockedReason } = cancelFlags(
    order.dto.status,
    order.dto.fulfillmentStatus,
    order.dto.placedAt,
  );
  if (!cancellable) {
    // `d62f98f`: past the window, the API's own message names it (window 0 has its own words).
    const message =
      cancelBlockedReason === 'WINDOW_CLOSED'
        ? WINDOW_CLOSED_MESSAGE
        : 'This order can no longer be cancelled online';
    return fail(409, 'ORDER_NOT_CANCELLABLE', message, {
      status: order.dto.status,
      reason: cancelBlockedReason,
      cancellable: Object.keys(CANCEL_BLOCKED).filter(
        (status) => CANCEL_BLOCKED[status as OrderDto['status']] === null,
      ),
    });
  }
  moveOrder(order, 'CANCELLED', 'CUSTOMER', parsed.data.note ?? parsed.data.reason);
  order.dto.cancelledAt = NOW;
  order.dto.cancelReason = parsed.data.reason;
  return ok(order.dto);
}

function addOrder(
  number: string,
  status: OrderDto['status'],
  placedAt: string,
  items: OrderItemDto[],
  owner: Customer = asha,
) {
  const subtotal = items.reduce((sum, line) => sum + line.lineTotalPaise, 0);
  const shipping = 1_596_00;
  const fulfillmentStatus = status === 'DELIVERED' ? 'FULFILLED' : 'UNFULFILLED';
  const dto: OrderDto = {
    id: `ord-${orders.size + 1}`,
    orderNumber: number,
    status,
    paymentStatus: status === 'CANCELLED' ? 'REFUNDED' : 'CAPTURED',
    fulfillmentStatus,
    ...cancelFlags(status, fulfillmentStatus, placedAt),
    channel: 'WEB',
    currency: 'INR',
    isGuest: false,
    customerId: owner.dto.id,
    contactEmail: owner.dto.email,
    contactPhone: '9876543210',
    items,
    shippingAddress: {
      type: 'SHIPPING',
      fullName: owner.dto.name ?? 'Asha Rao',
      phone: '9876543210',
      altPhone: null,
      line1: '12 Lake Road',
      line2: null,
      landmark: null,
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: 'KA',
      pincode: '560001',
      country: 'IN',
      deliveryInstructions: null,
    },
    billingAddress: null,
    subtotalPaise: subtotal,
    discountPaise: 0,
    shippingPaise: shipping,
    taxPaise: 0,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: 0,
    roundingPaise: 0,
    grandTotalPaise: subtotal + shipping,
    totalSavingsPaise: 0,
    paidPaise: subtotal + shipping,
    refundedPaise: 0,
    duePaise: 0,
    couponCode: null,
    placeOfSupply: 'KA',
    breakdown: {} as OrderDto['breakdown'],
    pricingEngineVersion: 'fixture',
    customerNote: null,
    giftMessage: null,
    estimatedDeliveryMinDays: 3,
    estimatedDeliveryMaxDays: 6,
    placedAt,
    confirmedAt: placedAt,
    cancelledAt: status === 'CANCELLED' ? placedAt : null,
    cancelReason: null,
    // Phase 3 (`db9723e`): where a refund is; the fake never refunds (Prompt 15's words).
    refund: null,
    expiresAt: null,
    createdAt: placedAt,
    version: 0,
  };
  orders.set(number, {
    customerId: owner.dto.id,
    guestEmail: null,
    guestPhone: null,
    shipments: [],
    invoice: null,
    dto,
    timeline: [
      {
        id: `tl-${orders.size}-1`,
        fromStatus: null,
        toStatus: 'CONFIRMED',
        note: null,
        actorType: 'SYSTEM',
        actorName: null,
        isCustomerVisible: true,
        createdAt: placedAt,
      },
      ...(status === 'CONFIRMED'
        ? []
        : [
            {
              id: `tl-${orders.size}-2`,
              fromStatus: 'CONFIRMED' as const,
              toStatus: status,
              note: null,
              actorType: 'ADMIN_USER',
              actorName: null,
              isCustomerVisible: true,
              createdAt: placedAt,
            },
          ]),
    ],
  });
}
addOrder(FIXTURE_ORDER, 'DELIVERED', '2026-11-20T10:30:00.000Z', [
  item(1, 'Fixture lounge chair', 18_999_00, 1),
  item(2, 'Fixture bookshelf', 12_990_00, 2),
]);
addOrder('CW/2026-27/000118', 'SHIPPED', '2026-11-12T08:00:00.000Z', [
  item(3, 'Fixture dining table', 42_500_00, 1),
]);
addOrder('CW/2026-27/000101', 'CANCELLED', '2026-10-02T14:15:00.000Z', [
  item(4, 'Fixture sofa', 74_500_00, 1),
]);

function shipmentFor(order: FixtureOrder, delivered: boolean): ShipmentTrackingDto {
  return {
    shipmentNumber: `SHP-${order.dto.orderNumber.slice(-6)}`,
    status: delivered ? 'DELIVERED' : 'IN_TRANSIT',
    courierName: 'Fixture Couriers',
    awbNumber: `FX${order.dto.orderNumber.slice(-6)}IN`,
    estimatedDeliveryAt: '2026-11-24T18:00:00.000Z',
    shippedAt: '2026-11-21T09:00:00.000Z',
    deliveredAt: delivered ? '2026-11-23T15:20:00.000Z' : null,
    items: order.dto.items.map((line) => ({
      qty: line.qty,
      sku: line.sku,
      productName: line.productName,
      variantName: line.variantName,
    })),
    timeline: [
      {
        status: 'IN_TRANSIT',
        description: 'Picked up from our workshop',
        location: 'Jodhpur',
        occurredAt: '2026-11-21T09:00:00.000Z',
      },
      ...(delivered
        ? [
            {
              status: 'DELIVERED' as const,
              description: 'Delivered',
              location: 'Bengaluru',
              occurredAt: '2026-11-23T15:20:00.000Z',
            },
          ]
        : []),
    ],
  };
}
for (const [number, delivered] of [
  [FIXTURE_ORDER, true],
  ['CW/2026-27/000118', false],
] as const) {
  const order = orders.get(number) as FixtureOrder;
  order.shipments = [shipmentFor(order, delivered)];
}
(orders.get(FIXTURE_ORDER) as FixtureOrder).invoice = 'INV/2026-27/000045';

/** A minimal, valid one-page PDF: what `GET /me/orders/{n}/invoice` streams in the fake. */
export const FIXTURE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);

/* ---------------------------------------------------------------- checkout's orders (Prompt 11) */

/** An address in a customer's book, for checkout's saved-address choice (F3). */
export const findAddress = (customerId: string, id: string) =>
  (addresses.get(customerId) ?? []).find((address) => address.id === id) ?? null;

let placedSequence = 500;

/** The order COD makes at place (F8): CONFIRMED, payment PENDING, the session's money. */
export function placeFakeOrder(input: {
  customerId: string | null;
  guestEmail: string | null;
  guestPhone: string | null;
  lines: Array<{
    name: string;
    variantName: string | null;
    sku: string;
    qty: number;
    unitPaise: number;
    totalPaise: number;
  }>;
  breakdown: PriceBreakdown;
  shipping: OrderDto['shippingAddress'];
  billing: OrderDto['billingAddress'];
  etaMinDays: number | null;
  etaMaxDays: number | null;
  note: string | null;
}): OrderDto {
  placedSequence += 1;
  const number = `CW/2026-27/${String(placedSequence).padStart(6, '0')}`;
  const placedAt = new Date().toISOString();
  const customer = input.customerId ? customers.get(input.customerId) : undefined;
  const dto: OrderDto = {
    id: `ord-${orders.size + 1}`,
    orderNumber: number,
    status: 'CONFIRMED',
    paymentStatus: 'PENDING',
    fulfillmentStatus: 'UNFULFILLED',
    ...cancelFlags('CONFIRMED', 'UNFULFILLED', placedAt),
    channel: 'WEB',
    currency: 'INR',
    isGuest: input.customerId === null,
    customerId: input.customerId,
    contactEmail: customer?.dto.email ?? input.guestEmail,
    contactPhone: customer?.dto.phone ?? input.guestPhone,
    items: input.lines.map((line, index) => ({
      ...item(index + 1, line.name, line.unitPaise, line.qty),
      sku: line.sku,
      variantName: line.variantName,
      lineTotalPaise: line.totalPaise,
    })),
    shippingAddress: input.shipping,
    billingAddress: input.billing,
    subtotalPaise: input.breakdown.subtotalPaise,
    discountPaise: input.breakdown.discountPaise,
    shippingPaise: input.breakdown.shippingPaise,
    taxPaise: input.breakdown.taxPaise,
    // A-076: the order keeps the heads its breakdown was priced with.
    cgstPaise: input.breakdown.taxSplit.cgstPaise,
    sgstPaise: input.breakdown.taxSplit.sgstPaise,
    igstPaise: input.breakdown.taxSplit.igstPaise,
    roundingPaise: input.breakdown.roundingPaise,
    grandTotalPaise: input.breakdown.grandTotalPaise,
    totalSavingsPaise: input.breakdown.totalSavingsPaise,
    paidPaise: 0,
    refundedPaise: 0,
    duePaise: input.breakdown.grandTotalPaise,
    couponCode: input.breakdown.appliedCouponCode ?? null,
    placeOfSupply: 'KA',
    // The whole frozen breakdown, as the API keeps it with the order (fidelity, 12B).
    breakdown: input.breakdown,
    pricingEngineVersion: 'fixture',
    customerNote: input.note,
    giftMessage: null,
    estimatedDeliveryMinDays: input.etaMinDays,
    estimatedDeliveryMaxDays: input.etaMaxDays,
    placedAt,
    confirmedAt: placedAt,
    cancelledAt: null,
    cancelReason: null,
    refund: null,
    expiresAt: null,
    createdAt: placedAt,
    version: 0,
  };
  orders.set(number, {
    customerId: input.customerId,
    guestEmail: input.customerId ? null : input.guestEmail,
    guestPhone: input.customerId ? null : input.guestPhone,
    dto,
    shipments: [],
    invoice: null,
    timeline: [
      {
        id: `tl-${orders.size}-1`,
        fromStatus: 'PENDING_PAYMENT',
        toStatus: 'CONFIRMED',
        note: null,
        actorType: 'SYSTEM',
        actorName: null,
        isCustomerVisible: true,
        createdAt: placedAt,
      },
    ],
  });
  return dto;
}

/**
 * `POST /orders/track` (backend `order.service.ts:248-296`): the number plus the guest's contact,
 * or the customer's account email or phone; any mismatch is the same 404.
 */
export function trackOrder(input: { orderNumber: string; email?: string; phone?: string }) {
  const order = orders.get(input.orderNumber.trim().toUpperCase());
  if (!order) return null;
  const customer = order.customerId ? customers.get(order.customerId) : undefined;
  const contacts = customer
    ? [customer.dto.email, customer.dto.phone]
    : [order.guestEmail, order.guestPhone];
  const matches = contacts.some(
    (value) =>
      Boolean(value) &&
      ((input.email && value?.toLowerCase() === input.email.toLowerCase()) ||
        (input.phone && value === input.phone)),
  );
  if (!matches) return null;
  const { dto } = order;
  return {
    orderNumber: dto.orderNumber,
    status: dto.status,
    fulfillmentStatus: dto.fulfillmentStatus,
    placedAt: dto.placedAt,
    estimatedDeliveryMinDays: dto.estimatedDeliveryMinDays,
    estimatedDeliveryMaxDays: dto.estimatedDeliveryMaxDays,
    itemCount: dto.items.length,
    grandTotalPaise: dto.grandTotalPaise,
    timeline: order.timeline.filter((entry) => entry.isCustomerVisible),
    shippingCity: dto.shippingAddress?.city ?? null,
  };
}

/**
 * 13A (D80): `GET /track/shipments/{awb}` (backend `fulfilment.controller.ts` `trackByAwb`,
 * `shipment.service.ts` `toPublicTrackingDto`): a fixture shipment found by its AWB (MySQL
 * compares it without case), answered as the public timeline: no shipment number, no shipped date,
 * no items, nothing that names the buyer.
 */
export function publicShipment(awb: string) {
  const wanted = awb.toLowerCase();
  for (const order of orders.values()) {
    for (const shipment of order.shipments) {
      if (shipment.awbNumber?.toLowerCase() !== wanted) continue;
      return {
        awbNumber: shipment.awbNumber,
        status: shipment.status,
        courierName: shipment.courierName,
        estimatedDeliveryAt: shipment.estimatedDeliveryAt,
        deliveredAt: shipment.deliveredAt,
        timeline: shipment.timeline,
      };
    }
  }
  return null;
}

const summaryOf = ({ dto }: FixtureOrder): OrderSummaryDto => ({
  id: dto.id,
  orderNumber: dto.orderNumber,
  status: dto.status,
  paymentStatus: dto.paymentStatus,
  itemCount: dto.items.length,
  grandTotalPaise: dto.grandTotalPaise,
  placedAt: dto.placedAt,
  createdAt: dto.createdAt,
  firstItemName: dto.items[0]?.productName ?? null,
  firstItemImageUrl: null,
});

/* ---------------------------------------------------------------- cookies and tokens */

const expires = (ms: number) => new Date(Date.now() + ms).toUTCString();
const clearCookies = () =>
  ['cw_cus_at', 'cw_cus_rt', 'cw_cus_csrf'].map(
    (name) =>
      `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT${name === 'cw_cus_csrf' ? '' : '; HttpOnly'}; SameSite=Lax`,
  );

function issue(customerId: string, family: string, csrf: string | null): string[] {
  const at = token('at-');
  const rt = token('rt-');
  accessTokens.set(at, { customerId, family, expiresAt: Date.now() + ACCESS_TTL_SECONDS * 1000 });
  refreshTokens.set(rt, { customerId, family, used: false });
  return [
    `cw_cus_at=${at}; Path=/; Max-Age=${ACCESS_TTL_SECONDS}; HttpOnly; SameSite=Lax`,
    `cw_cus_rt=${rt}; Path=/; Expires=${expires(30 * DAY)}; HttpOnly; SameSite=Lax`,
    `cw_cus_csrf=${csrf ?? token('csrf-')}; Path=/; Expires=${expires(30 * DAY)}; SameSite=Lax`,
  ];
}

function revokeFamily(family: string) {
  revokedFamilies.add(family);
}

const agentOf = (request: IncomingMessage) => {
  const agent = request.headers['user-agent'];
  return typeof agent === 'string' && agent ? agent : null;
};

/** BC-27: the customer's live sessions as `SessionDto`, latest renewal first. */
function sessionsOf(customerId: string, current: string): SessionDto[] {
  return [...families]
    .filter(([id, family]) => family.customerId === customerId && !revokedFamilies.has(id))
    .map(([id, family]) => ({
      id,
      familyId: id,
      deviceLabel: family.deviceLabel,
      ip: null,
      userAgent: family.userAgent,
      createdAt: family.createdAt,
      expiresAt: new Date(
        Date.parse(family.lastUsedAt ?? family.createdAt) + 30 * DAY,
      ).toISOString(),
      lastUsedAt: family.lastUsedAt,
      isCurrent: id === current,
    }))
    .sort((a, b) => (b.lastUsedAt ?? b.createdAt).localeCompare(a.lastUsedAt ?? a.createdAt));
}

const tokens = { accessToken: 'fake-access', expiresIn: ACCESS_TTL_SECONDS, tokenType: 'Bearer' };

/**
 * Sign-in answers like the API: the cookies, `{customer, tokens}`, and BC-26's `mergeReport` for
 * the guest cart the request named (its cookie then cleared); null when it named none.
 */
function signedIn(request: IncomingMessage, customer: Customer, status = 200, extra = {}): Reply {
  const family = token('fam-');
  families.set(family, {
    customerId: customer.dto.id,
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    userAgent: agentOf(request),
    deviceLabel: null,
  });
  const cookies = issue(customer.dto.id, family, null);
  const guest = cookieOf(request, 'cw_cart');
  const mergeReport = guest ? mergeGuestCart(guest, customer.dto.id) : null;
  if (mergeReport) {
    cookies.push('cw_cart=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax');
  }
  return ok({ customer: customer.dto, tokens, ...extra, mergeReport }, status, cookies);
}

const byEmail = (value: string) =>
  [...customers.values()].find((customer) => customer.dto.email === value.trim().toLowerCase());
const byIdentifier = (value: string) =>
  byEmail(value) ??
  [...customers.values()].find(
    (customer) =>
      customer.dto.phone && customer.dto.phone.endsWith(value.replace(/\D/g, '').slice(-10)),
  );

/**
 * A-001 (backend `customer-auth.service.ts:114-184`): what a freshly proven identifier means for
 * the account that carries it. Proven before: an ordinary sign-in. Unproven while the account has
 * another proven identifier: the claim leaves that account and the prover gets one of their own
 * (`customer: null`). Nothing on the account proven: the prover is the first, so the account is
 * claimed: every session signed out, the password and the other contact detail removed.
 */
function settleProof(
  customer: Customer,
  isEmail: boolean,
): { customer: Customer | null; claimed: boolean } {
  const { dto } = customer;
  if (isEmail ? dto.emailVerified : dto.phoneVerified) return { customer, claimed: false };
  if (isEmail ? dto.phoneVerified : dto.emailVerified) {
    if (isEmail) dto.email = null;
    else dto.phone = null;
    return { customer: null, claimed: false };
  }
  for (const session of [...accessTokens.values(), ...refreshTokens.values()]) {
    if (session.customerId === dto.id) revokeFamily(session.family);
  }
  customer.password = null;
  dto.status = 'ACTIVE';
  dto.emailVerified = isEmail;
  dto.phoneVerified = !isEmail;
  if (isEmail) dto.phone = null;
  else dto.email = null;
  return { customer, claimed: true };
}

function weak(password: string, customer: { email?: string | null }) {
  return (
    password.length < 10 ||
    COMMON.has(password.toLowerCase()) ||
    /^(.)\1+$/.test(password) ||
    (customer.email ? password.toLowerCase() === customer.email.toLowerCase() : false)
  );
}
/** Backend `c2ec7b5`: the policy's field is `newPassword` on change and reset, `password` at sign-up. */
const weakReply = (field: 'password' | 'newPassword') =>
  fail(422, 'VALIDATION_ERROR', 'Password is too common (raw)', {
    field,
    issues: ['is too common'],
  });

/** CSRF on a cookie-authenticated write (backend `csrf.service.ts:36-61`). */
function csrfOk(request: IncomingMessage): boolean {
  const relies = cookieOf(request, 'cw_cus_at') || cookieOf(request, 'cw_cus_rt');
  if (!relies) return true;
  const header = request.headers['x-csrf-token'];
  return typeof header === 'string' && header === cookieOf(request, 'cw_cus_csrf');
}

type Authed = { ok: true; customer: Customer; family: string } | { ok: false; reply: Reply };

function authenticate(request: IncomingMessage): Authed {
  const access = checkAccess(request);
  if (!access.ok) return { ok: false, reply: fail(401, access.code, 'raw') };
  if (access.customer.dto.status === 'BLOCKED') {
    return { ok: false, reply: fail(401, 'ACCOUNT_DISABLED', 'This account is not active') };
  }
  if (access.customer.locked) {
    return { ok: false, reply: fail(401, 'ACCOUNT_LOCKED', 'This account is temporarily locked') };
  }
  return { ok: true, customer: access.customer, family: access.token.family };
}

/* ---------------------------------------------------------------- HTTP */

export function isAccountPath(pathname: string): boolean {
  return (
    pathname.startsWith(`${API}/auth/`) ||
    pathname.startsWith(`${API}/me/addresses`) ||
    pathname.startsWith(`${API}/me/orders`) ||
    pathname.startsWith(`${API}/addresses/pincode/`) ||
    pathname === `${API}/cart/merge` ||
    pathname === '/__account'
  );
}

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

function send(response: ServerResponse, reply: Reply) {
  if (reply.raw) {
    response.writeHead(reply.status, {
      'content-type': reply.raw.type,
      'cache-control': 'no-store',
      ...(reply.raw.disposition ? { 'content-disposition': reply.raw.disposition } : {}),
    });
    response.end(reply.raw.body);
    return;
  }
  response.writeHead(reply.status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(reply.cookies && reply.cookies.length > 0 ? { 'set-cookie': reply.cookies } : {}),
  });
  response.end(JSON.stringify(reply.body));
}

const string = (value: unknown) => (typeof value === 'string' ? value : '');
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function control(body: Record<string, unknown>): Reply {
  if (typeof body.outbox === 'string') {
    return ok({ message: outbox.get(body.outbox.toLowerCase()) ?? null });
  }
  if (typeof body.unproven === 'string') {
    // A-001: an account whose email nobody has proven yet (registered, never confirmed).
    const email = body.unproven.trim().toLowerCase();
    if (byEmail(email)) return fail(409, 'CONFLICT', 'That fixture customer exists already');
    const created = addCustomer(email, 'Meera Iyer', 'ACTIVE');
    created.dto.emailVerified = false;
    return ok({ created: created.dto.id });
  }
  const customer = typeof body.email === 'string' ? byEmail(body.email) : undefined;
  if (typeof body.order === 'string' && (body.invoice === true || body.shipment === true)) {
    const order = orders.get(body.order);
    if (!order) return fail(404, 'NOT_FOUND', 'No such fixture order');
    if (body.invoice === true) order.invoice ??= `INV/2026-27/${order.dto.orderNumber.slice(-6)}`;
    if (body.shipment === true) order.shipments = [shipmentFor(order, false)];
    return ok({ order: body.order });
  }
  if (typeof body.order === 'string' && typeof body.status === 'string') {
    const order = orders.get(body.order);
    if (!order) return fail(404, 'NOT_FOUND', 'No such fixture order');
    moveOrder(order, body.status as OrderDto['status']);
    return ok({ order: body.order, status: body.status });
  }
  if (typeof body.order === 'string' && body.payNextCancel === true) {
    const order = orders.get(body.order);
    if (!order) return fail(404, 'NOT_FOUND', 'No such fixture order');
    order.payNextCancel = true;
    return ok({ order: body.order });
  }
  if (typeof body.order === 'string' && typeof body.placedHoursAgo === 'number') {
    // `d62f98f`: the window closes while the shopper is on the cancel page.
    const order = orders.get(body.order);
    if (!order) return fail(404, 'NOT_FOUND', 'No such fixture order');
    order.dto.placedAt = new Date(Date.parse(NOW) - body.placedHoursAgo * 3_600_000).toISOString();
    Object.assign(
      order.dto,
      cancelFlags(order.dto.status, order.dto.fulfillmentStatus, order.dto.placedAt),
    );
    return ok({ order: body.order });
  }
  if (!customer) return fail(404, 'NOT_FOUND', 'No such fixture customer');
  if (body.dropPassword === true) {
    // BC-43: the test's own customer as an account a code made (no password), already signed in.
    customer.password = null;
    return ok({ email: customer.dto.email });
  }
  if (isRecord(body.addOrder)) {
    // BC-9: an order of this test's own customer, in the status the test needs; `placedHoursAgo`
    // places it before the fixture date (`d62f98f`: 30 hours is past the cancellation window).
    const { number, status, placedHoursAgo } = body.addOrder;
    if (typeof number !== 'string' || typeof status !== 'string' || orders.has(number)) {
      return fail(409, 'CONFLICT', 'That fixture order exists already, or is not one');
    }
    const hours = typeof placedHoursAgo === 'number' ? placedHoursAgo : 0;
    addOrder(
      number,
      status as OrderDto['status'],
      new Date(Date.parse(NOW) - hours * 60 * 60 * 1000).toISOString(),
      [item(1, 'Fixture lounge chair', 18_999_00, 1)],
      customer,
    );
    const added = orders.get(number) as FixtureOrder;
    if (status === 'PENDING_PAYMENT') {
      // Placed and not yet paid: nothing confirmed it.
      Object.assign(added.dto, {
        paymentStatus: 'PENDING',
        paidPaise: 0,
        duePaise: added.dto.grandTotalPaise,
        confirmedAt: null,
      });
      added.timeline = added.timeline
        .slice(0, 1)
        .map((entry) => ({ ...entry, toStatus: 'PENDING_PAYMENT' as const }));
    }
    return ok({ order: number });
  }
  if (typeof body.block === 'boolean') customer.dto.status = body.block ? 'BLOCKED' : 'ACTIVE';
  if (typeof body.addressMax === 'number') customer.addressMax = body.addressMax;
  if (body.expireAccess) {
    for (const access of accessTokens.values()) {
      if (access.customerId === customer.dto.id) access.expiresAt = Date.now() - 1;
    }
  }
  if (Array.isArray(body.cart)) {
    seedCustomerCart(customer.dto.id, body.cart as Array<{ slug: string; qty: number }>);
  }
  if (typeof body.orders === 'number') {
    // A history of delivered orders, one a day back from today's fixture date.
    for (let n = 0; n < Math.min(body.orders, 200); n += 1) {
      const placedAt = new Date(Date.parse(NOW) - (n + 1) * DAY).toISOString();
      const number = `CW/2026-27/${String(500_000 + orders.size).padStart(6, '0')}`;
      addOrder(
        number,
        'DELIVERED',
        placedAt,
        [item(1, `History piece ${n + 1}`, 9_999_00, 1)],
        customer,
      );
    }
  }
  return ok({ steered: customer.dto.id });
}

async function route(request: IncomingMessage, url: URL): Promise<Reply> {
  const method = request.method ?? 'GET';
  const { pathname } = url;
  const body = method === 'GET' || method === 'DELETE' ? {} : await readJson(request);

  if (pathname === '/__account' && method === 'POST') return control(body);

  /* -------------------------------------------- sign-in */
  if (method === 'POST' && pathname === `${API}/auth/register`) {
    const email = string(body.email).trim().toLowerCase();
    const password = string(body.password);
    if (string(body.name).trim().length < 2 || !email.includes('@')) {
      return fail(422, 'VALIDATION_ERROR', 'Request validation failed', [
        { location: 'body', path: 'email', code: 'invalid_string' },
      ]);
    }
    if (byEmail(email))
      return fail(409, 'CONFLICT', 'An account with those details already exists', {
        field: 'email',
      });
    if (weak(password, { email })) return weakReply('password');
    const customer = addCustomer(email, string(body.name).trim(), 'ACTIVE', { password });
    customer.dto.marketingOptIn = body.marketingOptIn === true;
    customer.dto.acceptsWhatsapp = body.acceptsWhatsapp !== false;
    return signedIn(request, customer, 201);
  }
  if (method === 'POST' && pathname === `${API}/auth/login`) {
    const identifier = string(body.identifier);
    if (identifier.trim().toLowerCase() === RATE_LIMITED) {
      return fail(429, 'RATE_LIMITED', 'Too many requests, try again in a minute');
    }
    const customer = byIdentifier(identifier);
    // A blocked account is refused before its password is checked (backend `:104-108`).
    if (customer?.dto.status === 'BLOCKED') {
      return fail(403, 'ACCOUNT_DISABLED', 'This account has been blocked');
    }
    if (customer?.locked) return fail(401, 'ACCOUNT_LOCKED', 'Too many attempts — locked');
    if (!customer || !customer.password || customer.password !== string(body.password)) {
      return fail(401, 'INVALID_CREDENTIALS', 'Those details did not match an account');
    }
    return signedIn(request, customer);
  }
  if (method === 'POST' && pathname === `${API}/auth/refresh`) {
    await new Promise((resolve) => setTimeout(resolve, REFRESH_DELAY_MS));
    const presented = cookieOf(request, 'cw_cus_rt');
    if (!presented) return fail(401, 'NOT_AUTHENTICATED', 'No refresh token supplied');
    const found = refreshTokens.get(presented);
    if (!found || revokedFamilies.has(found.family)) {
      return fail(401, 'TOKEN_INVALID', 'raw');
    }
    if (found.used) {
      // Reuse: the whole family is revoked and the cookies cleared (no grace window).
      revokeFamily(found.family);
      return {
        ...fail(401, 'TOKEN_REUSE', 'Refresh token reuse detected'),
        cookies: clearCookies(),
      };
    }
    found.used = true;
    const customer = customers.get(found.customerId);
    if (!customer || customer.dto.status === 'BLOCKED') {
      revokeFamily(found.family);
      return {
        ...fail(401, 'ACCOUNT_DISABLED', 'This account is not active'),
        cookies: clearCookies(),
      };
    }
    // BC-27: a renewal is the session's latest use, from the device that renewed it.
    const renewed = families.get(found.family);
    if (renewed) {
      renewed.lastUsedAt = new Date().toISOString();
      renewed.userAgent = agentOf(request) ?? renewed.userAgent;
    }
    return ok(
      { customer: customer.dto, tokens },
      200,
      issue(customer.dto.id, found.family, cookieOf(request, 'cw_cus_csrf')),
    );
  }
  if (method === 'POST' && pathname === `${API}/auth/logout`) {
    if (!csrfOk(request)) return fail(403, 'CSRF_TOKEN_INVALID', 'raw');
    const presented = cookieOf(request, 'cw_cus_rt');
    const family = presented ? refreshTokens.get(presented)?.family : undefined;
    const access = checkAccess(request);
    if (family) revokeFamily(family);
    else if (access.ok) revokeFamily(access.token.family);
    return ok({ loggedOut: true }, 200, clearCookies());
  }
  if (method === 'POST' && pathname === `${API}/auth/forgot-password`) {
    const customer = byEmail(string(body.email));
    if (customer) {
      const reset = token('reset-');
      resetTokens.set(reset, customer.dto.id);
      outbox.set(customer.dto.email ?? '', reset);
    }
    return ok({ sent: true });
  }
  if (method === 'POST' && pathname === `${API}/auth/reset-password`) {
    const customerId = resetTokens.get(string(body.token));
    const customer = customerId ? customers.get(customerId) : undefined;
    if (!customer) return fail(400, 'TOKEN_INVALID', 'This link is invalid or has expired');
    if (weak(string(body.newPassword), customer.dto)) return weakReply('newPassword');
    resetTokens.delete(string(body.token));
    customer.password = string(body.newPassword);
    for (const refresh of refreshTokens.values()) {
      if (refresh.customerId === customer.dto.id) revokeFamily(refresh.family);
    }
    return ok({ reset: true });
  }
  if (method === 'POST' && pathname === `${API}/auth/otp/request`) {
    const destination = (string(body.email) || string(body.phone)).trim().toLowerCase();
    const purpose = string(body.purpose) || 'LOGIN';
    const existing = byIdentifier(destination);
    if (existing?.dto.status === 'BLOCKED') {
      return fail(403, 'ACCOUNT_DISABLED', 'This account has been blocked');
    }
    if (destination === OTP_LIMITED) {
      return fail(429, 'OTP_RATE_LIMITED', 'Too many codes requested — try again later');
    }
    const code = '246810';
    challenges.set(challengeKey(purpose, destination), { code, attempts: 0 });
    outbox.set(destination, code);
    return ok({
      destination: destination.replace(/^(.{2}).*(.{2})$/, '$1•••$2'),
      channel: body.email ? 'EMAIL' : 'SMS',
      expiresInSeconds: 600,
      resendAfterSeconds: 30,
    });
  }
  if (method === 'POST' && pathname === `${API}/auth/otp/verify`) {
    // A code that confirms a new contact detail proves the detail, not who may sign in with it.
    if (string(body.purpose) === 'CONTACT_CHANGE') {
      return fail(
        422,
        'VALIDATION_ERROR',
        'This code confirms a new email or phone number; it cannot sign in',
        { field: 'purpose' },
      );
    }
    const destination = string(body.destination).trim().toLowerCase();
    const refused = verifyCode(destination, string(body.code), string(body.purpose) || 'LOGIN');
    if (refused) return refused;
    const isEmail = destination.includes('@');
    const found = byIdentifier(destination);
    if (found?.dto.status === 'BLOCKED') {
      return fail(403, 'ACCOUNT_DISABLED', 'This account has been blocked');
    }
    if (found?.locked)
      return fail(401, 'ACCOUNT_LOCKED', 'Too many attempts — this account is locked');
    const settled = found ? settleProof(found, isEmail) : { customer: null, claimed: false };
    if (settled.customer) {
      return signedIn(request, settled.customer, 200, {
        isNewAccount: false,
        claimed: settled.claimed,
      });
    }
    // One flow for sign-in and sign-up: a proven destination with no account gets one.
    const created = addCustomer(isEmail ? destination : '', 'New customer', 'ACTIVE', {
      password: null,
    });
    created.dto.name = null;
    created.dto.emailVerified = isEmail;
    created.dto.phoneVerified = !isEmail;
    if (!isEmail) {
      created.dto.email = null;
      created.dto.phone = destination;
    }
    return signedIn(request, created, 200, { isNewAccount: true, claimed: false });
  }

  /* -------------------------------------------- the customer's own */
  const pin = /^\/api\/v1\/addresses\/pincode\/([^/]+)$/.exec(pathname);
  if (pin && method === 'GET') {
    const pincode = pin[1] ?? '';
    if (!/^[1-9][0-9]{5}$/.test(pincode)) return fail(422, 'VALIDATION_ERROR', 'pincode');
    return ok(lookup(pincode));
  }

  const authed = authenticate(request);
  if (!authed.ok) return authed.reply;
  const { customer } = authed;
  if (method !== 'GET' && !csrfOk(request)) return fail(403, 'CSRF_TOKEN_INVALID', 'raw');

  if (pathname === `${API}/cart/merge` && method === 'POST') {
    const report = mergeGuestCart(cookieOf(request, 'cw_cart'), customer.dto.id);
    return ok(
      report,
      200,
      report.merged
        ? ['cw_cart=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax']
        : [],
    );
  }
  if (pathname === `${API}/auth/me`) {
    if (method === 'GET') return ok({ customer: customer.dto });
    if (method === 'PATCH') {
      // Backend `customer-auth.service.ts:533-575`: the form sends the current email and phone
      // back with every save; only a different value is a change, and only a change needs proving.
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : undefined;
      const phone = typeof body.phone === 'string' ? body.phone : undefined;
      const emailChanged = Boolean(email) && email !== (customer.dto.email ?? '').toLowerCase();
      const phoneChanged = Boolean(phone) && phone !== customer.dto.phone;
      if (emailChanged && byEmail(email ?? '')) {
        return fail(409, 'CONFLICT', 'That email address is already in use', { field: 'email' });
      }
      if (phoneChanged && [...customers.values()].some((other) => other.dto.phone === phone)) {
        return fail(409, 'CONFLICT', 'That phone number is already in use', { field: 'phone' });
      }
      // A-001: a new email or phone number is stored only with a code that was sent to it.
      const proofs = [
        { changed: emailChanged, destination: email ?? '', code: body.emailCode, field: 'email' },
        { changed: phoneChanged, destination: phone ?? '', code: body.phoneCode, field: 'phone' },
      ];
      for (const proof of proofs) {
        if (!proof.changed) continue;
        if (typeof proof.code !== 'string') {
          return fail(
            422,
            'CONTACT_VERIFICATION_REQUIRED',
            `Confirm the new ${proof.field === 'email' ? 'email address' : 'phone number'} with the code we send to it`,
            { field: proof.field, purpose: 'CONTACT_CHANGE' },
          );
        }
        const refused = verifyCode(
          proof.destination,
          proof.code,
          'CONTACT_CHANGE',
          proof.field === 'email' ? 'emailCode' : 'phoneCode',
        );
        if (refused) return refused;
      }
      if (typeof body.name === 'string') customer.dto.name = body.name.trim();
      if (emailChanged && email) {
        customer.dto.email = email;
        customer.dto.emailVerified = true;
      }
      if (phoneChanged && phone) {
        customer.dto.phone = phone;
        customer.dto.phoneVerified = true;
      }
      if (typeof body.marketingOptIn === 'boolean')
        customer.dto.marketingOptIn = body.marketingOptIn;
      if (typeof body.acceptsWhatsapp === 'boolean')
        customer.dto.acceptsWhatsapp = body.acceptsWhatsapp;
      return ok({ customer: customer.dto });
    }
  }
  /* BC-29 (backend `customer-auth.service.ts:652-700`): the customer closes their account. */
  if (pathname === `${API}/auth/me/close` && method === 'POST') {
    const parsed = closeAccountSchema.safeParse(body);
    if (!parsed.success) return invalidBody(parsed.error.issues);
    const input = parsed.data;
    if (input.password !== undefined) {
      if (!customer.password) {
        return fail(
          422,
          'VALIDATION_ERROR',
          'This account has no password: confirm with a one-time code',
          { field: 'password' },
        );
      }
      if (customer.password !== input.password) {
        return fail(401, 'INVALID_CREDENTIALS', 'That password is not right', {
          field: 'password',
        });
      }
    } else {
      const destination = (input.destination ?? '').trim().toLowerCase();
      const own = [customer.dto.email, customer.dto.phone].filter(
        (value): value is string => value !== null,
      );
      if (!own.some((value) => value.toLowerCase() === destination)) {
        return fail(422, 'VALIDATION_ERROR', 'Send the code to this account’s own email or phone', {
          field: 'destination',
        });
      }
      const refused = verifyCode(destination, input.code ?? '', 'ACCOUNT_CLOSE');
      if (refused) return refused;
    }
    // One transaction in the API: every session ends, the person is erased, the orders stay.
    for (const [id, family] of families) {
      if (family.customerId === customer.dto.id) revokeFamily(id);
    }
    Object.assign(customer.dto, {
      name: null,
      email: null,
      phone: null,
      status: 'CLOSED',
      emailVerified: false,
      phoneVerified: false,
      marketingOptIn: false,
    });
    customer.password = null;
    addresses.delete(customer.dto.id);
    forgetCustomerCart(customer.dto.id);
    return ok({ closed: true }, 200, clearCookies());
  }
  /* BC-27 (backend `customer-auth.service.ts:575-650`): the customer's own sessions. */
  if (pathname === `${API}/auth/sessions` && method === 'GET') {
    const page = Number(url.searchParams.get('page') ?? 1);
    const limit = Number(url.searchParams.get('limit') ?? 20);
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return fail(422, 'VALIDATION_ERROR', 'Request validation failed');
    }
    const all = sessionsOf(customer.dto.id, authed.family);
    return {
      status: 200,
      body: {
        success: true,
        data: all.slice((page - 1) * limit, page * limit),
        meta: buildPaginationMeta({ page, limit, total: all.length }),
      },
    };
  }
  if (pathname === `${API}/auth/sessions/revoke-others` && method === 'POST') {
    const others = sessionsOf(customer.dto.id, authed.family).filter((row) => !row.isCurrent);
    for (const row of others) revokeFamily(row.id);
    return ok({ sessionsRevoked: others.length });
  }
  const sessionMatch = /^\/api\/v1\/auth\/sessions\/([^/]+)$/.exec(pathname);
  if (sessionMatch && method === 'DELETE') {
    const id = decodeURIComponent(sessionMatch[1] ?? '');
    // Somebody else's, or an unknown one, is 404, never 403.
    if (families.get(id)?.customerId !== customer.dto.id) {
      return fail(404, 'NOT_FOUND', 'Session not found');
    }
    revokeFamily(id);
    // Ending this device's own session also clears its cookies, like a sign-out.
    return ok({ revoked: true }, 200, id === authed.family ? clearCookies() : []);
  }
  if (pathname === `${API}/auth/change-password` && method === 'POST') {
    // Backend `customer-auth.service.ts` changePassword: its schema asks for a `currentPassword`
    // always; the service checks it only when the account has a password (BC-43: an account a
    // code made sets its first one here).
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) return invalidBody(parsed.error.issues);
    if (customer.password !== null && customer.password !== parsed.data.currentPassword) {
      return fail(401, 'INVALID_CREDENTIALS', 'Your current password is incorrect', {
        field: 'currentPassword',
      });
    }
    if (weak(parsed.data.newPassword, customer.dto)) return weakReply('newPassword');
    customer.password = parsed.data.newPassword;
    for (const refresh of refreshTokens.values()) {
      if (refresh.customerId === customer.dto.id && refresh.family !== authed.family) {
        revokeFamily(refresh.family);
      }
    }
    return ok({ changed: true });
  }

  const list = addresses.get(customer.dto.id) ?? [];
  addresses.set(customer.dto.id, list);
  if (pathname === `${API}/me/addresses`) {
    if (method === 'GET') return ok(list);
    if (method === 'POST') {
      const key = request.headers['idempotency-key'];
      const replayKey = typeof key === 'string' ? `${customer.dto.id}:${key}` : null;
      const known = replayKey ? idempotent.get(replayKey) : undefined;
      if (known) return known;
      if (list.length >= customer.addressMax) {
        return fail(422, 'ADDRESS_LIMIT_REACHED', 'Address limit reached', {
          max: customer.addressMax,
        });
      }
      if (!/^[1-9][0-9]{5}$/.test(string(body.pincode)) || string(body.fullName).length < 2) {
        return fail(422, 'VALIDATION_ERROR', 'Request validation failed', [
          { location: 'body', path: 'pincode', code: 'invalid_string' },
        ]);
      }
      const created = address(`addr-${Date.now().toString(36)}${list.length}`, {
        ...(body as Partial<AddressDto>),
        isDefaultShipping: list.length === 0 || body.isDefaultShipping === true,
        isDefaultBilling: list.length === 0 || body.isDefaultBilling === true,
        version: 0,
      });
      if (created.isDefaultShipping) for (const other of list) other.isDefaultShipping = false;
      if (created.isDefaultBilling) for (const other of list) other.isDefaultBilling = false;
      list.push(created);
      const reply = ok(created, 201);
      if (replayKey) idempotent.set(replayKey, reply);
      return reply;
    }
  }
  const one = /^\/api\/v1\/me\/addresses\/([^/]+)(\/default)?$/.exec(pathname);
  if (one) {
    const found = list.find((entry) => entry.id === one[1]);
    if (!found) return fail(404, 'NOT_FOUND', 'Address not found');
    if (one[2] && method === 'POST') {
      const usage = url.searchParams.get('usage') ?? 'BOTH';
      for (const other of list) {
        if (usage !== 'BILLING') other.isDefaultShipping = other === found;
        if (usage !== 'SHIPPING') other.isDefaultBilling = other === found;
        other.version += 1;
      }
      return ok(found);
    }
    if (method === 'GET') return ok(found);
    if (method === 'PATCH') {
      if (body.version !== found.version) {
        return fail(409, 'STALE_RESOURCE', 'This address changed — reload', {
          currentVersion: found.version,
        });
      }
      Object.assign(found, body, { version: found.version + 1, id: found.id });
      return ok(found);
    }
    if (method === 'DELETE') {
      list.splice(list.indexOf(found), 1);
      return ok({ deleted: true });
    }
  }

  if (pathname === `${API}/me/orders` && method === 'GET') {
    // Backend `order.repository.ts:88-108`: newest first, drafts hidden, the shared paging meta.
    const status = url.searchParams.get('status');
    const page = Number(url.searchParams.get('page') ?? 1);
    const limit = Number(url.searchParams.get('limit') ?? 20);
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return fail(422, 'VALIDATION_ERROR', 'Request validation failed');
    }
    const mine = [...orders.values()]
      .filter(
        (order) =>
          order.customerId === customer.dto.id &&
          (status ? order.dto.status === status : order.dto.status !== 'DRAFT'),
      )
      .sort((a, b) => b.dto.createdAt.localeCompare(a.dto.createdAt));
    return {
      status: 200,
      body: {
        success: true,
        data: mine.slice((page - 1) * limit, page * limit).map(summaryOf),
        meta: buildPaginationMeta({ page, limit, total: mine.length }),
      },
    };
  }
  // One path segment: a `/` in the number arrives as %2F (backend `schemas/order.ts:125-134`).
  const orderMatch =
    /^\/api\/v1\/me\/orders\/([^/]+)(?:\/(timeline|shipments|documents|invoice))?$/.exec(pathname);
  if (orderMatch && method === 'GET') {
    const number = decodeURIComponent(orderMatch[1] ?? '').toUpperCase();
    const order = orders.get(number);
    if (!order || order.customerId !== customer.dto.id) {
      return fail(404, 'NOT_FOUND', 'Order not found');
    }
    switch (orderMatch[2]) {
      case 'timeline':
        return ok(order.timeline);
      case 'shipments':
        return ok(order.shipments);
      case 'documents':
        // Backend `document.controller.ts:13-33`: no URL, no mime type (BC-34).
        return ok(
          order.invoice
            ? [
                {
                  id: `doc-${order.dto.id}`,
                  type: 'TAX_INVOICE',
                  documentNumber: order.invoice,
                  totalPaise: order.dto.grandTotalPaise,
                  taxPaise: order.dto.taxPaise,
                  sizeBytes: FIXTURE_PDF.length,
                  checksum: 'fixture',
                  issuedAt: '2026-11-24T10:00:00.000Z',
                },
              ]
            : [],
        );
      case 'invoice':
        if (!order.invoice) return fail(404, 'NOT_FOUND', 'No invoice has been issued yet');
        return {
          status: 200,
          body: null,
          raw: {
            type: 'application/pdf',
            body: FIXTURE_PDF,
            disposition: `inline; filename="${order.invoice.replace(/\//g, '-')}.pdf"`,
          },
        };
      default:
        return ok(order.dto);
    }
  }
  const cancelMatch = /^\/api\/v1\/me\/orders\/([^/]+)\/cancel$/.exec(pathname);
  if (cancelMatch && method === 'POST') return cancelOrder(customer, cancelMatch[1] ?? '', body);
  return fail(405, 'METHOD_NOT_ALLOWED', 'The fake API does not take this request');
}

export async function handleAccount(request: IncomingMessage, response: ServerResponse, url: URL) {
  send(response, await route(request, url));
}
