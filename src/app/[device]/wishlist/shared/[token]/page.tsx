import type { Metadata } from 'next';
import { connection } from 'next/server';

import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { ProductGrid } from '@/components/product/product-card';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { readSharedWishlist } from '@/lib/data/cart';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { plural } from '@/lib/format/number';

/** Per request (a revoked link stops at once), public, never indexed (lead decision 7). */
export const instant = false;

export const metadata: Metadata = {
  title: 'A shared wishlist',
  robots: { index: false, follow: false },
};

/**
 * Prompt 09 B6: a wishlist its owner shared (`GET /wishlists/shared/{token}`): the list's name and
 * pieces, read-only, no owner and no ids (the API's narrower view, fact 17). An unknown or revoked
 * token is decided as the 404 in the proxy; this page repeats the check.
 */
export default async function SharedWishlistPage({
  params,
}: PageProps<'/[device]/wishlist/shared/[token]'>) {
  const { token } = await params;
  // Uncached and anonymous: nothing of it may be prerendered (a revoked link stops at once).
  await connection();
  const [list, settings] = await Promise.all([
    orUnavailable(readSharedWishlist(token), 'shared wishlist'),
    getSettings(),
  ]);
  if (list === UNAVAILABLE) {
    return (
      <PageUnavailable what="this list" retry={`/wishlist/shared/${encodeURIComponent(token)}`} />
    );
  }
  if (!list) return <NotFoundPage />;
  const cards = list.items.flatMap((item) => (item.product ? [item.product] : []));
  const monogram = settings.name?.charAt(0) ?? null;
  return (
    <Container width="wide" className="py-(--cw-section-y)" data-shared-wishlist="">
      <p className="eyebrow">Shared with you</p>
      <h1 className="mt-(--cw-eyebrow-gap) font-display text-h1 text-ink">{list.name}</h1>
      <p className="mt-2 text-body text-ink-soft">
        {plural(cards.length, { one: 'piece', other: 'pieces' })}
      </p>
      {cards.length > 0 ? (
        <div className="mt-8">
          <ProductGrid cards={cards} showSavings={settings.showSavingsBadge} monogram={monogram} />
        </div>
      ) : (
        <p className="mt-6 text-body-lg text-ink-soft">This list has nothing in it right now.</p>
      )}
    </Container>
  );
}
