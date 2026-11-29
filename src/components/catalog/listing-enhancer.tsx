'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useTransition } from 'react';

const LISTS = ['attributeValueIds', 'brandIds'] as const;
const FLAGS = ['inStockOnly', 'madeToOrder', 'customizable', 'onSale'] as const;
const PRICE_DEBOUNCE_MS = 500;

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
  const text = new URLSearchParams(entries).toString();
  return text ? `?${text}` : '';
}

/**
 * B5 enhancement (the only island on a listing): the server-rendered GET form and links already
 * work without JavaScript; this makes them instant. Changes replace the URL inside a transition
 * (the grid dims and is `aria-busy`), prices commit after 500 ms or on blur/Enter, "Show more"
 * keeps the scroll and moves focus to the first new card, and the filters sheet behaves as a
 * modal on phones (Esc, backdrop, focus return to the Filters button, results on top).
 */
export function ListingEnhancer({
  formId,
  resultsId,
  filtersId,
  basePath,
}: {
  formId: string;
  resultsId: string;
  filtersId: string;
  basePath: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const focusCard = useRef<number | null>(null);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    const filters = document.getElementById(filtersId);
    const results = document.getElementById(resultsId);
    if (!form || !filters || !results) return;
    let timer: number | undefined;

    const navigate = (url: string) => startTransition(() => router.replace(url, { scroll: false }));
    const apply = () => navigate(`${basePath}${queryFromForm(form)}`);

    const opener = () => document.querySelector<HTMLElement>('[data-open-filters]');
    const close = (toResults: boolean) => {
      if (!filters.hasAttribute('data-open')) return;
      filters.removeAttribute('data-open');
      document.documentElement.style.removeProperty('overflow');
      if (toResults) results.scrollIntoView({ block: 'start' });
      opener()?.focus();
    };
    const open = () => {
      filters.setAttribute('data-open', '');
      document.documentElement.style.overflow = 'hidden';
      filters.querySelector<HTMLElement>('input, summary, button, a')?.focus();
    };

    const onChange = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLSelectElement;
      if (target.form !== form) return;
      if (target.hasAttribute('data-price-input')) return;
      apply();
    };
    const onInput = (event: Event) => {
      const target = event.target as HTMLElement;
      if (!target.hasAttribute('data-price-input')) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, PRICE_DEBOUNCE_MS);
    };
    const onBlur = (event: FocusEvent) => {
      if ((event.target as HTMLElement).hasAttribute?.('data-price-input')) {
        window.clearTimeout(timer);
        apply();
      }
    };
    const onSubmit = (event: SubmitEvent) => {
      event.preventDefault();
      window.clearTimeout(timer);
      apply();
      close(true);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const input = target.closest<HTMLInputElement>('input[aria-disabled="true"]');
      // A value with no results cannot be added (removing it still works).
      if (input && !input.checked && input.form === form) {
        event.preventDefault();
        return;
      }
      const link = target.closest<HTMLAnchorElement>('a');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey)
        return;
      if (link.hasAttribute('data-open-filters')) {
        event.preventDefault();
        open();
      } else if (link.hasAttribute('data-close-filters')) {
        event.preventDefault();
        close(true);
      } else if (link.hasAttribute('data-show-more')) {
        event.preventDefault();
        focusCard.current = results.querySelectorAll('[data-product-card]').length;
        navigate(link.getAttribute('href') ?? basePath);
      } else if (filters.contains(link) || link.rel === 'nofollow') {
        event.preventDefault();
        navigate(link.getAttribute('href') ?? basePath);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };
    const onBackdrop = (event: MouseEvent) => {
      if (event.target === filters) close(true);
    };

    document.addEventListener('change', onChange);
    form.addEventListener('input', onInput);
    form.addEventListener('focusout', onBlur);
    form.addEventListener('submit', onSubmit);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    filters.addEventListener('click', onBackdrop);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('change', onChange);
      form.removeEventListener('input', onInput);
      form.removeEventListener('focusout', onBlur);
      form.removeEventListener('submit', onSubmit);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      filters.removeEventListener('click', onBackdrop);
      document.documentElement.style.removeProperty('overflow');
    };
  }, [basePath, filtersId, formId, resultsId, router]);

  useEffect(() => {
    const results = document.getElementById(resultsId);
    results?.setAttribute('aria-busy', String(pending));
    if (pending) return;
    // The form's inputs are uncontrolled: re-sync them with the URL the server just rendered.
    const form = document.getElementById(formId) as HTMLFormElement | null;
    form?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((input) => {
      input.checked = input.defaultChecked;
    });
    form?.querySelectorAll<HTMLInputElement>('input[data-price-input]').forEach((input) => {
      if (document.activeElement !== input) input.value = input.defaultValue;
    });
    if (focusCard.current !== null && results) {
      const links = results.querySelectorAll<HTMLElement>('[data-product-card] a');
      links[focusCard.current]?.focus({ preventScroll: true });
      focusCard.current = null;
    }
  }, [formId, pending, resultsId]);

  return null;
}
