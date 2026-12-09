import { SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { ProductListDto } from '@shared/types/storefront';

import { ProductGrid } from '@/components/product/product-card';
import { buttonClasses } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { appliedChips, facetGroups, type FacetGroup, type FacetOption } from '@/lib/catalog/facets';
import {
  EMPTY_LISTING,
  appliedCount,
  serializeListingParams,
  withChange,
  type ListingParams,
} from '@/lib/catalog/listing-params';
import { formatINR, formatNumber, plural } from '@/lib/format';

import { ListingEnhancer, type ListingIds } from './listing-enhancer';

/**
 * Element ids for one rendered listing state, unique per state: Next keeps a visited page's DOM
 * (hidden) for back/forward, so two listings can be in the document at once (D29).
 */
export function listingIds(state: string): ListingIds {
  let hash = 0x811c9dc5;
  for (let index = 0; index < state.length; index += 1) {
    hash = Math.imul(hash ^ state.charCodeAt(index), 0x01000193);
  }
  const uid = (hash >>> 0).toString(36);
  return { form: `listing-form-${uid}`, filters: `filters-${uid}`, results: `results-${uid}` };
}

const rupees = (paise: number | null) => (paise === null ? '' : String(Math.round(paise / 100)));

/** A canonical query plus one view-only parameter (not part of the listing state). */
const withQuery = (query: string, key: string, value: string) =>
  `${query ? `${query}&` : '?'}${key}=${encodeURIComponent(value)}`;

/**
 * A checkbox row (or a colour dot): a real input, so the form works without JavaScript. The
 * markup is deliberately small (`.cw-opt` in globals.css): it ships twice, as HTML and as RSC.
 */
function OptionInput({ option, swatch }: { option: FacetOption; swatch: boolean }) {
  return (
    <li>
      <label className="cw-opt">
        <input
          type="checkbox"
          name={option.name}
          value={option.formValue}
          defaultChecked={option.selected}
          aria-disabled={option.disabled || undefined}
          className={swatch ? 'sr-only' : undefined}
        />
        {swatch ? (
          <span
            aria-hidden="true"
            className="cw-dot"
            style={option.colorHex ? { background: option.colorHex } : undefined}
          />
        ) : null}
        <span className="cw-l">{option.label}</span>
        <span className="cw-n">{formatNumber(option.count)}</span>
      </label>
    </li>
  );
}

/** The values; past the first eight only once "Show all N" (a real link) asks for them. */
function OptionList({ group, showAllHref }: { group: FacetGroup; showAllHref: string }) {
  const swatch = group.control === 'swatch';
  return (
    <>
      <ul className="flex flex-col">
        {group.options
          .filter((option) => !option.folded)
          .map((option) => (
            <OptionInput key={option.value} option={option} swatch={swatch} />
          ))}
      </ul>
      {group.hiddenCount > 0 ? (
        <Link
          href={showAllHref}
          prefetch={false}
          rel="nofollow"
          scroll={false}
          data-show-all=""
          className="flex min-h-11 items-center px-1 text-small font-medium text-action"
        >
          Show all {group.options.length}
        </Link>
      ) : null}
    </>
  );
}

/** Fewer buckets than this are not a distribution: one or two slivers on a line read as broken. */
const MIN_BARS = 4;

/** The price group: a histogram of the API's buckets when it says something, then min and max. */
export function PriceGroup({ price }: { price: NonNullable<FacetGroup['price']> }) {
  return (
    <div className="flex flex-col gap-3 px-1">
      {price.bars.length >= MIN_BARS ? (
        <div aria-hidden="true" className="relative h-12 border-b border-line">
          {price.bars.map((bar) => (
            <span
              key={`${bar.left}-${bar.width}`}
              className="absolute bottom-0 rounded-t-[2px] bg-sand"
              style={{
                left: `${bar.left}%`,
                width: `max(${bar.width}%, 3px)`,
                height: `${Math.max(bar.height, 8)}%`,
              }}
            />
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        {(
          [
            ['priceMinRupees', 'Min (₹)', price.selectedMin, price.minPaise],
            ['priceMaxRupees', 'Max (₹)', price.selectedMax, price.maxPaise],
          ] as const
        ).map(([name, label, value, bound]) => (
          <label key={name} className="flex flex-col gap-1 text-small text-ink-soft">
            {label}
            <input
              type="number"
              inputMode="numeric"
              name={name}
              min={0}
              step={1}
              defaultValue={rupees(value)}
              placeholder={rupees(bound)}
              data-price-input=""
              className="h-11 w-full rounded-sm border border-input bg-porcelain px-3 text-body text-ink tabular"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

/**
 * One GET form for every facet group (B5), rendered once: a sticky 264 px rail from 1024, a
 * bottom sheet below it (the same markup, opened by its `#id` without JavaScript).
 */
function FilterForm({
  ids,
  groups,
  params,
  basePath,
  total,
  expanded,
}: {
  ids: ListingIds;
  groups: FacetGroup[];
  params: ListingParams;
  basePath: string;
  total: number;
  expanded: string | null;
}) {
  return (
    <aside
      id={ids.filters}
      aria-labelledby={`${ids.filters}-title`}
      data-filters=""
      className="cw-filters"
    >
      <div className="cw-filters-panel">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 lg:hidden">
          <h2 id={`${ids.filters}-title`} className="text-h4 font-semibold text-ink">
            Filters
          </h2>
          <a
            href={`#${ids.results}`}
            data-close-filters=""
            aria-label="Close filters"
            className="inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6"
          >
            <Icon icon={X} size={20} />
          </a>
        </div>
        <form
          id={ids.form}
          action={basePath}
          method="get"
          className="flex flex-col overflow-y-auto overscroll-contain px-5 pb-4 lg:px-0"
        >
          {params.q !== null ? <input type="hidden" name="q" value={params.q} /> : null}
          {expanded !== null && groups.some((group) => group.key === expanded) ? (
            // Keeps an expanded group expanded when a value in it is toggled.
            <input type="hidden" name="more" value={expanded} />
          ) : null}
          {groups.map((group) => (
            <details
              key={group.key}
              id={`facet-${group.key}`}
              open={group.open}
              className="group/facet border-b border-line py-1"
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-body font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {group.label}
                <span
                  aria-hidden="true"
                  className="text-ink-soft transition-transform duration-(--d-2) group-open/facet:rotate-180"
                >
                  ▾
                </span>
              </summary>
              <fieldset className="pb-3">
                <legend className="sr-only">{group.label}</legend>
                {group.price ? (
                  <PriceGroup price={group.price} />
                ) : (
                  <OptionList
                    group={group}
                    showAllHref={`${basePath}${withQuery(serializeListingParams(params), 'more', group.key)}#facet-${group.key}`}
                  />
                )}
              </fieldset>
            </details>
          ))}
          <div className="cw-filters-footer">
            <button type="submit" className={buttonClasses({ className: 'w-full' })}>
              <span data-apply-label="">
                {total > 0
                  ? `Show ${plural(total, { one: 'product', other: 'products' })}`
                  : 'No matching products'}
              </span>
            </button>
          </div>
        </form>
        {appliedCount(params) > 0 ? (
          <p className="px-5 pt-3 pb-5 lg:px-0">
            <Link
              href={`${basePath}${serializeListingParams({ ...EMPTY_LISTING, q: params.q, sort: params.sort })}`}
              prefetch={false}
              rel="nofollow"
              className="cw-hit text-small font-medium text-action underline underline-offset-4"
            >
              Clear all filters
            </Link>
          </p>
        ) : null}
      </div>
    </aside>
  );
}

export interface ListingViewProps {
  basePath: string;
  params: ListingParams;
  list: ProductListDto;
  pageSize: number | null;
  /** True when pages 1…N were rendered together (A5); false for a page beyond the cap. */
  cumulative: boolean;
  showSavings: boolean;
  monogram: string | null;
  /** The first card is the page's one priority image when there is no banner. */
  priorityFirst: boolean;
  /** Shown instead of the grid when the unfiltered listing is empty. */
  emptyState: ReactNode;
  /** The facet group whose values past the first eight are shown (`?more=KEY`). */
  expanded?: string | null;
}

/**
 * B4–B6: the toolbar, the applied chips, the filter form and the grid with a cumulative
 * "Show more". Every state is a URL the server renders; the enhancer only makes it instant.
 */
export function ListingView({
  basePath,
  params,
  list,
  pageSize,
  cumulative,
  showSavings,
  monogram,
  priorityFirst,
  emptyState,
  expanded = null,
}: ListingViewProps) {
  const groups = facetGroups(list.facets, params, basePath, expanded);
  const chips = appliedChips(groups, params, basePath, formatINR);
  const filtered = appliedCount(params) > 0;
  const total = list.totalCount;
  const shown = list.items.length;
  const firstIndex = cumulative ? 0 : (params.page - 1) * (pageSize ?? shown);
  const remaining = Math.max(0, total - firstIndex - shown);
  const nextPage = params.page + 1;
  const sorts = list.availableSorts.filter((sort) => sort.available);
  const count = plural(total, { one: 'product', other: 'products' });
  const query = serializeListingParams(params);
  const state = `${basePath}${
    expanded !== null && groups.some((group) => group.key === expanded)
      ? withQuery(query, 'more', expanded)
      : query
  }`;
  const ids = listingIds(state);

  if (total === 0 && !filtered) return <>{emptyState}</>;

  return (
    <div data-listing="" className="relative">
      <a
        href={`#${ids.results}`}
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-sm focus:bg-porcelain focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to products
      </a>
      <div
        data-listing-toolbar=""
        className="flex min-h-14 items-center justify-between gap-3 border-y border-line bg-bg py-2"
      >
        <div className="flex min-w-0 items-center gap-3 md:gap-4">
          <a
            href={`#${ids.filters}`}
            data-open-filters=""
            className={buttonClasses({ variant: 'quiet', size: 'chip', className: 'lg:hidden' })}
          >
            <Icon icon={SlidersHorizontal} size={16} />
            Filters
            {filtered ? <span className="tabular">({appliedCount(params)})</span> : null}
          </a>
          <p
            className="truncate text-small text-ink-soft tabular max-sm:sr-only"
            aria-live="polite"
            data-result-count=""
          >
            {shown < total ? `Showing ${formatNumber(firstIndex + shown)} of ${count}` : count}
          </p>
        </div>
        {sorts.length > 1 ? (
          <label className="flex shrink-0 items-center gap-2 text-small text-ink-soft">
            <span className="max-md:sr-only">Sort by</span>
            <select
              name="sort"
              form={ids.form}
              defaultValue={params.sort ?? list.sort}
              data-default={params.sort === null ? list.sort : ''}
              className="h-11 max-w-40 rounded-pill border border-input bg-porcelain px-4 text-small text-ink md:max-w-none"
            >
              {sorts.map((sort) => (
                <option key={sort.value} value={sort.value}>
                  {sort.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {chips.length > 0 ? (
        <ul aria-label="Applied filters" className="flex flex-wrap items-center gap-2 pt-4">
          {chips.map((chip) => (
            <li key={chip.href + chip.label}>
              <Link
                href={chip.href}
                prefetch={false}
                rel="nofollow"
                className="cw-hit inline-flex min-h-9 items-center gap-1.5 rounded-pill bg-cream px-3 text-small text-ink hover:bg-oat"
              >
                {chip.label}
                <Icon icon={X} size={16} />
                <span className="sr-only">(remove)</span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={`${basePath}${serializeListingParams({ ...EMPTY_LISTING, q: params.q, sort: params.sort })}`}
              prefetch={false}
              rel="nofollow"
              className="cw-hit inline-flex min-h-9 items-center px-2 text-small font-medium text-action underline underline-offset-4"
            >
              Clear all
            </Link>
          </li>
        </ul>
      ) : null}

      <div className="mt-6 lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-10">
        <FilterForm
          ids={ids}
          groups={groups}
          params={params}
          basePath={basePath}
          total={total}
          expanded={expanded}
        />
        <div id={ids.results} tabIndex={-1} data-results="" className="min-w-0 outline-none">
          {/* 14A (UX_AUDIT_14 F8): the cards' h3s sit under a heading of their own (the only h2,
              "Filters", is hidden at every width: the sheet is closed, the rail has none). */}
          <h2 className="sr-only">Products</h2>
          {shown > 0 ? (
            <>
              {!cumulative && params.page > 1 ? (
                <p className="mb-6">
                  <Link
                    href={`${basePath}${serializeListingParams(withChange(params, { page: 1 }))}`}
                    prefetch={false}
                    className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                  >
                    Show previous
                  </Link>
                </p>
              ) : null}
              <ProductGrid
                cards={list.items}
                showSavings={showSavings}
                monogram={monogram}
                priorityFirst={priorityFirst}
              />
              {remaining > 0 ? (
                <p className="mt-10 flex justify-center">
                  <Link
                    href={`${basePath}${serializeListingParams({ ...params, page: nextPage })}`}
                    prefetch={false}
                    data-show-more=""
                    className={buttonClasses({ variant: 'secondary' })}
                  >
                    {`Show ${formatNumber(Math.min(pageSize ?? remaining, remaining))} more · ${formatNumber(remaining)} left`}
                  </Link>
                </p>
              ) : null}
            </>
          ) : (
            <div className="flex flex-col items-start gap-4 rounded-md bg-cream p-8">
              <p className="font-display text-h3 text-ink">No products match these filters</p>
              <p className="text-body text-ink-soft">Remove a filter, or clear them all.</p>
              <div className="flex flex-wrap gap-3">
                {chips.length > 0 ? (
                  <Link
                    href={chips[chips.length - 1]?.href ?? basePath}
                    prefetch={false}
                    rel="nofollow"
                    className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                  >
                    Remove the last filter
                  </Link>
                ) : null}
                <Link
                  href={`${basePath}${serializeListingParams({ ...EMPTY_LISTING, q: params.q, sort: params.sort })}`}
                  prefetch={false}
                  rel="nofollow"
                  className={buttonClasses({ size: 'compact' })}
                >
                  Clear all filters
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
      <ListingEnhancer ids={ids} basePath={basePath} state={state} />
    </div>
  );
}
