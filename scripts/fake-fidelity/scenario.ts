import { randomUUID } from 'node:crypto';

import {
  accountRoutes,
  authRoutes,
  cartRoutes,
  catalogRoutes,
  checkoutRoutes,
} from '../../src/lib/api/endpoints';

import { dataOf, type SideClient } from './client';
import type { CompareOptions } from './shape';

/**
 * Prompt 12A A3: the requests a fidelity run sends to each API, in order, as one new shopper:
 * the cart as a guest, sign-up and sign-in, the address book, checkout (init, get, patch, place,
 * a replay), the order, its timeline, shipments and documents, tracking, and the refusals the
 * storefront handles (each one's status and code). Every identifier comes from that API's own
 * answers, so the two sides may hold different catalogs. The fixture steps read an order the shop
 * has shipped and invoiced (shipments and documents with content); their values belong to the
 * data, so their enum members are not compared.
 */

export interface Fixture {
  email: string;
  password: string;
  /** An order of that customer's with a shipment and a tax invoice. */
  orderNumber: string;
}

export interface ScenarioInputs {
  /** A pincode both APIs deliver to with cash on delivery. */
  pincode: string;
  fixture: Fixture | null;
}

/** Steps whose values depend on each side's data (the piece chosen, a fixture's order). */
/**
 * 12B: enum-like values that come from the data or the configuration, not the contract: the
 * seller's state (a setting) and the buyer's (from the pincode); which renditions an image has
 * (the media pipeline's settings; the fake makes fewer, all of them ones the API makes too); and
 * which components a total has (a rounding only when the total rounds, a delivery only when it
 * costs something). Their kinds and sources are typed by the vendored enums at compile time.
 */
const DATA_ENUMS = [
  '$.data.breakdown.placeOfSupply.sellerStateCode',
  '$.data.breakdown.placeOfSupply.buyerStateCode',
  '$.data.lines[].image.sources[].label',
  '$.data.lines[].image.sources[].format',
  '$.data.breakdown.components[].code',
  '$.data.breakdown.components[].kind',
  '$.data.breakdown.components[].sourceType',
  // A delivery rate's zone code is the admin's own name for it (METRO, REST_OF_INDIA, …).
  '$.data.breakdown.components[].meta.zone',
];

export function optionsFor(step: string): CompareOptions {
  if (step.startsWith('catalog:') || step.startsWith('fixture:')) {
    // A product's JSON-LD is schema.org content built from its data, passed through as is.
    return { enums: false, ignorePaths: ['$.data.jsonLd[]'] };
  }
  return { ignoreEnums: DATA_ENUMS };
}

interface Card {
  slug: string;
  pricePaise: number;
  inStock: boolean;
  isMadeToOrder: boolean;
}

interface Variant {
  id: string;
  isDefault: boolean;
  isActive: boolean;
  inStock: boolean;
}

function need<T>(value: T | null | undefined, what: string, side: SideClient): T {
  if (value === null || value === undefined || value === '') {
    throw new Error(`${side.origin}: no ${what} in its answer; the run cannot go on`);
  }
  return value;
}

export async function runScenario(side: SideClient, inputs: ScenarioInputs): Promise<void> {
  // A piece this API has in stock, the cheapest (cash on delivery has a cap).
  const listing = await side.call('catalog: products', catalogRoutes.products, {
    query: { limit: 24 },
  });
  const card = (dataOf<{ items: Card[] }>(listing)?.items ?? [])
    .filter((item) => item.inStock && !item.isMadeToOrder)
    .sort((a, b) => a.pricePaise - b.pricePaise)[0];
  const slug = need(card?.slug, 'in-stock piece', side);
  const detail = await side.call('catalog: product', catalogRoutes.product, { params: { slug } });
  const variants = dataOf<{ variants: Variant[] }>(detail)?.variants ?? [];
  const variant =
    variants.find((item) => item.isActive && item.inStock) ??
    variants.find((item) => item.isDefault) ??
    variants[0];

  // The cart, as a guest.
  await side.call('cart: get (a new guest)', cartRoutes.get);
  const added = await side.call('cart: add', cartRoutes.addItem, {
    body: { slug, variantId: variant?.id ?? null, qty: 1 },
  });
  const lineId = need(
    dataOf<{ lines: Array<{ id: string }> }>(added)?.lines?.[0]?.id,
    'line',
    side,
  );
  await side.call('cart: get', cartRoutes.get);
  await side.call('cart: change the quantity', cartRoutes.updateItem, {
    params: { lineId },
    body: { qty: 2 },
  });
  await side.call('cart: change the quantity (refused)', cartRoutes.updateItem, {
    params: { lineId },
    body: { qty: -1 },
  });
  await side.call('cart: summary', cartRoutes.summary);

  // Sign-up and sign-in (the sign-up merges the guest's cart).
  const email = `fidelity-${randomUUID().slice(0, 12)}@example.com`;
  const password = 'Fidelity-Run-2026';
  await side.call('auth: register', authRoutes.register, {
    body: { name: 'Fidelity Check', email, password },
  });
  await side.call('auth: me', authRoutes.me);
  await side.stranger().call('auth: login (wrong password)', authRoutes.login, {
    body: { identifier: email, password: 'Not-The-Password-1' },
  });
  await side.call('auth: login', authRoutes.login, { body: { identifier: email, password } });
  await side.call('auth: refresh', authRoutes.refresh);
  await side.stranger().call('auth: me (no session)', authRoutes.me);

  // The address book.
  await side.call('account: addresses (none yet)', accountRoutes.addresses);
  const created = await side.call('account: add an address', accountRoutes.createAddress, {
    body: {
      fullName: 'Fidelity Check',
      phone: '9812345678',
      line1: '7 Lavelle Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: 'KA',
      pincode: inputs.pincode,
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
  });
  const address = dataOf<{ id: string; version: number }>(created);
  const id = need(address?.id, 'address id', side);
  await side.call('account: address', accountRoutes.address, { params: { id } });
  await side.call('account: change the address', accountRoutes.updateAddress, {
    params: { id },
    body: { label: 'Home', version: address?.version ?? 0 },
  });
  await side.call('account: address (unknown)', accountRoutes.address, {
    params: { id: 'addrdoesnotexist000000001' },
  });
  await side.call('cart: get (the customer)', cartRoutes.get);

  // Checkout.
  const init = await side.call('checkout: init', checkoutRoutes.init, {
    body: { shippingAddressId: id, sameAsShipping: true },
  });
  const sessionId = need(dataOf<{ id: string }>(init)?.id, 'checkout session', side);
  await side.call('checkout: get', checkoutRoutes.get, { params: { sessionId } });
  await side.call('checkout: patch (a new quote)', checkoutRoutes.update, {
    params: { sessionId },
    body: {},
  });
  await side.call('checkout: patch (refused)', checkoutRoutes.update, {
    params: { sessionId },
    body: { sameAsShipping: 'yes' },
  });
  await side.call('checkout: get (unknown)', checkoutRoutes.get, {
    params: { sessionId: 'sessdoesnotexist00000001' },
  });
  const key = randomUUID();
  const placed = await side.call('checkout: place', checkoutRoutes.place, {
    params: { sessionId },
    body: { paymentProvider: 'COD' },
    idempotencyKey: key,
  });
  await side.call('checkout: place (the same key again)', checkoutRoutes.place, {
    params: { sessionId },
    body: { paymentProvider: 'COD' },
    idempotencyKey: key,
  });
  await side.call('checkout: get (placed)', checkoutRoutes.get, { params: { sessionId } });
  await side.call('checkout: init (an empty cart)', checkoutRoutes.init, {
    body: { shippingAddressId: id, sameAsShipping: true },
  });
  const orderNumber = need(dataOf<{ orderNumber: string }>(placed)?.orderNumber, 'order', side);

  // The order.
  await side.call('orders: list', accountRoutes.orders, { query: { page: 1, limit: 10 } });
  await side.call('orders: one', accountRoutes.order, { params: { orderNumber } });
  await side.call('orders: timeline', accountRoutes.timeline, { params: { orderNumber } });
  await side.call('shipments: a new order', accountRoutes.shipments, { params: { orderNumber } });
  await side.call('documents: a new order', accountRoutes.documents, { params: { orderNumber } });
  await side.call('orders: one (unknown)', accountRoutes.order, {
    params: { orderNumber: 'CW/2026-27/999999' },
  });
  await side.stranger().call('orders: track', checkoutRoutes.track, {
    body: { orderNumber, email },
  });
  await side.stranger().call('orders: track (another contact)', checkoutRoutes.track, {
    body: { orderNumber, email: 'someone-else@example.com' },
  });
  // 13A (D80): a shipment by a tracking number nobody has (the public AWB page's miss).
  await side.stranger().call('shipments: track (unknown AWB)', checkoutRoutes.trackShipment, {
    params: { awb: 'FIDELITY-NO-SUCH-AWB' },
  });

  // BC-9 (12B): the shopper's own cancel, then the same order refused by the one rule.
  await side.call('orders: cancel', accountRoutes.cancel, {
    params: { orderNumber },
    body: { reason: 'CUSTOMER_REQUEST', note: 'Fidelity check' },
  });
  await side.call('orders: cancel (again)', accountRoutes.cancel, {
    params: { orderNumber },
    body: {},
  });

  // BC-27 (12B): where the shopper is signed in (the sign-up and this sign-in), one ended, the rest.
  const sessions = await side.call('auth: sessions', authRoutes.sessions, { query: { limit: 50 } });
  const other = need(
    dataOf<Array<{ id: string; isCurrent: boolean }>>(sessions)?.find((row) => !row.isCurrent)?.id,
    'session besides this one',
    side,
  );
  await side.call('auth: sessions (end one)', authRoutes.endSession, { params: { id: other } });
  await side.call('auth: sessions (end an unknown one)', authRoutes.endSession, {
    params: { id: 'no-such-session' },
  });
  await side.call('auth: sessions (end the others)', authRoutes.endOtherSessions);

  // Shipments and documents with content.
  if (inputs.fixture) {
    const owner = side.stranger();
    const { email: login, password: secret, orderNumber: shipped } = inputs.fixture;
    await owner.call('fixture: login', authRoutes.login, {
      body: { identifier: login, password: secret },
    });
    await owner.call('fixture: order', accountRoutes.order, { params: { orderNumber: shipped } });
    await owner.call('fixture: shipments', accountRoutes.shipments, {
      params: { orderNumber: shipped },
    });
    await owner.call('fixture: documents', accountRoutes.documents, {
      params: { orderNumber: shipped },
    });
  }

  await side.call('auth: logout', authRoutes.logout);
  await side.call('auth: me (signed out)', authRoutes.me);

  // BC-29 (12B): a wrong password refused, then signed in again and closed for good.
  await side.call('auth: login (again)', authRoutes.login, {
    body: { identifier: email, password },
  });
  await side.call('auth: close (wrong password)', authRoutes.closeAccount, {
    body: { confirm: 'close my account', password: 'Not-The-Password-1' },
  });
  await side.call('auth: close', authRoutes.closeAccount, {
    body: { confirm: 'CLOSE MY ACCOUNT', password },
  });
  await side.call('auth: me (closed)', authRoutes.me);
  await side.stranger().call('auth: login (closed)', authRoutes.login, {
    body: { identifier: email, password },
  });
}
