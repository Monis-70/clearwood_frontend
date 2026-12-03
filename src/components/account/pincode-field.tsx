'use client';

import { useRef, useState, type InputHTMLAttributes } from 'react';

import { TextField } from '@/components/ui/field';

const PINCODE = /^[1-9][0-9]{5}$/;

/**
 * Prompt 10 B3 (lead decision 9): the address form's pincode. With JavaScript a complete pincode
 * is looked up (`GET /addresses/pincode/{pincode}`) and fills the city and the state when the
 * shopper has not typed their own; what was found is said politely. Without it the shopper types
 * the city and picks the state, and the API checks the whole address.
 */
export function PincodeField(props: InputHTMLAttributes<HTMLInputElement>) {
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
      const city = form?.elements.namedItem('city');
      const state = form?.elements.namedItem('stateCode');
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

  return (
    <div>
      <TextField
        {...props}
        label="Pincode"
        inputMode="numeric"
        autoComplete="postal-code"
        pattern="[1-9][0-9]{5}"
        maxLength={6}
        title="Six digits that don’t start with 0"
        onChange={(event) => void lookUp(event.currentTarget)}
      />
      <p role="status" className="mt-1.5 min-h-5 text-small text-ink-soft" data-pincode-place="">
        {said}
      </p>
    </div>
  );
}
