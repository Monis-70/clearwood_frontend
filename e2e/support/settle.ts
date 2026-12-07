import { fileURLToPath } from 'node:url';

import type { Page } from '@playwright/test';

/** Loads every lazy image (down the page, and across each rail), then returns to the top. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 50));
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await pause();
    }
    for (const rail of document.querySelectorAll('ul')) {
      if (rail.scrollWidth <= rail.clientWidth + 1) continue;
      rail.scrollIntoView({ block: 'center' });
      for (let x = 0; x <= rail.scrollWidth; x += rail.clientWidth / 2) {
        rail.scrollTo({ left: x, behavior: 'instant' });
        await pause();
      }
      rail.scrollTo({ left: 0, behavior: 'instant' });
    }
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  await page.waitForLoadState('networkidle');
  // Back at the top, the header slides down again a frame later (§5.3 condense / reveal), with a
  // transition. A click meanwhile meets a moving target, and Playwright's retries then force it
  // into view, the fourth by aligning it to the top: the page behind a sheet moved (14A gate).
  await page.waitForFunction(
    () =>
      !document.documentElement.hasAttribute('data-header-condensed') &&
      document
        .getAnimations()
        .every(
          (animation) =>
            animation.playState !== 'running' ||
            animation.effect?.getComputedTiming().iterations === Infinity,
        ),
  );
}

/**
 * The screenshot settings every baseline uses. Prompt 09: the baselines recorded before the
 * wishlist hearts existed hide them (`hide-hearts.css`), so they stay unchanged and keep guarding
 * the rest of each page; the cart and wishlist baselines show them (`SHOT_WITH_HEARTS`).
 */
export const SHOT = {
  animations: 'disabled',
  maxDiffPixelRatio: 0.01,
  stylePath: fileURLToPath(new URL('./hide-hearts.css', import.meta.url)),
} as const;
export const SHOT_WITH_HEARTS = { animations: 'disabled', maxDiffPixelRatio: 0.01 } as const;
