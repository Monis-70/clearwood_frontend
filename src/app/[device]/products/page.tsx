import type { Metadata } from 'next';

import { CatalogHeader } from '@/components/catalog/catalog-header';
import { ListingView } from '@/components/catalog/listing';
import { Container } from '@/components/layout/container';
import { LoadProblem } from '@/components/layout/page-message';
import {
  expandedGroup,
  isIndexable,
  listingQuery,
  pageWindow,
  parseListingParams,
  serializeListingParams,
} from '@/lib/catalog/listing-params';
import { getListing } from '@/lib/data/catalog';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { pageOpenGraph } from '@/lib/open-graph';

const TITLE = 'All products';

/** Blocks on searchParams rather than streaming, so it works without JavaScript (D28). */
export const instant = false;

export async function generateMetadata({
  searchParams,
}: PageProps<'/[device]/products'>): Promise<Metadata> {
  const [{ params }, settings] = await Promise.all([
    searchParams.then((search) => parseListingParams(search)),
    getSettings(),
  ]);
  return {
    title: TITLE,
    alternates: { canonical: '/products' },
    openGraph: pageOpenGraph({
      title: TITLE,
      description: settings.description,
      path: '/products',
      siteName: settings.name,
    }),
    ...(isIndexable(params) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** B8: the whole catalog as one listing (no category); the h1 is UI copy. */
export default async function ProductsPage({ searchParams }: PageProps<'/[device]/products'>) {
  const search = await searchParams;
  const { params } = parseListingParams(search);
  const settings = await getSettings();
  const window = pageWindow(params.page, settings.catalogPageSize);
  const listing = await orUnavailable(getListing(listingQuery(params, {}, window)), 'products');

  return (
    <>
      <CatalogHeader
        crumbs={[
          { name: 'Home', path: '/' },
          { name: TITLE, path: '/products' },
        ]}
        eyebrow={null}
        title={TITLE}
        count={listing === UNAVAILABLE ? null : listing.list.totalCount}
        shortDescription={null}
        banner={null}
        mobileBanner={null}
      />
      <Container width="wide" className="pb-(--cw-section-y)">
        {listing === UNAVAILABLE ? (
          <LoadProblem what="these products" retry={`/products${serializeListingParams(params)}`} />
        ) : (
          <ListingView
            basePath="/products"
            params={params}
            list={listing.list}
            pageSize={settings.catalogPageSize}
            cumulative={window.cumulative}
            showSavings={settings.showSavingsBadge}
            monogram={settings.name?.charAt(0) ?? null}
            priorityFirst
            expanded={expandedGroup(search)}
            emptyState={
              <p className="rounded-md bg-cream p-8 text-body text-ink-soft">
                New pieces are on their way. Please check back soon.
              </p>
            }
          />
        )}
      </Container>
    </>
  );
}
