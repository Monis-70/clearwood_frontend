import type { Metadata } from 'next';

import { CatalogHeader, PlainDescription } from '@/components/catalog/catalog-header';
import { ListingView } from '@/components/catalog/listing';
import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { NotFoundPage } from '@/components/shell/not-found-content';
import {
  expandedGroup,
  isIndexable,
  listingQuery,
  pageWindow,
  parseListingParams,
  serializeListingParams,
} from '@/lib/catalog/listing-params';
import { getCollection } from '@/lib/data/catalog';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { pageOpenGraph } from '@/lib/open-graph';
import { UNAVAILABLE_METADATA } from '@/lib/seo';
import { collectionPath } from '@/lib/urls';

/** Blocks on its runtime data rather than streaming, so it works without JavaScript (D28). */
export const instant = false;

async function load(slug: string, search: Record<string, string | string[] | undefined>) {
  const { params } = parseListingParams(search);
  const settings = await getSettings();
  const window = pageWindow(params.page, settings.catalogPageSize);
  const data = await orUnavailable(
    getCollection(slug, listingQuery(params, {}, window)),
    'collection',
  );
  return { params, settings, window, data, expanded: expandedGroup(search) } as const;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<'/[device]/collections/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const { params: listing, data, settings } = await load(slug, await searchParams);
  if (data === UNAVAILABLE) return UNAVAILABLE_METADATA;
  if (!data) return {};
  const description = data.collection.description ?? null;
  return {
    title: data.collection.name,
    ...(description ? { description } : {}),
    alternates: { canonical: collectionPath(data.collection.slug) },
    openGraph: pageOpenGraph({
      title: data.collection.name,
      description,
      path: collectionPath(data.collection.slug),
      siteName: settings.name,
    }),
    ...(isIndexable(listing) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** B8: a collection's band, its plain-text description and its full listing with facets. */
export default async function CollectionPage({
  params,
  searchParams,
}: PageProps<'/[device]/collections/[slug]'>) {
  const { slug } = await params;
  const {
    params: listingParams,
    settings,
    window,
    data,
    expanded,
  } = await load(slug, await searchParams);
  if (data === UNAVAILABLE) {
    return (
      <PageUnavailable
        what="this collection"
        retry={`${collectionPath(slug)}${serializeListingParams(listingParams)}`}
      />
    );
  }
  // The proxy already 404s unknown collections (D27); this covers one removed a moment ago.
  if (!data) return <NotFoundPage />;
  const { collection, listing } = data;
  const basePath = collectionPath(collection.slug);

  return (
    <>
      <CatalogHeader
        crumbs={[
          { name: 'Home', path: '/' },
          { name: 'Collections', path: '/collections' },
          { name: collection.name, path: basePath },
        ]}
        eyebrow="Collection"
        title={collection.name}
        count={listing.list.totalCount}
        shortDescription={null}
        banner={collection.banner}
        mobileBanner={collection.mobileBanner}
      />
      <Container width="wide" className="pb-(--cw-section-y)">
        <ListingView
          basePath={basePath}
          params={listingParams}
          list={listing.list}
          pageSize={settings.catalogPageSize}
          cumulative={window.cumulative}
          showSavings={settings.showSavingsBadge}
          monogram={settings.name?.charAt(0) ?? null}
          priorityFirst={!collection.banner}
          expanded={expanded}
          emptyState={
            <p className="rounded-md bg-cream p-8 text-body text-ink-soft">
              This collection is being refreshed. Please check back soon.
            </p>
          }
        />
      </Container>
      <PlainDescription title={collection.name} text={collection.description} />
    </>
  );
}
