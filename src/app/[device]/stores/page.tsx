import type { Metadata } from 'next';

import { StoreCard } from '@/components/cms/store-card';
import { Container } from '@/components/layout/container';
import { Breadcrumbs } from '@/components/seo/structured-data';
import { getStores } from '@/lib/data/content';
import { STORES_PATH } from '@/lib/urls';

const PATH = STORES_PATH ?? '/stores';

/**
 * Prompt 07: every active showroom from `GET /content/stores` (lead decision 6), flagship first,
 * each with its address, phone, email, hours and a directions link; no map is embedded.
 */
export const instant = false;

export const metadata: Metadata = {
  title: 'Our showrooms',
  alternates: { canonical: PATH },
};

export default async function StoresPage() {
  const stores = await getStores().catch(() => []);
  return (
    <Container width="wide" className="pt-6 pb-(--cw-section-y)">
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Our showrooms', path: PATH },
        ]}
      />
      <h1 className="mt-6 font-display text-h1 text-ink">Our showrooms</h1>
      {stores.length > 0 ? (
        <ul className="mt-8 grid gap-(--cw-grid-gap) md:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => (
            <li key={store.id}>
              <StoreCard store={store} headingLevel="h2" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 max-w-(--cw-prose) text-body-lg text-ink-soft">
          No showrooms are listed right now.
        </p>
      )}
    </Container>
  );
}
