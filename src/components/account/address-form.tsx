import { randomUUID } from 'node:crypto';

import type { AddressDto } from '@shared/types/cart';

import { buttonClasses } from '@/components/ui/button';
import { Checkbox, Radio, TextArea, TextField } from '@/components/ui/field';
import { flagged, type PageResult } from '@/lib/account/page';

import { ActionForm } from './action-form';
import { AddressFields } from './address-fields';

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
      <AddressFields defaults={address} flag={flag} />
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
