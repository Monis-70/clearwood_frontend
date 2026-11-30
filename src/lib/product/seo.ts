import type { CategoryNode } from '@shared/types/catalog';
import type { PriceBreakdown } from '@shared/types/pricing';
import type { ProductDetailDto } from '@shared/types/storefront';

import type { Crumb } from '@/components/seo/structured-data';
import { absoluteJsonLd, absoluteUrl, categoryPath, productPath } from '@/lib/urls';

/** schema.org availability per `stockStatus` (lead decision 12). */
const AVAILABILITY: Readonly<Record<string, string>> = {
  IN_STOCK: 'https://schema.org/InStock',
  LOW_STOCK: 'https://schema.org/InStock',
  OUT_OF_STOCK: 'https://schema.org/OutOfStock',
  MADE_TO_ORDER: 'https://schema.org/MadeToOrder',
  PREORDER: 'https://schema.org/PreOrder',
};

/** Integer paise → "32999.00" for schema.org, without floating point. */
export function paiseToDecimal(paise: number): string {
  const whole = Math.abs(Math.trunc(paise));
  return `${paise < 0 ? '-' : ''}${Math.floor(whole / 100)}.${String(whole % 100).padStart(2, '0')}`;
}

/**
 * The backend's Product JSON-LD made absolute, with OUR Offer: the price from `/price` and the
 * availability of the variant on screen. Without a price there is no Offer (never a made-up one).
 */
export function productJsonLd(
  detail: ProductDetailDto,
  breakdown: PriceBreakdown | null,
  stockStatus: string,
): Record<string, unknown> {
  const fromApi = detail.jsonLd.find((entry) => entry['@type'] === 'Product');
  const base: Record<string, unknown> = fromApi
    ? { ...fromApi }
    : { '@context': 'https://schema.org', '@type': 'Product', name: detail.name, sku: detail.sku };
  delete base.offers;
  const url = absoluteUrl(productPath(detail.slug));
  const line = breakdown?.lines[0];
  const availability = AVAILABILITY[stockStatus];
  return absoluteJsonLd({
    ...base,
    url,
    ...(line
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: paiseToDecimal(line.unitPricePaise),
            ...(availability ? { availability } : {}),
            url,
            itemCondition: 'https://schema.org/NewCondition',
          },
        }
      : {}),
  });
}

function findCategory(nodes: readonly CategoryNode[], slug: string): CategoryNode | null {
  for (const node of nodes) {
    if (node.slug === slug) return node;
    const found = findCategory(node.children, slug);
    if (found) return found;
  }
  return null;
}

/**
 * Home → the primary category path → the product. Crumb names come from the category tree (the
 * API's root crumb can carry the raw slug), links are the flat `/{slug}` (nested paths 301).
 */
export function productTrail(detail: ProductDetailDto, tree: readonly CategoryNode[]): Crumb[] {
  return [
    { name: 'Home', path: '/' },
    ...detail.breadcrumbs.map((crumb) => ({
      name: findCategory(tree, crumb.slug)?.name ?? crumb.name,
      path: categoryPath(crumb.slug),
    })),
    { name: detail.name, path: productPath(detail.slug) },
  ];
}

/**
 * The enquiry form a customisation request can use: the nearest live category's `leadFormKey`
 * (primary category, its ancestors, then the others). The API has no product-level form, and a
 * form key must be offered by a live surface or the API rejects the enquiry.
 */
export function customisationFormKey(
  detail: ProductDetailDto,
  tree: readonly CategoryNode[],
): string | null {
  const slugs = [
    ...detail.categories.filter((category) => category.isPrimary).map((category) => category.slug),
    ...[...detail.breadcrumbs].reverse().map((crumb) => crumb.slug),
    ...detail.categories.map((category) => category.slug),
  ];
  for (const slug of slugs) {
    const key = findCategory(tree, slug)?.leadFormKey;
    if (key) return key;
  }
  return null;
}
