import type { Metadata } from 'next';

import { AccountShell } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { PasswordField } from '@/components/account/password-field';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { accountState, flagged, resultOf } from '@/lib/account/page';
import { PASSWORD_RULE } from '@/lib/account/words';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Security',
  alternates: { canonical: ACCOUNT_PATHS.security },
  robots: { index: false, follow: false },
};

/**
 * Prompt 10 B3 (lead decision 9): change the password. The API has no list of the customer's
 * sessions and no "sign out others" (BC-27); changing the password does sign out every other
 * device (backend `customer-auth.service.ts:502`), so that is what the page offers, and says so.
 */
export default async function SecurityPage({
  searchParams,
}: PageProps<'/[device]/account/security'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.security), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.security} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.security} heading="Security" />;
  }
  const result = resultOf(search);
  return (
    <AccountShell
      current="security"
      heading="Security"
      notice={<PageNotice text={result.text} tone="done" signedIn={result.signedIn} />}
    >
      <section aria-labelledby="password-title" className="max-w-xl">
        <h2 id="password-title" className="font-display text-h3 text-ink">
          Change your password
        </h2>
        <p className="mt-2 text-body text-ink-soft" data-other-devices="">
          Changing your password signs you out on every other device, so it is also how you sign out
          everywhere else. You stay signed in here.
        </p>
        <ActionForm
          action="/_cw/account/password"
          name="password"
          customer
          message={result.message}
          field={result.field}
          label="Change your password"
          className="mt-6"
        >
          <input
            type="text"
            name="username"
            autoComplete="username"
            defaultValue={state.customer.email ?? ''}
            hidden
            readOnly
          />
          <PasswordField
            label="Current password"
            name="currentPassword"
            autoComplete="current-password"
            required
            maxLength={200}
            {...flagged(result, 'password', 'currentPassword')}
          />
          <PasswordField
            label="New password"
            name="newPassword"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={200}
            hint={PASSWORD_RULE}
            {...flagged(result, 'password', 'newPassword')}
          />
          <div>
            <button type="submit" className={buttonClasses({ variant: 'primary' })}>
              Change password
            </button>
          </div>
        </ActionForm>
      </section>
    </AccountShell>
  );
}
