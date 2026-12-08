import { describe, expect, it } from 'vitest';

import type { CheckoutPaymentMethodDto, OrderTrackingDto } from '@shared/types/order';
import type { PriceBreakdown } from '@shared/types/pricing';

import type { LineView } from '@/lib/cart/model';

import {
  changedFrom,
  changedLines,
  checkoutLines,
  isOpen,
  isPlaced,
  orderMessage,
  orderNumberOf,
  paymentChoice,
  priceChange,
  tenDigitMobile,
} from './model';
import { checkoutFlag, checkoutResultOf } from './page';
import { oneAtATime } from './place-lock';
import { RESULT_ID, keepResult, resultFor } from './track-results';
import { dateWords, estimateWords, isTracking, toTrackView } from './track-view';
import { TRACK_WORDS, trackInput, trackMessage, trackStateOf } from './track-words';
import {
  checkoutProblemText,
  etaWords,
  panelWords,
  priceChangeWords,
  typicalEtaWords,
} from './words';

const method = (provider: 'RAZORPAY' | 'COD', isAvailable: boolean): CheckoutPaymentMethodDto => ({
  provider,
  label: provider,
  isAvailable,
  unavailableReason: isAvailable ? null : 'raw API words',
  unavailableCode: null,
  feePaise: 0,
  grandTotalPaise: 1_00_000,
});

describe('the payment choice (decisions 3 and 5)', () => {
  it('offers cash on delivery only, never an online method the API advertises', () => {
    const online = [method('RAZORPAY', true), method('COD', false)];
    expect(paymentChoice({ methods: online, codAvailable: true })).toEqual({
      kind: 'panel',
      reason: 'limit',
      maxPaise: null,
    });
    const cod = paymentChoice({
      methods: [method('RAZORPAY', true), method('COD', true)],
      codAvailable: true,
    });
    expect(cod.kind).toBe('cod');
  });

  it('says why from facts: the address when codAvailable is false, else the limit', () => {
    const off = [method('RAZORPAY', false), method('COD', false)];
    expect(paymentChoice({ methods: off, codAvailable: false })).toMatchObject({
      reason: 'address',
    });
    expect(paymentChoice({ methods: off, codAvailable: true })).toMatchObject({ reason: 'limit' });
  });

  it('takes what place answered as authoritative, with the limit only from the error', () => {
    const on = [method('COD', true)];
    expect(
      paymentChoice(
        { methods: on, codAvailable: true },
        { code: 'COD_LIMIT_EXCEEDED', maxPaise: 5_000_000 },
      ),
    ).toEqual({ kind: 'panel', reason: 'limit', maxPaise: 5_000_000 });
    expect(
      paymentChoice({ methods: on, codAvailable: true }, { code: 'COD_UNAVAILABLE' }),
    ).toMatchObject({ reason: 'unavailable' });
    expect(
      paymentChoice({ methods: on, codAvailable: false }, { code: 'COD_UNAVAILABLE' }),
    ).toMatchObject({ reason: 'address' });
  });

  it('names the reason by the COD method’s own code, whatever codAvailable says (BC-37)', () => {
    const cod = (unavailableCode: 'PINCODE' | 'LIMIT' | 'DISABLED') => [
      { ...method('COD', false), unavailableCode },
    ];
    expect(paymentChoice({ methods: cod('PINCODE'), codAvailable: true })).toMatchObject({
      kind: 'panel',
      reason: 'address',
    });
    expect(paymentChoice({ methods: cod('LIMIT'), codAvailable: false })).toMatchObject({
      reason: 'limit',
    });
    // Switched off was said as the address before (D59's limit of the facts).
    expect(paymentChoice({ methods: cod('DISABLED'), codAvailable: false })).toMatchObject({
      reason: 'unavailable',
    });
    expect(
      paymentChoice({ methods: cod('DISABLED'), codAvailable: false }, { code: 'COD_UNAVAILABLE' }),
    ).toMatchObject({ reason: 'unavailable' });
    expect(panelWords('unavailable', null).heading).toBe(
      'We can’t take this order by cash on delivery right now',
    );
  });
});

describe('contact and identifiers', () => {
  it('sends a mobile as ten digits, whatever prefix was typed (tracking compares exactly)', () => {
    expect(tenDigitMobile('+91 98765-43210')).toBe('9876543210');
    expect(tenDigitMobile('919876543210')).toBe('9876543210');
    expect(tenDigitMobile('09876543210')).toBe('9876543210');
    expect(tenDigitMobile('(987) 654 3210')).toBe('9876543210');
    expect(tenDigitMobile('5876543210')).toBeNull();
    expect(tenDigitMobile('98765')).toBeNull();
  });

  it('reads an order number from an address, upper-cased, or nothing', () => {
    expect(orderNumberOf(' cw/2026-27/000123 ')).toBe('CW/2026-27/000123');
    expect(orderNumberOf('CW/2026-27/000123<script>')).toBeNull();
    expect(orderNumberOf(undefined)).toBeNull();
  });

  it('knows a placed session by its status or its order', () => {
    expect(isPlaced({ status: 'COMPLETED', orderId: null })).toBe(true);
    expect(isPlaced({ status: 'ACTIVE', orderId: 'o1' })).toBe(true);
    expect(isPlaced({ status: 'ACTIVE', orderId: null })).toBe(false);
  });

  it('keeps a session another submit is placing as open as an active one (A-003)', () => {
    expect(isOpen({ status: 'ACTIVE' })).toBe(true);
    expect(isOpen({ status: 'PLACING' })).toBe(true);
    expect(isOpen({ status: 'EXPIRED' })).toBe(false);
    expect(isOpen({ status: 'ABANDONED' })).toBe(false);
    expect(checkoutProblemText('in-progress')).toBe(
      'Your order is still being placed. Check your orders in a moment before trying again.',
    );
  });

  it('says a coupon that stopped being usable at placement in our words (A-004)', () => {
    expect(checkoutProblemText('coupon-inactive')).toBe(
      'This coupon can’t be used any more. Please check your total and place the order again.',
    );
  });
});

describe('the price change (decision 4)', () => {
  const lines = [
    { lineId: 'l1', totalPaise: 100 },
    { lineId: 'l2', totalPaise: 250 },
    { lineId: 'l3', totalPaise: 50 },
  ];
  it('names the lines whose totals differ from what the page showed, and new ones', () => {
    expect(changedLines('l1:100,l2:200', { lines } as never)).toEqual(['l2', 'l3']);
    expect(changedLines('l1:100,l2:250,l3:50', { lines } as never)).toEqual([]);
    expect(changedLines('garbage', { lines } as never)).toEqual(['l1', 'l2', 'l3']);
  });

  it('marks only the session’s own lines from an address', () => {
    expect([...changedFrom('l2.nope.l3', { lines } as never)]).toEqual(['l2', 'l3']);
  });

  it('says the change in the API’s numbers, or that prices moved when the total did not', () => {
    const session = {
      priceChanged: true,
      quotedTotalPaise: 1_899_900,
      breakdown: { grandTotalPaise: 2_099_900 },
    };
    expect(priceChange(session as never)).toEqual({ fromPaise: 1_899_900, toPaise: 2_099_900 });
    expect(priceChange({ ...session, priceChanged: false } as never)).toBeNull();
    expect(priceChangeWords(1_899_900, 2_099_900)).toBe(
      'The total changed from ₹18,999 to ₹20,999.',
    );
    expect(priceChangeWords(100, 100)).toMatch(/^Some prices in your order changed/);
  });
});

describe('words', () => {
  it('shows the COD limit only from the API’s own number', () => {
    expect(checkoutProblemText('cod-limit', 5_000_000)).toBe(
      'This order is above the cash-on-delivery limit of ₹50,000.',
    );
    expect(checkoutProblemText('cod-limit')).toBe(
      'This order is above the cash-on-delivery limit.',
    );
    expect(panelWords('limit', null).heading).toBe(
      'This order is above the cash-on-delivery limit',
    );
  });

  it('writes the assisted-order message from names and quantities only', () => {
    expect(orderMessage([{ name: 'Walnut chair', qty: 2 }])).toBe(
      'Hello! I’d like to order 2 × Walnut chair.',
    );
    const many = Array.from({ length: 14 }, (_, index) => ({ name: `P${index}`, qty: 1 }));
    expect(orderMessage(many)).toMatch(/, and 2 more\.$/);
  });

  it('says the delivery estimate in days', () => {
    expect(etaWords(3, 6)).toBe('Delivery in 3–6 days');
    expect(etaWords(null, null)).toBeNull();
    expect(etaWords(1, 1)).toBe('Delivery in 1 day');
  });

  it('says the shop’s typical estimate in the backend’s words (BC-38)', () => {
    expect(typicalEtaWords({ min: 3, max: 6 })).toBe('Usually delivered in 3–6 days');
    expect(typicalEtaWords({ min: 4, max: 4 })).toBe('Usually delivered in 4 days');
    expect(typicalEtaWords({ min: 1, max: 1 })).toBe('Usually delivered in 1 day');
    expect(typicalEtaWords(null)).toBeNull();
  });
});

describe('one place at a time per session (decision 9)', () => {
  it('never runs two places for one session together; other sessions do not wait', async () => {
    const log: string[] = [];
    const task = (name: string, ms: number) => async () => {
      log.push(`${name}:start`);
      await new Promise((resolve) => setTimeout(resolve, ms));
      log.push(`${name}:end`);
      return name;
    };
    const results = await Promise.all([
      oneAtATime('s1', task('a', 30)),
      oneAtATime('s1', task('b', 5)),
      oneAtATime('s2', task('c', 5)),
    ]);
    expect(results).toEqual(['a', 'b', 'c']);
    expect(log.indexOf('a:end')).toBeLessThan(log.indexOf('b:start'));
    expect(log.indexOf('c:end')).toBeLessThan(log.indexOf('a:end'));
  });

  it('lets the next place run after a failed one', async () => {
    const failing = oneAtATime('s3', async () => {
      throw new Error('API down');
    });
    await expect(failing).rejects.toThrow('API down');
    await expect(oneAtATime('s3', async () => 'placed')).resolves.toBe('placed');
  });
});

describe('the order’s lines (the API pairs a breakdown with the cart by position)', () => {
  const view = (id: string, productId: string, variantId: string | null, name: string) =>
    ({ id, productId, variantId, name }) as unknown as LineView;
  const line = (lineId: string, productId: string, variantId: string | null, totalPaise: number) =>
    ({ lineId, productId, variantId, qty: 1, totalPaise }) as PriceBreakdown['lines'][number];

  it('names L1, L2… after the cart’s lines in order, when product and variant agree', () => {
    const views = [view('c1', 'p1', 'v1', 'Sofa'), view('c2', 'p2', null, 'Shelf')];
    const lines = checkoutLines(
      { lines: [line('L1', 'p1', 'v1', 100), line('L2', 'p2', null, 50)] },
      views,
      new Set(['L2']),
    );
    expect(lines.map((entry) => [entry.id, entry.view?.name, entry.changed])).toEqual([
      ['L1', 'Sofa', false],
      ['L2', 'Shelf', true],
    ]);
  });

  it('finds a moved piece by its product and variant, and names nothing it cannot match', () => {
    const views = [view('c2', 'p2', null, 'Shelf'), view('c1', 'p1', 'v1', 'Sofa')];
    const lines = checkoutLines(
      { lines: [line('L1', 'p1', 'v1', 100), line('L2', 'p9', null, 50)] },
      views,
    );
    expect(lines.map((entry) => entry.view?.name ?? null)).toEqual(['Sofa', null]);
  });
});

describe('what a 303 brings back to a checkout page (closed codes, D55)', () => {
  it('reads a problem, its field and the COD limit only as codes and numbers', () => {
    expect(
      checkoutResultOf({ problem: 'cod-limit', max: '5000000', field: 'billing-pincode' }),
    ).toMatchObject({
      problem: 'cod-limit',
      message: 'This order is above the cash-on-delivery limit of ₹50,000.',
      field: 'billing-pincode',
      maxPaise: 5_000_000,
    });
    expect(checkoutResultOf({ problem: '<b>hi</b>', max: '9', field: 'a b' })).toMatchObject({
      problem: null,
      message: null,
      field: null,
      maxPaise: null,
    });
  });

  it('keeps the key of an attempt that may still be running, never a malformed one', () => {
    expect(checkoutResultOf({ problem: 'placing', key: 'abcdefgh-1234' }).key).toBe(
      'abcdefgh-1234',
    );
    expect(checkoutResultOf({ problem: 'placing', key: 'short' }).key).toBeNull();
  });
});

describe('tracking (decision 7, D61)', () => {
  it('sends the number in capitals and one contact: an email, or ten digits', () => {
    expect(trackInput(' cw/2026-27/000123 ', ' Asha@Example.com ')).toEqual({
      orderNumber: 'CW/2026-27/000123',
      email: 'asha@example.com',
    });
    expect(trackInput('CW/2026-27/000123', '+91 98765-43210')).toEqual({
      orderNumber: 'CW/2026-27/000123',
      phone: '9876543210',
    });
    expect(trackInput('nonsense!', 'asha@example.com')).toEqual({ invalid: 'orderNumber' });
    expect(trackInput('CW/2026-27/000123', '98')).toEqual({ invalid: 'contact' });
  });

  it('keeps an answer’s words for two minutes under a random id', () => {
    const view = {
      orderNumber: 'CW/2026-27/000123',
      status: 'Delivered',
      placed: null,
      eta: null,
      pieces: '2 pieces',
      total: '₹46,575',
      city: 'Bengaluru',
      steps: [],
    };
    const id = keepResult(view, 1_000);
    expect(id).toMatch(RESULT_ID);
    expect(resultFor(id, 1_000 + 119_000)).toEqual(view);
    expect(resultFor(id, 1_000 + 120_000)).toBeNull();
    expect(resultFor('../not-an-id', 1_000)).toBeNull();
  });

  it('turns the action’s closed codes back into what the page says', () => {
    expect(trackStateOf('missing', null, false)).toEqual({ kind: 'missing' });
    expect(trackStateOf('contact', null, false)).toEqual({ kind: 'invalid', field: 'contact' });
    expect(trackStateOf(undefined, null, true)).toEqual({ kind: 'expired' });
    expect(trackStateOf('<b>hi</b>', null, false)).toEqual({ kind: 'idle' });
  });

  // 12A A5: the pure helpers Prompt 11 added without a direct test.
  it('says each state in one sentence, and nothing for the form or an answer', () => {
    expect(trackMessage({ kind: 'idle' })).toBeNull();
    expect(trackMessage({ kind: 'found', view: TRACKED_VIEW })).toBeNull();
    expect(trackMessage({ kind: 'invalid', field: 'orderNumber' })).toBe(TRACK_WORDS.orderNumber);
    expect(trackMessage({ kind: 'limited' })).toBe(TRACK_WORDS.limited);
    expect(trackMessage({ kind: 'expired' })).toBe(TRACK_WORDS.expired);
  });

  it('keeps at most 500 answers: the oldest goes first', () => {
    const first = keepResult(TRACKED_VIEW, 5_000);
    const ids = Array.from({ length: 500 }, () => keepResult(TRACKED_VIEW, 5_000));
    expect(resultFor(first, 5_000)).toBeNull();
    expect(resultFor(ids.at(-1), 5_000)).toEqual(TRACKED_VIEW);
    // An answer kept later clears the expired ones ahead of it.
    const late = keepResult(TRACKED_VIEW, 5_000 + 121_000);
    expect(resultFor(ids.at(-1), 5_000 + 121_000)).toBeNull();
    expect(resultFor(late, 5_000 + 121_000)).toEqual(TRACKED_VIEW);
  });

  it('reads the tracking answer in words: status, dates, an estimate only while on its way', () => {
    const order: OrderTrackingDto = {
      orderNumber: 'CW/2026-27/000123',
      status: 'SHIPPED',
      placedAt: '2026-12-01T06:30:00.000Z',
      estimatedDeliveryMinDays: 3,
      estimatedDeliveryMaxDays: 6,
      itemCount: 1,
      grandTotalPaise: 4_657_500,
      shippingCity: 'Bengaluru',
      timeline: [
        timelineEntry('t1', 'CONFIRMED', true),
        timelineEntry('t2', 'PROCESSING', false),
        timelineEntry('t3', 'SHIPPED', null),
      ],
    } as unknown as OrderTrackingDto;
    expect(isTracking(order)).toBe(true);
    expect(toTrackView(order)).toEqual({
      orderNumber: 'CW/2026-27/000123',
      status: 'Shipped',
      placed: '1 Dec 2026',
      eta: '3–6 days after the order',
      pieces: '1 piece',
      total: '₹46,575',
      city: 'Bengaluru',
      steps: [
        { key: 't1', status: 'Confirmed', at: '1 Dec 2026' },
        { key: 't3', status: 'Shipped', at: '1 Dec 2026' },
      ],
    });
    expect(toTrackView({ ...order, status: 'DELIVERED' } as OrderTrackingDto).eta).toBeNull();
    expect(dateWords('not a date')).toBeNull();
    expect(dateWords(null)).toBeNull();
    expect(estimateWords(null, null)).toBeNull();
    expect(isTracking({ ...order, timeline: null })).toBe(false);
    expect(isTracking('CW/2026-27/000123')).toBe(false);
  });
});

const TRACKED_VIEW = {
  orderNumber: 'CW/2026-27/000123',
  status: 'Delivered',
  placed: null,
  eta: null,
  pieces: '2 pieces',
  total: '₹46,575',
  city: 'Bengaluru',
  steps: [],
};

function timelineEntry(id: string, toStatus: string, isCustomerVisible: boolean | null) {
  return { id, toStatus, isCustomerVisible, createdAt: '2026-12-01T09:00:00.000Z' };
}

describe('a field a 303 named (no JavaScript)', () => {
  it('is marked, pointed at the form’s message and focused; others are left alone', () => {
    const flag = checkoutFlag(
      checkoutResultOf({ problem: 'invalid', field: 'pincode' }),
      'details',
    );
    expect(flag('pincode')).toEqual({
      'aria-invalid': true,
      'aria-describedby': 'details-problem',
      autoFocus: true,
    });
    expect(flag('city')).toEqual({});
  });
});

describe('the assisted-order panel says what stands in the way', () => {
  it('a pincode we don’t serve, the limit without its number, and anything else', () => {
    expect(panelWords('not-serviceable', null).heading).toBe(
      'We don’t deliver to this pincode yet',
    );
    expect(panelWords('limit', 5_000_000).heading).toBe(
      'This order is above the cash-on-delivery limit of ₹50,000',
    );
    expect(panelWords('unavailable' as never, null).heading).toBe(
      'We can’t take this order by cash on delivery right now',
    );
    expect(panelWords('address', null).body).toBe(
      'Talk to us and we’ll complete your order with you.',
    );
  });
});
