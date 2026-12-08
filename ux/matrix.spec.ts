import { test } from '@playwright/test';

import { captureState, selection } from './capture';
import { STATES } from './states';

/**
 * 14A (Q1, Q3): the width matrix. One test per state and variant, each at its widths; nothing is
 * asserted here: the measurements are written beside the captures and read by the gallery, the
 * audit (docs/UX_AUDIT_14.md) and `npm run ux:check`. `UX_ONLY=<regexp>` runs some states;
 * `UX_SET=design` the ten states 14C compares; `UX_REDO=<regexp>` captures them again over what is
 * there; `UX_OUT=<folder>` writes elsewhere; `UX_DIRECTION=<A|B|C>` previews a direction.
 */
for (const state of STATES) {
  const picked = selection(state);
  if (!picked) continue;
  for (const variant of picked.variants) {
    test(`${state.id} (${variant})`, async ({ browser }) => {
      await captureState(browser, picked.state, variant);
    });
  }
}
