import type { OptionAvailabilityDto } from '@shared/types/storefront';

/**
 * Variant selection, resolved locally from `options.combinations` (Prompt 06 lead decision 4).
 * Combinations can be sparse (Grey only in Linen, Navy only in Velvet), so values cascade in
 * attribute order: a value is possible when some sellable combination contains it together with
 * the choices already made for the attributes BEFORE it. Choosing a value keeps the later choices
 * that are still possible and otherwise takes the first possible value, in stock first, so a
 * shopper never lands on a combination that does not exist.
 */
type Combination = OptionAvailabilityDto['combinations'][number];

/** The part of `OptionAvailabilityDto` the browser needs (the server trims the rest). */
export interface OptionValue {
  valueId: string;
  label: string;
  description?: string | null;
  colorHex?: string | null;
  priceDeltaPaise?: number | null;
}

export interface OptionAttribute {
  attributeId: string;
  name: string;
  values: OptionValue[];
}

export interface ProductOptions {
  attributes: OptionAttribute[];
  combinations: Combination[];
  defaultVariantId?: string | null;
  resolvedVariantId?: string | null;
}

/** attributeId → valueId */
export type Selection = Readonly<Record<string, string>>;

function fits(combination: Combination, selection: Selection, attributeIds: string[]): boolean {
  return attributeIds.every((id) => {
    const chosen = selection[id];
    return chosen === undefined || combination.valueIds.includes(chosen);
  });
}

const idsBefore = (options: ProductOptions, index: number) =>
  options.attributes.slice(0, index).map((attribute) => attribute.attributeId);

/** The values that select a sellable variant, by attribute. */
export function selectionOf(options: ProductOptions, variantId: string | null): Selection {
  const combination = options.combinations.find((item) => item.variantId === variantId);
  const selection: Record<string, string> = {};
  if (!combination) return selection;
  for (const attribute of options.attributes) {
    const value = attribute.values.find((item) => combination.valueIds.includes(item.valueId));
    if (value) selection[attribute.attributeId] = value.valueId;
  }
  return selection;
}

/** The sellable variant a complete selection names, or null. */
export function variantOf(options: ProductOptions, selection: Selection): Combination | null {
  const ids = options.attributes.map((attribute) => attribute.attributeId);
  if (ids.some((id) => selection[id] === undefined)) return null;
  return options.combinations.find((item) => fits(item, selection, ids)) ?? null;
}

/** Whether a value of the attribute at `index` is possible after the earlier choices. */
export function isPossible(
  options: ProductOptions,
  selection: Selection,
  index: number,
  valueId: string,
): boolean {
  const before = idsBefore(options, index);
  return options.combinations.some(
    (item) => item.valueIds.includes(valueId) && fits(item, selection, before),
  );
}

/** Choose a value; later attributes follow so the result is always a real combination. */
export function choose(
  options: ProductOptions,
  selection: Selection,
  attributeId: string,
  valueId: string,
): { selection: Selection; variantId: string | null } {
  const index = options.attributes.findIndex((attribute) => attribute.attributeId === attributeId);
  const next: Record<string, string> = {};
  options.attributes.forEach((attribute, position) => {
    const id = attribute.attributeId;
    const current = selection[id];
    if (position < index) {
      if (current !== undefined) next[id] = current;
      return;
    }
    if (position === index) {
      next[id] = valueId;
      return;
    }
    if (current !== undefined && isPossible(options, next, position, current)) {
      next[id] = current;
      return;
    }
    const before = idsBefore(options, position);
    const possible = attribute.values.filter((value) =>
      isPossible(options, next, position, value.valueId),
    );
    const inStock = possible.find((value) =>
      options.combinations.some(
        (item) =>
          item.isInStock && item.valueIds.includes(value.valueId) && fits(item, next, before),
      ),
    );
    const pick = inStock ?? possible[0];
    if (pick) next[id] = pick.valueId;
  });
  return { selection: next, variantId: variantOf(options, next)?.variantId ?? null };
}

/** Why a value cannot be chosen ("Not available in Grey"), in plain words. */
export function unavailableReason(
  options: ProductOptions,
  selection: Selection,
  index: number,
): string {
  const chosen = options.attributes
    .slice(0, index)
    .map(
      (attribute) =>
        attribute.values.find((value) => value.valueId === selection[attribute.attributeId])?.label,
    )
    .filter((label): label is string => Boolean(label));
  return chosen.length > 0 ? `Not available in ${chosen.join(', ')}` : 'Not available';
}

/** `?variant=` only names a sellable variant of THIS product; anything else is ignored. */
export function variantParam(options: ProductOptions, raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || value === '') return null;
  return options.combinations.some((item) => item.variantId === value) ? value : null;
}

/** The variant a page shows: the URL's, else the API's resolved or default one. */
export function initialVariant(
  options: ProductOptions,
  fromUrl: string | null,
  fallback: string | null,
): string | null {
  return (
    fromUrl ??
    options.resolvedVariantId ??
    options.defaultVariantId ??
    options.combinations[0]?.variantId ??
    fallback
  );
}
