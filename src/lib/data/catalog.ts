import 'server-only';

import type { CategoryNode } from '@shared/types/catalog';
import type {
  CategoryLandingDto,
  CollectionDto,
  ProductCardDto,
  ProductListDto,
} from '@shared/types/storefront';

import { catalogRoutes } from '@/lib/api/endpoints';
import type { QueryParams } from '@/lib/api/query';
import { serverGet, serverGetOrNull } from '@/lib/api/server';

/** The list envelope's meta (RULES §4). */
export interface ListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

/** A listing: the backend's answer for one canonical query (items, facets, sorts, counts). */
export interface Listing {
  list: ProductListDto;
  meta: ListMeta | null;
}

/**
 * A category landing without filters: header, breadcrumbs, children, SEO (cached once per
 * category, 60 s, tags `catalog` + `category:{slug}`). null when the category does not exist.
 */
export function getCategoryLanding(slug: string): Promise<CategoryLandingDto | null> {
  return serverGetOrNull<CategoryLandingDto>(catalogRoutes.landing, { params: { slug } });
}

/** One canonical listing query (cached 60 s per query, tags `catalog` + `listing`). */
export async function getListing(query: QueryParams): Promise<Listing> {
  const { data, meta } = await serverGet<ProductListDto, ListMeta | null>(catalogRoutes.products, {
    query,
  });
  return { list: data, meta };
}

/** Collections live now, in the admin's order (none when the API has no answer). */
export async function getCollections(): Promise<CollectionDto[]> {
  const data = await serverGetOrNull<CollectionDto[]>(catalogRoutes.collections);
  return Array.isArray(data) ? data : [];
}

/** A collection and its listing for one canonical query; null when it does not exist. */
export async function getCollection(
  slug: string,
  query: QueryParams,
): Promise<{ collection: CollectionDto; listing: Listing } | null> {
  const data = await serverGetOrNull<{ collection: CollectionDto; products: ProductListDto }>(
    catalogRoutes.collection,
    { params: { slug }, query },
  );
  return data
    ? { collection: data.collection, listing: { list: data.products, meta: null } }
    : null;
}

/** The category tree: cached 300 s, tagged `catalog` + `tree`. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  const { data } = await serverGet<CategoryNode[]>(catalogRoutes.tree);
  return Array.isArray(data) ? data : [];
}

/** Root categories shown in the menu, in the admin's order. */
export async function getRootCategories(): Promise<CategoryNode[]> {
  const tree = await getCategoryTree();
  return tree
    .filter((node) => node.isActive && node.showInMenu)
    .sort((a, b) => a.position - b.position);
}

/** Product rails (cached 60 s, tag `rails`); an empty rail is simply empty. */
export async function getNewArrivals(limit: number): Promise<ProductCardDto[]> {
  const { data } = await serverGet<ProductCardDto[]>(catalogRoutes.newArrivals, {
    query: { limit },
  });
  return Array.isArray(data) ? data : [];
}

export async function getBestSellers(limit: number): Promise<ProductCardDto[]> {
  const { data } = await serverGet<ProductCardDto[]>(catalogRoutes.bestSellers, {
    query: { limit },
  });
  return Array.isArray(data) ? data : [];
}
