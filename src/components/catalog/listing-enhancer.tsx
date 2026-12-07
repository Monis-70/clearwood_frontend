'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

const LISTS = ['attributeValueIds', 'brandIds'] as const;
const FLAGS = ['inStockOnly', 'madeToOrder', 'customizable', 'onSale'] as const;
const PRICE_DEBOUNCE_MS = 500;
/** A navigation that never lands (an error) stops dimming the grid after this long. */
const BUSY_TIMEOUT_MS = 10_000;
/** Scroll positions are written to the history entry once scrolling settles. */
const SCROLL_SAVE_MS = 200;

/** The element ids of one rendered listing state (see `listingIds`). */
export interface ListingIds {
  form: string;
  filters: string;
  results: string;
}

interface Parts {
  form: HTMLFormElement;
  filters: HTMLElement;
  results: HTMLElement;
}

function partsOf(ids: ListingIds): Parts | null {
  const form = document.getElementById(ids.form);
  const filters = document.getElementById(ids.filters);
  const results = document.getElementById(ids.results);
  return form instanceof HTMLFormElement && filters && results ? { form, filters, results } : null;
}

/**
 * 14A (UX_AUDIT_14 F1): the open sheet is a modal dialog. Everything outside it is inert, so
 * neither the keyboard nor a screen reader can leave it for the page it covers; the toolbar's
 * count is then out of reach too, so the sheet's own "Show N products" says a change instead.
 * Only what this sets is released (an element already inert stays so). Held again after each
 * state the server renders while the sheet is open (React may replace nodes outside it).
 */
let inerted: HTMLElement[] = [];

function releaseModal(sheet: HTMLElement | null) {
  for (const node of inerted) node.inert = false;
  inerted = [];
  if (!sheet) return;
  sheet.removeAttribute('role');
  sheet.removeAttribute('aria-modal');
  sheet.querySelector('[data-apply-label]')?.removeAttribute('aria-live');
}

function holdModal(sheet: HTMLElement) {
  releaseModal(null);
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.querySelector('[data-apply-label]')?.setAttribute('aria-live', 'polite');
  for (let node: HTMLElement | null = sheet; node && node !== document.body;) {
    const parent: HTMLElement | null = node.parentElement;
    for (const sibling of parent?.children ?? []) {
      if (sibling === node || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      sibling.inert = true;
      inerted.push(sibling);
    }
    node = parent;
  }
}

/** The canonical query for the form's state (the same rules as listing-params.ts, without zod). */
function queryFromForm(form: HTMLFormElement): string {
  const data = new FormData(form);
  const entries: Array<[string, string]> = [];
  for (const key of LISTS) {
    const ids = [...new Set(data.getAll(key).map(String).filter(Boolean))].sort();
    if (ids.length > 0) entries.push([key, ids.join(',')]);
  }
  for (const key of FLAGS) if (data.get(key) === 'true') entries.push([key, 'true']);
  const paise = (key: string) => {
    const value = Number(String(data.get(key) ?? '').trim() || NaN);
    return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null;
  };
  let min = paise('priceMinRupees');
  let max = paise('priceMaxRupees');
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  if (min !== null) entries.push(['priceMin', String(min)]);
  if (max !== null) entries.push(['priceMax', String(max)]);
  const sort = form.ownerDocument.querySelector<HTMLSelectElement>(`select[form="${form.id}"]`);
  if (sort && sort.value && sort.value !== sort.dataset.default) entries.push(['sort', sort.value]);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  // The search query leads (`/search` only): the hidden field already holds its canonical form.
  const q = data.get('q');
  if (typeof q === 'string' && q) entries.unshift(['q', q]);
  // View state, after the canonical query: the facet group "Show all" expanded.
  const more = data.get('more');
  if (typeof more === 'string' && more) entries.push(['more', more]);
  const text = new URLSearchParams(entries).toString();
  return text ? `?${text}` : '';
}

/**
 * B5 enhancement (the only island on a listing): the server-rendered GET form and links already
 * work without JavaScript; this makes them instant. Changes replace the URL (the grid dims and is
 * `aria-busy` until the server's answer is on screen), prices commit after 500 ms or on
 * blur/Enter, "Show more" keeps the scroll and moves focus to the first new card, "Show all"
 * to the first new value, and the filters sheet behaves as a modal on phones (Esc, backdrop,
 * focus return to the Filters button, results on top).
 *
 * Next keeps a visited page's DOM, hidden, for back/forward, so the document can hold two
 * listings: elements are found through this state's unique ids, and the listeners (attached once)
 * only act on this listing's own form and links. Its links are Next `<Link>`s, so clicks are
 * taken in the capture phase, before the link navigates (a push) on its own. Next does not restore
 * the scroll position on back/forward: the listing keeps it in its history entry (D29).
 */
export function ListingEnhancer({
  ids,
  basePath,
  state,
}: {
  ids: ListingIds;
  basePath: string;
  /** The URL of the rendered state (canonical query, plus `more`). */
  state: string;
}) {
  const router = useRouter();
  const latest = useRef({ ids, basePath, state });
  const after = useRef<((parts: Parts) => void) | null>(null);
  const busy = useRef<number | undefined>(undefined);

  useEffect(() => {
    latest.current = { ids, basePath, state };
  });

  useEffect(() => {
    const parts = () => partsOf(latest.current.ids);
    let timer: number | undefined;

    const navigate = (href: string, then: ((next: Parts) => void) | null = null) => {
      const current = parts();
      const url = href.split('#')[0] || latest.current.basePath;
      if (!current || url === latest.current.state) return;
      after.current = then;
      current.results.setAttribute('aria-busy', 'true');
      window.clearTimeout(busy.current);
      busy.current = window.setTimeout(
        () => current.results.removeAttribute('aria-busy'),
        BUSY_TIMEOUT_MS,
      );
      router.replace(url, { scroll: false });
    };
    const apply = () => {
      const current = parts();
      if (current) navigate(`${latest.current.basePath}${queryFromForm(current.form)}`);
    };

    const opener = () =>
      document.querySelector<HTMLElement>(`a[href="#${latest.current.ids.filters}"]`);
    const close = (toResults: boolean) => {
      const current = parts();
      if (!current?.filters.hasAttribute('data-open')) return;
      current.filters.removeAttribute('data-open');
      releaseModal(current.filters);
      document.documentElement.style.removeProperty('overflow');
      if (toResults) current.results.scrollIntoView({ block: 'start' });
      opener()?.focus();
    };
    const open = (filters: HTMLElement) => {
      filters.setAttribute('data-open', '');
      document.documentElement.style.overflow = 'hidden';
      filters.querySelector<HTMLElement>('input, summary, button, a')?.focus();
      // The page behind turns inert just after the sheet has painted: that restyles the whole
      // page, and the tap's own next paint (INP, 14A Q4) need not wait for it. Tab already wraps.
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          if (filters.hasAttribute('data-open')) holdModal(filters);
        }, 0);
      });
    };
    // From 1024 the sheet is the page's rail: a window that grows past it closes the sheet.
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => {
      if (wide.matches) close(false);
    };

    const ownPriceInput = (target: EventTarget | null) =>
      target instanceof HTMLInputElement &&
      target.hasAttribute('data-price-input') &&
      target.form === parts()?.form;

    const onChange = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLSelectElement;
      if (target.form !== parts()?.form || target.hasAttribute('data-price-input')) return;
      apply();
    };
    const onInput = (event: Event) => {
      if (!ownPriceInput(event.target)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, PRICE_DEBOUNCE_MS);
    };
    const onBlur = (event: FocusEvent) => {
      if (!ownPriceInput(event.target)) return;
      window.clearTimeout(timer);
      apply();
    };
    const onSubmit = (event: SubmitEvent) => {
      if (event.target !== parts()?.form) return;
      event.preventDefault();
      window.clearTimeout(timer);
      apply();
      close(true);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Leaving by a link: the position is saved now, before the navigation (see onScroll).
      if (target.closest?.('a[href]')) saveScroll();
      const current = parts();
      if (!current) return;
      if (target === current.filters) {
        close(true);
        return;
      }
      const input = target.closest<HTMLInputElement>('input[aria-disabled="true"]');
      // A value with no results cannot be added (removing it still works).
      if (input && !input.checked && input.form === current.form) {
        event.preventDefault();
        return;
      }
      const link = target.closest<HTMLAnchorElement>('a');
      const listing = current.results.closest('[data-listing]');
      if (
        !link ||
        !listing?.contains(link) ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const href = link.getAttribute('href') ?? '';
      if (link.hasAttribute('data-open-filters')) {
        event.preventDefault();
        open(current.filters);
      } else if (link.hasAttribute('data-close-filters')) {
        event.preventDefault();
        close(true);
      } else if (link.hasAttribute('data-show-more')) {
        event.preventDefault();
        const count = current.results.querySelectorAll('[data-product-card]').length;
        navigate(href, (next) =>
          next.results
            .querySelectorAll<HTMLElement>('[data-product-card] > a')
            [count]?.focus({ preventScroll: true }),
        );
      } else if (link.hasAttribute('data-show-all')) {
        // The link is replaced by the rest of the values: focus the first of them.
        event.preventDefault();
        const group = link.closest('details');
        const index = group?.querySelectorAll('li').length ?? 0;
        const selector = group ? `#${CSS.escape(group.id)} li` : null;
        navigate(href, (next) => {
          const items = selector ? next.filters.querySelectorAll(selector) : [];
          items[index]?.querySelector('input')?.focus({ preventScroll: true });
        });
      } else if (current.filters.contains(link) || link.rel === 'nofollow') {
        event.preventDefault();
        navigate(href);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close(false);
        return;
      }
      // 14A (UX_AUDIT_14 F1): the open sheet keeps the keyboard. The page behind is inert, so
      // without this Tab past its ends would leave the page for the browser's own controls.
      const current = parts();
      if (event.key !== 'Tab' || !current?.filters.hasAttribute('data-open')) return;
      const stops = [
        ...current.filters.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea, summary',
        ),
      ].filter((node) => node.checkVisibility());
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (!first || !last) return;
      const inside = current.filters.contains(document.activeElement);
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    };
    // Back/forward restores the position kept in this listing's history entry.
    let saving: number | undefined;
    function saveScroll() {
      window.clearTimeout(saving);
      try {
        const entry: unknown = window.history.state;
        const state = typeof entry === 'object' && entry !== null ? entry : {};
        window.history.replaceState({ ...state, cwY: Math.round(window.scrollY) }, '');
      } catch {
        // Rate-limited by the browser: the previous position stays.
      }
    }
    const onScroll = () => {
      const url = window.location.href;
      window.clearTimeout(saving);
      saving = window.setTimeout(() => {
        if (window.location.href === url) saveScroll();
      }, SCROLL_SAVE_MS);
    };

    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('focusout', onBlur);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    wide.addEventListener('change', onWide);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(saving);
      document.removeEventListener('change', onChange);
      document.removeEventListener('input', onInput);
      document.removeEventListener('focusout', onBlur);
      document.removeEventListener('submit', onSubmit);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      wide.removeEventListener('change', onWide);
      releaseModal(parts()?.filters ?? null);
      document.documentElement.style.removeProperty('overflow');
    };
  }, [router]);

  // This state is on screen: the first render, the server's answer to a navigation, or a page
  // shown again by back/forward (its history entry then carries the scroll position).
  useEffect(() => {
    window.clearTimeout(busy.current);
    const parts = partsOf({ form: ids.form, filters: ids.filters, results: ids.results });
    if (!parts) return;
    parts.results.removeAttribute('aria-busy');
    // A change made in the open sheet: it stays a modal over whatever the server rendered.
    if (parts.filters.hasAttribute('data-open')) holdModal(parts.filters);
    else if (inerted.length > 0) releaseModal(parts.filters);
    // The form's inputs are uncontrolled: re-sync them with the state the server rendered.
    parts.form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((input) => {
      input.checked = input.defaultChecked;
    });
    parts.form.querySelectorAll<HTMLInputElement>('input[data-price-input]').forEach((input) => {
      if (document.activeElement !== input) input.value = input.defaultValue;
    });
    const then = after.current;
    after.current = null;
    if (then) {
      then(parts);
      return;
    }
    const entry: unknown = window.history.state;
    const y = typeof entry === 'object' && entry !== null && 'cwY' in entry ? entry.cwY : null;
    if (typeof y === 'number' && y >= 0) {
      // The browser's own restoration (after popstate) and scroll anchoring while Next swaps the
      // hidden and shown pages both aim at the wrong place: this entry restores itself, again
      // once that layout has settled, then the default returns.
      window.history.scrollRestoration = 'manual';
      window.scrollTo(0, y);
      window.requestAnimationFrame(() => {
        window.scrollTo(0, y);
        window.history.scrollRestoration = 'auto';
      });
    }
  }, [ids.filters, ids.form, ids.results]);

  return null;
}
