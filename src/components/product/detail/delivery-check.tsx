'use client';

import { Suspense } from 'react';

import { gatedLazy, whenTouched } from '@/lib/lazy-hydrate';
import { rememberedPincode } from '@/lib/preferences';

/**
 * The live delivery check downloads on the first focus or touch of a delivery form, at once for a
 * remembered pincode, or a few seconds after load; until then the server's form stays on screen.
 */
const DeliveryLive = gatedLazy(
  () => import('./delivery-live'),
  () => whenTouched('form[data-delivery]', Boolean(rememberedPincode())),
);

export function DeliveryCheck({ slug, madeToOrder }: { slug: string; madeToOrder: boolean }) {
  return (
    <Suspense fallback={null}>
      <DeliveryLive formId={`pdp-delivery-${slug}`} madeToOrder={madeToOrder} />
    </Suspense>
  );
}
