import { test } from '@playwright/test';

import { captureState } from './capture';
import { STATES } from './states';

/**
 * 14A (Q1, Q3): the width matrix. One test per state and variant, each at its widths; nothing is
 * asserted here: the measurements are written beside the captures and read by the gallery and
 * the audit (docs/UX_AUDIT_14.md). `UX_ONLY=<regexp>` runs some states; `UX_REDO=<regexp>`
 * captures them again over what is there.
 */
const only = process.env.UX_ONLY ? new RegExp(process.env.UX_ONLY) : null;

for (const state of STATES) {
  if (only && !only.test(state.id)) continue;
  for (const variant of state.variants) {
    test(`${state.id} (${variant})`, async ({ browser }) => {
      await captureState(browser, state, variant);
    });
  }
}
