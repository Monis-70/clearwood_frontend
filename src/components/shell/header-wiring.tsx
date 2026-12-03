'use client';

import type { useRouter } from 'next/navigation';

import { attachSearch } from './search-trigger';
import { attachShopper } from './shopper';

type Router = ReturnType<typeof useRouter>;

/**
 * Everything the header wires up after hydration, in one lazy chunk (D47, Prompt 09 B3): none of
 * it is in a page's initial JavaScript. The search link (Prompt 08) on every header; the cart and
 * wishlist badges, the header's mini cart, the hearts and recently viewed (Prompt 09) once per
 * page, from the page's own header (`primary`).
 */
export function attachHeader(header: HTMLElement, router: Router, primary: boolean): () => void {
  const detachSearch = attachSearch(header, router);
  const detachShopper = primary ? attachShopper(header, router) : () => undefined;
  return () => {
    detachSearch();
    detachShopper();
  };
}
