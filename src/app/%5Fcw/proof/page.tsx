import type { Metadata } from 'next';

import type { CategoryDetail } from '@shared/types/catalog';
import type { ProductGalleryDto } from '@shared/types/media';
import type { ProductDetailDto } from '@shared/types/storefront';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { ProductCard } from '@/components/product/product-card';
import { footerColumns } from '@/components/shell/footer';
import { catalogRoutes } from '@/lib/api/endpoints';
import { serverGetOrNull } from '@/lib/api/server';
import { getNewArrivals, getRootCategories } from '@/lib/data/catalog';
import { getBanners, getStores, getAnnouncement } from '@/lib/data/content';
import { getMenu } from '@/lib/data/navigation';
import { getSettings } from '@/lib/data/settings';
import { formatINR } from '@/lib/format';
import { resolveImage } from '@/lib/media/resolve';
import { toNavEntries } from '@/lib/navigation';

import { CurrentSrc } from './current-src';

export const metadata: Metadata = { title: 'Proof', robots: { index: false, follow: false } };

const PROOF_PRODUCTS = 3;

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-3 border-b border-line py-1.5 text-small">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="break-all text-ink">{value ?? '—'}</dd>
    </div>
  );
}

/**
 * B15 `/_cw/proof` (development / preview only): raw API values beside what the storefront
 * renders from them, so an admin change can be traced end to end (B16).
 */
export default async function ProofPage() {
  const [settings, cards, announcement, main, footerPrimary, heroBanners, stores, roots] =
    await Promise.all([
      getSettings(),
      getNewArrivals(PROOF_PRODUCTS),
      getAnnouncement('desktop'),
      getMenu('MAIN'),
      getMenu('FOOTER_PRIMARY'),
      getBanners('HOME_HERO', 'desktop'),
      getStores(),
      getRootCategories(),
    ]);
  const details = await Promise.all(
    cards.map(async (card) => ({
      detail: await serverGetOrNull<ProductDetailDto>(catalogRoutes.product, {
        params: { slug: card.slug },
      }),
      gallery: await serverGetOrNull<ProductGalleryDto>(catalogRoutes.gallery, {
        params: { slug: card.slug },
      }),
    })),
  );
  const firstRoot = roots[0];
  const category = firstRoot
    ? await serverGetOrNull<CategoryDetail>(catalogRoutes.category, {
        params: { slug: firstRoot.slug },
      })
    : null;
  const hero = heroBanners.find((banner) => banner.media !== null) ?? null;
  const heroImage = hero
    ? resolveImage(hero.media, { frame: 'natural', slot: 'proof-hero', alt: hero.altText ?? '' })
    : null;
  const bannerImage = category
    ? resolveImage(category.bannerMedia, { frame: 'natural', slot: 'proof-category-banner' })
    : null;
  const store = stores.find((entry) => entry.images.length > 0) ?? null;
  const storeImage = store
    ? resolveImage(store.images[0], { frame: 'natural', slot: 'proof-store' })
    : null;
  const swatch = cards.flatMap((card) => card.swatches).find((entry) => entry.swatchImage) ?? null;
  const columns = footerColumns(footerPrimary?.name ?? null, toNavEntries(footerPrimary?.items));

  return (
    <main className="mx-auto max-w-(--cw-container-wide) px-6 py-10">
      <h1 className="font-display text-h1 text-ink">Admin → storefront proof</h1>
      <p className="mt-2 text-small text-ink-soft">
        Raw API values on the left, the rendered result on the right. Development and preview only.
      </p>

      <h2 className="mt-10 font-display text-h2">Products (first {PROOF_PRODUCTS} new arrivals)</h2>
      <div className="mt-4 flex flex-col gap-10">
        {cards.map((card, index) => {
          const detail = details[index]?.detail ?? null;
          const gallery = details[index]?.gallery ?? null;
          return (
            <section
              key={card.id}
              className="grid gap-6 md:grid-cols-[1fr_20rem]"
              aria-label={card.name}
            >
              <dl>
                <Row label="name" value={card.name} />
                <Row label="subtitle" value={card.subtitle} />
                <Row
                  label="pricePaise"
                  value={`${card.pricePaise} (${formatINR(card.pricePaise)})`}
                />
                <Row label="compareAtPricePaise" value={card.compareAtPricePaise} />
                <Row
                  label="primary image"
                  value={
                    card.image?.sources.find((source) => source.label === 'SQUARE')?.url ??
                    card.image?.url
                  }
                />
                <Row
                  label="hover image"
                  value={
                    card.hoverImage?.sources.find((source) => source.label === 'SQUARE')?.url ??
                    null
                  }
                />
                <Row
                  label="gallery order"
                  value={gallery?.items.map((item) => `${item.position}:${item.role}`).join(', ')}
                />
                <Row label="primary category" value={card.primaryCategoryName} />
                <Row
                  label="collections"
                  value={detail?.collections.map((collection) => collection.name).join(', ') || '—'}
                />
                <Row label="featured" value={String(card.isFeatured)} />
              </dl>
              <CurrentSrc>
                <ProductCard
                  card={card}
                  showSavings={settings.showSavingsBadge}
                  monogram={settings.name?.charAt(0) ?? null}
                />
              </CurrentSrc>
            </section>
          );
        })}
      </div>

      <h2 className="mt-12 font-display text-h2">Content and navigation</h2>
      <dl className="mt-4">
        <Row label="announcement" value={announcement?.message ?? null} />
        <Row
          label="MAIN top items"
          value={toNavEntries(main?.items)
            .map((item) => item.label)
            .join(' · ')}
        />
        <Row
          label="footer columns"
          value={columns
            .map(
              (column) => `${column.title}: ${column.links.map((link) => link.label).join(', ')}`,
            )
            .join(' | ')}
        />
        <Row label="site.contact_phone" value={settings.phone} />
        <Row label="site.usp_lines" value={settings.uspLines.join(' · ')} />
      </dl>

      <h2 className="mt-12 font-display text-h2">Images outside the catalog</h2>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <figure>
          <figcaption className="mb-2 text-small text-ink-soft">
            CMS hero banner (HOME_HERO): {hero?.media?.url ?? 'none'}
          </figcaption>
          {heroImage ? (
            <CurrentSrc>
              <ResponsiveImage image={heroImage} slot="hero" />
            </CurrentSrc>
          ) : null}
        </figure>
        <figure>
          <figcaption className="mb-2 text-small text-ink-soft">
            Category banner ({firstRoot?.name ?? 'no category'}):{' '}
            {category?.bannerMedia?.url ?? 'not set'}
          </figcaption>
          {bannerImage ? (
            <CurrentSrc>
              <ResponsiveImage image={bannerImage} slot="hero" />
            </CurrentSrc>
          ) : null}
        </figure>
        <figure>
          <figcaption className="mb-2 text-small text-ink-soft">
            Store image: {store ? store.name : 'no store has an image'}
          </figcaption>
          {storeImage ? <ResponsiveImage image={storeImage} slot="storePhoto" /> : null}
        </figure>
        <figure>
          <figcaption className="mb-2 text-small text-ink-soft">
            Swatch image: {swatch ? swatch.label : 'no swatch has an image'}
          </figcaption>
          {swatch?.swatchImage ? (
            <p className="text-small break-all">{swatch.swatchImage.url}</p>
          ) : null}
        </figure>
      </div>
    </main>
  );
}
