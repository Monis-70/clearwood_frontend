import { gzipSync } from 'node:zlib';

import type { Page } from '@playwright/test';

import { ASHA, FIXTURE_ORDER, createCustomer, signIn } from './support/account';
import { LOUNGE, SHELF, SOFA, add, steer } from './support/cart';
import {
  MEERA,
  PLACED,
  REVIEW,
  delivery,
  fillGuest,
  guestReview,
  placeButton,
  steerCheckout,
} from './support/checkout';
import { axe } from './support/cms';
import { expect, expectNoHorizontalOverflow, test } from './support/guard';

/**
 * Prompt 11 (D58–D62): checkout and orders on the fake API. Every row of the prompt's §1 table,
 * with and without JavaScript; one order however often Place order is pressed or submitted.
 */
const ORIGIN = 'http://localhost:3201';
const total = (page: Page) => page.locator('[data-summary-row="total"] dd');

/** A customer's own cart write needs the double-submit token (the browser's fetch sends it). */
async function addAsCustomer(page: Page, slug: string) {
  const csrf = (await page.context().cookies()).find((entry) => entry.name === 'cw_cus_csrf');
  const response = await page.request.post('/api/v1/cart/items', {
    headers: { 'idempotency-key': crypto.randomUUID(), 'x-csrf-token': csrf?.value ?? '' },
    data: { slug, qty: 1 },
  });
  expect(response.status(), `add ${slug}`).toBe(201);
}

test.describe('checkout without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('nothing to check out: no cookies, blocking issues, an empty cart', async ({ page }) => {
    const bare = await page.request.get('/checkout', { maxRedirects: 0 });
    expect(bare.status()).toBe(307);
    expect(bare.headers().location).toBe('/cart');
    expect(bare.headers()['cache-control']).toMatch(/private/);

    await add(page, LOUNGE, 2);
    await steer(page.request, page.context(), { stock: { [LOUNGE]: 1 } });
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/cart\?problem=checkout-issues$/);
    await expect(
      page.getByText('Some pieces need attention before you can check out.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fix my cart' })).toBeVisible();

    expect((await page.request.delete('/api/v1/cart')).ok()).toBe(true);
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/cart$/);
  });

  test('a guest: details, review, place and the confirmation, all plain forms', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    const details = await page.goto('/checkout');
    expect(details?.headers()['cache-control']).toMatch(/private.*no-store|no-store.*private/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Checkout');
    await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/account/login?next=%2Fcheckout',
    );
    await expect(page.locator('[data-checkout-summary]')).toContainText('Fixture lounge chair');
    await expect(page.locator('.cw-billing-fields')).toBeHidden();
    await expect(page.locator('[data-pincode-help]')).toBeHidden();

    await fillGuest(page);
    await page.getByLabel('Order note (optional)').fill('Please call before delivery');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await page.waitForURL(REVIEW);
    const session = REVIEW.exec(new URL(page.url()).pathname)?.[1] ?? '';
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review your order');
    await expect(page.locator('[data-checkout-line]')).toContainText('Fixture lounge chair');
    await expect(page.locator('[data-review-address]')).toContainText('7 Lavelle Road');
    await expect(page.locator('[data-review-eta]')).toHaveText('Delivery in 3–6 days');
    // BC-36: the note the session holds.
    await expect(page.locator('[data-review-note]')).toContainText('Please call before delivery');
    await expect(page.locator('[data-payment="cod"]')).toContainText('Cash on delivery');
    await expect(page.locator('[data-summary-row="subtotal"]')).toContainText('₹18,999');
    const amount = (await total(page).innerText()).trim();
    await expect(placeButton(page)).toHaveText('Place order');

    // "Change" goes back to the details, filled in (the note too), and returns to the session.
    await page.getByRole('link', { name: 'Change address' }).click();
    await expect(page).toHaveURL(`/checkout?session=${session}`);
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(MEERA.email);
    await expect(delivery(page).getByLabel('Pincode')).toHaveValue('560001');
    await expect(page.getByLabel('Order note (optional)')).toHaveValue(
      'Please call before delivery',
    );
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await expect(page).toHaveURL(`/checkout/${session}`);

    await placeButton(page).click();
    await page.waitForURL(PLACED);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
    const number = (await page.locator('[data-order-number]').innerText()).trim();
    expect(number).toMatch(/^CW\/2026-27\/\d{6}$/);
    await expect(page.locator('[data-order-placed]')).toContainText('Confirmed');
    await expect(page.locator('[data-order-due]')).toHaveText(`Pay ${amount} in cash on delivery.`);
    await expect(page.getByRole('link', { name: 'Track your order' })).toHaveAttribute(
      'href',
      '/track-order',
    );
    expect(await steerCheckout(page.request, session)).toEqual(
      expect.objectContaining({ orderNumber: number, orders: 1 }),
    );

    // BC-30: the session names its order. An address without the number still shows it; a
    // number the session did not place is never shown.
    await page.goto(`/checkout/${session}/placed`);
    await expect(page.locator('[data-order-number]')).toHaveText(number);
    await page.goto(`/checkout/${session}/placed?order=${encodeURIComponent('CW/2026-27/999999')}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'We can’t show this order here',
    );

    // Back to the placed checkout: never Place order again.
    await page.goto(`/checkout/${session}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order was placed');
    await expect(page.locator('[data-place-form]')).toHaveCount(0);
  });

  test('a pincode we don’t serve is said at the pincode field, with the assisted-order help', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/checkout');
    await fillGuest(page, '900001');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await expect(page).toHaveURL('/checkout?problem=not-serviceable&field=pincode');
    await expect(page.locator('#details-problem')).toHaveText(
      'We don’t deliver to this pincode yet. Please contact us and we’ll help.',
    );
    const pincode = delivery(page).getByLabel('Pincode');
    await expect(pincode).toHaveAttribute('aria-invalid', 'true');
    await expect(pincode).toBeFocused();
    const help = page.locator('[data-pincode-help]');
    await expect(help).toBeVisible();
    await expect(help).toContainText('We don’t deliver to this pincode yet');
    const whatsapp = help.getByRole('link', { name: 'WhatsApp us' });
    if (await whatsapp.count()) {
      expect(decodeURIComponent((await whatsapp.getAttribute('href')) ?? '')).toContain(
        '1 × Fixture lounge chair',
      );
    }
  });

  test('"Change" updates the same checkout; a pincode it doesn’t serve is said there (BC-33)', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    await page.getByRole('link', { name: 'Change address' }).click();
    await expect(page).toHaveURL(`/checkout?session=${session}`);
    await delivery(page).getByLabel('Pincode').fill('900001');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await expect(page).toHaveURL('/checkout?problem=not-serviceable&field=pincode');
    await expect(page.locator('#details-problem')).toHaveText(
      'We don’t deliver to this pincode yet. Please contact us and we’ll help.',
    );

    // A served pincode without cash on delivery: the same checkout, the new address, the panel.
    await page.goto(`/checkout?session=${session}`);
    const address = delivery(page);
    await address.getByLabel('House, flat, building and street').fill('21 Residency Road');
    await address.getByLabel('Pincode').fill('110001');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await expect(page).toHaveURL(`/checkout/${session}`);
    await expect(page.locator('[data-review-address]')).toContainText('21 Residency Road');
    await expect(page.locator('[data-assisted-panel]')).toHaveAttribute(
      'data-assisted-panel',
      'address',
    );
    expect((await steerCheckout(page.request, session)).orders).toBe(0);
  });

  test('a double submit places one order', async ({ page }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    await steerCheckout(page.request, session, { slowPlaceMs: 1_500 });
    const form = page.locator('[data-place-form]');
    const fields = {
      sessionId: (await form.locator('input[name="sessionId"]').getAttribute('value')) ?? '',
      key: (await form.locator('input[name="key"]').getAttribute('value')) ?? '',
      shown: (await form.locator('input[name="shown"]').getAttribute('value')) ?? '',
    };
    const submit = () =>
      page.request.post('/_cw/checkout/place', {
        form: fields,
        headers: { origin: ORIGIN },
        maxRedirects: 0,
      });
    const [first, second] = await Promise.all([submit(), submit()]);
    expect([first.status(), second.status()]).toEqual([303, 303]);
    expect(first.headers().location).toMatch(PLACED);
    expect(second.headers().location).toBe(first.headers().location);
    expect((await steerCheckout(page.request, session)).orders).toBe(1);
    await page.goto(first.headers().location ?? '/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
  });

  test('a price change says old → new and places only at the new total', async ({ page }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    const before = (await total(page).innerText()).trim();
    await steer(page.request, page.context(), { price: { [LOUNGE]: 2_099_900 } });
    await placeButton(page).click();
    await expect(page).toHaveURL(new RegExp(`/checkout/${session}\\?problem=price-changed`));
    const after = (await total(page).innerText()).trim();
    expect(after).not.toBe(before);
    await expect(page.locator('[data-price-changed]')).toContainText(
      `The total changed from ${before} to ${after}.`,
    );
    await expect(page.locator('[data-checkout-line][data-changed]')).toContainText('Price changed');
    await expect(placeButton(page)).toHaveText(`Place order at ${after}`);
    await placeButton(page).click();
    await page.waitForURL(PLACED);
    await expect(page.locator('[data-order-due]')).toHaveText(`Pay ${after} in cash on delivery.`);
    expect((await steerCheckout(page.request, session)).orders).toBe(1);
  });

  test('cash on delivery can’t take it: above the limit, not offered here, or refused at place', async ({
    page,
  }) => {
    await add(page, SOFA);
    await guestReview(page);
    const panel = page.locator('[data-assisted-panel]');
    await expect(panel).toHaveAttribute('data-assisted-panel', 'limit');
    await expect(panel).toContainText('This order is above the cash-on-delivery limit');
    await expect(page.locator('[data-place-form]')).toHaveCount(0);

    await page.context().clearCookies();
    await add(page, LOUNGE);
    const session = await guestReview(page, '110001');
    await expect(panel).toHaveAttribute('data-assisted-panel', 'address');
    await expect(panel).toContainText('Cash on delivery isn’t offered for this address');
    await expect(panel.getByRole('link', { name: 'Change address' })).toHaveAttribute(
      'href',
      `/checkout?session=${session}`,
    );
    await expect(page.locator('[data-place-form]')).toHaveCount(0);

    // Place's own refusal is authoritative (decision 5): the panel replaces Place order.
    await page.context().clearCookies();
    await add(page, LOUNGE);
    const another = await guestReview(page);
    await steerCheckout(page.request, another, { codOff: true });
    await placeButton(page).click();
    await expect(page).toHaveURL(new RegExp(`/checkout/${another}\\?problem=cod-unavailable$`));
    await expect(panel).toBeVisible();
    // BC-37: switched off is said as such, from the COD method's own code (not as the address).
    await expect(panel).toHaveAttribute('data-assisted-panel', 'unavailable');
    await expect(panel).toContainText('We can’t take this order by cash on delivery right now');
    await expect(page.locator('[data-place-form]')).toHaveCount(0);
    expect((await steerCheckout(page.request, another)).orders).toBe(0);
  });

  test('gone while checking out: stock or a coupon goes back to the cart with its words', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    await steerCheckout(page.request, session, { failPlace: 'INSUFFICIENT_STOCK' });
    await placeButton(page).click();
    await expect(page).toHaveURL(/\/cart\?problem=checkout-stock$/);
    await expect(page.getByText('Some pieces sold out while you were checking out.')).toBeVisible();

    await page.goto(`/checkout/${session}`);
    await steerCheckout(page.request, session, { failPlace: 'COUPON_EXHAUSTED' });
    await placeButton(page).click();
    await expect(page).toHaveURL(/\/cart\?problem=checkout-coupon$/);
    await expect(page.getByText('Your coupon has been fully claimed')).toBeVisible();
    expect((await steerCheckout(page.request, session)).orders).toBe(0);
  });

  test('a coupon switched off since the quote is said on the review; placing again works (A-004)', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    await steerCheckout(page.request, session, { failPlace: 'COUPON_NOT_ACTIVE' });
    await placeButton(page).click();
    await expect(page).toHaveURL(new RegExp(`/checkout/${session}\\?problem=coupon-inactive$`));
    await expect(page.locator('[data-review-problem="coupon-inactive"]')).toHaveText(
      'This coupon can’t be used any more. Please check your total and place the order again.',
    );
    expect((await steerCheckout(page.request, session)).orders).toBe(0);

    await placeButton(page).click();
    await expect(page).toHaveURL(PLACED);
    expect((await steerCheckout(page.request, session)).orders).toBe(1);
  });

  test('a coupon that isn’t this buyer’s: its reason on the review, the cart at placement (A-005)', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    // A returning guest: the session names why its quote left the coupon out.
    await steerCheckout(page.request, session, {
      couponIssue: 'FIRST_ORDER_ONLY',
      failPlace: 'COUPON_NOT_ELIGIBLE',
    });
    await page.goto(`/checkout/${session}`);
    await expect(page.locator('[data-review-coupon]')).toHaveText(
      'That coupon is for a first order only.',
    );
    // Two placements raced for it: placement refuses it, and the cart is where it is removed.
    await placeButton(page).click();
    await expect(page).toHaveURL(/\/cart\?problem=checkout-coupon-ineligible$/);
    await expect(
      page.getByText(
        'This coupon can’t be used on this order. Please remove it and place your order again.',
      ),
    ).toBeVisible();
    expect((await steerCheckout(page.request, session)).orders).toBe(0);
  });

  test('tracking: found, missed or limited, said on the page; nothing typed reaches an address', async ({
    page,
  }) => {
    const addresses: string[] = [];
    page.on('request', (request) => addresses.push(request.url()));
    const response = await page.goto('/track-order');
    expect(response?.headers()['cache-control']).toMatch(/no-store/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    const track = async (number: string, contact: string) => {
      await page.getByLabel('Order number').fill(number);
      await page.getByLabel('Email or mobile number').fill(contact);
      await page.getByRole('button', { name: 'Track order' }).click();
      await page.waitForLoadState('load');
    };
    await track(FIXTURE_ORDER, 'ASHA@example.com');
    await expect(page).toHaveURL(/\/track-order\?result=[A-Za-z0-9_-]{22}$/);
    const result = page.locator('[data-track-result]');
    await expect(result).toContainText(`Order ${FIXTURE_ORDER}`);
    await expect(result.locator('[data-track-status]')).toHaveText('Delivered');
    await expect(result).toContainText('Bengaluru');

    await track(FIXTURE_ORDER, 'someone@example.com');
    await expect(page).toHaveURL('/track-order?problem=missing');
    await expect(page.locator('#track-problem')).toHaveText(
      'We couldn’t find an order with that number and contact. Please check both and try again.',
    );
    await track(FIXTURE_ORDER, 'ratelimited@example.com');
    await expect(page.locator('#track-problem')).toHaveText(
      'That was a lot of tries in a minute. Please wait a moment and try again.',
    );
    expect(addresses.filter((url) => /example\.com|%40/i.test(url))).toEqual([]);
  });

  test('signed in with an expired access cookie: sign in again first, never a guest', async ({
    page,
    request,
  }) => {
    const customer = await createCustomer(request);
    await add(page, LOUNGE);
    await signIn(page, customer);
    await page.context().clearCookies({ name: 'cw_cus_at' });
    await page.goto('/checkout');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Please sign in again', {
      useInnerText: true,
    });
    const handler = await page.request.post('/_cw/checkout/details', {
      form: { addressId: 'new', billingSame: 'on' },
      headers: { origin: ORIGIN },
      maxRedirects: 0,
    });
    expect(handler.status()).toBe(303);
    expect(handler.headers().location).toBe('/checkout');
  });
});

test.describe('checkout with JavaScript', () => {
  test('axe: the details, the review and its states', async ({ page }) => {
    test.slow(); // five full axe runs along one guest’s checkout, each page rendered per request (12A A4)
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/cart$/);

    await add(page, LOUNGE);
    await page.goto('/checkout');
    expect(await axe(page), 'details, guest').toEqual([]);
    const session = await guestReview(page);
    expect(await axe(page), 'review').toEqual([]);
    await steer(page.request, page.context(), { price: { [LOUNGE]: 2_099_900 } });
    await page.reload();
    await expect(page.locator('[data-price-changed]')).toBeVisible();
    expect(await axe(page), 'review, price changed').toEqual([]);
    await page.goto(`/checkout/${session}?problem=placing&key=${'k'.repeat(36)}`);
    await expect(page.locator('[data-review-problem="placing"]')).toBeVisible();
    expect(await axe(page), 'review, still placing').toEqual([]);
    await page.goto('/checkout/chk0000000000000000');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This checkout has ended');
    expect(await axe(page), 'ended').toEqual([]);
  });

  test('axe: the assisted-order panels and the track form', async ({ page }) => {
    await add(page, SOFA);
    await guestReview(page);
    await expect(page.locator('[data-assisted-panel="limit"]')).toBeVisible();
    expect(await axe(page), 'panel, above the limit').toEqual([]);
    await page.context().clearCookies();
    await add(page, LOUNGE);
    await guestReview(page, '110001');
    await expect(page.locator('[data-assisted-panel="address"]')).toBeVisible();
    expect(await axe(page), 'panel, not offered here').toEqual([]);

    await page.goto('/track-order');
    expect(await axe(page), 'track form').toEqual([]);
  });

  test('details keep everything typed when the pincode isn’t served; the lookup fills the city', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/checkout');
    await delivery(page).getByLabel('Pincode').fill('560001');
    await expect(delivery(page).getByLabel('City')).toHaveValue('Bengaluru');
    await expect(delivery(page).getByLabel('State')).toHaveValue('KA');
    await fillGuest(page, '900001');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    const problem = page.locator('#details-problem');
    await expect(problem).toHaveText(
      'We don’t deliver to this pincode yet. Please contact us and we’ll help.',
    );
    await expect(page).toHaveURL('/checkout');
    await expect(delivery(page).getByLabel('Pincode')).toBeFocused();
    await expect(page.locator('[data-pincode-help]')).toBeVisible();
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(MEERA.email);
    await expect(delivery(page).getByLabel('House, flat, building and street')).toHaveValue(
      '7 Lavelle Road',
    );
    expect(await axe(page)).toEqual([]);
    await delivery(page).getByLabel('Pincode').fill('560001');
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await page.waitForURL(REVIEW);
  });

  test('a double click places one order; the confirmation clears the cart badge', async ({
    page,
  }) => {
    await page.goto(`/products/${LOUNGE}`);
    await page.locator('[data-main-action]').getByRole('button', { name: 'Add to cart' }).click();
    const cartLink = page.locator('a[data-counter="cart"]');
    await expect(cartLink.locator('[data-count]')).toHaveText('1');
    const session = await guestReview(page);
    await steerCheckout(page.request, session, { slowPlaceMs: 1_500 });
    await placeButton(page).dblclick();
    await expect(placeButton(page)).toBeDisabled();
    await expect(placeButton(page)).toHaveText('Placing your order…');
    await page.waitForURL(PLACED);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
    await expect(cartLink.locator('[data-count]')).toBeHidden();
    expect(await page.evaluate(() => window.localStorage.getItem('cw:cart'))).toBeNull();
    expect((await steerCheckout(page.request, session)).orders).toBe(1);
    expect(await axe(page)).toEqual([]);

    // Back from the confirmation: the review says the order was placed.
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order was placed');
    expect(await axe(page), 'placed review').toEqual([]);
  });

  test('a placement already running is said once and never sent again (A-003)', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    const session = await guestReview(page);
    // Another submit holds the session: it reads PLACING, and the review stays open.
    await steerCheckout(page.request, session, { placing: true });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review your order');
    await placeButton(page).click();
    await page.waitForURL(new RegExp(`/checkout/${session}\\?problem=in-progress$`));
    const said = page.locator('[data-review-problem="in-progress"]');
    await expect(said).toHaveText(
      'Your order is still being placed. Check your orders in a moment before trying again.',
    );
    await expect(said).toHaveAttribute('role', 'status');
    expect(await steerCheckout(page.request, session)).toMatchObject({ places: 1, orders: 0 });

    // The other submit is done (here: it let go); pressing again places the order once.
    await steerCheckout(page.request, session, { placing: false });
    await placeButton(page).click();
    await page.waitForURL(PLACED);
    expect(await steerCheckout(page.request, session)).toMatchObject({ places: 2, orders: 1 });
  });

  test('a price change marks the lines that differ from what the page showed', async ({ page }) => {
    await add(page, LOUNGE);
    await add(page, SHELF);
    const session = await guestReview(page);
    await steer(page.request, page.context(), { price: { [SHELF]: 1_399_000 } });
    await placeButton(page).click();
    await expect(page.locator('[data-price-changed]')).toBeVisible();
    const changed = page.locator('[data-checkout-line][data-changed]');
    await expect(changed).toHaveCount(1);
    await expect(changed).toContainText('Price changed');
    const after = (await total(page).innerText()).trim();
    await placeButton(page).click();
    await page.waitForURL(PLACED);
    await expect(page.locator('[data-order-due]')).toHaveText(`Pay ${after} in cash on delivery.`);
    expect((await steerCheckout(page.request, session)).orders).toBe(1);
  });

  test('a customer: a new address joins the book; then the book, default first', async ({
    page,
    request,
  }) => {
    const customer = await createCustomer(request);
    await add(page, LOUNGE);
    await signIn(page, customer, '/checkout');
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0);
    const address = delivery(page);
    await address.getByLabel('Full name').fill('Meera Iyer');
    await address.getByLabel('Mobile number').fill('9812345678');
    await address.getByLabel('Pincode').fill('560001');
    await address.getByLabel('House, flat, building and street').fill('7 Lavelle Road');
    await expect(address.getByLabel('City')).toHaveValue('Bengaluru');
    expect(await axe(page), 'customer details, empty book').toEqual([]);
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await page.waitForURL(REVIEW);
    await placeButton(page).click();
    await page.waitForURL(PLACED);
    const number = (await page.locator('[data-order-number]').innerText()).trim();
    const link = page.getByRole('link', { name: 'See your order' });
    await expect(link).toHaveAttribute('href', `/account/orders/${encodeURIComponent(number)}`);
    expect(await axe(page), 'customer confirmation').toEqual([]);
    await link.click();
    await expect(page.locator(`[data-order-detail="${number}"]`)).toBeVisible();

    await addAsCustomer(page, SHELF);
    await page.goto('/checkout');
    const saved = page.locator('input[name="addressId"]:not([value="new"])');
    await expect(saved).toHaveCount(1);
    await expect(saved).toBeChecked();
    await expect(page.locator('.cw-ship-new')).toBeHidden();
    await page.getByLabel('A new address').check();
    await expect(page.locator('.cw-ship-new')).toBeVisible();
    expect(await axe(page), 'customer details, the book').toEqual([]);
  });

  test('signed in, access expired: the checkout signs in again, then shows the details', async ({
    page,
    request,
  }) => {
    const customer = await createCustomer(request);
    await add(page, LOUNGE);
    await signIn(page, customer);
    await page.context().clearCookies({ name: 'cw_cus_at' });
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/checkout\?signed=1$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Checkout');
    await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0);
  });

  test('tracking with JavaScript: the answer in place; one sentence for a miss', async ({
    page,
    guard,
  }) => {
    guard.allow(/status of (404|429)/);
    const addresses: string[] = [];
    page.on('request', (request) => addresses.push(request.url()));
    await page.goto('/track-order');
    await page.getByLabel('Order number').fill(FIXTURE_ORDER.toLowerCase());
    await page.getByLabel('Email or mobile number').fill('asha@example.com');
    await page.keyboard.press('Enter');
    const heading = page.getByRole('heading', { name: `Order ${FIXTURE_ORDER}` });
    await expect(heading).toBeFocused();
    await expect(page).toHaveURL('/track-order');
    expect(await axe(page), 'found').toEqual([]);
    await page.getByLabel('Email or mobile number').fill('someone@example.com');
    await page.getByRole('button', { name: 'Track order' }).click();
    await expect(page.locator('#track-problem')).toBeFocused();
    await expect(page.locator('[data-track-result]')).toHaveCount(0);
    expect(await axe(page), 'missed').toEqual([]);
    await page.getByLabel('Email or mobile number').fill('98');
    await page.getByRole('button', { name: 'Track order' }).click();
    await expect(page.getByLabel('Email or mobile number')).toBeFocused();
    await expect(page.getByLabel('Email or mobile number')).toHaveAttribute('aria-invalid', 'true');
    expect(addresses.filter((url) => /example\.com|%40/i.test(url))).toEqual([]);
  });

  test('the account’s order: its shipments, and the invoice once one is issued', async ({
    page,
  }) => {
    await signIn(page, ASHA, `/account/orders/${encodeURIComponent(FIXTURE_ORDER)}`);
    const shipments = page.locator('[data-order-shipments]');
    await expect(shipments).toBeVisible();
    await expect(shipments.locator('[data-shipment-events] li').first()).toBeVisible();
    const invoice = page.locator('[data-invoice-link]');
    await expect(invoice).toHaveText('Download invoice');
    const href = (await invoice.getAttribute('href')) ?? '';
    expect(href).toBe(`/_cw/account/invoice?order=${encodeURIComponent(FIXTURE_ORDER)}`);
    const pdf = await page.request.get(href);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toBe('application/pdf');
    expect(pdf.headers()['cache-control']).toMatch(/private/);
    expect(pdf.headers()['cache-control']).toMatch(/no-store/);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
    expect(await axe(page)).toEqual([]);

    await page.goto(`/account/orders/${encodeURIComponent('CW/2026-27/000118')}`);
    await expect(page.locator('[data-order-shipments]')).toBeVisible();
    await expect(page.locator('[data-invoice-link]')).toHaveCount(0);
  });

  test('keyboard: the details, the review and Place order without a mouse', async ({ page }) => {
    await add(page, LOUNGE);
    await page.goto('/checkout');
    await page.getByLabel('Email', { exact: true }).focus();
    const type = async (text: string) => {
      await page.keyboard.press('Control+A');
      await page.keyboard.type(text);
      await page.keyboard.press('Tab');
    };
    await type(MEERA.email);
    await type(MEERA.mobile);
    await type('Meera Iyer');
    await page.keyboard.press('Tab'); // the address's own mobile is optional
    await type('560001');
    await type('7 Lavelle Road');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await type('Bengaluru');
    await expect(delivery(page).getByLabel('State')).toBeFocused();
    await page.keyboard.type('Karnataka');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Bill to the delivery address')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Order note (optional)')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Continue to review' })).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL(REVIEW);
    for (let step = 0; step < 40; step += 1) {
      if (await placeButton(page).evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(placeButton(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL(PLACED);
  });

  test('every checkout page fits 320–1920 without sideways scrolling', async ({ page }) => {
    await add(page, LOUNGE);
    await page.goto('/checkout');
    await expectNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await guestReview(page);
    await expectNoHorizontalOverflow(page);
    await page.goto('/track-order');
    await expectNoHorizontalOverflow(page);
  });

  test('budgets: checkout JS within / + 12 KB, HTML 60 KB; confirmation and tracking / + 8 KB, 40 KB', async ({
    page,
  }) => {
    const sizes = new Map<string, number>();
    const measure = async (path: string) => {
      const response = await page.request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      const scripts = new Set(
        [...html.matchAll(/<script\b[^>]*\bsrc="(\/_next\/static\/[^"]+\.js)"[^>]*>/g)]
          .filter((match) => !/\bnoModule\b/i.test(match[0]))
          .map((match) => match[1] ?? ''),
      );
      let js = 0;
      for (const src of scripts) {
        let size = sizes.get(src);
        if (size === undefined) {
          size = gzipSync(await (await page.request.get(src)).body(), { level: 9 }).length / 1024;
          sizes.set(src, size);
        }
        js += size;
      }
      return { js, html: gzipSync(html).length / 1024, cache: response.headers()['cache-control'] };
    };
    const home = await measure('/');
    await add(page, LOUNGE);
    const details = await measure('/checkout');
    const session = await guestReview(page);
    const review = await measure(`/checkout/${session}`);
    await placeButton(page).click();
    await page.waitForURL(PLACED);
    const placed = await measure(new URL(page.url()).pathname + new URL(page.url()).search);
    const track = await measure('/track-order');
    const rows = [
      { path: '/checkout', ...details, jsMax: home.js + 12, htmlMax: 60 },
      { path: '/checkout/{id}', ...review, jsMax: home.js + 12, htmlMax: 60 },
      { path: 'confirmation', ...placed, jsMax: home.js + 8, htmlMax: 40 },
      { path: '/track-order', ...track, jsMax: home.js + 8, htmlMax: 40 },
    ];
    for (const row of rows) {
      const summary = `${row.path} ${row.js.toFixed(1)} KB JS (/ ${home.js.toFixed(1)} KB), ${row.html.toFixed(1)} KB HTML`;
      console.log(summary);
      expect(row.js, summary).toBeLessThanOrEqual(row.jsMax);
      expect(row.html, summary).toBeLessThanOrEqual(row.htmlMax);
      expect(row.cache ?? '', row.path).not.toMatch(/public|s-maxage/);
      expect(row.cache ?? '', row.path).toMatch(/no-store/);
    }
  });
});
