'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';

const PINCODE = /^[1-9][0-9]{5}$/;

/**
 * Prompt 10 B3 (lead decision 9): the address form's pincode lookup around the server-rendered
 * pincode field (so no field markup or class merging ships to the browser, D20). With JavaScript a
 * complete pincode is looked up (`GET /addresses/pincode/{pincode}`) and fills the city and the
 * state when the shopper has not typed their own; what was found is said politely. Without it the
 * shopper types the city and picks the state, and the API checks the whole address.
 */
export function PincodeLookup({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState('');
  const asked = useRef<string | null>(null);

  const lookUp = async (input: HTMLInputElement) => {
    const pincode = input.value.trim();
    if (!PINCODE.test(pincode) || asked.current === pincode) return;
    asked.current = pincode;
    try {
      const { lookupPincode } = await import('@/lib/account/pincode');
      const data = await lookupPincode(pincode);
      if (asked.current !== pincode) return;
      const form = input.form;
      // `billing-pincode` fills `billing-city` and `billing-stateCode` (Prompt 11 checkout).
      const prefix = input.name.slice(0, -'pincode'.length);
      const city = form?.elements.namedItem(`${prefix}city`);
      const state = form?.elements.namedItem(`${prefix}stateCode`);
      if (data.city && city instanceof HTMLInputElement && (!city.value || city.dataset.filled)) {
        city.value = data.city;
        city.dataset.filled = '1';
      }
      if (data.stateCode && state instanceof HTMLSelectElement) {
        const option = [...state.options].find((candidate) => candidate.value === data.stateCode);
        if (option && (!state.value || state.dataset.filled)) {
          state.value = data.stateCode;
          state.dataset.filled = '1';
        }
      }
      const place = [data.city, data.state].filter(Boolean).join(', ');
      setSaid(
        place
          ? `${place}${data.isServiceable ? '' : '. We don’t deliver to this pincode yet.'}`
          : 'We couldn’t find this pincode. Please fill in the city and state.',
      );
    } catch {
      setSaid('');
    }
  };

  const onInput = (event: FormEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name.endsWith('pincode')) void lookUp(target);
  };

  return (
    <div onInput={onInput}>
      {children}
      <p role="status" className="mt-1.5 min-h-5 text-small text-ink-soft" data-pincode-place="">
        {said}
      </p>
    </div>
  );
}
