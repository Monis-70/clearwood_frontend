import 'server-only';

import type { GalleryItemDto } from '@shared/types/media';
import type { PriceBreakdown } from '@shared/types/pricing';
import type { ProductDetailDto } from '@shared/types/storefront';

import { catalogRoutes, contentRoutes } from '@/lib/api/endpoints';
import { serverGetOrNull, type DeviceClass } from '@/lib/api/server';
import { sanitizeCmsHtml } from '@/lib/security/sanitize';

/**
 * The product page's server reads (Prompt 06 A2). All cached per endpoint policy and expired by
 * the `catalog` (or `cms`) umbrella tag the backend sends on every admin write. The detail embeds
 * `options` and `related` (identical to `/options` and `/related`), so a render reads four
 * endpoints, not six.
 */
export function getProduct(slug: string): Promise<ProductDetailDto | null> {
  return serverGetOrNull<ProductDetailDto>(catalogRoutes.product, { params: { slug } });
}

/** The gallery for a device class and variant; null when the API fails (the page still renders). */
export async function getGallery(
  slug: string,
  device: DeviceClass,
  variantId: string | null,
): Promise<GalleryItemDto[] | null> {
  try {
    const gallery = await serverGetOrNull<{ items: GalleryItemDto[] }>(catalogRoutes.gallery, {
      params: { slug },
      query: {
        device: device === 'mobile' ? 'MOBILE' : 'DESKTOP',
        variantId: variantId ?? undefined,
      },
    });
    return gallery?.items ?? [];
  } catch {
    return null;
  }
}

/** The pricing engine's breakdown for one unit of a variant; null when it cannot be priced now. */
export async function getProductPrice(
  slug: string,
  variantId: string | null,
): Promise<PriceBreakdown | null> {
  try {
    return await serverGetOrNull<PriceBreakdown>(catalogRoutes.price, {
      params: { slug },
      query: { variantId: variantId ?? undefined, qty: 1 },
    });
  } catch {
    return null;
  }
}

export interface ProductFaq {
  id: string;
  question: string;
  /** Sanitised again on the server (RULES §8), ready for `dangerouslySetInnerHTML`. */
  answerHtml: string;
}

/**
 * The product's own FAQs. `/content/faqs?productSlug=` alone also returns every untargeted FAQ on
 * the site, so `visibility=PRODUCT` narrows it (fields verified on the API; CMS types are not
 * vendored). A failure hides the section.
 */
export async function getProductFaqs(slug: string): Promise<ProductFaq[]> {
  try {
    const faqs = await serverGetOrNull<Array<{ id: string; question: string; answer: string }>>(
      contentRoutes.faqs,
      { query: { productSlug: slug, visibility: 'PRODUCT' } },
    );
    return (faqs ?? [])
      .map((faq) => ({
        id: faq.id,
        question: faq.question,
        answerHtml: sanitizeCmsHtml(faq.answer, { allowIframes: false }),
      }))
      .filter((faq) => faq.question && faq.answerHtml);
  } catch {
    return [];
  }
}
