import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../e2e/support/guard';

const WIDTHS = [1024, 1280, 1440] as const;
const COUNTS = [6, 7, 9] as const;

interface RowReport {
  visible: string | null;
  items: number;
  shown: string[];
  moved: string[];
  moreShown: boolean;
  underMore: string[];
  wrapped: string[];
  fits: boolean;
}

/** Reads one header's main navigation as laid out in the browser right now. */
function readRow(nav: Locator): Promise<RowReport> {
  return nav.evaluate((element) => {
    const row = element.querySelector('[data-nav-row]') as HTMLElement;
    const items = [...row.querySelectorAll<HTMLElement>(':scope > [data-nav-item]')];
    const more = row.querySelector<HTMLElement>(':scope > [data-nav-more]');
    const label = (item: Element) => item.firstElementChild?.textContent?.trim() ?? '';
    // A label wraps when one of its text nodes is laid out on more than one line.
    const wraps = (item: Element) => {
      const walker = document.createTreeWalker(
        item.firstElementChild as Node,
        NodeFilter.SHOW_TEXT,
      );
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        if (range.getClientRects().length > 1) return true;
      }
      return false;
    };
    const shown = items.filter((item) => item.checkVisibility());
    const box = element.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    return {
      visible: row.getAttribute('data-visible'),
      items: items.length,
      shown: shown.map(label),
      moved: items.filter((item) => !item.checkVisibility()).map(label),
      moreShown: Boolean(more?.checkVisibility()),
      underMore: [...row.querySelectorAll<HTMLElement>('[data-nav-overflow] > li')]
        .filter((item) => getComputedStyle(item).display !== 'none')
        .map(label),
      wrapped: shown.filter(wraps).map(label),
      fits: rowBox.left >= box.left - 0.5 && rowBox.right <= box.right + 0.5,
    };
  });
}

function expectSound(report: RowReport, where: string) {
  expect(report.wrapped, `${where}: wrapped labels`).toEqual([]);
  expect(report.fits, `${where}: the row stays inside the navigation`).toBe(true);
  if (report.visible === 'all') {
    expect(report.moved, `${where}: nothing moved`).toEqual([]);
    expect(report.moreShown, `${where}: no More`).toBe(false);
  } else {
    expect(report.moved.length, `${where}: something moved`).toBeGreaterThan(0);
    expect(report.moreShown, `${where}: More shown`).toBe(true);
    expect(report.underMore, `${where}: More holds exactly the moved items`).toEqual(report.moved);
    expect(report.shown.length + report.moved.length).toBe(report.items);
  }
}

/** "More" opens from the keyboard, its first entry takes focus, Escape returns to the button. */
async function expectKeyboardMore(page: Page, nav: Locator, where: string) {
  const more = nav.locator('[data-nav-more] > button');
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(more, where).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  const focusedInPanel = await page.evaluate(
    () => document.activeElement?.closest('[data-nav-overflow]') !== null,
  );
  expect(focusedInPanel, `${where}: Tab enters the panel`).toBe(true);
  await page.keyboard.press('Escape');
  await expect(more, where).toHaveAttribute('aria-expanded', 'false');
  await expect(more, where).toBeFocused();
}

async function settle(page: Page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

test.describe('main navigation never wraps (D25)', () => {
  test('the live header at 1024, 1280 and 1440', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await settle(page);
      const report = await readRow(nav);
      expectSound(report, `/ at ${width}px (${report.items} items, visible=${report.visible})`);
      if (report.moreShown) await expectKeyboardMore(page, nav, `/ at ${width}px`);
    }
  });

  test('6, 7 and 9 items at 1024, 1280 and 1440', async ({ page }) => {
    await page.goto('/_cw/design');
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await settle(page);
      for (const count of COUNTS) {
        const nav = page
          .locator(`[data-nav-specimen="${count}"]`)
          .getByRole('navigation', { name: 'Main' });
        const report = await readRow(nav);
        expect(report.items).toBe(count);
        expectSound(report, `${count} items at ${width}px (visible=${report.visible})`);
      }
    }
    const nine = page.locator('[data-nav-specimen="9"]').getByRole('navigation', { name: 'Main' });
    await nine.scrollIntoViewIfNeeded();
    await expectKeyboardMore(page, nine, '9 items at 1440px');
  });
});
