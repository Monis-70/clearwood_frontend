import type { Metadata } from 'next';
import Link from 'next/link';

import type { WishlistDto } from '@shared/types/cart';
import type { ProductCardDto } from '@shared/types/storefront';

import { PageNotice } from '@/components/account/page-notice';
import { SigningInPage } from '@/components/account/states';
import type { Notice } from '@/components/cart/cart-view';
import { CopyLink, WishlistActions } from '@/components/cart/wishlist-actions';
import { Container } from '@/components/layout/container';
import { ProductGridLayout } from '@/components/layout/grid';
import { SignInFirst } from '@/components/layout/page-message';
import { ProductCard } from '@/components/product/product-card';
import { ProductRail } from '@/components/product/product-rail';
import { buttonClasses } from '@/components/ui/button';
import { loginPath } from '@/lib/account/next';
import { resultOf } from '@/lib/account/page';
import { resolveCustomer } from '@/lib/account/session';
import { DONE_WORDS, isDoneCode, problemWords } from '@/lib/cart/words';
import { readWishlists } from '@/lib/data/cart';
import { getNewArrivals } from '@/lib/data/catalog';
import { getSettings } from '@/lib/data/settings';
import { formatPaise, plural } from '@/lib/format/number';
import { absoluteUrl, sharedWishlistPath, WISHLIST_PATH } from '@/lib/urls';

/** Per request with the shopper's own session (lead decision 1, D50). */
export const instant = false;

export const metadata: Metadata = {
  title: 'Your wishlist',
  alternates: { canonical: '/wishlist' },
  robots: { index: false, follow: false },
};

const ACTION = (action: string) => `/_cw/wishlist/${action}`;
const quiet =
  'min-h-11 text-small font-medium text-ink underline underline-offset-4 hover:text-ink-soft';

function noticeOf(search: Record<string, string | string[] | undefined>): Notice | null {
  if (isDoneCode(search.done)) return { tone: 'done', text: DONE_WORDS[search.done] };
  const problem = problemWords(search.problem);
  return problem ? { tone: 'problem', text: problem } : null;
}

function ShareBlock({ list }: { list: WishlistDto }) {
  if (!list.shareToken) {
    return (
      <form method="post" action={ACTION('share')} className="mt-3">
        <input type="hidden" name="wishlistId" value={list.id} />
        <button type="submit" className={buttonClasses({ variant: 'secondary', size: 'compact' })}>
          Share this list
        </button>
      </form>
    );
  }
  const href = absoluteUrl(sharedWishlistPath(list.shareToken));
  return (
    <div className="mt-3 rounded-sm bg-cream px-5 py-4" data-wishlist-share="">
      <p className="text-small text-ink">Anyone with this link can see this list (read-only):</p>
      <p className="mt-1 text-small font-medium break-all text-ink" data-share-link="">
        <a href={href} className="underline underline-offset-4">
          {href}
        </a>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6">
        <CopyLink href={href} />
        <form method="post" action={ACTION('unshare')}>
          <input type="hidden" name="wishlistId" value={list.id} />
          <button type="submit" className={`${quiet} text-danger`}>
            Stop sharing
          </button>
        </form>
      </div>
    </div>
  );
}

function List({
  list,
  showSavings,
  monogram,
  titled,
}: {
  list: WishlistDto;
  showSavings: boolean;
  monogram: string | null;
  titled: boolean;
}) {
  const titleId = `list-${list.id}-title`;
  return (
    <section id={`list-${list.id}`} aria-labelledby={titleId} className="mt-8">
      <h2 id={titleId} className={titled ? 'font-display text-h3 text-ink' : 'sr-only'}>
        {list.name}
      </h2>
      <p className="mt-1 text-body text-ink-soft">
        {plural(list.itemCount, { one: 'piece', other: 'pieces' })}
      </p>
      <ShareBlock list={list} />
      {/* Each piece is the card's six subgrid rows plus a price-drop row and an actions row, so
          a row of pieces lines up the way the product grid does. */}
      <ProductGridLayout className="mt-6">
        {list.items.map((item) => (
          <li
            key={item.id}
            className="row-span-8 grid min-w-0 grid-rows-subgrid gap-y-0"
            data-wishlist-item={item.id}
          >
            {item.product ? (
              <ProductCard card={item.product} showSavings={showSavings} monogram={monogram} />
            ) : (
              <div className="row-span-6">
                <p className="flex aspect-square items-center justify-center rounded-md bg-oat p-6 text-center text-small text-ink-soft">
                  A piece you saved is no longer available.
                </p>
              </div>
            )}
            <div>
              {item.hasPriceDrop && item.priceDropPaise > 0 ? (
                <p className="mt-2 text-small font-medium text-success">
                  {formatPaise(item.priceDropPaise)} less than when you saved it
                </p>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5">
              {item.product ? (
                <form method="post" action={ACTION('to-cart')}>
                  <input type="hidden" name="wishlistId" value={list.id} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <button
                    type="submit"
                    className={quiet}
                    aria-label={`Move to cart: ${item.product.name}`}
                  >
                    Move to cart
                  </button>
                </form>
              ) : null}
              <form method="post" action={ACTION('remove')}>
                <input type="hidden" name="wishlistId" value={list.id} />
                <input type="hidden" name="itemId" value={item.id} />
                <button type="submit" className={`${quiet} text-danger`}>
                  Remove<span className="sr-only"> {item.product?.name ?? 'this piece'}</span>
                </button>
              </form>
            </div>
          </li>
        ))}
      </ProductGridLayout>
    </section>
  );
}

/**
 * Prompt 09 B5: `/wishlist`, per request with the shopper's session (guests included: the API
 * keeps guest wishlists on `cw_cart`, fact 16). No session: the empty state without a call (a
 * read would mint a guest cookie and create a list). Share, stop sharing, move to cart and
 * remove are forms (PRG without JavaScript, in place with it).
 */
export default async function WishlistPage({ searchParams }: PageProps<'/[device]/wishlist'>) {
  const [search, shopper, read, settings] = await Promise.all([
    searchParams,
    resolveCustomer(),
    readWishlists(),
    getSettings(),
  ]);
  // Prompt 10 (D54): a signed-in shopper is never shown as a guest.
  if (shopper.kind === 'refresh') return <SigningInPage next={WISHLIST_PATH} />;
  if (shopper.kind === 'blocked') {
    return <SignInFirst href={loginPath(WISHLIST_PATH, shopper.problem)} />;
  }
  const welcome = resultOf(search);
  const monogram = settings.name?.charAt(0) ?? null;

  if (read.status === 'failed') {
    return (
      <Container width="wide" className="py-(--cw-section-y)">
        <h1 className="font-display text-h1 text-ink">Your wishlist</h1>
        <p role="alert" className="mt-4 max-w-(--cw-prose) text-body-lg text-ink-soft">
          We couldn’t load your wishlist just now. Please try again in a moment.
        </p>
        <Link
          href="/wishlist"
          prefetch={false}
          className={buttonClasses({ variant: 'secondary', className: 'mt-6' })}
        >
          Try again
        </Link>
      </Container>
    );
  }

  const lists = read.data;
  const count = lists.reduce((total, list) => total + list.itemCount, 0);
  const arrivals: ProductCardDto[] = count === 0 ? await getNewArrivals(8).catch(() => []) : [];

  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <h1 className="font-display text-h1 text-ink">Your wishlist</h1>
      {welcome.signedIn ? (
        <div className="mt-3">
          <PageNotice text={welcome.text} tone="done" signedIn />
        </div>
      ) : null}
      <WishlistActions count={count} notice={noticeOf(search)}>
        {count === 0 ? (
          <div className="mt-4" data-wishlist-empty="">
            <p className="text-body-lg text-ink-soft">
              Nothing saved yet. Tap the heart on any piece to keep it here.
            </p>
            <Link
              href="/products"
              prefetch={false}
              className={buttonClasses({ variant: 'primary', className: 'mt-6' })}
            >
              Shop all furniture
            </Link>
            {arrivals.length > 0 ? (
              <section aria-labelledby="wishlist-new-title" className="mt-(--cw-section-y)">
                <h2
                  id="wishlist-new-title"
                  className="mb-(--cw-heading-gap) font-display text-h2 text-ink"
                >
                  New arrivals
                </h2>
                <ProductRail
                  label="New arrivals"
                  cards={arrivals}
                  showSavings={settings.showSavingsBadge}
                  monogram={monogram}
                />
              </section>
            ) : null}
          </div>
        ) : (
          lists
            .filter((list) => list.itemCount > 0 || list.isDefault)
            .map((list) => (
              <List
                key={list.id}
                list={list}
                showSavings={settings.showSavingsBadge}
                monogram={monogram}
                titled={lists.length > 1}
              />
            ))
        )}
      </WishlistActions>
    </Container>
  );
}
