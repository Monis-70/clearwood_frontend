import { SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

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
import { cn } from '@/lib/cn';
import { formatINR, formatNumber, plural } from '@/lib/format';

import { ListingEnhancer } from './listing-enhancer';

export const LISTING_FORM_ID = 'listing-form';
export const RESULTS_ID = 'results';
export const FILTERS_ID = 'filters';

const rupees = (paise: number | null) => (paise === null ? '' : String(Math.round(paise / 100)));

function OptionLabel({ option }: { option: FacetOption }) {
  return (
    <>
      <span className="min-w-0 flex-1 truncate">{option.label}</span>
      <span className="text-small text-ink-soft tabular">{formatNumber(option.count)}</span>
    </>
  );
}

/** A checkbox row (or a colour dot): a real input, so the form works without JavaScript. */
function OptionInput({ option, swatch }: { option: FacetOption; swatch: boolean }) {
  const style: CSSProperties | undefined = option.colorHex
    ? { backgroundColor: option.colorHex }
    : undefined;
  return (
    <li>
      <label
        className={cn(
          'flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-1 text-body text-ink',
          option.disabled && 'cursor-default text-ink-soft',
        )}
      >
        <input
          type="checkbox"
          name={option.name}
          value={option.formValue}
          defaultChecked={option.selected}
          aria-disabled={option.disabled || undefined}
          className={
            swatch
              ? 'peer sr-only'
              : 'size-5 shrink-0 rounded-[4px] border border-input accent-(--cw-ink)'
          }
        />
        {swatch ? (
          <span
            aria-hidden="true"
            style={style}
            className="size-6 shrink-0 rounded-pill bg-oat ring-1 ring-line ring-offset-2 ring-offset-porcelain peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-clay"
          />
        ) : null}
        <OptionLabel option={option} />
      </label>
    </li>
  );
}

function OptionList({ group }: { group: FacetGroup }) {
  const swatch = group.control === 'swatch';
  const shown = group.options.filter((option) => !option.folded);
  const folded = group.options.filter((option) => option.folded);
  return (
    <>
      <ul className="flex flex-col">
        {shown.map((option) => (
          <OptionInput key={option.value} option={option} swatch={swatch} />
        ))}
      </ul>
      {folded.length > 0 ? (
        <details className="group/more">
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-1 text-small font-medium text-action [&::-webkit-details-marker]:hidden">
            <span className="group-open/more:hidden">Show all {group.options.length}</span>
            <span className="hidden group-open/more:inline">Show fewer</span>
          </summary>
          <ul className="flex flex-col">
            {folded.map((option) => (
              <OptionInput key={option.value} option={option} swatch={swatch} />
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

function PriceGroup({ price }: { price: NonNullable<FacetGroup['price']> }) {
  return (
    <div className="flex flex-col gap-3 px-1">
      {price.bars.length > 0 ? (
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
 * bottom sheet below it (the same markup, opened by `#filters` without JavaScript).
 */
function FilterForm({
  groups,
  params,
  basePath,
  total,
}: {
  groups: FacetGroup[];
  params: ListingParams;
  basePath: string;
  total: number;
}) {
  return (
    <aside
      id={FILTERS_ID}
      aria-labelledby={`${FILTERS_ID}-title`}
      data-filters=""
      className="cw-filters"
    >
      <div className="cw-filters-panel">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 lg:hidden">
          <h2 id={`${FILTERS_ID}-title`} className="text-h4 font-semibold text-ink">
            Filters
          </h2>
          <a
            href={`#${RESULTS_ID}`}
            data-close-filters=""
            aria-label="Close filters"
            className="inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6"
          >
            <Icon icon={X} size={20} />
          </a>
        </div>
        <form
          id={LISTING_FORM_ID}
          action={basePath}
          method="get"
          className="flex flex-col overflow-y-auto overscroll-contain px-5 pb-4 lg:px-0"
        >
          {groups.map((group) => (
            <details
              key={group.key}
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
                {group.price ? <PriceGroup price={group.price} /> : <OptionList group={group} />}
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
              href={`${basePath}${serializeListingParams({ ...EMPTY_LISTING, sort: params.sort })}`}
              prefetch={false}
              rel="nofollow"
              className="text-small font-medium text-action underline underline-offset-4"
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
}: ListingViewProps) {
  const groups = facetGroups(list.facets, params, basePath);
  const chips = appliedChips(groups, params, basePath, formatINR);
  const filtered = appliedCount(params) > 0;
  const total = list.totalCount;
  const shown = list.items.length;
  const firstIndex = cumulative ? 0 : (params.page - 1) * (pageSize ?? shown);
  const remaining = Math.max(0, total - firstIndex - shown);
  const nextPage = params.page + 1;
  const sorts = list.availableSorts.filter((sort) => sort.available);
  const count = plural(total, { one: 'product', other: 'products' });

  if (total === 0 && !filtered) return <>{emptyState}</>;

  return (
    <div data-listing="" className="relative">
      <a
        href={`#${RESULTS_ID}`}
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-sm focus:bg-porcelain focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to products
      </a>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-y border-line py-2">
        <div className="flex items-center gap-4">
          <a
            href={`#${FILTERS_ID}`}
            data-open-filters=""
            className={buttonClasses({ variant: 'quiet', size: 'chip', className: 'lg:hidden' })}
          >
            <Icon icon={SlidersHorizontal} size={16} />
            Filters
            {filtered ? <span className="tabular">({appliedCount(params)})</span> : null}
          </a>
          <p className="text-small text-ink-soft tabular" aria-live="polite" data-result-count="">
            {shown < total ? `Showing ${formatNumber(firstIndex + shown)} of ${count}` : count}
          </p>
        </div>
        {sorts.length > 1 ? (
          <label className="flex items-center gap-2 text-small text-ink-soft">
            Sort by
            <select
              name="sort"
              form={LISTING_FORM_ID}
              defaultValue={params.sort ?? list.sort}
              data-default={params.sort === null ? list.sort : ''}
              className="h-11 rounded-pill border border-input bg-porcelain px-4 text-small text-ink"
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
                className="inline-flex min-h-9 items-center gap-1.5 rounded-pill bg-cream px-3 text-small text-ink hover:bg-oat"
              >
                {chip.label}
                <Icon icon={X} size={16} />
                <span className="sr-only">(remove)</span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={`${basePath}${serializeListingParams({ ...EMPTY_LISTING, sort: params.sort })}`}
              prefetch={false}
              rel="nofollow"
              className="inline-flex min-h-9 items-center px-2 text-small font-medium text-action underline underline-offset-4"
            >
              Clear all
            </Link>
          </li>
        </ul>
      ) : null}

      <div className="mt-6 lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-10">
        <FilterForm groups={groups} params={params} basePath={basePath} total={total} />
        <div id={RESULTS_ID} tabIndex={-1} data-results="" className="min-w-0 outline-none">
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
                  href={`${basePath}${serializeListingParams({ ...EMPTY_LISTING, sort: params.sort })}`}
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
      <ListingEnhancer
        formId={LISTING_FORM_ID}
        resultsId={RESULTS_ID}
        filtersId={FILTERS_ID}
        basePath={basePath}
      />
    </div>
  );
}
