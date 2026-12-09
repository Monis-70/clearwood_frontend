import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';

import type { CategoryNode } from '@shared/types/catalog';

import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { HeartButton } from '@/components/cart/heart-button';
import { BuyBox, type SwatchImages } from '@/components/product/detail/buy-box';
import { DeliveryForm, typicalDelivery } from '@/components/product/detail/delivery-form';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { PdpGallery, type GalleryPictures } from '@/components/product/detail/pdp-gallery';
import { PdpProvider, type PdpData } from '@/components/product/detail/pdp-state';
import {
  AssuranceRow,
  ProductHeader,
  ProductInformation,
  ProductRails,
} from '@/components/product/detail/product-sections';
import { ViewBeacon } from '@/components/product/detail/view-beacon';
import { Breadcrumbs, JsonLd } from '@/components/seo/structured-data';
import { textLinkClasses } from '@/components/ui/button';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { fillPath } from '@/lib/api/endpoint';
import { catalogRoutes } from '@/lib/api/endpoints';
import { API_PREFIX } from '@/lib/api/prefix';
import { getCategoryTree } from '@/lib/data/catalog';
import { getCmsPage } from '@/lib/data/cms';
import { getGallery, getProduct, getProductFaqs, getProductPrice } from '@/lib/data/product';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { typicalEtaWords } from '@/lib/checkout/words';
import { dimensionSheets, galleryRatio, gallerySlides } from '@/lib/media/gallery';
import { resolveImage } from '@/lib/media/resolve';
import { availabilityOf, priceView } from '@/lib/product/display';
import { customisationFormKey, productJsonLd, productTrail } from '@/lib/product/seo';
import { initialVariant, variantParam } from '@/lib/product/variants';
import { pageOpenGraph } from '@/lib/open-graph';
import { UNAVAILABLE_METADATA } from '@/lib/seo';
import { absoluteUrl, CANCELLATION_PAGE_SLUG, pagePath, productPath } from '@/lib/urls';

/**
 * Prompt 06: the product page. 200 / 301 / 404 are decided in the proxy before rendering (D27);
 * the page blocks on its data instead of streaming, so it works without JavaScript (D28). The
 * server renders the default variant, or `?variant=` when it names one of this product's
 * sellable variants; the canonical never carries the query.
 */
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<'/[device]/products/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const [detail, settings] = await Promise.all([
    orUnavailable(getProduct(slug), 'product'),
    getSettings(),
  ]);
  if (detail === UNAVAILABLE) return UNAVAILABLE_METADATA;
  if (!detail) return {};
  const description = detail.seo.description || detail.shortDescription || null;
  const product = detail.jsonLd.find((entry) => entry['@type'] === 'Product');
  const pictured = [product?.image].flat()[0] as unknown;
  const image =
    typeof pictured === 'string'
      ? pictured
      : typeof (pictured as { url?: unknown } | undefined)?.url === 'string'
        ? (pictured as { url: string }).url
        : null;
  return {
    title: detail.seo.title ? { absolute: detail.seo.title } : detail.name,
    ...(description ? { description } : {}),
    alternates: { canonical: productPath(detail.slug) },
    openGraph: pageOpenGraph({
      title: detail.name,
      description,
      path: productPath(detail.slug),
      siteName: settings.name,
      image: image ? { url: image, alt: detail.name } : null,
    }),
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: PageProps<'/[device]/products/[slug]'>) {
  const [{ device, slug }, search] = await Promise.all([params, searchParams]);
  const detail = await orUnavailable(getProduct(slug), 'product');
  if (detail === UNAVAILABLE) {
    const retry =
      typeof search.variant === 'string'
        ? `${productPath(slug)}?variant=${encodeURIComponent(search.variant)}`
        : productPath(slug);
    return <PageUnavailable what="this piece" retry={retry} />;
  }
  if (!detail) return <NotFoundPage />;

  const deviceClass = device === 'mobile' ? 'mobile' : 'desktop';
  const fallback =
    detail.variants.find((variant) => variant.isDefault)?.id ?? detail.variants[0]?.id ?? null;
  const variantId = initialVariant(
    detail.options,
    variantParam(detail.options, search.variant),
    fallback,
  );
  const madeToOrder =
    detail.stockStatus === 'MADE_TO_ORDER' ||
    detail.variants.some((variant) => variant.stockStatus === 'MADE_TO_ORDER');
  const deliveryId = `pdp-delivery-${detail.slug}`;
  const [items, breakdown, faqs, settings, tree, terms] = await Promise.all([
    getGallery(detail.slug, deviceClass, variantId),
    getProductPrice(detail.slug, variantId),
    getProductFaqs(detail.slug),
    getSettings(),
    // The trail and the customise form's key only: without the tree they fall back (D88).
    getCategoryTree().catch((): CategoryNode[] => []),
    // Prompt 07: the made-to-order notice links the live cancellation page, when there is one.
    madeToOrder ? getCmsPage(CANCELLATION_PAGE_SLUG, deviceClass).catch(() => null) : null,
  ]);
  const madeNote =
    detail.manufacturingNote || terms ? (
      <>
        {detail.manufacturingNote ? (
          <p className="mt-1 text-small text-ink-soft">{detail.manufacturingNote}</p>
        ) : null}
        {terms ? (
          <p className="mt-2 text-small">
            <Link
              href={pagePath(terms.slug)}
              prefetch={false}
              data-prefetch=""
              className={textLinkClasses}
            >
              Cancellation terms<span aria-hidden="true"> →</span>
            </Link>
          </p>
        ) : null}
      </>
    ) : null;

  const active = detail.variants.filter((variant) => variant.isActive);
  // Each variant's availability line is worded here, so the buy box carries no wording code.
  const variants = Object.fromEntries(
    active.map((variant) => [
      variant.id,
      {
        availability: availabilityOf(
          variant.stockStatus,
          variant.leadTimeDays ?? detail.leadTimeDays,
        ),
      },
    ]),
  );
  const swatches: SwatchImages = {};
  for (const attribute of detail.options.attributes) {
    for (const value of attribute.values) {
      const image = resolveImage(value.swatchImage, { frame: 1, slot: 'pdp-swatch', crop: true });
      if (image) {
        swatches[value.valueId] = (
          <ResponsiveImage image={image} slot="swatch" alt="" className="size-full" />
        );
      }
    }
  }
  const initialSlides = gallerySlides(items ?? [], detail.name);
  // The first gallery is drawn here; the browser draws only a later variant's (pdp-gallery.tsx).
  const pictures: GalleryPictures = {};
  initialSlides.forEach((slide, index) => {
    if (slide.kind !== 'image') return;
    pictures[slide.key] = {
      main: (
        <ResponsiveImage
          image={slide.image}
          slot={index === 0 ? 'pdpHero' : 'pdpPair'}
          priority={index === 0}
          fit="contain"
          className="absolute inset-0 size-full"
        />
      ),
      thumb: <ResponsiveImage image={slide.image} slot="pdpThumb" alt="" className="size-full" />,
    };
  });
  const data: PdpData = {
    slug: detail.slug,
    name: detail.name,
    url: absoluteUrl(productPath(detail.slug)),
    device: deviceClass === 'mobile' ? 'MOBILE' : 'DESKTOP',
    // Only what the browser uses: no stock numbers, no internal codes.
    options: {
      attributes: detail.options.attributes.map((attribute) => ({
        attributeId: attribute.attributeId,
        name: attribute.name,
        values: attribute.values.map((value) => ({
          valueId: value.valueId,
          label: value.label,
          description: value.description,
          colorHex: value.colorHex,
          priceDeltaPaise: value.priceDeltaPaise,
        })),
      })),
      combinations: detail.options.combinations,
    },
    variants,
    product: { availability: availabilityOf(detail.stockStatus, detail.leadTimeDays) },
    showSavings: settings.showSavingsBadge && detail.showSavingsBadge,
    minQty: Math.max(1, detail.minOrderQty),
    maxQty: detail.maxOrderQty,
  };
  const stockStatus =
    active.find((variant) => variant.id === variantId)?.stockStatus || detail.stockStatus;
  const formKey = detail.allowCustomization ? customisationFormKey(detail, tree) : null;
  const monogram = settings.name?.charAt(0) ?? null;
  const typical = typicalEtaWords(settings.typicalEtaDays);

  return (
    <>
      <JsonLd data={productJsonLd(detail, breakdown, stockStatus)} />
      <Container width="wide" className="pt-4 pb-(--cw-section-y)">
        <Breadcrumbs trail={productTrail(detail, tree)} />
        <PdpProvider
          data={data}
          initialVariantId={variantId}
          initialPrice={priceView(breakdown, data.showSavings)}
          initialSlides={initialSlides}
        >
          <div className="mt-4 flex flex-col gap-8 lg:grid lg:grid-cols-[58fr_38fr] lg:gap-[4%]">
            <div
              data-gallery=""
              className="min-w-0"
              style={{ '--cw-gallery-ratio': galleryRatio(initialSlides) } as CSSProperties}
            >
              <PdpGallery monogram={monogram} pictures={pictures} />
            </div>
            <div className="cw-pdp-panel">
              <BuyBox
                header={<ProductHeader detail={detail} />}
                footer={<AssuranceRow detail={detail} />}
                priceNote={detail.priceNote}
                madeNote={madeNote}
                delivery={{
                  formId: deliveryId,
                  typical,
                  form: (
                    <DeliveryForm
                      formId={deliveryId}
                      result={typicalDelivery(
                        typical,
                        data.product.availability?.tone === 'made-to-order',
                      )}
                    />
                  ),
                }}
                swatches={swatches}
                customise={detail.allowCustomization}
                whatsapp={settings.whatsapp}
                phone={settings.phone}
                enquiry={formKey ? { formKey, title: `Customise ${detail.name}` } : null}
                wishlist={<HeartButton productId={detail.id} name={detail.name} variant="pdp" />}
              />
            </div>
          </div>
        </PdpProvider>
        <div className="mt-(--cw-section-y)">
          <ProductInformation
            detail={detail}
            faqs={faqs}
            sheets={dimensionSheets(items ?? [], detail.name)}
          />
        </div>
      </Container>
      <ProductRails detail={detail} showSavings={data.showSavings} monogram={monogram} />
      {/* Prompt 09 B7: names this piece for recently viewed (this browser only). The header's
          lazy wiring draws the rail in a node of its own at the end of <main>, after hydration;
          nothing is reserved here and nothing moves. */}
      <div data-recently-viewed={detail.slug} hidden />
      <ViewBeacon
        url={`${API_PREFIX}${fillPath(catalogRoutes.view.path, { slug: detail.slug })}`}
        variantId={variantId}
      />
    </>
  );
}
