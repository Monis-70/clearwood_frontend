import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthFrame, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { ContactUs } from '@/components/account/contact-us';
import { PageNotice } from '@/components/account/page-notice';
import { buttonClasses } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { flagged, resultOf } from '@/lib/account/page';
import { getCapabilities } from '@/lib/data/capabilities';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Forgot your password',
  alternates: { canonical: ACCOUNT_PATHS.forgot },
  robots: { index: false, follow: false },
};

/**
 * Prompt 10 B1: one answer whatever the email (lead decision 6). Offered only when `/version`
 * reports a mail driver other than `log` (RULES §3.5); otherwise the shop's contacts.
 */
export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<'/[device]/account/forgot-password'>) {
  const [search, capabilities] = await Promise.all([searchParams, getCapabilities()]);
  const result = resultOf(search);
  return (
    <AuthFrame
      heading="Forgot your password?"
      intro={
        capabilities.mail
          ? 'Enter the email you use with us and we’ll send you a link to choose a new password.'
          : undefined
      }
    >
      <PageNotice text={result.text} tone="done" />
      {capabilities.mail ? (
        result.text ? null : (
          <ActionForm
            action="/_cw/auth/forgot"
            name="forgot"
            message={result.message}
            field={result.field}
            label="Forgot your password"
          >
            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={EMAIL_MAX_LENGTH}
              {...flagged(result, 'forgot', 'email')}
            />
            <button type="submit" className={buttonClasses({ variant: 'primary' })}>
              Send the link
            </button>
          </ActionForm>
        )
      ) : (
        <ContactUs>
          We can’t send password emails online just yet. Please contact us and we’ll help you back
          into your account.
        </ContactUs>
      )}
      <p className="mt-8 border-t border-line pt-6">
        <Link href={ACCOUNT_PATHS.login} prefetch={false} className={quietLink}>
          Back to sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
