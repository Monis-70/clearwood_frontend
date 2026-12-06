import type { Metadata } from 'next';

import { CatalogHeader } from '@/components/catalog/catalog-header';
import { CategoryTile } from '@/components/catalog/category-tile';
import { Container } from '@/components/layout/container';
import { getCollections } from '@/lib/data/catalog';
import { collectionPath } from '@/lib/urls';

const TITLE = 'Collections';

export const metadata: Metadata = { title: TITLE, alternates: { canonical: '/collections' } };

/** B8: every live collection as a 4:5 tile (its image, else typographic) with its count. */
export default async function CollectionsPage() {
  // A failed read renders the calm empty state; it never fails the page or the build.
  const collections = await getCollections().catch(() => []);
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
        {collections.length > 0 ? (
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
