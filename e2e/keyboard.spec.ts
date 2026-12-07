import { randomUUID } from 'node:crypto';

import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  addOrder,
  ASHA,
  createCustomer,
  FIXTURE_ORDER,
  NEW_PASSWORD,
  outbox,
  signInByApi,
} from './support/account';
import { add, LOUNGE } from './support/cart';
import { delivery, PLACED, placeButton, REVIEW } from './support/checkout';

/**
 * 14A Q3: the journeys walked with the keyboard alone (Tab, Shift+Tab, Enter, Escape and typing),
 * at 1440 with JavaScript. Every stop on the way shows its focus ring (globals.css
 * `:focus-visible`, or a radio's dot), and the drawer gives focus back to what opened it.
 */

const STOPS = 160;

/** What is wrong with the focused control's ring, or '' when a keyboard shopper can see it. */
function ringProblem(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element || element === document.body) return '';
    const shows = (node: Element | null | undefined) => {
      if (!node) return false;
      const style = getComputedStyle(node);
      return style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0;
    };
    if (shows(element)) return '';
    if (
      element.matches('.cw-opt > input') &&
      shows(element.parentElement?.querySelector('.cw-dot'))
    )
      return '';
    const name = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim();
    return `${element.tagName.toLowerCase()} "${name.slice(0, 40)}"`;
  });
}

/**
 * Presses Tab (or Shift+Tab) until `target` has focus, as a keyboard shopper would, and records
 * every stop on the way whose focus would not show.
 */
async function tabTo(
  page: Page,
  target: Locator,
  unseen: string[],
  backwards = false,
): Promise<void> {
  const goal = target.first();
  await expect(goal).toBeAttached();
  for (let stop = 0; stop < STOPS; stop += 1) {
    if (await goal.evaluate((node) => node === document.activeElement)) {
      const problem = await ringProblem(page);
      if (problem) unseen.push(problem);
      return;
    }
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
    const problem = await ringProblem(page);
    if (problem) unseen.push(problem);
  }
  throw new Error(`Not reached with the keyboard in ${STOPS} stops: ${goal.toString()}`);
}

/** Tabs to a field and types into it. */
async function typeInto(page: Page, field: Locator, text: string, unseen: string[]) {
  await tabTo(page, field, unseen);
  await page.keyboard.type(text);
}

test.describe('keyboard only (14A Q3)', () => {
  // Each journey walks its pages a key press at a time, reading the focus ring at every stop: on
  // the shared machine its body alone came within a second of the default 30 s.
  test.describe.configure({ timeout: 90_000 });

  test('browse → a piece → the cart: the drawer gives focus back', async ({ page }) => {
    const unseen: string[] = [];
    await page.goto('/');
    await tabTo(page, page.locator('main a[href="/fixture-seating"]'), unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/fixture-seating$/);
    await tabTo(page, page.locator('[data-product-card] > a'), unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/products\//);

    const addButton = page
      .locator('[data-main-action]')
      .getByRole('button', { name: 'Add to cart' });
    await tabTo(page, addButton, unseen);
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('dialog', { name: /^Your cart/ });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(addButton).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(drawer).toBeVisible();
    await tabTo(page, drawer.getByRole('link', { name: 'View cart' }), unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart');
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });

  test('the cart → checkout (cash on delivery) → the order page', async ({ page, request }) => {
    const unseen: string[] = [];
    const shopper = await createCustomer(request);
    await signInByApi(page, shopper);
    await add(page, LOUNGE);
    await page.goto('/cart');
    await tabTo(page, page.locator('[data-cart-checkout]'), unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/checkout$/);

    const address = delivery(page);
    await typeInto(page, address.getByLabel('Full name'), 'Meera Iyer', unseen);
    await typeInto(page, address.getByLabel('Mobile number'), '9812345678', unseen);
    await typeInto(page, address.getByLabel('Pincode'), '560001', unseen);
    await typeInto(
      page,
      address.getByLabel('House, flat, building and street'),
      '7 Lavelle Road',
      unseen,
    );
    await expect(address.getByLabel('City')).toHaveValue('Bengaluru');
    await tabTo(page, page.getByRole('button', { name: 'Continue to review' }), unseen);
    await page.keyboard.press('Enter');
    await page.waitForURL(REVIEW);

    await expect(page.getByText('Cash on delivery').first()).toBeVisible();
    await tabTo(page, placeButton(page), unseen);
    await page.keyboard.press('Enter');
    await page.waitForURL(PLACED);
    const number = (await page.locator('[data-order-number]').innerText()).trim();
    await tabTo(page, page.getByRole('link', { name: 'See your order' }), unseen);
    await page.keyboard.press('Enter');
    await expect(page.locator(`[data-order-detail="${number}"]`)).toBeVisible();
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });

  test('an order page → cancel it', async ({ page, request }) => {
    const unseen: string[] = [];
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'CONFIRMED');
    await signInByApi(page, shopper);
    await page.goto(`/account/orders/${encodeURIComponent(number)}`);
    await tabTo(page, page.getByRole('link', { name: 'Cancel order', exact: true }), unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/cancel$/);
    await typeInto(
      page,
      page.getByLabel('Type CANCEL to confirm', { exact: true }),
      'CANCEL',
      unseen,
    );
    await tabTo(page, page.getByRole('button', { name: 'Cancel order', exact: true }), unseen);
    await page.keyboard.press('Enter');
    // Back on the order (its `done=cancelled` is dropped from the address once said).
    await expect(page.locator('[data-order-status]')).toHaveText('Cancelled');
    await expect(page).toHaveURL(new RegExp(`/account/orders/${encodeURIComponent(number)}`));
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });

  test('sign in, create an account, and sign in with a code', async ({ page, request }) => {
    const unseen: string[] = [];
    await page.goto('/account/login');
    await typeInto(page, page.getByLabel('Email or mobile number'), ASHA.email, unseen);
    await typeInto(page, page.getByLabel('Password', { exact: true }), ASHA.password, unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/account(\?|$)/);
    await page.context().clearCookies();

    await page.goto('/account/register');
    await typeInto(page, page.getByLabel('Full name', { exact: true }), 'Kabir Shah', unseen);
    await typeInto(
      page,
      page.getByLabel('Email', { exact: true }),
      `e2e-${randomUUID().slice(0, 12)}@example.com`,
      unseen,
    );
    await typeInto(page, page.getByLabel('Password', { exact: true }), NEW_PASSWORD, unseen);
    await tabTo(page, page.getByRole('button', { name: 'Create an account' }), unseen);
    await page.keyboard.press('Enter');
    // The account says its welcome, then drops `welcome=new` from its address (the page's notice).
    await expect(page.locator('[data-page-notice]')).toContainText('Your account is ready.');
    await expect(page).toHaveURL(/\/account$/);
    await page.context().clearCookies();

    await page.goto('/account/login');
    await tabTo(
      page,
      page.getByRole('link', { name: 'Sign in with a one-time code instead' }),
      unseen,
    );
    await page.keyboard.press('Enter');
    // Its own customer: another spec asks Asha's codes in parallel, and the outbox keeps the last.
    const coded = await createCustomer(request);
    await typeInto(
      page,
      page.getByLabel('Email or mobile number', { exact: true }),
      coded.email,
      unseen,
    );
    await page.keyboard.press('Enter');
    // The page drops `done=otp-sent` from its address once its notice is shown.
    await expect(page).toHaveURL(/\/account\/otp\?/);
    await typeInto(
      page,
      page.getByLabel('Code', { exact: true }),
      await outbox(request, coded.email),
      unseen,
    );
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-page-notice]')).toContainText('signed in');
    await expect(page).toHaveURL(/\/account$/);
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });

  test('the account: each of its pages from its navigation', async ({ page }) => {
    const unseen: string[] = [];
    await signInByApi(page);
    await page.goto('/account');
    const nav = page.locator('nav[aria-label="Your account"]');
    const links = await nav
      .getByRole('link')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href') ?? ''));
    expect(links.length).toBeGreaterThan(2);
    for (const href of links) {
      await tabTo(page, nav.locator(`a[href="${href}"]`), unseen);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`${href.replace(/[/?]/g, '\\$&')}$`));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });

  test('search from the header → a result: the dialog gives focus back', async ({ page }) => {
    const unseen: string[] = [];
    await page.goto('/');
    const trigger = page.locator('header a[data-search-trigger]');
    await tabTo(page, trigger, unseen);
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Search' });
    await expect(dialog).toBeVisible();
    const field = dialog.getByRole('combobox', { name: 'Search furniture' });
    await expect(field).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger.first()).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(field).toBeFocused();
    await page.keyboard.type('fixture');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=fixture$/);
    await tabTo(page, page.locator('[data-product-card] > a'), unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/products\//);
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });

  test('track an order and a shipment', async ({ page }) => {
    const unseen: string[] = [];
    await page.goto('/track-order');
    await typeInto(page, page.getByLabel('Order number'), FIXTURE_ORDER, unseen);
    await typeInto(page, page.getByLabel('Email or mobile number'), ASHA.email, unseen);
    await page.keyboard.press('Enter');
    await expect(page.getByText(FIXTURE_ORDER).first()).toBeVisible();

    await page.goto('/track-order/shipment');
    await typeInto(page, page.getByLabel('Tracking number', { exact: true }), 'FX000118IN', unseen);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/awb=FX000118IN/);
    expect(unseen, 'stops whose focus did not show').toEqual([]);
  });
});
