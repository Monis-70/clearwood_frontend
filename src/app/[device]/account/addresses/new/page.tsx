import type { Metadata } from 'next';

import { AccountShell } from '@/components/account/account-shell';
import { AddressForm } from '@/components/account/address-form';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { accountState, resultOf } from '@/lib/account/page';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Add an address',
  alternates: { canonical: ACCOUNT_PATHS.newAddress },
  robots: { index: false, follow: false },
};

/** Prompt 10 B3: a new address (the API's limit is said when reached, with its number). */
export default async function NewAddressPage({
  searchParams,
}: PageProps<'/[device]/account/addresses/new'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.newAddress), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.newAddress} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.newAddress} heading="Add an address" />;
  }
  return (
    <AccountShell
      current="addresses"
      heading="Add an address"
      notice={<PageNotice text={null} tone="done" />}
    >
      <AddressForm address={null} result={resultOf(search)} />
    </AccountShell>
  );
}
