import { test } from '@playwright/test';

import { setScenario } from '../e2e/support/cms';

import { captureState, selection, type State } from './capture';

/**
 * 14A (Q1): the states only the fake API's CMS scenario shows (the 13-block home, the stores, the
 * consultation form). It switches the whole fake, so this project runs after `matrix`, in order,
 * and switches back at the end.
 */
const CMS_STATES: State[] = [
  { id: 'home-cms', route: '/', variants: ['out', 'in', 'nojs'], path: '/' },
  { id: 'stores', route: '/stores', variants: ['out', 'nojs'], path: '/stores' },
  {
    id: 'enquiry-consult',
    route: '/enquiry/{form}',
    variants: ['out', 'nojs'],
    path: '/enquiry/fixture-consult',
  },
];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ request }) => {
  await setScenario(request, { home: 'cms' });
});

test.afterAll(async ({ request }) => {
  await setScenario(request, { home: 'fallback' });
});

for (const state of CMS_STATES) {
  const picked = selection(state);
  if (!picked) continue;
  for (const variant of picked.variants) {
    test(`${state.id} (${variant})`, async ({ browser }) => {
      await captureState(browser, picked.state, variant);
    });
  }
}
