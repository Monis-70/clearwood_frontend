import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthFrame, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { ContactUs } from '@/components/account/contact-us';
import { PageNotice } from '@/components/account/page-notice';
import { PasswordField } from '@/components/account/password-field';
import { buttonClasses } from '@/components/ui/button';
import { flagged, resultOf } from '@/lib/account/page';
import { PASSWORD_RULE } from '@/lib/account/words';
import { getCapabilities } from '@/lib/data/capabilities';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Choose a new password',
  alternates: { canonical: ACCOUNT_PATHS.reset },
  robots: { index: false, follow: false },
  // The emailed token is in this page's address: it must never leave as a referrer.
  referrer: 'no-referrer',
};

const TOKEN = /^[A-Za-z0-9_-]{20,200}$/;

/** Prompt 10 B1: the emailed link's page (`?token=`); a new password signs out every device. */
export default async function ResetPasswordPage({
  searchParams,
}: PageProps<'/[device]/account/reset-password'>) {
  const [search, capabilities] = await Promise.all([searchParams, getCapabilities()]);
  const result = resultOf(search);
  const token = typeof search.token === 'string' && TOKEN.test(search.token) ? search.token : null;
  return (
    <AuthFrame heading="Choose a new password">
      <PageNotice text={null} tone="done" />
      {!capabilities.mail ? (
        <ContactUs>
          We can’t reset passwords online just yet. Please contact us and we’ll help you back into
          your account.
        </ContactUs>
      ) : token ? (
        <ActionForm
          action="/_cw/auth/reset"
          name="reset"
          message={result.message}
          field={result.field}
          label="Choose a new password"
        >
          <input type="hidden" name="token" value={token} />
          <PasswordField
            label="New password"
            name="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={200}
            hint={`${PASSWORD_RULE} You’ll be signed out on every device.`}
            {...flagged(result, 'reset', 'password')}
          />
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Save the new password
          </button>
        </ActionForm>
      ) : (
        <p className="text-body-lg text-ink-soft" data-reset-invalid="">
          This link is incomplete or has expired.{' '}
          <Link href={ACCOUNT_PATHS.forgot} prefetch={false} className={quietLink}>
            Ask for a new one
          </Link>
        </p>
      )}
    </AuthFrame>
  );
}
