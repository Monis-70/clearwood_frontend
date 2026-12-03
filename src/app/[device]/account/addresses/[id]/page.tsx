import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { AccountShell } from '@/components/account/account-shell';
import { AddressForm } from '@/components/account/address-form';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { accountState, resultOf } from '@/lib/account/page';
import { readAddress } from '@/lib/data/account';
import { addressPath } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Edit an address',
  robots: { index: false, follow: false },
};

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Prompt 10 B3: edit one address, read at its current version (a stale edit is a 409). */
export default async function EditAddressPage({
  params,
  searchParams,
}: PageProps<'/[device]/account/addresses/[id]'>) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const path = addressPath(id);
  const [state, search] = await Promise.all([accountState(path), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={path} />;
  if (state.kind === 'failed') return <AccountUnavailable retry={path} heading="Edit an address" />;
  const address = await readAddress(state.session, id);
  if (address.status === 'missing') notFound();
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
