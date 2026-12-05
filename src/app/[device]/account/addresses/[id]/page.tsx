import type { Metadata } from 'next';

import { AccountShell } from '@/components/account/account-shell';
import { AddressForm } from '@/components/account/address-form';
import { PageNotice } from '@/components/account/page-notice';
import { AccountMissing, AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { accountState, resultOf } from '@/lib/account/page';
import { ADDRESS_ID } from '@/lib/account/paths';
import { readAddress } from '@/lib/data/account';
import { ACCOUNT_PATHS, addressPath } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Edit an address',
  robots: { index: false, follow: false },
};

const missing = (
  <AccountMissing
    heading="We can’t find that address"
    text="It may have been removed. Your address book has every address you’ve saved."
    href={ACCOUNT_PATHS.addresses}
    action="Your addresses"
  />
);

/** Prompt 10 B3: edit one address, read at its current version (a stale edit is a 409). */
export default async function EditAddressPage({
  params,
  searchParams,
}: PageProps<'/[device]/account/addresses/[id]'>) {
  const { id } = await params;
  // The proxy answers a malformed id with a real 404 (D65); this only guards the read below.
  if (!ADDRESS_ID.test(id)) return missing;
  const path = addressPath(id);
  const [state, search] = await Promise.all([accountState(path), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={path} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') return <AccountUnavailable retry={path} heading="Edit an address" />;
  const address = await readAddress(state.session, id);
  if (address.status === 'missing') return missing;
  if (address.status === 'failed')
    return <AccountUnavailable retry={path} heading="Edit an address" />;
  return (
    <AccountShell
      current="addresses"
      heading="Edit an address"
      notice={<PageNotice text={null} tone="done" />}
    >
      <AddressForm address={address.data} result={resultOf(search)} />
    </AccountShell>
  );
}
