'use client';

import { Suspense, type ReactNode } from 'react';

import { gatedLazy, whenTouched } from '@/lib/lazy-hydrate';
import { rememberedPincode } from '@/lib/preferences';

/**
 * The live delivery check downloads on the first focus or touch of a delivery form, at once for a
 * remembered pincode, or a few seconds after load. Its fallback is the same form rendered on the
 * server (`DeliveryForm`), so a render that streams before the live code is ready (a freshly
 * started server's first one, or a client navigation) still shows the form (fix-up 0.1).
 */
const DeliveryLive = gatedLazy(
  () => import('./delivery-live'),
  () => whenTouched('form[data-delivery]', Boolean(rememberedPincode())),
);

export function DeliveryCheck({
  formId,
  madeToOrder,
  fallback,
  typical = null,
}: {
  formId: string;
  madeToOrder: boolean;
  fallback: ReactNode;
  typical?: string | null;
}) {
  return (
    <Suspense fallback={fallback}>
      <DeliveryLive formId={formId} madeToOrder={madeToOrder} typical={typical} />
    </Suspense>
  );
}
