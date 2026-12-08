import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  CartDto,
  CartIssueDto,
  CartLineDto,
  CartMergeReportDto,
  PriceChangeDto,
  SharedWishlistDto,
  WishlistDto,
} from '../../src/contracts/shared/types/cart';
import type { LineBreakdown, PriceBreakdown } from '../../src/contracts/shared/types/pricing';
import { gstFromInclusive } from '../../src/contracts/shared/money';

import { cardBySlug, knownCards } from './fixtures';
import { customerIdOf } from './identity';
import { lineProduct, serviceability, slugOfProduct, type LineProduct } from './pdp';

/**
 * Prompt 09 A5: the cart and wishlists as the backend answers them (backend `fc67b3e`, facts
 * 1–23 of docs/prompts/09-cart-wishlist.md), per `cw_cart` session:
 * - reads never mint the cookie; writes do (and refresh it); `GET /wishlists` mints like the API;
 * - `version` moves on every change and never on a read; every write except add and validate
 *   takes an optional `If-Match` and refuses an older version with 409 CART_CONFLICT
 *   `{ currentVersion }`, a malformed one with 422 (BC-24, backend `bf82c0b`
 *   `cart.controller.ts:57-72`); a 409 also comes from a lost race (`conflictNext`);
 * - the Idempotency-Key replays with `Idempotent-Replay: true`;
 * - issues with `autoFix`, price changes reported once, coupons, pincodes, saved for later;
 * - every amount is computed HERE (the fake is the API); the storefront only displays them.
 * Tests steer one cart through `POST /__cart` (stock, price, availability, a conflict, a slow or
 * failing write), so parallel workers never touch each other's carts.
 */

const API = '/api/v1';
const MAX_QTY = 3;
const NOW = '2026-12-03T00:00:00.000Z';

interface Line {
  id: string;
  slug: string;
  variantId: string;
  qty: number;
  saved: boolean;
  lastUnit: number;
  addedUnit: number;
}

interface Item {
  id: string;
  productId: string;
  slug: string;
  variantId: string | null;
  addedPrice: number;
  position: number;
}

interface List {
  id: string;
  name: string;
  isDefault: boolean;
  shareToken: string | null;
  items: Item[];
  version: number;
}

interface Session {
  id: string;
  /** Moves on every change (BC-24); a new cart is 0, like the API's. */
  version: number;
  lines: Line[];
  coupon: string | null;
  pincode: string | null;
  lists: List[];
  stock: Map<string, number>;
  price: Map<string, number>;
  unavailable: Set<string>;
  /** Coupon codes this test made disappear (`retireCoupon`), as if the admin deleted them. */
  retired: Set<string>;
  conflictNext: boolean;
  failNext: boolean;
  slowNextMs: number;
}

const sessions = new Map<string, Session>();
const replays = new Map<string, { hash: string; status: number; body: unknown }>();
let sequence = 0;
const next = (prefix: string) => `${prefix}${(sequence += 1)}`;

function newSession(): Session {
  const session: Session = {
    id: `fixturecart${randomBytes(9).toString('hex')}`,
    version: 0,
    lines: [],
    coupon: null,
    pincode: null,
    lists: [],
    stock: new Map(),
    price: new Map(),
    unavailable: new Set(),
    retired: new Set(),
    conflictNext: false,
    failNext: false,
    slowNextMs: 0,
  };
  sessions.set(session.id, session);
  return session;
}

/* ---------------------------------------------------------------- pricing (the fake's own) */

const product = (line: { slug: string; variantId: string | null }) =>
  lineProduct(line.slug, line.variantId) as LineProduct;
const unitOf = (session: Session, line: Line) =>
  session.price.get(line.slug) ?? product(line).variant.price;
const DEFAULT_STOCK: Record<string, number> = {
  IN_STOCK: 7,
  LOW_STOCK: 2,
  OUT_OF_STOCK: 0,
  PREORDER: 5,
  MADE_TO_ORDER: Number.POSITIVE_INFINITY,
};
const stockOf = (session: Session, line: Line) =>
  session.stock.get(line.slug) ?? DEFAULT_STOCK[product(line).variant.status] ?? 7;
const active = (session: Session) => session.lines.filter((line) => !line.saved);

/** The fixture coupons: FIXTURE10 (10 % off), FIXTUREOLD (expired), FIXTUREBIG (₹5,00,000 min). */
function judgeCoupon(code: string, subtotal: number, retired: ReadonlySet<string> = new Set()) {
  const upper = code.toUpperCase();
  // A code the test retired is gone, as if the admin deleted it (Prompt 09 B9, BC-25).
  if (retired.has(upper)) {
    return {
      valid: false as const,
      code: upper,
      rejectionCode: 'COUPON_NOT_FOUND',
      message: 'That coupon code does not exist',
    };
  }
  if (upper === 'FIXTURE10') return { valid: true as const, code: upper };
  if (upper === 'FIXTUREOLD') {
    return {
      valid: false as const,
      code: upper,
      rejectionCode: 'EXPIRED',
      message: 'This coupon expired on 1 Jan',
    };
  }
  if (upper === 'FIXTUREBIG') {
    return subtotal >= 5_00_000_00
      ? { valid: true as const, code: upper }
      : {
          valid: false as const,
          code: upper,
          rejectionCode: 'MIN_SUBTOTAL_NOT_MET',
          message: 'Spend ₹5,00,000 (raw)',
        };
  }
  return {
    valid: false as const,
    code: upper,
    rejectionCode: 'COUPON_NOT_FOUND',
    message: 'That coupon code does not exist',
  };
}

export function breakdownOf(session: Session): PriceBreakdown {
  const lines = active(session);
  // The real engine numbers a request's lines (backend `pricing.facade.ts:47`), and the cart pairs
  // them with its active lines by position (`cartPricing.service.ts:80-84`): never the line's id.
  const priced: LineBreakdown[] = lines.map((line, index) => {
    const unit = unitOf(session, line);
    const list = product(line).listPricePaise;
    const subtotal = unit * line.qty;
    // A-076 (backend `430edee`): GST per head on the taxable value the inclusive price holds, so
    // CGST and SGST are equal halves and taxable + tax is the price (`gstFromInclusive`).
    const heads = gstFromInclusive(subtotal, 1800, true);
    return {
      lineId: `L${index + 1}`,
      productId: product(line).card.id,
      variantId: line.variantId,
      qty: line.qty,
      baseUnitPaise: unit,
      unitPricePaise: unit,
      ...(list !== null ? { listPricePaise: list } : {}),
      components: [],
      subtotalPaise: subtotal,
      discountPaise: 0,
      taxablePaise: heads.taxablePaise,
      taxPaise: heads.taxPaise,
      taxRateBp: 1800,
      taxSplit: { cgstPaise: heads.cgstPaise, sgstPaise: heads.sgstPaise, igstPaise: 0 },
      hsnCode: '9403',
      totalPaise: subtotal,
      savingsPaise: list !== null && list > unit ? (list - unit) * line.qty : 0,
      savingsPercentBp: 0,
      isMadeToOrder: product(line).variant.status === 'MADE_TO_ORDER',
    };
  });
  const subtotal = priced.reduce((sum, line) => sum + line.subtotalPaise, 0);
  const coupon = session.coupon ? judgeCoupon(session.coupon, subtotal, session.retired) : null;
  const discount = coupon?.valid ? Math.floor(subtotal / 1000) * 100 : 0;
  const components: PriceBreakdown['components'] = [];
  let shipping = 0;
  if (priced.length > 0) {
    shipping = subtotal >= 1_00_000_00 ? 0 : 1_596_00;
  }
  // The engine adds the rate as a component only when it charges something
  // (`pricing.engine.ts:672-682`): free delivery is no component at all (fidelity, 12B).
  if (shipping > 0) {
    components.push({
      code: 'SHIP_STANDARD',
      label: 'Standard delivery (heavy)',
      kind: 'SHIPPING',
      amountPaise: shipping,
      sourceType: 'SHIPPING_RATE',
      sourceId: 'rate-standard',
      meta: { zone: 'Z1', method: 'STANDARD', etaMinDays: 3 },
    });
  }
  if (discount > 0) {
    components.push({
      code: `COUPON_${coupon?.code}`,
      label: `Coupon ${coupon?.code}`,
      kind: 'COUPON',
      amountPaise: -discount,
      sourceType: 'COUPON',
      sourceId: `coupon-${coupon?.code}`,
      meta: {},
    });
  }
  const raw = subtotal - discount + shipping;
  const grand = Math.round(raw / 100) * 100;
  // The engine rounds the total to the rupee as a component of its own (`roundTotalToRupee`).
  if (grand !== raw) {
    components.push({
      code: 'ROUNDING',
      label: 'Rounding',
      kind: 'ROUNDING',
      amountPaise: grand - raw,
      sourceType: 'ROUNDING',
      sourceId: 'ROUNDING',
      meta: {},
    });
  }
  // The order's goods tax per head (A-076): on what the shopper pays for the goods after the
  // coupon, as the inclusive prices hold it. The fake does not tax delivery.
  const goods = gstFromInclusive(subtotal - discount, 1800, true);
  return {
    currency: 'INR',
    lines: priced,
    components,
    subtotalPaise: subtotal,
    discountPaise: discount,
    shippingPaise: shipping,
    taxPaise: goods.taxPaise,
    taxSplit: { cgstPaise: goods.cgstPaise, sgstPaise: goods.sgstPaise, igstPaise: 0 },
    roundingPaise: grand - raw,
    grandTotalPaise: grand,
    totalSavingsPaise: priced.reduce((sum, line) => sum + line.savingsPaise, 0) + discount,
    ...(discount > 0 ? { appliedCouponCode: coupon?.code } : {}),
    appliedRuleIds: [],
    placeOfSupply: {
      sellerStateCode: 'KA',
      buyerStateCode: 'KA',
      isIntraState: true,
      isFallback: true,
    },
    pricesIncludeTax: true,
    calculatedAt: NOW,
    engineVersion: 3,
    contextHash: 'fixture',
  };
}

/* ---------------------------------------------------------------- issues and the DTO */

export function issuesOf(session: Session): CartIssueDto[] {
  const issues: CartIssueDto[] = [];
  const delivery = session.pincode ? serviceability(session.pincode) : null;
  for (const line of active(session)) {
    const { card, variant } = product(line);
    const stock = stockOf(session, line);
    if (session.unavailable.has(line.slug)) {
      issues.push({
        lineId: line.id,
        code: 'UNAVAILABLE',
        severity: 'BLOCKING',
        message: `${card.name} is no longer available`,
      });
      continue;
    }
    if (variant.status === 'MADE_TO_ORDER') {
      issues.push({
        lineId: line.id,
        code: 'MADE_TO_ORDER',
        severity: 'INFO',
        message: `${card.name} is built to order`,
      });
    } else if (stock <= 0) {
      issues.push({
        lineId: line.id,
        code: 'OUT_OF_STOCK',
        severity: 'BLOCKING',
        message: `${card.name} is out of stock`,
        availableQty: 0,
      });
      continue;
    } else if (line.qty > stock) {
      issues.push({
        lineId: line.id,
        code: 'INSUFFICIENT_STOCK',
        severity: 'BLOCKING',
        message: `Only ${stock} of ${card.name} left`,
        availableQty: stock,
        suggestedQty: stock,
      });
    }
    if (line.qty > MAX_QTY) {
      issues.push({
        lineId: line.id,
        code: 'ABOVE_MAX_QTY',
        severity: 'BLOCKING',
        message: `At most ${MAX_QTY}`,
        suggestedQty: MAX_QTY,
      });
    }
    if (delivery && !delivery.isServiceable) {
      issues.push({
        lineId: line.id,
        code: 'NOT_SERVICEABLE',
        severity: 'BLOCKING',
        message: `We do not deliver ${card.name} to ${session.pincode} yet`,
      });
    }
  }
  if (session.coupon) {
    const subtotal = active(session).reduce(
      (sum, line) => sum + unitOf(session, line) * line.qty,
      0,
    );
    const coupon = judgeCoupon(session.coupon, subtotal, session.retired);
    if (!coupon.valid) {
      issues.push({
        lineId: null,
        code: 'COUPON_INVALID',
        severity: 'WARNING',
        message: coupon.message,
        meta: { code: session.coupon, rejectionCode: coupon.rejectionCode },
      });
    }
  }
  return issues;
}

function lineDto(session: Session, line: Line, position: number): CartLineDto {
  const { card, variant, options, listPricePaise } = product(line);
  const unit = line.saved ? 0 : unitOf(session, line);
  const stock = stockOf(session, line);
  return {
    id: line.id,
    lineKey: `key-${line.slug}-${line.variantId}`,
    productId: card.id,
    productSlug: card.slug,
    variantId: line.variantId,
    sku: card.sku,
    name: card.name,
    variantName: null,
    qty: line.qty,
    saveState: line.saved ? 'SAVED_FOR_LATER' : 'IN_CART',
    position,
    note: null,
    image: card.image,
    options: options.flatMap((attribute) =>
      attribute.values
        .filter((value) => variant.valueIds.includes(value.valueId))
        .map((value) => ({
          attributeId: attribute.attributeId,
          attributeCode: attribute.code,
          attributeName: attribute.name,
          valueId: value.valueId,
          label: value.label,
          colorHex: value.colorHex,
        })),
    ),
    // Saved lines are not priced (fact 14): their money fields are 0.
    unitPricePaise: unit,
    listPricePaise: line.saved ? null : listPricePaise,
    subtotalPaise: unit * line.qty,
    discountPaise: 0,
    taxPaise: 0,
    totalPaise: unit * line.qty,
    savingsPaise: 0,
    addedUnitPricePaise: line.addedUnit,
    lastUnitPricePaise: line.lastUnit,
    addedAt: NOW,
    availableQty: Number.isFinite(stock) ? stock : 0,
    inStock: stock > 0,
    isMadeToOrder: variant.status === 'MADE_TO_ORDER',
    leadTimeDays: variant.leadTimeDays ?? null,
    minOrderQty: 1,
    maxOrderQty: MAX_QTY,
    allowCustomization: false,
  };
}

function cartDto(session: Session | null, coupon: CartDto['coupon'] = null): CartDto {
  if (!session) {
    return { ...cartDto(newTransient()), id: 'anonymous' };
  }
  const breakdown = breakdownOf(session);
  // Price changes are reported once, by the first answer after them (fact 10).
  const priceChanges: PriceChangeDto[] = [];
  for (const line of active(session)) {
    const unit = unitOf(session, line);
    if (line.lastUnit !== unit) {
      priceChanges.push({
        lineId: line.id,
        lineKey: `key-${line.slug}-${line.variantId}`,
        productName: product(line).card.name,
        previousUnitPricePaise: line.lastUnit,
        currentUnitPricePaise: unit,
        deltaPaise: unit - line.lastUnit,
        direction: unit > line.lastUnit ? 'UP' : 'DOWN',
        since: NOW,
      });
      line.lastUnit = unit;
    }
  }
  const issues = issuesOf(session);
  const delivery = session.pincode ? serviceability(session.pincode) : null;
  const lines = session.lines.filter((line) => !line.saved);
  const saved = session.lines.filter((line) => line.saved);
  const blockingCount = issues.filter((issue) => issue.severity === 'BLOCKING').length;
  return {
    id: session.id,
    status: 'ACTIVE',
    currency: 'INR',
    isGuest: !session.id.startsWith(CUSTOMER_CART),
    itemCount: lines.length,
    quantityTotal: lines.reduce((sum, line) => sum + line.qty, 0),
    lines: lines.map((line, index) => lineDto(session, line, index)),
    savedForLater: saved.map((line, index) => lineDto(session, line, index)),
    breakdown,
    coupon:
      coupon ??
      (session.coupon
        ? {
            code: session.coupon,
            applied: breakdown.appliedCouponCode === session.coupon,
            discountPaise: breakdown.discountPaise,
            rejectionCode: null,
            message: null,
          }
        : null),
    delivery:
      delivery && session.pincode
        ? {
            pincode: session.pincode,
            isServiceable: delivery.isServiceable,
            codAvailable: delivery.codAvailable,
            zoneName: delivery.zoneName,
            city: delivery.city,
            state: delivery.state,
            stateCode: delivery.stateCode,
            etaMinDays: delivery.etaMinDays,
            etaMaxDays: delivery.etaMaxDays,
            lines: lines.map((line) => ({
              lineId: line.id,
              isServiceable: delivery.isServiceable,
              etaMinDays: delivery.etaMinDays,
              etaMaxDays: delivery.etaMaxDays,
              leadTimeDays: product(line).variant.leadTimeDays ?? null,
            })),
          }
        : null,
    priceChanges,
    issues,
    isCheckoutReady: blockingCount === 0 && lines.length > 0,
    blockingCount,
    minOrderValuePaise: 0,
    updatedAt: NOW,
    version: session.version,
  };
}

/** The empty cart a visitor without a session reads (never stored, no cookie). */
function newTransient(): Session {
  const session = newSession();
  sessions.delete(session.id);
  return session;
}

/* ---------------------------------------------------------------- customers (Prompt 10) */

const CUSTOMER_CART = 'customer-';

/** A customer's own cart and lists: one per customer, made when first needed, never a cookie. */
function customerCart(customerId: string): Session {
  const id = `${CUSTOMER_CART}${customerId}`;
  const known = sessions.get(id);
  if (known) return known;
  const session = newSession();
  sessions.delete(session.id);
  session.id = id;
  sessions.set(id, session);
  return session;
}

/** Lines in a customer's cart, for a test that sets one up (`POST /__account`). */
export function seedCustomerCart(customerId: string, lines: Array<{ slug: string; qty: number }>) {
  const session = customerCart(customerId);
  for (const line of lines) addLine(session, line);
}

/** BC-29: a closed account's cart and its saved pieces go with it. */
export function forgetCustomerCart(customerId: string) {
  sessions.delete(`${CUSTOMER_CART}${customerId}`);
}

/* ---------------------------------------------------------------- checkout (Prompt 11) */

export type FakeCart = Session;

/** The cart a request owns, like the API's optional auth: the customer's own, else the cookie's. */
export function ownedCart(request: IncomingMessage): {
  cart: FakeCart | null;
  customerId: string | null;
  guestId: string | null;
} {
  const customerId = customerIdOf(request);
  const guestId = /(?:^|;\s*)cw_cart=([^;]+)/.exec(request.headers.cookie ?? '')?.[1] ?? null;
  return {
    cart: customerId ? customerCart(customerId) : readCookie(request),
    customerId,
    guestId: customerId ? null : guestId,
  };
}

export const activeLines = (cart: FakeCart) => active(cart).length;

/** What an order keeps of each line: name, options, quantity and the API's money. */
export function orderLinesOf(cart: FakeCart) {
  const money = breakdownOf(cart).lines;
  return active(cart).map((line, index) => {
    const dto = lineDto(cart, line, index);
    return {
      lineId: line.id,
      slug: line.slug,
      name: dto.name,
      variantName: dto.variantName,
      sku: dto.sku,
      qty: line.qty,
      unitPaise: money[index]?.unitPricePaise ?? 0,
      totalPaise: money[index]?.totalPaise ?? 0,
    };
  });
}

/** init sets the cart's pincode from the delivery address (F3). */
export function setCartPincode(cart: FakeCart, pincode: string) {
  if (cart.pincode === pincode) return;
  cart.pincode = pincode;
  cart.version += 1;
}

/** COD converts the cart (F8): the next read is a new, empty cart; saved pieces stay. */
export function convertCart(cart: FakeCart) {
  cart.lines = cart.lines.filter((line) => line.saved);
  cart.coupon = null;
  cart.version += 1;
}

/**
 * `POST /cart/merge` (backend `cartMerge.service.ts`, SUM_QUANTITIES): the guest's lines join the
 * customer's (clamped to the maximum), the coupon is kept or taken, the guest's saved pieces
 * move to the customer's default list, and the guest cart is gone.
 */
export function mergeGuestCart(guestId: string | null, customerId: string): CartMergeReportDto {
  const target = customerCart(customerId);
  const guest = guestId ? sessions.get(guestId) : undefined;
  const report: CartMergeReportDto = {
    merged: false,
    cartId: target.id,
    guestCartId: guest?.id ?? null,
    added: 0,
    incremented: 0,
    clamped: [],
    skipped: [],
    couponOutcome: 'NONE',
    couponReason: null,
    wishlistItemsMoved: 0,
    recentlyViewedMerged: 0,
  };
  if (!guest || guest === target) return report;
  for (const line of guest.lines) {
    const known = target.lines.find(
      (item) => item.slug === line.slug && item.variantId === line.variantId,
    );
    const lineKey = `key-${line.slug}-${line.variantId}`;
    if (guest.unavailable.has(line.slug)) {
      report.skipped.push({ lineKey, reason: 'UNAVAILABLE' });
      continue;
    }
    const wanted = (known?.qty ?? 0) + line.qty;
    const finalQty = Math.min(MAX_QTY, wanted);
    if (wanted > finalQty) {
      report.clamped.push({ lineKey, requestedQty: wanted, finalQty, reason: 'MAX_QTY' });
    }
    if (known) {
      known.qty = finalQty;
      report.incremented += 1;
    } else {
      target.lines.push({ ...line, id: next('line'), qty: finalQty });
      report.added += 1;
    }
  }
  if (guest.coupon) {
    const valid = !guest.retired.has(guest.coupon);
    if (!valid) report.couponOutcome = 'DROPPED';
    else if (target.coupon) report.couponOutcome = 'KEPT_CUSTOMER';
    else {
      target.coupon = guest.coupon;
      report.couponOutcome = 'TOOK_GUEST';
    }
  }
  const from = guest.lists.find((list) => list.isDefault);
  if (from && from.items.length > 0) {
    const into = defaultList(target);
    for (const item of from.items) {
      if (into.items.some((entry) => entry.slug === item.slug)) continue;
      into.items.push({ ...item, id: next('item') });
      report.wishlistItemsMoved += 1;
    }
  }
  target.version += 1;
  sessions.delete(guest.id);
  report.merged = true;
  return report;
}

/* ---------------------------------------------------------------- wishlists */

function defaultList(session: Session): List {
  const existing = session.lists.find((list) => list.isDefault) ?? session.lists[0];
  if (existing) return existing;
  const list: List = {
    id: next('wl'),
    name: 'My Wishlist',
    isDefault: true,
    shareToken: null,
    items: [],
    version: 0,
  };
  session.lists.push(list);
  return list;
}

const cardOf = (slug: string) => cardBySlug(slug);

function listDto(session: Session, list: List): WishlistDto {
  const items = list.items.map((item) => {
    const card = cardOf(item.slug);
    const current = session.price.get(item.slug) ?? card?.pricePaise ?? null;
    const drop = current !== null && current < item.addedPrice ? item.addedPrice - current : 0;
    return {
      id: item.id,
      lineKey: `key-${item.slug}-${item.variantId ?? ''}`,
      productId: item.productId,
      variantId: item.variantId,
      priority: 'NORMAL' as const,
      note: null,
      position: item.position,
      addedAt: NOW,
      addedPricePaise: item.addedPrice,
      currentPricePaise: current,
      hasPriceDrop: drop > 0,
      priceDropPaise: drop,
      product:
        card && !session.unavailable.has(item.slug)
          ? { ...card, pricePaise: current ?? card.pricePaise }
          : null,
    };
  });
  return {
    id: list.id,
    name: list.name,
    isDefault: list.isDefault,
    isPublic: list.shareToken !== null,
    shareToken: list.shareToken,
    itemCount: items.length,
    items,
    version: list.version,
  };
}

function addToList(session: Session, list: List, body: Record<string, unknown>) {
  const slug =
    typeof body.slug === 'string'
      ? body.slug
      : typeof body.productId === 'string'
        ? slugOfProduct(body.productId)
        : null;
  const found = slug ? lineProduct(slug, (body.variantId as string | null) ?? null) : null;
  if (!slug || !found) return null;
  const variantId = (body.variantId as string | null) ?? null;
  if (!list.items.some((item) => item.slug === slug && item.variantId === variantId)) {
    list.items.push({
      id: next('wli'),
      productId: found.card.id,
      slug,
      variantId,
      addedPrice: session.price.get(slug) ?? found.card.pricePaise,
      position: list.items.length,
    });
  }
  return list;
}

/* ---------------------------------------------------------------- cart writes */

function addLine(session: Session, body: Record<string, unknown>) {
  const slug =
    typeof body.slug === 'string'
      ? body.slug
      : typeof body.productId === 'string'
        ? slugOfProduct(body.productId)
        : null;
  const found = slug ? lineProduct(slug, (body.variantId as string | null) ?? null) : null;
  if (!slug || !found) return false;
  const qty = Math.max(1, Number(body.qty) || 1);
  const known = session.lines.find(
    (line) => line.slug === slug && line.variantId === found.variant.id,
  );
  if (known) {
    known.saved = false;
    known.qty = Math.min(MAX_QTY, known.qty + qty);
  } else {
    const unit = session.price.get(slug) ?? found.variant.price;
    session.lines.push({
      id: next('line'),
      slug,
      variantId: found.variant.id,
      qty: Math.min(MAX_QTY, qty),
      saved: false,
      lastUnit: unit,
      addedUnit: unit,
    });
  }
  session.version += 1;
  return true;
}

function validate(session: Session, autoFix: boolean) {
  const issues = issuesOf(session);
  const fixes: Array<{
    lineId: string;
    action: 'CLAMPED' | 'REMOVED';
    fromQty?: number;
    toQty?: number;
  }> = [];
  const couponBefore = session.coupon;
  if (autoFix) {
    for (const issue of issues) {
      const line = session.lines.find((item) => item.id === issue.lineId);
      if (issue.code === 'COUPON_INVALID') session.coupon = null;
      if (!line) continue;
      if (issue.code === 'UNAVAILABLE' || issue.code === 'OUT_OF_STOCK') {
        session.lines = session.lines.filter((item) => item.id !== line.id);
        fixes.push({ lineId: line.id, action: 'REMOVED' });
      } else if (
        (issue.code === 'INSUFFICIENT_STOCK' || issue.code === 'ABOVE_MAX_QTY') &&
        issue.suggestedQty !== undefined &&
        line.qty !== issue.suggestedQty
      ) {
        fixes.push({
          lineId: line.id,
          action: 'CLAMPED',
          fromQty: line.qty,
          toQty: issue.suggestedQty,
        });
        line.qty = issue.suggestedQty;
      }
    }
    // Dropping the coupon and the recount after fixes each move the version (BC-24).
    if (session.coupon !== couponBefore) session.version += 1;
    if (fixes.length > 0) session.version += 1;
  }
  const blockingCount = issues.filter((issue) => issue.severity === 'BLOCKING').length;
  return {
    issues,
    isCheckoutReady: blockingCount === 0 && active(session).length > 0,
    blockingCount,
    fixes,
    // The coupon autoFix took off because it no longer applies (BC-25, backend `bf82c0b`).
    droppedCoupon: session.coupon !== couponBefore ? couponBefore : null,
  };
}

/* ---------------------------------------------------------------- HTTP */

type Reply = { status: number; body: unknown; mint?: boolean; headers?: Record<string, string> };
const ok = (data: unknown, status = 200): Reply => ({
  status,
  body: { success: true, data, meta: null },
});
const fail = (status: number, code: string, message: string, details: unknown = null): Reply => ({
  status,
  body: { success: false, error: { code, message, details, traceId: 'fake' } },
});

function readCookie(request: IncomingMessage): Session | null {
  const id = /(?:^|;\s*)cw_cart=([^;]+)/.exec(request.headers.cookie ?? '')?.[1] ?? null;
  return id ? (sessions.get(id) ?? null) : null;
}

const IF_MATCH = /^\s*(?:W\/)?"?(\d{1,9})"?\s*$/;

/** A write that names the version it saw (`If-Match`): an older one is refused (BC-24). */
function stale(request: IncomingMessage, session: Session): Reply | null {
  const header = request.headers['if-match'];
  if (header === undefined) return null;
  const match = IF_MATCH.exec(String(header));
  if (!match) {
    return fail(422, 'VALIDATION_ERROR', 'If-Match must be the cart version', {
      header: 'If-Match',
    });
  }
  return Number(match[1]) === session.version
    ? null
    : fail(409, 'CART_CONFLICT', 'Your cart changed in another tab — reload', {
        currentVersion: session.version,
      });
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

/** Is this a path the fake cart answers? */
export function isCartPath(pathname: string, method: string): boolean {
  return (
    pathname === `${API}/cart` ||
    pathname.startsWith(`${API}/cart/`) ||
    pathname === `${API}/wishlists` ||
    pathname.startsWith(`${API}/wishlists/`) ||
    (method === 'POST' && pathname === `${API}/catalog/products/batch`) ||
    pathname === '/__cart'
  );
}

/** Answers one cart, wishlist or control request. */
export async function handleCart(request: IncomingMessage, response: ServerResponse, url: URL) {
  const method = request.method ?? 'GET';
  const { pathname } = url;
  const body = method === 'GET' || method === 'DELETE' ? {} : await readJson(request);
  // Prompt 10: a signed-in customer's own cart wins over the guest cookie, like the API.
  const customerId = customerIdOf(request);
  let session = customerId ? customerCart(customerId) : readCookie(request);

  // Test control: steer one cart (by its cookie value) without touching any other.
  if (pathname === '/__cart') {
    const target = sessions.get(String(body.cart));
    if (!target) return send(response, fail(404, 'NOT_FOUND', 'No such fixture cart'));
    for (const [slug, qty] of Object.entries((body.stock ?? {}) as Record<string, number>))
      target.stock.set(slug, qty);
    for (const [slug, paise] of Object.entries((body.price ?? {}) as Record<string, number>))
      target.price.set(slug, paise);
    for (const slug of (body.unavailable ?? []) as string[]) target.unavailable.add(slug);
    for (const slug of (body.available ?? []) as string[]) target.unavailable.delete(slug);
    if (typeof body.retireCoupon === 'string') target.retired.add(body.retireCoupon.toUpperCase());
    if (body.conflictNext) target.conflictNext = true;
    if (body.failNext) target.failNext = true;
    if (typeof body.slowNextMs === 'number') target.slowNextMs = body.slowNextMs;
    return send(response, ok({ steered: target.id }));
  }

  if (method === 'POST' && pathname === `${API}/catalog/products/batch`) {
    const slugs = new Set(Array.isArray(body.slugs) ? (body.slugs as string[]) : []);
    if (slugs.size === 0 || slugs.size > 50)
      return send(response, fail(422, 'VALIDATION_ERROR', 'Provide slugs or ids'));
    return send(response, ok(knownCards.filter((card) => slugs.has(card.slug))));
  }

  const shared = /^\/api\/v1\/wishlists\/shared\/([^/]+)$/.exec(pathname)?.[1];
  if (method === 'GET' && shared) {
    for (const candidate of sessions.values()) {
      const list = candidate.lists.find((item) => item.shareToken === shared);
      if (list) {
        const dto = listDto(candidate, list);
        const view: SharedWishlistDto = {
          name: dto.name,
          itemCount: dto.itemCount,
          items: dto.items.map((item) => ({
            productId: item.productId,
            priority: item.priority,
            note: item.note,
            product: item.product,
          })),
        };
        return send(response, ok(view));
      }
    }
    return send(response, fail(404, 'NOT_FOUND', 'That wishlist is not shared'));
  }

  // Reads never mint a cookie (fact 3); `GET /wishlists` does, like the API (fact 16).
  if (method === 'GET' && pathname === `${API}/cart`) return send(response, ok(cartDto(session)));
  if (method === 'GET' && pathname === `${API}/cart/summary`) {
    const dto = cartDto(
      session ? { ...session, lines: session.lines.map((line) => ({ ...line })) } : null,
    );
    return send(
      response,
      ok({
        itemCount: dto.itemCount,
        quantityTotal: dto.quantityTotal,
        grandTotalPaise: dto.breakdown.grandTotalPaise,
        currency: 'INR',
      }),
    );
  }

  const minted = !session;
  session ??= newSession();
  const reply = (answer: Reply) =>
    send(response, { ...answer, mint: !customerId }, customerId ? undefined : session?.id);
  if (method === 'GET' && pathname === `${API}/wishlists`) {
    defaultList(session);
    return reply(ok(session.lists.map((list) => listDto(session as Session, list))));
  }

  if (session.slowNextMs > 0) {
    const wait = session.slowNextMs;
    session.slowNextMs = 0;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  if (session.failNext) {
    session.failNext = false;
    return reply(fail(500, 'INTERNAL_ERROR', 'Fixture write failure (raw backend text)'));
  }

  if (method === 'POST' && pathname === `${API}/cart/items`) {
    const key = request.headers['idempotency-key'];
    const hash = JSON.stringify(body);
    const chosen = Array.isArray(body.optionValueIds) ? body.optionValueIds : [];
    if (chosen.length > 0) {
      // A-006 (backend `cart.service.ts:373-384`): options are the variant's own values, and the
      // fixtures' variants carry none.
      const slug = typeof body.slug === 'string' ? body.slug : null;
      const found = slug ? lineProduct(slug, (body.variantId as string | null) ?? null) : null;
      return reply(
        fail(422, 'VARIANT_OPTIONS_MISMATCH', 'Those options do not belong to the chosen variant', {
          variantId: found?.variant.id ?? null,
          invalid: chosen,
        }),
      );
    }
    if (typeof key === 'string') {
      const known = replays.get(key);
      if (known) {
        return known.hash === hash
          ? send(response, {
              status: known.status,
              body: known.body,
              headers: { 'idempotent-replay': 'true' },
            })
          : reply(
              fail(
                409,
                'IDEMPOTENCY_KEY_REUSED',
                'This Idempotency-Key was already used with a different request',
              ),
            );
      }
    }
    if (!addLine(session, body))
      return reply(fail(404, 'NOT_FOUND', 'That product is not available'));
    const answer = ok(cartDto(session), 201);
    if (typeof key === 'string') replays.set(key, { hash, status: 201, body: answer.body });
    return reply(answer);
  }

  const lineMatch =
    /^\/api\/v1\/cart\/items\/([^/]+)(?:\/(save-for-later|move-to-cart|move-to-wishlist))?$/.exec(
      pathname,
    );
  if (lineMatch) {
    const refused = stale(request, session);
    if (refused) return reply(refused);
    const line = session.lines.find((item) => item.id === lineMatch[1]);
    if (!line)
      return reply(
        fail(404, 'NOT_FOUND', 'That item is not in your cart', { lineId: lineMatch[1] }),
      );
    const action = lineMatch[2];
    if (method === 'PATCH' && !action) {
      if (session.conflictNext) {
        // Another tab changed this line first: the compare-and-set on its quantity loses (fact 6).
        session.conflictNext = false;
        line.qty = Math.min(MAX_QTY, line.qty + 1);
        session.version += 1;
        return reply(
          fail(409, 'CART_CONFLICT', 'This item changed in another tab — reload', {
            lineId: line.id,
          }),
        );
      }
      const qty = Number(body.qty);
      if (!Number.isInteger(qty) || qty < 0 || qty > 999)
        return reply(fail(422, 'VALIDATION_ERROR', 'qty'));
      if (qty === 0) session.lines = session.lines.filter((item) => item !== line);
      else line.qty = Math.min(MAX_QTY, Math.max(1, qty));
      session.version += 1;
      return reply(ok(cartDto(session)));
    }
    if (method === 'DELETE' && !action) {
      session.lines = session.lines.filter((item) => item !== line);
      session.version += 1;
      return reply(ok(cartDto(session)));
    }
    if (method === 'POST' && action === 'save-for-later') {
      line.saved = true;
      session.version += 1;
      return reply(ok(cartDto(session)));
    }
    if (method === 'POST' && action === 'move-to-cart') {
      line.saved = false;
      session.version += 1;
      return reply(ok(cartDto(session)));
    }
    if (method === 'POST' && action === 'move-to-wishlist') {
      addToList(session, defaultList(session), { slug: line.slug, variantId: line.variantId });
      session.lines = session.lines.filter((item) => item !== line);
      session.version += 1;
      return reply(ok(cartDto(session)));
    }
  }

  if (method === 'DELETE' && pathname === `${API}/cart`) {
    const refused = stale(request, session);
    if (refused) return reply(refused);
    session.lines = [];
    session.coupon = null;
    session.version += 1;
    return reply(ok(cartDto(session)));
  }
  if (method === 'PUT' && pathname === `${API}/cart/pincode`) {
    const pincode = String(body.pincode ?? '');
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      return reply(
        fail(422, 'VALIDATION_ERROR', 'Request validation failed', [
          { location: 'body', path: 'pincode', code: 'invalid_string' },
        ]),
      );
    }
    const refused = stale(request, session);
    if (refused) return reply(refused);
    session.pincode = pincode;
    session.version += 1;
    return reply(ok(cartDto(session)));
  }
  if (method === 'POST' && pathname === `${API}/cart/coupon`) {
    const code = String(body.code ?? '').trim();
    if (code.length < 2 || code.length > 40) return reply(fail(422, 'VALIDATION_ERROR', 'code'));
    const refused = stale(request, session);
    if (refused) return reply(refused);
    if (active(session).length === 0)
      return reply(fail(422, 'CART_EMPTY', 'Add something to your cart before using a coupon'));
    const subtotal = active(session).reduce(
      (sum, line) => sum + unitOf(session as Session, line) * line.qty,
      0,
    );
    const judged = judgeCoupon(code, subtotal, session.retired);
    if (!judged.valid) {
      return reply(
        ok(
          cartDto(session, {
            code: judged.code,
            applied: false,
            discountPaise: 0,
            rejectionCode: judged.rejectionCode as never,
            message: judged.message,
          }),
        ),
      );
    }
    session.coupon = judged.code;
    session.version += 1;
    return reply(ok(cartDto(session)));
  }
  if (method === 'DELETE' && pathname === `${API}/cart/coupon`) {
    const refused = stale(request, session);
    if (refused) return reply(refused);
    if (session.coupon) session.version += 1;
    session.coupon = null;
    return reply(ok(cartDto(session)));
  }
  if (method === 'POST' && pathname === `${API}/cart/validate`) {
    return reply(ok(validate(session, url.searchParams.get('autoFix') === 'true')));
  }

  const listMatch =
    /^\/api\/v1\/wishlists\/([^/]+)(?:\/(items|share))?(?:\/([^/]+))?(?:\/(move-to-cart))?$/.exec(
      pathname,
    );
  if (listMatch) {
    const list = session.lists.find((item) => item.id === listMatch[1]);
    if (!list) return reply(fail(404, 'NOT_FOUND', 'Wishlist not found'));
    const [, , part, itemId, move] = listMatch;
    if (method === 'POST' && part === 'items' && !itemId) {
      return addToList(session, list, body)
        ? reply(ok(listDto(session, list), 201))
        : reply(fail(404, 'NOT_FOUND', 'That product is not available'));
    }
    if (part === 'items' && itemId) {
      const item = list.items.find((entry) => entry.id === itemId);
      if (!item) return reply(fail(404, 'NOT_FOUND', 'That item is not on this list'));
      if (method === 'DELETE' && !move) {
        list.items = list.items.filter((entry) => entry !== item);
        return reply(ok(listDto(session, list)));
      }
      if (method === 'POST' && move) {
        addLine(session, {
          slug: item.slug,
          variantId: item.variantId,
          qty: Number(body.qty) || 1,
        });
        if (body.removeFromList !== false)
          list.items = list.items.filter((entry) => entry !== item);
        return reply(ok({ wishlist: listDto(session, list), cart: cartDto(session) }));
      }
    }
    if (part === 'share' && method === 'POST') {
      list.shareToken ??= randomBytes(16).toString('base64url');
      list.version += 1;
      return reply(ok({ shareToken: list.shareToken }));
    }
    if (part === 'share' && method === 'DELETE') {
      list.shareToken = null;
      list.version += 1;
      return reply(ok({ revoked: true }));
    }
  }
  if (minted) sessions.delete(session.id);
  return send(response, fail(405, 'METHOD_NOT_ALLOWED', 'The fake API does not take this write'));
}

function send(response: ServerResponse, reply: Reply, mintId?: string) {
  response.writeHead(reply.status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(reply.mint && mintId
      ? {
          'set-cookie': `cw_cart=${mintId}; Path=/; Expires=Sat, 02 Jan 2027 00:00:00 GMT; HttpOnly; SameSite=Lax`,
        }
      : {}),
    ...reply.headers,
  });
  response.end(JSON.stringify(reply.body));
}

/** The fixture `CART_PROMO` banner (BC-3 has landed): text only, like the local stack's. */
export const CART_PROMO = [
  {
    id: 'fixture-cart-promo',
    name: 'Fixture cart promo',
    placement: 'CART_PROMO',
    mediaId: null,
    mobileMediaId: null,
    media: null,
    mobileMedia: null,
    altText: null,
    headline: 'Fixture promise: delivered and assembled',
    subheadline: 'Fixture words from the admin’s banner.',
    ctaLabel: 'Fixture delivery terms',
    ctaUrl: '/fixture-story',
    ctaStyle: 'LINK',
    backgroundHex: null,
    textHex: null,
    position: 0,
    deviceVisibility: 'ALL',
  },
];
