import { randomUUID } from 'node:crypto';

import type { AddressDto } from '@shared/types/cart';
import { INDIAN_STATES } from '@shared/constants';

import { buttonClasses } from '@/components/ui/button';
import { Checkbox, Radio, Select, TextArea, TextField } from '@/components/ui/field';
import { flagged, type PageResult } from '@/lib/account/page';

import { ActionForm } from './action-form';
import { PincodeLookup } from './pincode-lookup';

const TYPES = [
  { value: 'HOME', label: 'Home' },
  { value: 'OFFICE', label: 'Office' },
  { value: 'OTHER', label: 'Other' },
] as const;

/**
 * Prompt 10 B3: add or edit an address, every field the API's `addressCreateSchema` takes
 * (backend `schemas/cart.ts:154-185`). A new address carries one Idempotency-Key per rendered
 * form, so a double submit adds it once; an edit carries the version it was read at.
 */
export function AddressForm({
  address,
  result,
}: {
  address: AddressDto | null;
  result: PageResult;
}) {
  const form = 'address';
  const flag = (field: string) => flagged(result, form, field);
  return (
    <ActionForm
      action={address ? '/_cw/account/address-update' : '/_cw/account/address-create'}
      name={form}
      customer
      message={result.message}
      field={result.field}
      label={address ? 'Edit this address' : 'Add an address'}
      className="max-w-xl"
    >
      {address ? (
        <>
          <input type="hidden" name="id" value={address.id} />
          <input type="hidden" name="version" value={address.version} />
        </>
      ) : (
        <input type="hidden" name="key" value={randomUUID()} />
      )}
      <TextField
        label="Full name"
        name="fullName"
        autoComplete="name"
        required
        minLength={2}
        maxLength={120}
        defaultValue={address?.fullName}
        {...flag('fullName')}
      />
      <TextField
        label="Mobile number"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        maxLength={16}
        hint="A 10-digit Indian mobile number, for the delivery team."
        defaultValue={address?.phone}
        {...flag('phone')}
      />
      <PincodeLookup>
        <TextField
          label="Pincode"
          name="pincode"
          required
          defaultValue={address?.pincode}
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="[1-9][0-9]{5}"
          maxLength={6}
          title="Six digits that don’t start with 0"
          {...flag('pincode')}
        />
      </PincodeLookup>
      <TextField
        label="House, flat, building and street"
        name="line1"
        autoComplete="address-line1"
        required
        minLength={3}
        maxLength={200}
        defaultValue={address?.line1}
        {...flag('line1')}
      />
      <TextField
        label="Area or locality"
        optionalLabel="(optional)"
        name="line2"
        autoComplete="address-line2"
        maxLength={200}
        defaultValue={address?.line2 ?? undefined}
        {...flag('line2')}
      />
      <TextField
        label="Landmark"
        optionalLabel="(optional)"
        name="landmark"
        maxLength={120}
        defaultValue={address?.landmark ?? undefined}
        {...flag('landmark')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="City"
          name="city"
          autoComplete="address-level2"
          required
          minLength={2}
          maxLength={80}
          defaultValue={address?.city}
          {...flag('city')}
        />
        <Select
          label="State"
          name="stateCode"
          autoComplete="address-level1"
          required
          defaultValue={address?.stateCode ?? ''}
          {...flag('stateCode')}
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
      <TextField
        label="Alternative mobile number"
        optionalLabel="(optional)"
        name="altPhone"
        type="tel"
        inputMode="tel"
        maxLength={16}
        defaultValue={address?.altPhone ?? undefined}
        {...flag('altPhone')}
      />
      <fieldset className="flex flex-col">
        <legend className="text-small font-medium text-ink">This is a</legend>
        <div className="flex flex-wrap gap-x-6">
          {TYPES.map((type) => (
            <Radio
              key={type.value}
              name="type"
              value={type.value}
              label={type.label}
              defaultChecked={(address?.type ?? 'HOME') === type.value}
            />
          ))}
        </div>
      </fieldset>
      <TextField
        label="Name this address"
        optionalLabel="(optional)"
        name="label"
        maxLength={40}
        hint="For example, “Mum’s place”."
        defaultValue={address?.label ?? undefined}
        {...flag('label')}
      />
      <TextArea
        label="Delivery instructions"
        optionalLabel="(optional)"
        name="deliveryInstructions"
        maxLength={500}
        hint="Gate codes, a floor without a lift, the best time to call."
        defaultValue={address?.deliveryInstructions ?? undefined}
        {...flag('deliveryInstructions')}
      />
      <fieldset className="flex flex-col">
        <legend className="sr-only">Defaults</legend>
        <Checkbox
          name="isDefaultShipping"
          label="Deliver here by default"
          defaultChecked={address?.isDefaultShipping}
        />
        <Checkbox
          name="isDefaultBilling"
          label="Bill here by default"
          defaultChecked={address?.isDefaultBilling}
        />
      </fieldset>
      <div>
        <button type="submit" className={buttonClasses({ variant: 'primary' })}>
          {address ? 'Save this address' : 'Add this address'}
        </button>
      </div>
    </ActionForm>
  );
}
