import type { CheckoutUnavailableCode } from '@shared/enums';
import type { CheckoutPaymentMethodDto, CheckoutSessionDto } from '@shared/types/order';
import type { PriceBreakdown } from '@shared/types/pricing';

import type { LineView } from '@/lib/cart/model';

/**
 * Prompt 11 A2 (pure, unit-tested; D58–D60): what a checkout page decides from the API's facts.
 * No words here (`words.ts`), no calls.
 */

/** The API's id shape (`idSchema`): a checkout session id in a path or a form. */
export const SESSION_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** An order number (`orderNumberParamSchema`): `CW/2026-27/000123`. */
export const ORDER_NUMBER = /^[A-Z0-9/-]{4,40}$/;
/** One place attempt's Idempotency-Key (F10: 8–200 characters; ours are UUIDs). */
export const PLACE_KEY = /^[A-Za-z0-9_-]{8,200}$/;

export const sessionIdOf = (value: unknown): string | null =>
  typeof value === 'string' && SESSION_ID.test(value) ? value : null;

export function orderNumberOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  return ORDER_NUMBER.test(upper) ? upper : null;
}

/**
 * A ten-digit Indian mobile from what was typed, or null. Tracking compares the stored contact
 * exactly (F11), and the API keeps `+91 …` as `91…`, so the storefront always sends ten digits.
 */
export function tenDigitMobile(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/[\s().+-]/g, '');
  const ten =
    digits.length === 12 && digits.startsWith('91')
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith('0')
        ? digits.slice(1)
        : digits;
  return /^[6-9][0-9]{9}$/.test(ten) ? ten : null;
}

/* ------------------------------------------------------------------ payment (decisions 3, 5) */

/** The providers this storefront can take: cash on delivery only, until online payment has its own prompt. */
export const SUPPORTED_PROVIDERS: ReadonlySet<string> = new Set(['COD']);

export type PanelReason = 'address' | 'limit' | 'unavailable';
export type PaymentChoice =
  | { kind: 'cod'; method: CheckoutPaymentMethodDto }
  | { kind: 'panel'; reason: PanelReason; maxPaise: number | null };

/** What place answered about cash on delivery: authoritative over the session (decision 5). */
export type CodRefusal =
  { code: 'COD_LIMIT_EXCEEDED'; maxPaise: number | null } | { code: 'COD_UNAVAILABLE' };

/** BC-37 (backend `7cc19f1`): the COD method's own code says why it is not offered. */
const REASON_OF_CODE: Partial<Record<CheckoutUnavailableCode, PanelReason>> = {
  PINCODE: 'address',
  LIMIT: 'limit',
  DISABLED: 'unavailable',
};

/**
 * COD when the session offers it, else the assisted-order panel with a reason from facts: the
 * COD method's `unavailableCode` (BC-37). Without one (an older API), `codAvailable` false means
 * the address (the pincode's flag, or the switch, F6) and COD off while `codAvailable` is true can
 * only be the cap. The API's reason text is never shown.
 */
export function paymentChoice(
  session: Pick<CheckoutSessionDto, 'methods' | 'codAvailable'>,
  refusal: CodRefusal | null = null,
): PaymentChoice {
  const cod = session.methods.find((candidate) => candidate.provider === 'COD');
  const coded = cod?.unavailableCode ? REASON_OF_CODE[cod.unavailableCode] : undefined;
  if (refusal?.code === 'COD_LIMIT_EXCEEDED') {
    return { kind: 'panel', reason: 'limit', maxPaise: refusal.maxPaise };
  }
  if (refusal?.code === 'COD_UNAVAILABLE') {
    const reason = coded && coded !== 'limit' ? coded : undefined;
    return {
      kind: 'panel',
      reason: reason ?? (session.codAvailable ? 'unavailable' : 'address'),
      maxPaise: null,
    };
  }
  const method = session.methods.find(
    (candidate) => SUPPORTED_PROVIDERS.has(candidate.provider) && candidate.isAvailable,
  );
  if (method) return { kind: 'cod', method };
  return {
    kind: 'panel',
    reason: coded ?? (session.codAvailable ? 'limit' : 'address'),
    maxPaise: null,
  };
}

/* ------------------------------------------------------------------ the price (decision 4) */

/** The agreed total and the live one, when the API says the quote moved (F5, F9). */
export function priceChange(
  session: Pick<CheckoutSessionDto, 'priceChanged' | 'quotedTotalPaise' | 'breakdown'>,
): { fromPaise: number; toPaise: number } | null {
  if (!session.priceChanged) return null;
  return { fromPaise: session.quotedTotalPaise, toPaise: session.breakdown.grandTotalPaise };
}

/** `lineId:totalPaise,…`: what the review showed, carried by its place form. */
export function shownLines(breakdown: Pick<PriceBreakdown, 'lines'>): string {
  return breakdown.lines.map((line) => `${line.lineId}:${line.totalPaise}`).join(',');
}

/** The lines whose total differs from what the page showed, or that are new (ids only). */
export function changedLines(shown: unknown, breakdown: Pick<PriceBreakdown, 'lines'>): string[] {
  const before = new Map<string, number>();
  if (typeof shown === 'string' && shown.length <= 4_000) {
    for (const pair of shown.split(',')) {
      const [id = '', total = ''] = pair.split(':');
      if (SESSION_ID.test(id) && /^\d{1,12}$/.test(total)) before.set(id, Number(total));
    }
  }
  return breakdown.lines
    .filter((line) => SESSION_ID.test(line.lineId) && before.get(line.lineId) !== line.totalPaise)
    .map((line) => line.lineId)
    .slice(0, 40);
}

/** `?changed=a.b`: line ids only, checked against the session's own lines. */
export function changedFrom(value: unknown, breakdown: Pick<PriceBreakdown, 'lines'>): Set<string> {
  if (typeof value !== 'string') return new Set();
  const asked = new Set(value.split('.'));
  return new Set(breakdown.lines.map((line) => line.lineId).filter((id) => asked.has(id)));
}

/* ------------------------------------------------------------------ the session */

/** A session that already made its order: it never offers Place order again (decision 1). */
export const isPlaced = (session: Pick<CheckoutSessionDto, 'status' | 'orderId'>) =>
  session.status === 'COMPLETED' || session.orderId !== null;

/**
 * A-003 (backend `dcd74fa`): a session another submit is placing reads PLACING; it is as open as
 * an ACTIVE one, and its own place answers 409 CHECKOUT_PLACEMENT_IN_PROGRESS if it still is.
 */
export const isOpen = (session: Pick<CheckoutSessionDto, 'status'>) =>
  session.status === 'ACTIVE' || session.status === 'PLACING';

/** The assisted-order message: the pieces and their quantities, never prices or contact. */
export function orderMessage(lines: ReadonlyArray<{ name: string; qty: number }>): string {
  const shown = lines.slice(0, 12).map((line) => `${line.qty} × ${line.name}`);
  const more = lines.length > shown.length ? `, and ${lines.length - shown.length} more` : '';
  return `Hello! I’d like to order ${shown.join(', ')}${more}.`;
}

/* ------------------------------------------------------------------ the lines */

/** One line as the order will have it: the cart's name and picture, the breakdown's money. */
export interface CheckoutLine {
  id: string;
  view: LineView | null;
  qty: number;
  totalPaise: number;
  changed: boolean;
}

/**
 * The order's lines: money from the breakdown, names and pictures from the cart. The API numbers a
 * breakdown's lines (`L1`, `L2`… backend `pricing.facade.ts:47`) and pairs them with the cart's
 * active lines by position (`cartPricing.service.ts:80-84`, the same order as `CartDto.lines`), so
 * line k is the cart's line k when its product and variant agree; otherwise the first line of that
 * product and variant, and a calm placeholder when none does.
 */
export function checkoutLines(
  breakdown: Pick<PriceBreakdown, 'lines'>,
  views: readonly LineView[],
  changed: ReadonlySet<string> = new Set(),
): CheckoutLine[] {
  const byId = new Map(views.map((view) => [view.id, view]));
  const same = (view: LineView | undefined, line: PriceBreakdown['lines'][number]) =>
    view !== undefined &&
    view.productId === line.productId &&
    (view.variantId ?? null) === (line.variantId ?? null);
  return breakdown.lines.map((line, index) => {
    const positional = views[index];
    const view =
      byId.get(line.lineId) ??
      (same(positional, line) ? positional : undefined) ??
      views.find((candidate) => same(candidate, line)) ??
      null;
    return {
      id: line.lineId,
      view,
      qty: line.qty,
      totalPaise: line.totalPaise,
      changed: changed.has(line.lineId),
    };
  });
}
