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
}

/** The screenshot settings every baseline uses. */
export const SHOT = { animations: 'disabled', maxDiffPixelRatio: 0.01 } as const;
