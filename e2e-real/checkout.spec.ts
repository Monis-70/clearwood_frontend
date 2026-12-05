import { randomUUID } from 'node:crypto';

import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

import type { PincodeLookupDto } from '../src/contracts/shared/types/cart';
import type { CheckoutSessionDto, OrderSummaryDto } from '../src/contracts/shared/types/order';
import type { ProductCardDto } from '../src/contracts/shared/types/storefront';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 11 decision 12 on the real local stack (production build on :3101 against the local
 * API). One customer of its own (left behind: no self-delete, BC-29), a product picked at run
 * time (in stock, under the cash-on-delivery cap), delivered to 560001: one COD order however
 * often Place order is pressed or submitted, found in the account, then cancelled through the
 * API. Cancel returns no stock (A-039), so the run prints the order and the unit it used. The
 * assisted-order panel is reached twice without placing: above the cap, and at 751001.
 */
const SITE = 'http://localhost:3101';
const COD_CAP_PAISE = 5_000_000;
const REVIEW = /\/checkout\/([A-Za-z0-9_-]+)$/;
const PLACED = /\/checkout\/[A-Za-z0-9_-]+\/placed\?order=[^&]+$/;

const axe = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations.map((violation) => violation.id);

async function registerCustomer(request: APIRequestContext) {
  const email = `e2e-real-${randomUUID().slice(0, 12)}@example.com`;
  const password = `Real-${randomUUID().slice(0, 12)}-Sal`;
  const response = await request.post(`${SITE}/api/v1/auth/register`, {
    data: { name: 'Rohan E2E', email, password },
  });
  expect(response.status(), 'register').toBe(201);
  console.log(`e2e:real customer left behind (no self-delete, BC-29): ${email}`);
  return { email, password };
}

async function signIn(page: Page, who: { email: string; password: string }, next: string) {
  await page.goto(`/account/login?${new URLSearchParams({ next }).toString()}`);
  await page.getByLabel('Email or mobile number').fill(who.email);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname !== '/account/login');
}

const csrfOf = async (page: Page) =>
  (await page.context().cookies()).find((entry) => entry.name === 'cw_cus_csrf')?.value ?? '';

async function addToCart(page: Page, slug: string, qty = 1) {
  const response = await page.request.post('/api/v1/cart/items', {
    headers: { 'idempotency-key': randomUUID(), 'x-csrf-token': await csrfOf(page) },
    data: { slug, qty },
  });
  expect(response.status(), `add ${slug}`).toBe(201);
}

async function emptyCart(page: Page) {
  const response = await page.request.delete('/api/v1/cart', {
    headers: { 'x-csrf-token': await csrfOf(page) },
  });
  expect(response.ok(), 'empty the cart').toBe(true);
}

/** The new-address fields of the details, with the API's own lookup where it has one. */
async function fillAddress(page: Page, pincode: string) {
  const lookup = (
    (await (await page.request.get(`/api/v1/addresses/pincode/${pincode}`)).json()) as {
      data: PincodeLookupDto;
    }
  ).data;
  const address = page.locator('section[aria-labelledby="delivery-title"], fieldset.cw-ship');
  await address.getByLabel('Full name').fill('Rohan Mehra');
  await address.getByLabel('Mobile number').fill('9812345678');
  await address.getByLabel('Pincode').fill(pincode);
  await address.getByLabel('House, flat, building and street').fill('E2E House, 1 Test Road');
  if (lookup.city) await expect(address.getByLabel('City')).toHaveValue(lookup.city);
  else await address.getByLabel('City').fill('Test City');
  if (lookup.stateCode) await expect(address.getByLabel('State')).toHaveValue(lookup.stateCode);
  else await address.getByLabel('State').selectOption('KA');
}

async function toReview(page: Page) {
  await page.getByRole('button', { name: 'Continue to review' }).click();
  await page.waitForURL(REVIEW);
  return REVIEW.exec(new URL(page.url()).pathname)?.[1] ?? '';
}

test.describe('checkout and orders (real stack)', () => {
  test('without cookies /checkout is a 307 to the cart; /track-order is noindex and never public', async ({
    page,
  }) => {
    const bare = await page.request.get('/checkout', { maxRedirects: 0 });
    expect(bare.status()).toBe(307);
    expect(bare.headers()['location']).toBe('/cart');
    const track = await page.request.get('/track-order');
    expect(track.status()).toBe(200);
    expect(track.headers()['cache-control'] ?? '').not.toMatch(/public|s-maxage/);
    await page.goto('/track-order');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    expect(await axe(page)).toEqual([]);
  });

  test('a customer of its own: one COD order however often pressed, found, cancelled; the panel twice', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const customer = await registerCustomer(request);
    const listed = await page.request.get('/api/v1/catalog/products?limit=100');
    expect(listed.ok()).toBe(true);
    const cards = ((await listed.json()) as { data: { items: ProductCardDto[] } }).data.items;
    const cheap = cards.find(
      (card) =>
        card.stockStatus === 'IN_STOCK' &&
        !card.isMadeToOrder &&
        card.pricePaise > 0 &&
        card.pricePaise <= COD_CAP_PAISE - 1_000_000,
    );
    if (!cheap) throw new Error('No in-stock product under the cash-on-delivery cap.');

    let number = '';
    await test.step('details: a new address joins the book; the review offers cash on delivery', async () => {
      await addToCart(page, cheap.slug);
      await signIn(page, customer, '/checkout');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Checkout');
      await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0);
      await fillAddress(page, '560001');
      // The API numbers a breakdown's lines (L1, L2…): the names must still be the cart's.
      await expect(page.locator('[data-checkout-summary]')).toContainText(cheap.name);
      expect(await axe(page)).toEqual([]);
      await toReview(page);
      await expect(page.locator('[data-checkout-line]').first()).toContainText(cheap.name);
      await expect(page.locator('[data-payment="cod"]')).toBeVisible();
      expect(await axe(page)).toEqual([]);
    });

    const session = REVIEW.exec(new URL(page.url()).pathname)?.[1] ?? '';
    await test.step('one attempt three ways at once: a double click and two plain-form submits', async () => {
      const form = page.locator('[data-place-form]');
      const fields = {
        sessionId: (await form.locator('input[name="sessionId"]').getAttribute('value')) ?? '',
        key: (await form.locator('input[name="key"]').getAttribute('value')) ?? '',
        shown: (await form.locator('input[name="shown"]').getAttribute('value')) ?? '',
      };
      const submit = () =>
        page.request.post('/_cw/checkout/place', {
          form: fields,
          headers: { origin: SITE },
          maxRedirects: 0,
        });
      const [, first, second] = await Promise.all([
        form.getByRole('button').dblclick(),
        submit(),
        submit(),
      ]);
      await page.waitForURL(PLACED);
      expect(first.headers()['location']).toBe(second.headers()['location']);
      expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
        first.headers()['location'],
      );
      number = (await page.locator('[data-order-number]').innerText()).trim();
      await expect(page.locator('[data-order-due]')).toContainText('in cash on delivery');
      expect(await axe(page)).toEqual([]);
      const orders = (await (await page.request.get('/api/v1/me/orders')).json()) as {
        data: OrderSummaryDto[];
      };
      expect(orders.data.map((order) => order.orderNumber)).toEqual([number]);
      console.log(`e2e:real order placed: ${number} (1 unit of ${cheap.slug})`);
    });

    await test.step('the session that made its order answers COMPLETED with the order (F8)', async () => {
      const read = await page.request.get(`/api/v1/checkout/${session}`);
      expect(read.status()).toBe(200);
      const data = ((await read.json()) as { data: CheckoutSessionDto }).data;
      expect(data.status).toBe('COMPLETED');
      expect(data.orderId).not.toBeNull();
      console.log(`e2e:real GET /checkout/{id} after place: ${read.status()} ${data.status}`);
      await page.goto(`/checkout/${session}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order was placed');
    });

    await test.step('the account lists it; cancel it through the API', async () => {
      await page.goto('/account/orders');
      await expect(page.locator(`[data-order="${number}"]`)).toBeVisible();
      const cancelled = await page.request.post(
        `/api/v1/me/orders/${encodeURIComponent(number)}/cancel`,
        { headers: { 'x-csrf-token': await csrfOf(page) }, data: {} },
      );
      expect(cancelled.ok(), `cancel ${number}`).toBe(true);
      await page.goto(`/account/orders/${encodeURIComponent(number)}`);
      await expect(page.locator('[data-order-status]')).toHaveText('Cancelled');
      console.log(
        `e2e:real order cancelled: ${number}; its unit of ${cheap.slug} is not returned (A-039)`,
      );
    });

    await test.step('above the cash-on-delivery cap: the assisted-order panel, nothing placed', async () => {
      const dear = cards.find(
        (card) =>
          card.pricePaise > COD_CAP_PAISE &&
          (card.stockStatus === 'IN_STOCK' || card.isMadeToOrder),
      );
      if (dear) await addToCart(page, dear.slug);
      else await addToCart(page, cheap.slug, Math.ceil((COD_CAP_PAISE + 1) / cheap.pricePaise));
      await page.goto('/checkout');
      await expect(page.locator('input[name="addressId"]:not([value="new"])')).toBeChecked();
      await toReview(page);
      await expect(page.locator('[data-assisted-panel="limit"]')).toBeVisible();
      await expect(page.locator('[data-place-form]')).toHaveCount(0);
      expect(await axe(page)).toEqual([]);
      await emptyCart(page);
    });

    await test.step('delivering to 751001 (no cash on delivery there): the panel, nothing placed', async () => {
      await addToCart(page, cheap.slug);
      await page.goto('/checkout');
      await page.getByLabel('A new address').check();
      await fillAddress(page, '751001');
      await toReview(page);
      const panel = page.locator('[data-assisted-panel="address"]');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('link', { name: 'Change address' })).toBeVisible();
      await expect(page.locator('[data-place-form]')).toHaveCount(0);
      await emptyCart(page);
      const orders = (await (await page.request.get('/api/v1/me/orders')).json()) as {
        data: OrderSummaryDto[];
      };
      expect(orders.data).toHaveLength(1);
    });
  });
});
