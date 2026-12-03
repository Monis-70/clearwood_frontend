import { SUGGESTION_TYPES, type SuggestionType } from '@shared/enums';
import type { SuggestionDto } from '@shared/types/storefront';

import {
  categoryPath,
  collectionPath,
  helpArticlePath,
  pagePath,
  productPath,
  searchPath,
} from '@/lib/urls';

/**
 * Prompt 08 A3: the header's suggestions, pure (no zod: this runs in the lazy search island). Each
 * type opens its own page; a suggestion without a usable target is dropped; groups keep the order
 * in which the API first uses each type (popular queries come first from the API).
 */

export interface SuggestionItem {
  type: SuggestionType;
  label: string;
  href: string;
  highlight: SuggestionDto['highlight'];
  /** PRODUCT only: the primary image's THUMB rendition (160 px, BC-21); null means text only. */
  imageUrl: string | null;
}

export interface SuggestionGroup {
  type: SuggestionType;
  label: string;
  items: SuggestionItem[];
}

export const GROUP_LABELS: Record<SuggestionType, string> = {
  QUERY: 'Popular searches',
  PRODUCT: 'Products',
  CATEGORY: 'Categories',
  COLLECTION: 'Collections',
  BRAND: 'Brands',
  PAGE: 'Pages',
  HELP_ARTICLE: 'Help',
};

const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * A product's thumbnail, exactly as the API sent it (RULES §3.2: never built here). Since BC-21
 * (backend `2c9ff81`) it is the primary image's THUMB rendition; only http(s) URLs are kept.
 */
function thumbnail(type: unknown, value: unknown): string | null {
  if (type !== 'PRODUCT' || !text(value)) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The API's item, checked at the boundary (D13): anything malformed is dropped. */
function readSuggestion(value: unknown): SuggestionDto | null {
  if (typeof value !== 'object' || value === null) return null;
  const item = value as Record<string, unknown>;
  const type = item.type;
  if (!(SUGGESTION_TYPES as readonly unknown[]).includes(type) || !text(item.label)) return null;
  const highlight = item.highlight as { start?: unknown; length?: unknown } | null | undefined;
  return {
    type: type as SuggestionType,
    label: item.label.trim(),
    slug: text(item.slug) ? item.slug.trim() : null,
    entityId: text(item.entityId) ? item.entityId.trim() : null,
    imageUrl: thumbnail(type, item.imageUrl),
    highlight:
      highlight &&
      Number.isInteger(highlight.start) &&
      Number.isInteger(highlight.length) &&
      (highlight.length as number) > 0
        ? { start: highlight.start as number, length: highlight.length as number }
        : null,
  };
}

/** Where a suggestion leads; null when it has no usable target. */
export function suggestionHref(suggestion: SuggestionDto): string | null {
  const { slug, entityId } = suggestion;
  switch (suggestion.type) {
    case 'QUERY':
      return searchPath(suggestion.label);
    case 'PRODUCT':
      return slug ? productPath(slug) : null;
    case 'CATEGORY':
      return slug ? categoryPath(slug) : null;
    case 'COLLECTION':
      return slug ? collectionPath(slug) : null;
    case 'BRAND':
      // No brand pages: the whole catalog filtered by the brand (the listing's own filter).
      return entityId && ID.test(entityId) ? `/products?brandIds=${entityId}` : null;
    case 'PAGE':
      return slug ? pagePath(slug) : null;
    case 'HELP_ARTICLE':
      return slug ? helpArticlePath(slug) : null;
    default:
      return null;
  }
}

/** The API's answer as groups, in the order the API first uses each type; one href once. */
export function groupSuggestions(data: unknown): SuggestionGroup[] {
  const groups: SuggestionGroup[] = [];
  const seen = new Set<string>();
  for (const value of Array.isArray(data) ? data : []) {
    const suggestion = readSuggestion(value);
    const href = suggestion ? suggestionHref(suggestion) : null;
    if (!suggestion || !href || seen.has(href)) continue;
    seen.add(href);
    let group = groups.find((known) => known.type === suggestion.type);
    if (!group) {
      group = { type: suggestion.type, label: GROUP_LABELS[suggestion.type], items: [] };
      groups.push(group);
    }
    group.items.push({
      type: suggestion.type,
      label: suggestion.label,
      href,
      highlight: suggestion.highlight,
      imageUrl: suggestion.imageUrl,
    });
  }
  return groups;
}

/** The label split around the API's highlight (clamped to the label); one part when none. */
export function highlightParts(
  label: string,
  highlight: SuggestionDto['highlight'],
): Array<{ text: string; mark: boolean }> {
  if (!highlight) return [{ text: label, mark: false }];
  const start = Math.min(Math.max(highlight.start, 0), label.length);
  const end = Math.min(start + Math.max(highlight.length, 0), label.length);
  if (end <= start) return [{ text: label, mark: false }];
  return [
    { text: label.slice(0, start), mark: false },
    { text: label.slice(start, end), mark: true },
    { text: label.slice(end), mark: false },
  ].filter((part) => part.text !== '');
}
