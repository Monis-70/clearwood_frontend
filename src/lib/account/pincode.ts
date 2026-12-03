import type { PincodeLookupDto } from '@shared/types/cart';

import { browserRequest } from '@/lib/api/browser';
import { pricingRoutes } from '@/lib/api/endpoints';

/**
 * Prompt 10 B3: the address form's pincode lookup, downloaded on the first complete pincode (the
 * form itself ships without the API client).
 */
export async function lookupPincode(pincode: string): Promise<PincodeLookupDto> {
  const { data } = await browserRequest<PincodeLookupDto>(pricingRoutes.pincode, {
    params: { pincode },
  });
  return data;
}
