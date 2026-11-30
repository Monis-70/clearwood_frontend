import type { FacetDto, PublicImageDto } from '@shared/types/storefront';

import { serializeListingParams, withChange, type ListingParams } from './listing-params';

/**
 * The facet model (Prompt 05 A3, fact 1): the backend's facets for this exact URL, turned into
 * the groups the filter form renders. Nothing is counted or filtered here; every value only
 * learns its form field and the canonical URL that toggles it (page reset to 1).
 */
export type FacetControl = 'swatch' | 'checkbox' | 'toggle' | 'price';

/** Where a facet value goes in the URL. */
type Field =
  'attributeValueIds' | 'brandIds' | 'inStockOnly' | 'madeToOrder' | 'customizable' | 'onSale';

export interface FacetOption {
  value: string;
  label: string;
  count: number;
  /** Zero results and not selected: shown in place, `aria-disabled`, still focusable. */
  disabled: boolean;
  selected: boolean;
  colorHex: string | null;
  swatchImage: PublicImageDto | null;
  /** The form field and value a no-JavaScript submit sends. */
  name: Field;
  formValue: string;
  /** The canonical URL with this value toggled. */
  href: string;
  /** Past the first eight and not selected: behind "Show all N". */
  folded: boolean;
}

export interface PriceBar {
  /** Percent of the facet's range. */
  left: number;
  width: number;
  /** Percent of the tallest bucket. */
  height: number;
  count: number;
}

export interface FacetGroup {
  key: string;
  label: string;
  control: FacetControl;
  options: FacetOption[];
  open: boolean;
  /** Values past the first eight that are not rendered until "Show all" is asked for. */
  hiddenCount: number;
  price: {
    minPaise: number;
    maxPaise: number;
    selectedMin: number | null;
    selectedMax: number | null;
    bars: PriceBar[];
  } | null;
}

export const FOLD_AFTER = 8;
const OPEN_GROUPS = 3;
const FLAG_FIELDS = new Set<Field>(['madeToOrder', 'customizable', 'onSale']);
const HEX = /^#[0-9a-f]{6}$/i;

function toggled(params: ListingParams, field: Field, value: string): ListingParams {
  if (field === 'attributeValueIds' || field === 'brandIds') {
    const list = params[field];
    const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
    return withChange(params, { [field]: next.sort() });
  }
  return withChange(params, { [field]: !params[field] });
}

function isSelected(params: ListingParams, field: Field, value: string): boolean {
  if (field === 'attributeValueIds' || field === 'brandIds') return params[field].includes(value);
  return params[field];
}

function fieldFor(facet: FacetDto, value: string): Field | null {
  switch (facet.kind) {
    case 'ATTRIBUTE':
      return 'attributeValueIds';
    case 'BRAND':
      return 'brandIds';
    case 'AVAILABILITY':
      // A shopper never asks for out-of-stock only.
      return value === 'IN_STOCK' ? 'inStockOnly' : null;
    case 'FLAG':
      return FLAG_FIELDS.has(value as Field) ? (value as Field) : null;
    default:
      return null;
  }
}

function priceBars(facet: FacetDto): PriceBar[] {
  const min = facet.minPaise ?? 0;
  const max = facet.maxPaise ?? 0;
  const span = max - min;
  const buckets = facet.buckets ?? [];
  const tallest = Math.max(0, ...buckets.map((bucket) => bucket.count));
  if (span <= 0 || tallest === 0) return [];
  const percent = (value: number) => Math.round((value / span) * 10_000) / 100;
  // Only non-empty buckets are sent: place each by its paise range, never by its index.
  return buckets.map((bucket) => ({
    left: percent(Math.max(0, bucket.fromPaise - min)),
    width: percent(Math.max(0, Math.min(bucket.toPaise, max) - Math.max(bucket.fromPaise, min))),
    height: Math.round((bucket.count / tallest) * 100),
    count: bucket.count,
  }));
}

/**
 * `expanded` names the one group whose values past the first eight are rendered (the "Show all N"
 * link sets it); every other long group renders eight plus its selected values (D28).
 */
export function facetGroups(
  facets: readonly FacetDto[],
  params: ListingParams,
  basePath: string,
  expanded: string | null = null,
): FacetGroup[] {
  const groups: FacetGroup[] = [];
  for (const facet of facets) {
    if (facet.kind === 'RATING') continue;
    if (facet.kind === 'PRICE') {
      const bars = priceBars(facet);
      if (bars.length === 0 && params.priceMin === null && params.priceMax === null) continue;
      groups.push({
        key: facet.key,
        label: facet.label,
        control: 'price',
        options: [],
        open: false,
        hiddenCount: 0,
        price: {
          minPaise: facet.minPaise ?? 0,
          maxPaise: facet.maxPaise ?? 0,
          selectedMin: params.priceMin,
          selectedMax: params.priceMax,
          bars,
        },
      });
      continue;
    }
    const unfold = expanded === facet.key;
    const options = facet.values.flatMap((value, index): FacetOption[] => {
      const name = fieldFor(facet, value.value);
      if (!name) return [];
      const selected = isSelected(params, name, value.value) || value.selected;
      return [
        {
          value: value.value,
          label: value.label,
          count: value.count,
          disabled: !selected && (value.disabled || value.count === 0),
          selected,
          colorHex: value.colorHex && HEX.test(value.colorHex) ? value.colorHex : null,
          swatchImage: value.swatchImage,
          name,
          formValue: name === 'attributeValueIds' || name === 'brandIds' ? value.value : 'true',
          href: `${basePath}${serializeListingParams(toggled(params, name, value.value))}`,
          folded: !unfold && index >= FOLD_AFTER && !selected,
        },
      ];
    });
    // One brand is no choice; an empty group says nothing.
    if (options.length === 0 || (facet.kind === 'BRAND' && options.length < 2)) continue;
    const swatch =
      facet.kind === 'ATTRIBUTE' &&
      (/^SWATCH/i.test(facet.inputType ?? '') ||
        options.some((option) => option.colorHex || option.swatchImage));
    groups.push({
      key: facet.key,
      label: facet.label,
      control:
        facet.kind === 'AVAILABILITY' || facet.kind === 'FLAG'
          ? 'toggle'
          : swatch
            ? 'swatch'
            : 'checkbox',
      options,
      open: unfold,
      hiddenCount: options.filter((option) => option.folded).length,
      price: null,
    });
  }
  return groups.map((group, index) => ({
    ...group,
    open:
      group.open ||
      index < OPEN_GROUPS ||
      group.options.some((option) => option.selected) ||
      (group.price !== null &&
        (group.price.selectedMin !== null || group.price.selectedMax !== null)),
  }));
}

/** Applied filters as removable chips, labelled from the facets (the API labels ids "Options"). */
export interface AppliedChip {
  label: string;
  href: string;
}

export function appliedChips(
  groups: readonly FacetGroup[],
  params: ListingParams,
  basePath: string,
  formatPrice: (paise: number) => string,
): AppliedChip[] {
  const chips: AppliedChip[] = [];
  for (const group of groups) {
    for (const option of group.options) {
      if (option.selected) chips.push({ label: option.label, href: option.href });
    }
  }
  if (params.priceMin !== null || params.priceMax !== null) {
    const from = params.priceMin !== null ? formatPrice(params.priceMin) : null;
    const to = params.priceMax !== null ? formatPrice(params.priceMax) : null;
    chips.push({
      label: from && to ? `${from} – ${to}` : from ? `From ${from}` : `Up to ${to}`,
      href: `${basePath}${serializeListingParams(withChange(params, { priceMin: null, priceMax: null }))}`,
    });
  }
  return chips;
}
