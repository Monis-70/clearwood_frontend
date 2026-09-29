import 'server-only';

import type { CategoryNode } from '@shared/types/catalog';
import type { ProductCardDto } from '@shared/types/storefront';

import { catalogRoutes } from '@/lib/api/endpoints';
import { serverGet } from '@/lib/api/server';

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
