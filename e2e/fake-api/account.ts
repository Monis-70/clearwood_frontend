import type { IncomingMessage, ServerResponse } from 'node:http';

import { buildPaginationMeta } from '../../src/contracts/shared/types/api';
import type { CustomerDto } from '../../src/contracts/shared/types/auth';
import type { AddressDto, PincodeLookupDto } from '../../src/contracts/shared/types/cart';
import type {
  OrderDto,
  OrderItemDto,
  OrderSummaryDto,
  OrderTimelineEntryDto,
} from '../../src/contracts/shared/types/order';

import { mergeGuestCart, seedCustomerCart } from './cart';
import {
  ACCESS_TTL_SECONDS,
  accessTokens,
  checkAccess,
  cookieOf,
  customers,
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
const otpCodes = new Map<string, string>();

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
  /** As `GET /me/orders/{n}/shipments` answers (backend `shipment.service.ts:159-182`). */
  shipments: unknown[];
  /** A TAX_INVOICE was issued (`GET /me/orders/{n}/documents`, `/invoice`). */
  invoice: string | null;
}
const orders = new Map<string, FixtureOrder>();

function addOrder(
  number: string,
  status: OrderDto['status'],
  placedAt: string,
  items: OrderItemDto[],
  owner: Customer = asha,
) {
  const subtotal = items.reduce((sum, line) => sum + line.lineTotalPaise, 0);
  const shipping = 1_596_00;
  const dto: OrderDto = {
    id: `ord-${orders.size + 1}`,
    orderNumber: number,
    status,
    paymentStatus: status === 'CANCELLED' ? 'REFUNDED' : 'CAPTURED',
    fulfillmentStatus: status === 'DELIVERED' ? 'FULFILLED' : 'UNFULFILLED',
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

function shipmentFor(order: FixtureOrder, delivered: boolean) {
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
              status: 'DELIVERED',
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
  breakdown: {
    subtotalPaise: number;
    discountPaise: number;
    shippingPaise: number;
    taxPaise: number;
    roundingPaise: number;
    grandTotalPaise: number;
    totalSavingsPaise: number;
    appliedCouponCode?: string;
  };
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
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: 0,
    roundingPaise: input.breakdown.roundingPaise,
    grandTotalPaise: input.breakdown.grandTotalPaise,
    totalSavingsPaise: input.breakdown.totalSavingsPaise,
    paidPaise: 0,
    refundedPaise: 0,
    duePaise: input.breakdown.grandTotalPaise,
    couponCode: input.breakdown.appliedCouponCode ?? null,
    placeOfSupply: 'KA',
    breakdown: {} as OrderDto['breakdown'],
    pricingEngineVersion: 'fixture',
    customerNote: input.note,
    giftMessage: null,
    estimatedDeliveryMinDays: input.etaMinDays,
    estimatedDeliveryMaxDays: input.etaMaxDays,
    placedAt,
    confirmedAt: placedAt,
    cancelledAt: null,
    cancelReason: null,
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

const tokens = { accessToken: 'fake-access', expiresIn: ACCESS_TTL_SECONDS, tokenType: 'Bearer' };

/** Sign-in answers like the API: the cookies, `{customer, tokens}`, and the silent merge. */
function signedIn(request: IncomingMessage, customer: Customer, status = 200, extra = {}): Reply {
  const cookies = issue(customer.dto.id, token('fam-'), null);
  const guest = cookieOf(request, 'cw_cart');
  if (guest) {
    // The API merges a guest cart it is sent and throws the report away (BC-26).
    mergeGuestCart(guest, customer.dto.id);
    cookies.push('cw_cart=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax');
  }
  return ok({ customer: customer.dto, tokens, ...extra }, status, cookies);
}

const byEmail = (value: string) =>
  [...customers.values()].find((customer) => customer.dto.email === value.trim().toLowerCase());
const byIdentifier = (value: string) =>
  byEmail(value) ??
  [...customers.values()].find(
    (customer) =>
      customer.dto.phone && customer.dto.phone.endsWith(value.replace(/\D/g, '').slice(-10)),
  );

function weak(password: string, customer: { email?: string | null }) {
  return (
    password.length < 10 ||
    COMMON.has(password.toLowerCase()) ||
    /^(.)\1+$/.test(password) ||
    (customer.email ? password.toLowerCase() === customer.email.toLowerCase() : false)
  );
}
const weakReply = () =>
  fail(422, 'VALIDATION_ERROR', 'Password is too common (raw)', {
    field: 'password',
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

function control(body: Record<string, unknown>): Reply {
  if (typeof body.outbox === 'string') {
    return ok({ message: outbox.get(body.outbox.toLowerCase()) ?? null });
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
    order.timeline.push({
      id: `tl-${order.timeline.length + 1}`,
      fromStatus: order.dto.status,
      toStatus: body.status as OrderDto['status'],
      note: null,
      actorType: 'ADMIN_USER',
      actorName: null,
      isCustomerVisible: true,
      createdAt: NOW,
    });
    order.dto.status = body.status as OrderDto['status'];
    return ok({ order: body.order, status: body.status });
  }
  if (!customer) return fail(404, 'NOT_FOUND', 'No such fixture customer');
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
      return fail(409, 'CONFLICT', 'An account with those details already exists');
    if (weak(password, { email })) return weakReply();
    const customer = addCustomer(email, string(body.name).trim(), 'ACTIVE', { password });
    customer.dto.marketingOptIn = body.marketingOptIn === true;
    customer.dto.acceptsWhatsapp = body.acceptsWhatsapp !== false;
    return signedIn(request, customer, 201, { isNewAccount: true });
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
    if (weak(string(body.newPassword), customer.dto)) return weakReply();
    resetTokens.delete(string(body.token));
    customer.password = string(body.newPassword);
    for (const refresh of refreshTokens.values()) {
      if (refresh.customerId === customer.dto.id) revokeFamily(refresh.family);
    }
    return ok({ reset: true });
  }
  if (method === 'POST' && pathname === `${API}/auth/otp/request`) {
    const destination = string(body.email) || string(body.phone);
    const code = '246810';
    otpCodes.set(destination.toLowerCase(), code);
    outbox.set(destination.toLowerCase(), code);
    return ok({
      destination: destination.replace(/^(.{2}).*(.{2})$/, '$1•••$2'),
      channel: body.email ? 'EMAIL' : 'SMS',
      expiresInSeconds: 600,
      resendAfterSeconds: 30,
    });
  }
  if (method === 'POST' && pathname === `${API}/auth/otp/verify`) {
    const destination = string(body.destination).toLowerCase();
    if (otpCodes.get(destination) !== string(body.code)) {
      return fail(401, 'INVALID_CREDENTIALS', 'That code is not valid');
    }
    otpCodes.delete(destination);
    const customer = byIdentifier(destination);
    if (!customer) return fail(401, 'INVALID_CREDENTIALS', 'That code is not valid');
    return signedIn(request, customer);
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
      const email = string(body.email).trim().toLowerCase();
      if (email && email !== customer.dto.email && byEmail(email)) {
        return fail(409, 'CONFLICT', 'That email is already used by another account');
      }
      if (typeof body.name === 'string') customer.dto.name = body.name.trim();
      if (email) customer.dto.email = email;
      if (typeof body.phone === 'string') customer.dto.phone = body.phone;
      if (typeof body.marketingOptIn === 'boolean')
        customer.dto.marketingOptIn = body.marketingOptIn;
      if (typeof body.acceptsWhatsapp === 'boolean')
        customer.dto.acceptsWhatsapp = body.acceptsWhatsapp;
      return ok({ customer: customer.dto });
    }
  }
  if (pathname === `${API}/auth/change-password` && method === 'POST') {
    if (customer.password !== string(body.currentPassword)) {
      return fail(401, 'INVALID_CREDENTIALS', 'Your current password is incorrect');
    }
    if (weak(string(body.newPassword), customer.dto)) return weakReply();
    customer.password = string(body.newPassword);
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
  return fail(405, 'METHOD_NOT_ALLOWED', 'The fake API does not take this request');
}

export async function handleAccount(request: IncomingMessage, response: ServerResponse, url: URL) {
  send(response, await route(request, url));
}
