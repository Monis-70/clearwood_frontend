import type { ProductGalleryDto } from '@shared/types/media';
import type { PriceBreakdown, ServiceabilityResult } from '@shared/types/pricing';

import { browserRequest } from '@/lib/api/browser';
import { catalogRoutes, pricingRoutes } from '@/lib/api/endpoints';
import { gallerySlides, type Slide } from '@/lib/media/gallery';
import { priceView, type PriceView } from '@/lib/product/display';

/**
 * The product page's browser calls (a lazy chunk with the API client, so the page's initial
 * JavaScript stays small). Prices come only from the pricing engine (lead decision 3).
 */
export async function loadVariant(
  slug: string,
  variantId: string | null,
  device: 'MOBILE' | 'DESKTOP',
  name: string,
  showSavings: boolean,
): Promise<{ price: PriceView | null; slides: Slide[] | null }> {
  const variant = variantId ?? undefined;
  const [price, gallery] = await Promise.all([
    browserRequest<PriceBreakdown>(catalogRoutes.price, {
      params: { slug },
      query: { variantId: variant, qty: 1 },
    }),
    // A gallery failure keeps the photos on screen; only the price is essential.
    browserRequest<ProductGalleryDto>(catalogRoutes.gallery, {
      params: { slug },
      query: { variantId: variant, device },
    }).catch(() => null),
  ]);
  return {
    price: priceView(price.data, showSavings),
    slides: gallery ? gallerySlides(gallery.data.items, name) : null,
  };
}

export async function checkDelivery(pincode: string): Promise<ServiceabilityResult> {
  const result = await browserRequest<ServiceabilityResult>(pricingRoutes.serviceability, {
    params: { pincode },
  });
  return result.data;
}
