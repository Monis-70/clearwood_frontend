import type { FormEventHandler, ReactNode, Ref } from 'react';

import { Button } from '@/components/ui/button';

/**
 * BC-38: the shop's typical estimate in the result area until a pincode gives the exact one; a
 * made-to-order piece says when it counts from, as the exact line does.
 */
export function typicalDelivery(words: string | null | undefined, madeToOrder: boolean) {
  if (!words) return null;
  return (
    <p className="text-ink-soft" data-delivery-typical="">
      {madeToOrder ? `${words} once it is ready` : words}
    </p>
  );
}

/**
 * §5.9.8 delivery check, the markup only: server-safe, so the product page renders it on the
 * server as the live check's Suspense fallback (fix-up 0.1) and `delivery-live.tsx` renders the
 * very same form with its handlers. Before the live code arrives a submit does nothing (`dialog`
 * method: no page load with `?pincode`).
 */
export function DeliveryForm({
  formId,
  fieldRef,
  onSubmit,
  invalid = false,
  checking = false,
  result = null,
}: {
  formId: string;
  fieldRef?: Ref<HTMLInputElement>;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  invalid?: boolean;
  checking?: boolean;
  result?: ReactNode;
}) {
  return (
    <form
      id={formId}
      data-delivery=""
      method="dialog"
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-2"
      aria-label="Check delivery"
    >
      <label htmlFor={`${formId}-pin`} className="text-small text-ink">
        Check delivery to your pincode
      </label>
      <div className="flex gap-2">
        <input
          id={`${formId}-pin`}
          name="pincode"
          ref={fieldRef}
          defaultValue=""
          inputMode="numeric"
          autoComplete="postal-code"
          enterKeyHint="go"
          maxLength={6}
          placeholder="e.g. 560034"
          aria-invalid={invalid || undefined}
          aria-describedby={`${formId}-result`}
          className="h-13 w-40 rounded-sm border border-input bg-porcelain px-3.5 text-[16px] text-ink tabular aria-invalid:border-2 aria-invalid:border-danger"
        />
        <Button type="submit" variant="secondary" loading={checking}>
          Check
        </Button>
      </div>
      <div id={`${formId}-result`} className="text-small">
        {result}
      </div>
    </form>
  );
}
