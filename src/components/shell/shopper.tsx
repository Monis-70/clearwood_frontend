'use client';

import type { useRouter } from 'next/navigation';
import { createRoot, type Root } from 'react-dom/client';

import type { CartDto, WishlistDto } from '@shared/types/cart';

import { announce } from '@/lib/announce';
import { browserRequest } from '@/lib/api/browser';
import { cartRoutes, wishlistRoutes } from '@/lib/api/endpoints';
import { plural } from '@/lib/format/number';
import { rememberViewed } from '@/lib/recently-viewed';
import {
  CART_HINT,
  COUNT_EVENT,
  HINTS_EVENT,
  WISHLIST_HINT,
  hasHint,
  setCount,
} from '@/lib/shopper-hints';
import { CART_PATH } from '@/lib/urls';

type Router = ReturnType<typeof useRouter>;

const loadMiniCart = () => import('@/components/cart/mini-cart');
const loadRail = () => import('@/components/cart/recently-viewed-rail');
const BUMP_MS = 250;

/**
 * Prompt 09 B3/B4/B7 (lead decision 5, D52): the shopper's wiring, downloaded with the header's
 * after hydration, so no page's initial JavaScript grows. With JavaScript:
 * - badges: the cart count from `GET /cart/summary` and the wishlist count from `GET /wishlists`,
 *   each only when this browser has the hint (a fresh visitor makes no call); the links' names
 *   say the count;
 * - the header's cart link opens the mini cart (`GET /cart` on open); a modified click, the cart
 *   page itself and no JavaScript keep the link;
 * - hearts (`button[data-heart]`) anywhere on the page: their state from the default wishlist,
 *   save and unsave, announced; new hearts (a client navigation, "Show more") follow;
 * - recently viewed: a product page's slug is remembered; its rail is drawn near the viewport.
 */
export function attachShopper(header: HTMLElement, router: Router): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const cleanups: Array<() => void> = [];
  const linkOf = (kind: 'cart' | 'wishlist') =>
    header.querySelector<HTMLAnchorElement>(`a[data-counter="${kind}"]`);
  const labels = new Map<HTMLAnchorElement, string>();

  /* ------------------------------------------------------------------ badges */

  const show = (kind: 'cart' | 'wishlist', count: number) => {
    const link = linkOf(kind);
    if (!link) return;
    if (!labels.has(link)) labels.set(link, link.getAttribute('aria-label') ?? '');
    const base = labels.get(link) ?? '';
    const badge = link.querySelector<HTMLElement>('[data-count]');
    if (badge) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count <= 0;
    }
    link.setAttribute(
      'aria-label',
      count > 0 ? `${base}, ${plural(count, { one: 'item', other: 'items' })}` : base,
    );
  };
  const onCount = (kind: 'cart' | 'wishlist') => (event: Event) =>
    show(kind, Number((event as CustomEvent<number>).detail) || 0);
  window.addEventListener(COUNT_EVENT[CART_HINT], onCount('cart'), { signal });
  window.addEventListener(COUNT_EVENT[WISHLIST_HINT], onCount('wishlist'), { signal });

  const readCartCount = () =>
    browserRequest<{ quantityTotal: number }>(cartRoutes.summary, { signal }).then(
      ({ data }) => setCount(CART_HINT, data.quantityTotal),
      () => undefined,
    );
  if (hasHint(CART_HINT)) void readCartCount();

  /* ------------------------------------------------------------------ hearts */

  let list: WishlistDto | null = null;
  let loading: Promise<WishlistDto | null> | null = null;

  const paint = (root: ParentNode = document) => {
    const saved = new Set(list?.items.map((item) => item.productId) ?? []);
    for (const button of root.querySelectorAll<HTMLButtonElement>('button[data-heart]')) {
      button.setAttribute('aria-pressed', String(saved.has(button.dataset.heart ?? '')));
    }
  };

  /** The default wishlist: read when this browser has one, or created by a first save. */
  const loadList = (create: boolean): Promise<WishlistDto | null> => {
    if (list) return Promise.resolve(list);
    if (!create && !hasHint(WISHLIST_HINT)) return Promise.resolve(null);
    loading ??= browserRequest<WishlistDto[]>(wishlistRoutes.list, { signal })
      .then(({ data }) => {
        list = data.find((candidate) => candidate.isDefault) ?? data[0] ?? null;
        setCount(
          WISHLIST_HINT,
          data.reduce((count, candidate) => count + candidate.itemCount, 0),
        );
        paint();
        return list;
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  };
  if (hasHint(WISHLIST_HINT)) void loadList(false).catch(() => undefined);

  // Prompt 10 (D55): after sign-in the customer's own cart and lists are counted afresh.
  window.addEventListener(
    HINTS_EVENT,
    () => {
      list = null;
      if (hasHint(CART_HINT)) void readCartCount();
      if (hasHint(WISHLIST_HINT)) void loadList(false).catch(() => undefined);
    },
    { signal },
  );

  const busy = new Set<string>();
  const hearts = (productId: string) =>
    document.querySelectorAll<HTMLButtonElement>(`button[data-heart="${CSS.escape(productId)}"]`);

  const toggle = async (button: HTMLButtonElement) => {
    const productId = button.dataset.heart ?? '';
    if (!productId || busy.has(productId)) return;
    // The piece's own name (the button's label is a sentence around it, which copy may change).
    const name = button.dataset.heartName ?? '';
    const saving = button.getAttribute('aria-pressed') !== 'true';
    busy.add(productId);
    hearts(productId).forEach((heart) => heart.setAttribute('aria-busy', 'true'));
    try {
      const current = await loadList(true);
      if (!current) throw new Error('No wishlist');
      let next = current;
      if (saving) {
        // On a product page the heart saves the chosen variant (`?variant=`), else the default.
        const variantId = button.classList.contains('cw-heart-pdp')
          ? new URLSearchParams(window.location.search).get('variant')
          : null;
        next = (
          await browserRequest<WishlistDto>(wishlistRoutes.addItem, {
            params: { id: current.id },
            body: { productId, ...(variantId ? { variantId } : {}) },
          })
        ).data;
      } else {
        for (const item of current.items.filter((entry) => entry.productId === productId)) {
          next = (
            await browserRequest<WishlistDto>(wishlistRoutes.removeItem, {
              params: { id: current.id, itemId: item.id },
            })
          ).data;
        }
      }
      list = next;
      paint();
      setCount(WISHLIST_HINT, next.itemCount);
      for (const heart of hearts(productId)) {
        heart.setAttribute('data-bump', '');
        window.setTimeout(() => heart.removeAttribute('data-bump'), BUMP_MS);
      }
      announce(saving ? `Saved ${name} to your wishlist` : `Removed ${name} from your wishlist`);
    } catch {
      announce(
        saving
          ? `We couldn’t save ${name}. Please try again.`
          : `We couldn’t remove ${name}. Please try again.`,
      );
    } finally {
      busy.delete(productId);
      hearts(productId).forEach((heart) => heart.removeAttribute('aria-busy'));
    }
  };

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest('button[data-heart]');
      if (!(button instanceof HTMLButtonElement)) return;
      event.preventDefault();
      void toggle(button);
    },
    { signal },
  );

  /* ------------------------------------------------------------------ recently viewed */

  // The product page only names its piece (`[data-recently-viewed]`); the rail is drawn in a node
  // of this wiring's own at the end of <main>, which React hydrated with the header before this
  // ran. The page's own markup may still be hydrating (it streams), so it is never touched.
  // Routes left by a client navigation stay in the document, hidden by React's <Activity> with
  // an inline `display: none` (kept for back and forward): only the shown page's marker counts.
  const isShown = (node: Element) => {
    for (let at: Element | null = node; at && at.id !== 'main'; at = at.parentElement) {
      if (at instanceof HTMLElement && at.style.display === 'none') return false;
    }
    return true;
  };
  let viewed: Element | null = null;
  let rail: { host: HTMLElement; stop: () => void } | null = null;
  const dropRail = () => {
    rail?.stop();
    rail?.host.remove();
    rail = null;
  };
  const recordViewed = () => {
    const marker =
      Array.from(document.querySelectorAll<HTMLElement>('[data-recently-viewed]')).find(isShown) ??
      null;
    if (marker === viewed) return;
    viewed = marker;
    dropRail();
    const main = document.getElementById('main');
    if (!marker || !main) return;
    const slug = marker.dataset.recentlyViewed ?? '';
    const others = rememberViewed(slug).filter((known) => known !== slug);
    if (others.length === 0) return;
    // Empty, it is a zero-height box the observer can see: nothing is reserved, nothing moves.
    const host = document.createElement('section');
    main.append(host);
    let stopped = false;
    let unmount: (() => void) | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        void loadRail()
          .then(({ mountRail }) => (stopped ? null : mountRail(host, others)))
          .then((drawn) => {
            unmount = drawn ?? null;
            if (stopped) unmount?.();
          });
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(host);
    rail = {
      host,
      stop: () => {
        stopped = true;
        observer.disconnect();
        unmount?.();
      },
    };
  };
  recordViewed();
  cleanups.push(dropRail);

  // Pages arrive without a reload (client navigation, "Show more"): new hearts take the list's
  // state, and a new product page is remembered. Back and forward can show a kept route again
  // without adding a node: <main>'s inline styles are watched for that.
  const mutations = new MutationObserver((records) => {
    if (list) {
      for (const record of records) {
        for (const node of record.addedNodes) if (node instanceof Element) paint(node);
      }
    }
    recordViewed();
  });
  mutations.observe(document.body, { childList: true, subtree: true });
  const main = document.getElementById('main');
  if (main) {
    mutations.observe(main, { attributes: true, attributeFilter: ['style'], subtree: true });
  }
  cleanups.push(() => mutations.disconnect());

  /* ------------------------------------------------------------------ the header's mini cart */

  const cartLink = linkOf('cart');
  let host: HTMLElement | null = null;
  let root: Root | null = null;
  let latest: CartDto | null = null;
  let opened = 0;
  let shown = false;

  const render = async (open: boolean) => {
    const { default: MiniCart } = await loadMiniCart();
    if (signal.aborted || !latest) return;
    if (!root) {
      host = document.createElement('div');
      host.setAttribute('data-mini-cart-root', '');
      document.body.append(host);
      root = createRoot(host);
    }
    // A fresh opening starts a fresh drawer; a change while it is open keeps it (and the focus).
    if (open && !shown) opened += 1;
    shown = open;
    root.render(
      <MiniCart
        key={opened}
        cart={latest}
        open={open}
        onOpenChange={(next) => void render(next)}
        onCart={(cart) => {
          latest = cart;
          void render(true);
        }}
        navigate={(href) => router.push(href)}
      />,
    );
  };

  if (cartLink) {
    const preload = () => void loadMiniCart();
    for (const type of ['pointerenter', 'focus', 'touchstart'] as const) {
      cartLink.addEventListener(type, preload, { once: true, passive: true, signal });
    }
    cartLink.addEventListener(
      'click',
      (event) => {
        const modified =
          event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (modified || window.location.pathname === CART_PATH) return;
        event.preventDefault();
        void loadMiniCart()
          .then(({ loadCart }) => loadCart())
          .then(
            (cart) => {
              latest = cart;
              return render(true);
            },
            // The cart page shows its own calm state when the API cannot answer.
            () => router.push(CART_PATH),
          );
      },
      { signal },
    );
  }

  return () => {
    controller.abort();
    cleanups.forEach((cleanup) => cleanup());
    root?.unmount();
    host?.remove();
    for (const [link, label] of labels) link.setAttribute('aria-label', label);
  };
}
