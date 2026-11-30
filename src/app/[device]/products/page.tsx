import type { Metadata } from 'next';

import { CatalogHeader } from '@/components/catalog/catalog-header';
import { ListingView } from '@/components/catalog/listing';
import { Container } from '@/components/layout/container';
import {
  expandedGroup,
  isIndexable,
  listingQuery,
  pageWindow,
  parseListingParams,
} from '@/lib/catalog/listing-params';
import { getListing } from '@/lib/data/catalog';
import { getSettings } from '@/lib/data/settings';

const TITLE = 'All products';

/** Blocks on searchParams rather than streaming, so it works without JavaScript (D28). */
export const instant = false;

export async function generateMetadata({
  searchParams,
}: PageProps<'/[device]/products'>): Promise<Metadata> {
  const { params } = parseListingParams(await searchParams);
  return {
    title: TITLE,
    alternates: { canonical: '/products' },
    ...(isIndexable(params) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** B8: the whole catalog as one listing (no category); the h1 is UI copy. */
export default async function ProductsPage({ searchParams }: PageProps<'/[device]/products'>) {
  const search = await searchParams;
  const { params } = parseListingParams(search);
  const settings = await getSettings();
  const window = pageWindow(params.page, settings.catalogPageSize);
  const listing = await getListing(listingQuery(params, {}, window));

  return (
    <>
      <CatalogHeader
        crumbs={[
          { name: 'Home', path: '/' },
          { name: TITLE, path: '/products' },
        ]}
        eyebrow={null}
        title={TITLE}
        count={listing.list.totalCount}
        shortDescription={null}
        banner={null}
        mobileBanner={null}
      />
      <Container width="wide" className="pb-(--cw-section-y)">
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
      </Container>
    </>
  );
}
