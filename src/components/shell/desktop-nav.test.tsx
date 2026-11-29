import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { NavEntry } from '@/lib/navigation';

import { DesktopNav } from './desktop-nav';
import { NAV_FIT_SOURCE, navFitCss } from './nav-fit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch: vi.fn() }) }));

const entry = (id: string, label: string, overrides: Partial<NavEntry> = {}): NavEntry => ({
  id,
  label,
  href: `/${id}`,
  leadFormKey: null,
  categorySlug: null,
  badge: null,
  highlighted: false,
  newTab: false,
  column: null,
  children: [],
  ...overrides,
});

const ITEMS: NavEntry[] = [
  entry('shelf', 'Shelf'),
  entry('services', 'Services', { children: [entry('repair', 'Repair')] }),
  entry('interiors', 'Interiors', { href: null, leadFormKey: 'interiors' }),
  entry('call', 'Call us', { href: 'tel:+910000000000' }),
];

/** The shipped measuring function, run on a row whose geometry is given. */
const fit = new Function(`return (${NAV_FIT_SOURCE})`)() as (row: Element) => void;

function measuredRow(widths: number[], more: number, room: number): HTMLUListElement {
  const nav = document.createElement('nav');
  const row = document.createElement('ul');
  const li = (attribute: string, width: number) => {
    const element = document.createElement('li');
    element.setAttribute(attribute, '');
    element.getBoundingClientRect = () => ({ width }) as DOMRect;
    return element;
  };
  row.append(...widths.map((width) => li('data-nav-item', width)), li('data-nav-more', more));
  nav.append(row);
  document.body.append(nav);
  setRoom(row, room);
  return row;
}

const setRoom = (row: Element, room: number) =>
  Object.defineProperty(row.parentElement, 'clientWidth', { value: room, configurable: true });

/** jsdom has no checkVisibility(); the generated rules only ever set display. */
const shown = (element: Element) => getComputedStyle(element).display !== 'none';

describe('priority+ measuring (nav-fit)', () => {
  it('keeps every item when the row fits', () => {
    const row = measuredRow([120, 110, 130], 70, 400);
    fit(row);
    expect(row.getAttribute('data-visible')).toBe('all');
  });

  it('keeps the first items that fit beside "More", in order', () => {
    const row = measuredRow([100, 100, 100, 100], 60, 330);
    fit(row);
    expect(row.getAttribute('data-visible')).toBe('2');
    setRoom(row, 150);
    window.dispatchEvent(new Event('resize'));
    expect(row.getAttribute('data-visible')).toBe('0');
  });

  it('generates hide rules for every count below the item total', () => {
    const css = navFitCss(3);
    expect(css).toContain('[data-nav-more]{display:none}');
    expect(css).toContain('[data-nav-row][data-visible="2"]>[data-nav-item]:nth-child(n+3)');
    expect(css).toContain(
      '[data-nav-row][data-visible="2"] [data-nav-overflow]>li:nth-child(-n+2)',
    );
    expect(css).not.toContain('data-visible="3"');
  });
});

describe('DesktopNav', () => {
  it('marks every item, never wraps a label, and lists every item under "More"', () => {
    const { container } = render(
      <nav aria-label="Main">
        <DesktopNav items={ITEMS} />
      </nav>,
    );
    const row = container.querySelector('[data-nav-row]') as HTMLElement;
    expect(row.querySelectorAll(':scope > [data-nav-item]')).toHaveLength(4);
    expect(row.nextElementSibling?.tagName).toBe('SCRIPT');
    expect(row.previousElementSibling?.tagName).toBe('STYLE');
    for (const control of row.querySelectorAll(':scope > [data-nav-item] > :is(a, button)')) {
      expect(control.className).toContain('whitespace-nowrap');
    }
    // Before the script runs, everything shows and "More" does not.
    expect(row.querySelector(':scope > [data-nav-more]')).not.toBeVisible();

    const overflow = container.querySelector('[data-nav-overflow]') as HTMLElement;
    expect(overflow.querySelectorAll(':scope > li')).toHaveLength(4);
    expect(within(overflow).getByRole('link', { name: 'Repair', hidden: true })).toHaveAttribute(
      'href',
      '/repair',
    );
    expect(
      within(overflow).getByRole('button', { name: 'Interiors', hidden: true }),
    ).toBeInTheDocument();

    // A tel: item is a working link in place, in the row and under "More".
    for (const call of [
      within(row).getAllByRole('link', { name: 'Call us', hidden: true })[0],
      within(overflow).getByRole('link', { name: 'Call us', hidden: true }),
    ]) {
      expect(call).toHaveAttribute('href', 'tel:+910000000000');
      expect(call).not.toHaveAttribute('target');
    }
  });

  it('shows exactly the items that did not fit under a keyboard-operable "More"', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <nav aria-label="Main">
        <DesktopNav items={ITEMS} />
      </nav>,
    );
    const row = container.querySelector('[data-nav-row]') as HTMLElement;
    row.setAttribute('data-visible', '2'); // what the script decides when two items fit
    const inRow = [...row.querySelectorAll<HTMLElement>(':scope > [data-nav-item]')];
    expect(inRow.map((item) => (shown(item) ? 'shown' : 'moved'))).toEqual([
      'shown',
      'shown',
      'moved',
      'moved',
    ]);

    const more = screen.getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    more.focus();
    await user.keyboard('{Enter}');
    expect(more).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(more.getAttribute('aria-controls') ?? '') as HTMLElement;
    const listed = [...panel.querySelectorAll<HTMLElement>('[data-nav-overflow] > li')]
      .filter(shown)
      .map((item) => item.firstElementChild?.textContent);
    expect(listed).toEqual(['Interiors', 'Call us']);

    await user.tab();
    expect(panel).toContainElement(document.activeElement as HTMLElement);
    expect(document.activeElement).toHaveTextContent('Interiors');
    await user.keyboard('{Escape}');
    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(more).toHaveFocus();
  });
});
