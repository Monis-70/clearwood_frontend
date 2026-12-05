import type { CartDto, CartIssueDto, CartLineDto } from '@shared/types/cart';
import type { PriceBreakdown } from '@shared/types/pricing';

import { resolveImage, type ResolvedImage } from '@/lib/media/resolve';

import { FIXABLE, PROBLEM_WORDS, couponWords, issueWords, type IssueCode } from './words';

/**
 * Prompt 09 A2: what the cart shows, taken from one `CartDto` (pure: the server render and the
 * browser island share it). Money is the API's: every amount is a field of `breakdown` or of a
 * line, formatted at the UI edge and never computed here (lead decision 3).
 */

export interface IssueView {
  code: IssueCode;
  severity: CartIssueDto['severity'];
  text: string;
  /** The API's `autoFix` resolves it (`POST /cart/validate?autoFix=true`). */
  fixable: boolean;
}

export interface LineView {
  id: string;
  /** Prompt 11: a checkout breakdown's line is paired with this one by position and these ids. */
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  /** The chosen options ("Walnut · Linen"), else the variant's name. */
  details: string | null;
  image: ResolvedImage | null;
  qty: number;
  minQty: number;
  maxQty: number | null;
  unitPricePaise: number;
  /** The MRP, only when the API's is above the unit price. */
  listPricePaise: number | null;
  /** The line's subtotal (quantity × unit price), from the API. */
  amountPaise: number;
  madeToOrder: boolean;
  leadTimeDays: number | null;
  issues: IssueView[];
}

export interface PriceChangeView {
  lineId: string;
  name: string;
  previousPaise: number;
  currentPaise: number;
  up: boolean;
}

export interface SummaryRow {
  key: 'subtotal' | 'discount' | 'delivery' | 'tax' | 'rounding';
  label: string;
  /** Always a breakdown field; `sign` only says how to print it. */
  amountPaise: number;
  sign: '' | '−' | '+';
  /** Printed instead of the amount (a delivery component of zero is "Free"). */
  text?: string;
}

export interface CartView {
  /** The cart's version as the API last answered it: every cart write names it (`If-Match`, BC-24). */
  version: number;
  quantityTotal: number;
  lines: LineView[];
  saved: LineView[];
  /** Issues that belong to the cart, not to one line. */
  issues: IssueView[];
  /** Any issue `autoFix` resolves, on the cart or a line. */
  fixable: boolean;
  priceChanges: PriceChangeView[];
  summary: {
    rows: SummaryRow[];
    totalPaise: number;
    savingsPaise: number;
    /** GST already inside the prices, printed as a note. */
    includedTaxPaise: number;
  } | null;
  coupon: { code: string; applied: boolean; problem: string | null } | null;
  delivery: {
    pincode: string;
    serviceable: boolean;
    cod: boolean;
    place: string | null;
    etaMinDays: number | null;
    etaMaxDays: number | null;
  } | null;
}

export const EMPTY_CART: CartView = {
  version: 0,
  quantityTotal: 0,
  lines: [],
  saved: [],
  issues: [],
  fixable: false,
  priceChanges: [],
  summary: null,
  coupon: null,
  delivery: null,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The boundary check (D13): the shape the view reads, or nothing is trusted. */
export function isCartDto(value: unknown): value is CartDto {
  return (
    isRecord(value) &&
    Array.isArray(value.lines) &&
    Array.isArray(value.savedForLater) &&
    Array.isArray(value.issues) &&
    Array.isArray(value.priceChanges) &&
    isRecord(value.breakdown) &&
    typeof value.quantityTotal === 'number'
  );
}

function issueView(issue: CartIssueDto): IssueView | null {
  const text = issueWords(issue);
  return text
    ? { code: issue.code, severity: issue.severity, text, fixable: FIXABLE.has(issue.code) }
    : null;
}

function lineView(line: CartLineDto, issues: CartIssueDto[]): LineView {
  const details =
    line.options
      .map((option) => option.label)
      .filter(Boolean)
      .join(' · ') ||
    line.variantName ||
    null;
  return {
    id: line.id,
    productId: line.productId,
    variantId: line.variantId,
    slug: line.productSlug,
    name: line.name,
    details,
    image: resolveImage(line.image, { frame: 1, slot: 'cart-line', crop: true }),
    qty: line.qty,
    minQty: Math.max(1, line.minOrderQty),
    maxQty: line.maxOrderQty,
    unitPricePaise: line.unitPricePaise,
    listPricePaise:
      line.listPricePaise !== null && line.listPricePaise > line.unitPricePaise
        ? line.listPricePaise
        : null,
    amountPaise: line.subtotalPaise,
    madeToOrder: line.isMadeToOrder,
    leadTimeDays: line.leadTimeDays,
    issues: issues
      .filter((issue) => issue.lineId === line.id)
      .map(issueView)
      .filter((view): view is IssueView => view !== null),
  };
}

function summaryOf(cart: CartDto): CartView['summary'] {
  if (cart.lines.length === 0) return null;
  return moneySummary(cart.breakdown);
}

/**
 * D53's money rows from one breakdown: the cart's, or a checkout session's (Prompt 11). Every
 * amount is a breakdown field; nothing is added up here.
 */
export function moneySummary(money: PriceBreakdown): NonNullable<CartView['summary']> {
  const rows: SummaryRow[] = [
    { key: 'subtotal', label: 'Subtotal', amountPaise: money.subtotalPaise, sign: '' },
  ];
  if (money.discountPaise > 0) {
    rows.push({
      key: 'discount',
      label: money.appliedCouponCode ? `Discount (${money.appliedCouponCode})` : 'Discount',
      amountPaise: money.discountPaise,
      sign: '−',
    });
  }
  const delivery = money.components.find((component) => component.kind === 'SHIPPING');
  if (money.shippingPaise > 0) {
    rows.push({ key: 'delivery', label: 'Delivery', amountPaise: money.shippingPaise, sign: '' });
  } else if (delivery) {
    rows.push({ key: 'delivery', label: 'Delivery', amountPaise: 0, sign: '', text: 'Free' });
  }
  if (money.taxPaise > 0 && !money.pricesIncludeTax) {
    rows.push({ key: 'tax', label: 'GST', amountPaise: money.taxPaise, sign: '' });
  }
  if (money.roundingPaise !== 0) {
    rows.push({
      key: 'rounding',
      label: 'Rounding',
      amountPaise: Math.abs(money.roundingPaise),
      sign: money.roundingPaise < 0 ? '−' : '+',
    });
  }
  return {
    rows,
    totalPaise: money.grandTotalPaise,
    savingsPaise: Math.max(0, money.totalSavingsPaise),
    includedTaxPaise: money.pricesIncludeTax ? money.taxPaise : 0,
  };
}

/** The view of one cart; `null` (no session, nothing stored) is the empty cart. */
export function toCartView(cart: CartDto | null): CartView {
  if (!cart) return EMPTY_CART;
  const lines = cart.lines.map((line) => lineView(line, cart.issues));
  const issues = cart.issues
    .filter((issue) => issue.lineId === null)
    .map(issueView)
    .filter((view): view is IssueView => view !== null);
  const coupon = cart.coupon
    ? {
        code: cart.coupon.code,
        applied: cart.coupon.applied,
        problem: cart.coupon.applied ? null : couponWords(cart.coupon.rejectionCode),
      }
    : null;
  return {
    version: cart.version,
    quantityTotal: cart.quantityTotal,
    lines,
    saved: cart.savedForLater.map((line) => lineView(line, [])),
    issues,
    fixable: [...issues, ...lines.flatMap((line) => line.issues)].some((issue) => issue.fixable),
    priceChanges: cart.priceChanges.map((change) => ({
      lineId: change.lineId,
      name: change.productName,
      previousPaise: change.previousUnitPricePaise,
      currentPaise: change.currentUnitPricePaise,
      up: change.direction === 'UP',
    })),
    summary: summaryOf(cart),
    coupon,
    delivery: cart.delivery?.pincode
      ? {
          pincode: cart.delivery.pincode,
          serviceable: cart.delivery.isServiceable,
          cod: cart.delivery.codAvailable,
          place: [cart.delivery.city, cart.delivery.state].filter(Boolean).join(', ') || null,
          etaMinDays: cart.delivery.etaMinDays,
          etaMaxDays: cart.delivery.etaMaxDays,
        }
      : null,
  };
}

/**
 * What changed between the cart the shopper saw and the cart as it is (a 409 from another tab):
 * pieces added or removed, quantities and prices, in the order of the new cart.
 */
export function describeChanges(before: CartView, after: CartView): string {
  const known = new Map(before.lines.map((line) => [line.id, line]));
  const now = new Set(after.lines.map((line) => line.id));
  const changes: string[] = [];
  for (const line of after.lines) {
    const was = known.get(line.id);
    if (!was) changes.push(`${line.name} was added`);
    else if (was.qty !== line.qty) changes.push(`${line.name}: quantity ${line.qty}`);
    else if (was.unitPricePaise !== line.unitPricePaise) changes.push(`${line.name}: new price`);
  }
  for (const line of before.lines) if (!now.has(line.id)) changes.push(`${line.name} was removed`);
  return changes.length > 0
    ? `Your cart changed in another tab. ${changes.join('. ')}.`
    : PROBLEM_WORDS.conflict;
}
