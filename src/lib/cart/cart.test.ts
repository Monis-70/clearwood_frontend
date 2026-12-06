import { describe, expect, it } from 'vitest';

import type { CartDto, CartLineDto } from '@shared/types/cart';
import type { PriceBreakdown } from '@shared/types/pricing';

import { outcomeOf, planCartAction, planWishlistAction, problemOf } from './actions';
import { EMPTY_CART, describeChanges, isCartDto, toCartView } from './model';
import {
  DONE_WORDS,
  buyerCouponWords,
  couponProblem,
  isDoneCode,
  issueWords,
  problemWords,
} from './words';

const breakdown = (overrides: Partial<PriceBreakdown> = {}): PriceBreakdown => ({
  currency: 'INR',
  lines: [],
  components: [],
  subtotalPaise: 9_998_00,
  discountPaise: 0,
  shippingPaise: 0,
  taxPaise: 0,
  taxSplit: { cgstPaise: 0, sgstPaise: 0, igstPaise: 0 },
  roundingPaise: 0,
  grandTotalPaise: 9_998_00,
  totalSavingsPaise: 0,
  appliedRuleIds: [],
  placeOfSupply: {
    sellerStateCode: 'KA',
    buyerStateCode: 'KA',
    isIntraState: true,
    isFallback: true,
  },
  pricesIncludeTax: true,
  calculatedAt: '2026-12-03T00:00:00.000Z',
  engineVersion: 1,
  contextHash: 'x',
  ...overrides,
});

const line = (id: string, overrides: Partial<CartLineDto> = {}): CartLineDto => ({
  id,
  lineKey: `key-${id}`,
  productId: `p-${id}`,
  productSlug: `piece-${id}`,
  variantId: null,
  sku: `SKU-${id}`,
  name: `Piece ${id}`,
  variantName: 'Walnut',
  qty: 1,
  saveState: 'IN_CART',
  position: 0,
  note: null,
  image: null,
  options: [],
  unitPricePaise: 4_999_00,
  listPricePaise: null,
  subtotalPaise: 4_999_00,
  discountPaise: 0,
  taxPaise: 0,
  totalPaise: 4_999_00,
  savingsPaise: 0,
  addedUnitPricePaise: 4_999_00,
  lastUnitPricePaise: 4_999_00,
  addedAt: '2026-12-03T00:00:00.000Z',
  availableQty: 7,
  inStock: true,
  isMadeToOrder: false,
  leadTimeDays: null,
  minOrderQty: 1,
  maxOrderQty: null,
  allowCustomization: false,
  ...overrides,
});

const cart = (overrides: Partial<CartDto> = {}): CartDto => ({
  id: 'cart-1',
  status: 'ACTIVE',
  currency: 'INR',
  isGuest: true,
  itemCount: 2,
  quantityTotal: 2,
  lines: [line('a'), line('b')],
  savedForLater: [],
  breakdown: breakdown(),
  coupon: null,
  delivery: null,
  priceChanges: [],
  issues: [],
  isCheckoutReady: true,
  blockingCount: 0,
  minOrderValuePaise: 0,
  updatedAt: '2026-12-03T00:00:00.000Z',
  version: 0,
  ...overrides,
});

describe('toCartView', () => {
  it('takes every amount from the API: the rows are breakdown fields, never sums', () => {
    const view = toCartView(
      cart({
        breakdown: breakdown({
          subtotalPaise: 12_345_00,
          discountPaise: 1_234_50,
          appliedCouponCode: 'FIXTURE10',
          shippingPaise: 1_596_00,
          taxPaise: 999_00,
          pricesIncludeTax: false,
          roundingPaise: -44,
          grandTotalPaise: 77_777_77,
          totalSavingsPaise: 2_000_00,
        }),
      }),
    );
    expect(view.summary).toEqual({
      rows: [
        { key: 'subtotal', label: 'Subtotal', amountPaise: 12_345_00, sign: '' },
        { key: 'discount', label: 'Discount (FIXTURE10)', amountPaise: 1_234_50, sign: '−' },
        { key: 'delivery', label: 'Delivery', amountPaise: 1_596_00, sign: '' },
        { key: 'tax', label: 'GST', amountPaise: 999_00, sign: '' },
        { key: 'rounding', label: 'Rounding', amountPaise: 44, sign: '−' },
      ],
      // The grand total is the API's, even when the rows above would not add up to it.
      totalPaise: 77_777_77,
      savingsPaise: 2_000_00,
      includedTaxPaise: 0,
    });
  });

  it('prints GST as included when prices include it, and free delivery only from a component', () => {
    const view = toCartView(
      cart({
        breakdown: breakdown({
          taxPaise: 1_525_00,
          pricesIncludeTax: true,
          components: [
            {
              code: 'SHIP_FREE',
              label: 'x',
              kind: 'SHIPPING',
              amountPaise: 0,
              sourceType: 'SHIPPING',
            } as never,
          ],
        }),
      }),
    );
    expect(view.summary?.rows.map((row) => row.key)).toEqual(['subtotal', 'delivery']);
    expect(view.summary?.rows[1]?.text).toBe('Free');
    expect(view.summary?.includedTaxPaise).toBe(1_525_00);
    expect(
      toCartView(cart({ breakdown: breakdown() })).summary?.rows.map((row) => row.key),
    ).toEqual(['subtotal']);
  });

  it('puts issues on their lines in our words, marks what autoFix resolves, keeps cart issues apart', () => {
    const view = toCartView(
      cart({
        issues: [
          {
            lineId: 'a',
            code: 'INSUFFICIENT_STOCK',
            severity: 'BLOCKING',
            message: 'Only 3 of Piece a left',
            availableQty: 3,
            suggestedQty: 3,
          },
          { lineId: 'b', code: 'MADE_TO_ORDER', severity: 'INFO', message: 'built to order' },
          {
            lineId: null,
            code: 'BELOW_MIN_ORDER_VALUE',
            severity: 'BLOCKING',
            message: 'x',
            meta: { minOrderValuePaise: 5_000_00 },
          },
        ],
      }),
    );
    const [first, second] = view.lines;
    expect(first?.issues).toEqual([
      {
        code: 'INSUFFICIENT_STOCK',
        severity: 'BLOCKING',
        text: 'We can’t send this many right now. Fix your cart to lower the quantity.',
        fixable: true,
      },
    ]);
    // The stock number in the API's message never reaches the shopper.
    expect(JSON.stringify(view)).not.toContain('Only 3');
    expect(second?.issues).toEqual([]);
    expect(view.issues.map((issue) => issue.text)).toEqual([
      'Orders start at ₹5,000. Add a little more to place this order.',
    ]);
    expect(view.fixable).toBe(true);
  });

  it('saved lines, coupon outcome, delivery and price changes', () => {
    const view = toCartView(
      cart({
        savedForLater: [
          line('s', { saveState: 'SAVED_FOR_LATER', unitPricePaise: 0, subtotalPaise: 0 }),
        ],
        coupon: {
          code: 'OLD',
          applied: false,
          discountPaise: 0,
          rejectionCode: 'EXPIRED',
          message: 'raw',
        },
        delivery: {
          pincode: '560001',
          isServiceable: true,
          codAvailable: true,
          zoneName: 'Metro',
          city: 'Bengaluru',
          state: 'Karnataka',
          stateCode: 'KA',
          etaMinDays: 3,
          etaMaxDays: 6,
          lines: [],
        },
        priceChanges: [
          {
            lineId: 'a',
            lineKey: 'key-a',
            productName: 'Piece a',
            previousUnitPricePaise: 4_500_00,
            currentUnitPricePaise: 4_999_00,
            deltaPaise: 499_00,
            direction: 'UP',
            since: '2026-12-03T00:00:00.000Z',
          },
        ],
      }),
    );
    expect(view.saved.map((saved) => saved.name)).toEqual(['Piece s']);
    expect(view.coupon).toEqual({
      code: 'OLD',
      applied: false,
      problem: 'That coupon has expired.',
    });
    expect(view.delivery).toEqual({
      pincode: '560001',
      serviceable: true,
      cod: true,
      place: 'Bengaluru, Karnataka',
      etaMinDays: 3,
      etaMaxDays: 6,
    });
    expect(view.priceChanges).toEqual([
      { lineId: 'a', name: 'Piece a', previousPaise: 4_500_00, currentPaise: 4_999_00, up: true },
    ]);
  });

  it('an absent cart is the empty cart; the boundary check refuses other shapes', () => {
    expect(toCartView(null)).toBe(EMPTY_CART);
    expect(isCartDto(cart())).toBe(true);
    expect(isCartDto({ lines: 'nope' })).toBe(false);
    expect(isCartDto(null)).toBe(false);
  });
});

describe('describeChanges (a 409 from another tab)', () => {
  it('names what was added, removed and changed', () => {
    const before = toCartView(cart({ lines: [line('a'), line('b', { qty: 1 })] }));
    const after = toCartView(
      cart({ lines: [line('b', { qty: 3 }), line('c', { name: 'Piece c' })] }),
    );
    expect(describeChanges(before, after)).toBe(
      'Your cart changed in another tab. Piece b: quantity 3. Piece c was added. Piece a was removed.',
    );
    expect(describeChanges(before, before)).toBe(
      'Your cart changed in another tab. Here it is as it is now.',
    );
  });
});

describe('actions', () => {
  it('plans each cart action from form fields; a cart write names the version it saw (BC-24)', () => {
    expect(planCartAction('quantity', { lineId: 'line_1', qty: '3', version: '7' })).toEqual({
      def: expect.objectContaining({ method: 'PATCH', path: '/cart/items/{lineId}' }),
      params: { lineId: 'line_1' },
      body: { qty: 3 },
      ifMatch: 7,
      done: 'quantity',
    });
    expect(planCartAction('quantity', { lineId: 'line_1', qty: '0', version: '0' })).toMatchObject({
      def: { method: 'DELETE' },
      ifMatch: 0,
      done: 'removed',
    });
    expect(planCartAction('coupon', { code: '  FIXTURE10 ' })).toMatchObject({
      body: { code: 'FIXTURE10' },
    });
    expect(planCartAction('pincode', { pincode: '560001' })).toMatchObject({
      body: { pincode: '560001' },
    });
    // `validate` takes no If-Match on the API: "Fix my cart" never names one.
    expect(planCartAction('fix', { version: '7' })).toEqual({
      def: expect.objectContaining({ path: '/cart/validate' }),
      query: { autoFix: true },
      done: 'fixed',
    });
    expect(planCartAction('wishlist', { lineId: 'x' })).toMatchObject({
      def: { path: '/cart/items/{lineId}/move-to-wishlist' },
    });
  });

  it('refuses bad fields before calling anything', () => {
    expect(planCartAction('quantity', { lineId: 'a/../b', qty: '2' })).toEqual({
      problem: 'invalid',
    });
    expect(planCartAction('quantity', { lineId: 'a', qty: '1000' })).toEqual({
      problem: 'invalid',
    });
    expect(planCartAction('quantity', { lineId: 'a', qty: '-1' })).toEqual({ problem: 'invalid' });
    expect(planCartAction('remove', { lineId: 'a', version: '"7"' })).toEqual({
      problem: 'invalid',
    });
    expect(planCartAction('coupon', { code: 'x' })).toEqual({ problem: 'invalid' });
    expect(planCartAction('pincode', { pincode: '012345' })).toEqual({ problem: 'pincode' });
    expect(planCartAction('explode', {})).toEqual({ problem: 'invalid' });
    expect(planWishlistAction('to-cart', { wishlistId: 'w', itemId: 'i' })).toMatchObject({
      body: { qty: 1, removeFromList: true },
      done: 'wishlist-to-cart',
    });
    expect(planWishlistAction('share', {})).toEqual({ problem: 'invalid' });
  });

  it('a refused coupon is a problem in our words; errors become our codes', () => {
    const plan = planCartAction('coupon', { code: 'OLD10' });
    if ('problem' in plan) throw new Error('planned');
    expect(outcomeOf(plan, { coupon: { applied: false, rejectionCode: 'EXPIRED' } })).toEqual({
      problem: 'coupon-EXPIRED',
    });
    expect(outcomeOf(plan, { coupon: { applied: false, rejectionCode: 'SOMETHING_NEW' } })).toEqual(
      {
        problem: 'invalid',
      },
    );
    expect(outcomeOf(plan, { coupon: { applied: true } })).toEqual({ done: 'coupon' });
    expect(problemOf({ status: 409, code: 'CART_CONFLICT' })).toBe('conflict');
    expect(problemOf({ status: 429, code: 'RATE_LIMITED' })).toBe('rate-limited');
    expect(problemOf({ status: 422, code: 'CART_EMPTY' })).toBe('cart-empty');
    expect(problemOf({ status: 404, code: 'NOT_FOUND' })).toBe('not-found');
    expect(problemOf({ status: 422, code: 'VALIDATION_ERROR' })).toBe('invalid');
    expect(problemOf(new Error('boom'))).toBe('failed');
  });

  it('says an option the chosen piece doesn’t carry in our words (A-006)', () => {
    const mismatch = {
      status: 422,
      code: 'VARIANT_OPTIONS_MISMATCH',
      details: { variantId: 'v1', invalid: ['av9'] },
    };
    expect(problemOf(mismatch)).toBe('options');
    expect(problemWords('options')).toBe(
      'That option isn’t available for this piece. Please choose again.',
    );
  });

  it('names a coupon this buyer can’t use by its own reason (A-005)', () => {
    expect(problemWords('checkout-coupon-ineligible')).toBe(
      'This coupon can’t be used on this order. Please remove it and place your order again.',
    );
    const issue = (rejectionCode: unknown) => ({
      code: 'COUPON_INVALID' as const,
      meta: { code: 'WELCOME10', rejectionCode },
    });
    expect(issueWords(issue('FIRST_ORDER_ONLY'))).toBe('That coupon is for a first order only.');
    expect(issueWords(issue('CUSTOMER_LIMIT_REACHED'))).toBe(
      'You have already used that coupon as many times as it allows.',
    );
    expect(buyerCouponWords(issue('FIRST_ORDER_ONLY'))).toBe(
      'That coupon is for a first order only.',
    );
    // Any other reason keeps the cart's own words, and the review says nothing of it.
    expect(issueWords(issue('EXPIRED'))).toBe(
      'Your coupon no longer applies. Fix your cart to remove it.',
    );
    expect(buyerCouponWords(issue('EXPIRED'))).toBeNull();
    expect(buyerCouponWords(issue(['FIRST_ORDER_ONLY']))).toBeNull();
    expect(
      buyerCouponWords({ code: 'OUT_OF_STOCK', meta: { rejectionCode: 'FIRST_ORDER_ONLY' } }),
    ).toBeNull();
  });

  it('"Fix my cart" says it fixed something when a line changed or the API dropped the coupon (BC-25)', () => {
    const plan = planCartAction('fix', {});
    if ('problem' in plan) throw new Error('planned');
    const coupon = { code: 'COUPON_INVALID', severity: 'WARNING' };
    expect(outcomeOf(plan, { fixes: [], issues: [coupon], droppedCoupon: 'OLD10' })).toEqual({
      done: 'fixed',
    });
    // Reported but not dropped (a check without autoFix): nothing changed.
    expect(outcomeOf(plan, { fixes: [], issues: [coupon], droppedCoupon: null })).toEqual({
      done: 'checked',
    });
    expect(outcomeOf(plan, { fixes: [], issues: [], droppedCoupon: null })).toEqual({
      done: 'checked',
    });
    expect(
      outcomeOf(plan, {
        fixes: [{ lineId: 'l1', action: 'REMOVED' }],
        issues: [],
        droppedCoupon: null,
      }),
    ).toEqual({ done: 'fixed' });
  });
});

describe('words', () => {
  it('maps only known codes; a URL can never inject text', () => {
    expect(isDoneCode('quantity')).toBe(true);
    expect(isDoneCode('toString')).toBe(false);
    expect(DONE_WORDS.removed).toBe('Removed from your cart.');
    expect(problemWords('coupon-NOT_STACKABLE')).toBe(
      'That coupon can’t be combined with your other discounts.',
    );
    expect(problemWords('coupon-<script>')).toBeNull();
    expect(problemWords('constructor')).toBeNull();
    expect(problemWords('conflict')).toBe(
      'Your cart changed in another tab. Here it is as it is now.',
    );
    expect(couponProblem('EXPIRED')).toBe('coupon-EXPIRED');
    expect(issueWords({ code: 'BELOW_MIN_ORDER_VALUE', meta: {} })).toBe(
      'Your order is below our minimum order value.',
    );
    expect(issueWords({ code: 'MADE_TO_ORDER' })).toBeNull();
  });
});
