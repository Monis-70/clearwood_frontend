import type { Metadata } from 'next';

import { AccountShell } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { Checkbox, TextField } from '@/components/ui/field';
import { accountState, flagged, resultOf } from '@/lib/account/page';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Profile',
  alternates: { canonical: ACCOUNT_PATHS.profile },
  robots: { index: false, follow: false },
};

/** Prompt 10 B3: the customer's name, email, phone and update choices (`PATCH /auth/me`). */
export default async function ProfilePage({
  searchParams,
}: PageProps<'/[device]/account/profile'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.profile), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.profile} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.profile} heading="Profile" />;
  }
  const result = resultOf(search);
  const { customer } = state;
  return (
    <AccountShell
      current="profile"
      heading="Profile"
      notice={<PageNotice text={result.text} tone="done" signedIn={result.signedIn} />}
    >
      <ActionForm
        action="/_cw/account/profile"
        name="profile"
        customer
        message={result.message}
        field={result.field}
        label="Your details"
        className="max-w-xl"
      >
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={customer.name ?? ''}
          {...flagged(result, 'profile', 'name')}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={200}
          defaultValue={customer.email ?? ''}
          hint="You sign in with this email."
          {...flagged(result, 'profile', 'email')}
        />
        <TextField
          label="Mobile number"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={20}
          defaultValue={customer.phone ?? ''}
          {...flagged(result, 'profile', 'phone')}
        />
        <fieldset className="flex flex-col">
          <legend className="text-small font-medium text-ink">Updates</legend>
          <Checkbox
            name="acceptsWhatsapp"
            label="Send order updates on WhatsApp"
            defaultChecked={customer.acceptsWhatsapp}
          />
          <Checkbox
            name="marketingOptIn"
            label="Tell me about new pieces and offers by email"
            defaultChecked={customer.marketingOptIn}
          />
        </fieldset>
        <div>
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Save my details
          </button>
        </div>
      </ActionForm>
    </AccountShell>
  );
}
