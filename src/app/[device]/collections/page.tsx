import type { Metadata } from 'next';

import { CatalogHeader } from '@/components/catalog/catalog-header';
import { CategoryTile } from '@/components/catalog/category-tile';
import { Container } from '@/components/layout/container';
import { LoadProblem } from '@/components/layout/page-message';
import { getCollections } from '@/lib/data/catalog';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { pageOpenGraph } from '@/lib/open-graph';
import { collectionPath } from '@/lib/urls';

const TITLE = 'Collections';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: TITLE,
    alternates: { canonical: '/collections' },
    openGraph: pageOpenGraph({
      title: TITLE,
      description: settings.description,
      path: '/collections',
      siteName: settings.name,
    }),
  };
}

/** B8: every live collection as a 4:5 tile (its image, else typographic) with its count. */
export default async function CollectionsPage() {
  // A failed read says so (D88); an empty answer is the calm empty state.
  const collections = await orUnavailable(getCollections(), 'collections');
  return (
    <>
      <CatalogHeader
        crumbs={[
          { name: 'Home', path: '/' },
          { name: TITLE, path: '/collections' },
        ]}
        eyebrow={null}
        title={TITLE}
        count={null}
        shortDescription={null}
        banner={null}
        mobileBanner={null}
      />
      <Container width="wide" className="pb-(--cw-section-y)">
        {collections === UNAVAILABLE ? (
          <LoadProblem what="the collections" retry="/collections" />
        ) : collections.length > 0 ? (
          <ul className="grid grid-cols-2 gap-(--cw-grid-gap) md:grid-cols-3 lg:grid-cols-4">
            {collections.map((collection) => (
              <li key={collection.id}>
                <CategoryTile
                  slot="gridTile"
                  category={{
                    slug: collection.slug,
                    name: collection.name,
                    iconMedia: collection.image,
                    shortDescription: collection.description,
                    count: collection.productCount,
                    href: collectionPath(collection.slug),
                  }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md bg-cream p-8 text-body text-ink-soft">
            New collections are on their way. Please check back soon.
          </p>
        )}
      </Container>
    </>
  );
}
