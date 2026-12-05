import type { Metadata } from 'next';
import Link from 'next/link';

import type { AddressDto } from '@shared/types/cart';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { accountState, resultOf } from '@/lib/account/page';
import { problemText } from '@/lib/account/words';
import { cn } from '@/lib/cn';
import { readAddresses } from '@/lib/data/account';
import { addressPath, ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Addresses',
  alternates: { canonical: ACCOUNT_PATHS.addresses },
  robots: { index: false, follow: false },
};

function lines(address: AddressDto): string[] {
  return [
    address.line1,
    address.line2,
    address.landmark ? `Near ${address.landmark}` : null,
    `${address.city}, ${address.state} ${address.pincode}`,
  ].filter((line): line is string => Boolean(line));
}

function DefaultForm({
  address,
  usage,
  label,
}: {
  address: AddressDto;
  usage: string;
  label: string;
}) {
  return (
    <ActionForm
      action="/_cw/account/address-default"
      name={`default-${usage.toLowerCase()}-${address.id}`}
      customer
      label={`${label}: ${address.label ?? address.line1}`}
      tight
    >
      <input type="hidden" name="id" value={address.id} />
      <input type="hidden" name="usage" value={usage} />
      <button type="submit" className={quietLink}>
        {label}
      </button>
    </ActionForm>
  );
}

/**
 * Prompt 10 B3 (lead decision 9): the customer's addresses with their default shipping and
 * billing, edit, remove and make default. The limit is the API's (`details.max`, said with its own
 * number when reached), never ours.
 */
export default async function AddressesPage({
  searchParams,
}: PageProps<'/[device]/account/addresses'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.addresses), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.addresses} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.addresses} heading="Addresses" />;
  }
  const result = resultOf(search);
  const addresses = await readAddresses(state.session);
  if (addresses.status !== 'ok') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.addresses} heading="Addresses" />;
  }
  const notice = result.problem ? (
    <PageNotice text={problemText(result.problem, result.max)} tone="problem" />
  ) : (
    <PageNotice text={result.text} tone="done" signedIn={result.signedIn} />
  );
  return (
    <AccountShell current="addresses" heading="Addresses" notice={notice}>
      <Link
        href={ACCOUNT_PATHS.newAddress}
        prefetch={false}
        className={buttonClasses({ variant: 'secondary', size: 'compact' })}
      >
        Add an address
      </Link>
      {addresses.data.length === 0 ? (
        <p className="mt-6 text-body text-ink-soft">
          You haven’t saved an address yet. Add one now and it’s ready when you order.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2" data-addresses="">
          {addresses.data.map((address) => (
            <li
              key={address.id}
              className="flex flex-col rounded-md border border-line p-5"
              data-address={address.id}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-body font-medium text-ink">
                  {address.label ?? address.fullName}
                </h2>
                {address.isDefaultShipping ? (
                  <span className="rounded-pill bg-cream px-2.5 py-0.5 text-micro font-semibold text-walnut uppercase">
                    Default delivery
                  </span>
                ) : null}
                {address.isDefaultBilling ? (
                  <span className="rounded-pill bg-cream px-2.5 py-0.5 text-micro font-semibold text-walnut uppercase">
                    Default billing
                  </span>
                ) : null}
              </div>
              <address className="mt-2 text-small text-ink-soft not-italic">
                {address.label ? (
                  <>
                    {address.fullName}
                    <br />
                  </>
                ) : null}
                {lines(address).map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
                <span className="block">{address.phone}</span>
              </address>
              <div className="mt-auto flex flex-wrap gap-x-6 pt-3">
                <Link href={addressPath(address.id)} prefetch={false} className={quietLink}>
                  Edit<span className="sr-only"> {address.label ?? address.line1}</span>
                </Link>
                {address.isDefaultShipping ? null : (
                  <DefaultForm address={address} usage="SHIPPING" label="Deliver here by default" />
                )}
                {address.isDefaultBilling ? null : (
                  <DefaultForm address={address} usage="BILLING" label="Bill here by default" />
                )}
                <ActionForm
                  action="/_cw/account/address-delete"
                  name={`remove-${address.id}`}
                  customer
                  label={`Remove ${address.label ?? address.line1}`}
                  tight
                >
                  <input type="hidden" name="id" value={address.id} />
                  <button type="submit" className={cn(quietLink, 'text-danger')}>
                    Remove<span className="sr-only"> {address.label ?? address.line1}</span>
                  </button>
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
