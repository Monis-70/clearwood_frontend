import { LOUNGE, SOFA, add } from './support/cart';
import { guestReview } from './support/checkout';
import { setScenario } from './support/cms';
import { expect, test } from './support/guard';

/**
 * 12B, the `shop-settings` project (playwright.config.ts): public settings the fake does not set
 * by default, so no baseline moves for them. Switched on here, after every other project, and off
 * at the end (`POST /__control`, then the `settings` tag expires the storefront's cached read).
 */
test.describe.configure({ mode: 'serial' });

const TYPICAL = 'Usually delivered in 3–6 days';
const ASSISTED = 'assisted-order';

test.beforeAll(async ({ request }) => {
  await setScenario(request, {
    settings: {
      'shipping.typical_eta_days': { min: 3, max: 6 },
      'checkout.assisted_enquiry_form': ASSISTED,
    },
  });
});

test.afterAll(async ({ request }) => {
  await setScenario(request, { settings: null });
});

test.describe('the typical delivery estimate (BC-38)', () => {
  test('the product page says it until a pincode gives the exact one', async ({ page }) => {
    await page.goto(`/products/${LOUNGE}`);
    const form = page.locator('form[data-delivery]');
    await expect(form.locator('[data-delivery-typical]')).toHaveText(TYPICAL);
    await page.getByLabel('Check delivery to your pincode').fill('560034');
    await expect(page.locator('form[data-delivery][data-ready]')).toBeAttached();
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(form.getByText('Delivers to Fixture City in 3–6 days.')).toBeVisible();
    await expect(form.locator('[data-delivery-typical]')).toHaveCount(0);
  });

  test('a made-to-order piece counts it from when it is ready', async ({ page }) => {
    await page.goto(`/products/${SOFA}`);
    await expect(page.locator('form[data-delivery] [data-delivery-typical]')).toHaveText(
      `${TYPICAL} once it is ready`,
    );
  });

  test('the cart says it until the cart has a pincode', async ({ page }) => {
    await add(page, LOUNGE);
    await page.goto('/cart');
    const summary = page.locator('[data-cart-summary]');
    await expect(summary.locator('[data-delivery-typical]')).toHaveText(TYPICAL);
    await page.getByLabel('Delivery pincode').fill('560001');
    await summary.getByRole('button', { name: 'Check' }).click();
    await expect(summary.locator('[data-delivery]')).toHaveText(
      'Delivers to Fixture City in 3–6 days. Cash on delivery is available.',
    );
    await expect(summary.locator('[data-delivery-typical]')).toHaveCount(0);
  });
});

test.describe('the assisted-order enquiry (BC-35)', () => {
  test('the panel offers it with the pieces typed in; its page opens too', async ({ page }) => {
    await add(page, SOFA);
    await guestReview(page);
    const panel = page.locator('[data-assisted-panel]');
    await expect(panel).toHaveAttribute('data-assisted-panel', 'limit');
    await panel.getByRole('button', { name: 'Send us an enquiry' }).click();
    const dialog = page.getByRole('dialog', { name: 'Complete your order with us' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Message')).toHaveValue(/1 × Fixture sofa/);

    const response = await page.goto(`/enquiry/${ASSISTED}`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/^Complete your order with us/);
    await expect(page.getByRole('button', { name: 'Send enquiry' })).toBeVisible();
  });
});
