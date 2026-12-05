import type { ReactNode } from 'react';

import { INDIAN_STATES } from '@shared/constants';

import { Select, TextField } from '@/components/ui/field';

import { PincodeLookup } from './pincode-lookup';

/** What an address field is prefilled with (a saved address, or a checkout session's). */
export interface AddressDefaults {
  fullName?: string | null;
  phone?: string | null;
  pincode?: string | null;
  line1?: string | null;
  line2?: string | null;
  landmark?: string | null;
  city?: string | null;
  stateCode?: string | null;
}

type Flag = (field: string) => object;

/**
 * The core of an address (`addressCreateSchema`'s required fields and the optional lines), shared
 * by the address book (Prompt 10) and checkout (Prompt 11). `prefix` names a second address in the
 * same form (`billing-line1`); `required` is off where the fields may be hidden (a closed section
 * must not block the form, the server checks it instead).
 */
export function AddressFields({
  prefix = '',
  defaults,
  flag,
  required = true,
  phoneHint = 'A 10-digit Indian mobile number, for the delivery team.',
  phoneOptional = false,
  afterPincode = null,
}: {
  prefix?: string;
  defaults?: AddressDefaults | null;
  flag: Flag;
  required?: boolean;
  phoneHint?: string;
  phoneOptional?: boolean;
  /** Shown right under the pincode (checkout's "we don't deliver here" help). */
  afterPincode?: ReactNode;
}) {
  const name = (field: string) => `${prefix}${field}`;
  const at = (field: string) => flag(name(field));
  const value = (field: keyof AddressDefaults) => defaults?.[field] ?? undefined;
  return (
    <>
      <TextField
        label="Full name"
        name={name('fullName')}
        autoComplete={prefix ? 'billing name' : 'name'}
        required={required}
        minLength={2}
        maxLength={120}
        defaultValue={value('fullName')}
        {...at('fullName')}
      />
      <TextField
        label="Mobile number"
        optionalLabel={phoneOptional ? '(optional)' : undefined}
        name={name('phone')}
        type="tel"
        inputMode="tel"
        autoComplete={prefix ? 'billing tel' : 'tel'}
        required={required && !phoneOptional}
        maxLength={16}
        hint={phoneHint}
        defaultValue={value('phone')}
        {...at('phone')}
      />
      <PincodeLookup>
        <TextField
          label="Pincode"
          name={name('pincode')}
          required={required}
          defaultValue={value('pincode')}
          inputMode="numeric"
          autoComplete={prefix ? 'billing postal-code' : 'postal-code'}
          pattern="[1-9][0-9]{5}"
          maxLength={6}
          title="Six digits that don’t start with 0"
          {...at('pincode')}
        />
      </PincodeLookup>
      {afterPincode}
      <TextField
        label="House, flat, building and street"
        name={name('line1')}
        autoComplete={prefix ? 'billing address-line1' : 'address-line1'}
        required={required}
        minLength={3}
        maxLength={200}
        defaultValue={value('line1')}
        {...at('line1')}
      />
      <TextField
        label="Area or locality"
        optionalLabel="(optional)"
        name={name('line2')}
        autoComplete={prefix ? 'billing address-line2' : 'address-line2'}
        maxLength={200}
        defaultValue={value('line2')}
        {...at('line2')}
      />
      <TextField
        label="Landmark"
        optionalLabel="(optional)"
        name={name('landmark')}
        maxLength={120}
        defaultValue={value('landmark')}
        {...at('landmark')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="City"
          name={name('city')}
          autoComplete={prefix ? 'billing address-level2' : 'address-level2'}
          required={required}
          minLength={2}
          maxLength={80}
          defaultValue={value('city')}
          {...at('city')}
        />
        <Select
          label="State"
          name={name('stateCode')}
          autoComplete={prefix ? 'billing address-level1' : 'address-level1'}
          required={required}
          defaultValue={value('stateCode') ?? ''}
          {...at('stateCode')}
        >
          <option value="" disabled>
            Choose a state
          </option>
          {INDIAN_STATES.map((state) => (
            <option key={state.code} value={state.code}>
              {state.name}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
