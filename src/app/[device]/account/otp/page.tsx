import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthFrame, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { buttonClasses } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { ACCOUNT_HOME, safeNext } from '@/lib/account/next';
import { flagged, resultOf } from '@/lib/account/page';
import { getCapabilities } from '@/lib/data/capabilities';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Sign in with a code',
  alternates: { canonical: ACCOUNT_PATHS.otp },
  robots: { index: false, follow: false },
};

/**
 * Prompt 10 B1: sign in with a one-time code, only when `/version` reports an OTP driver other
 * than `log` (lead decision 1, RULES §3.5); otherwise this page does not exist. Step one sends the
 * code; step two (`?to=`, the shopper's own email or number) signs in with it.
 */
export default async function OtpPage({ searchParams }: PageProps<'/[device]/account/otp'>) {
  const [search, capabilities] = await Promise.all([searchParams, getCapabilities()]);
  if (!capabilities.otp) return <NotFoundPage />;
  const next = safeNext(search.next);
  const result = resultOf(search);
  const to = typeof search.to === 'string' && /^[^\s<>]{3,200}$/.test(search.to) ? search.to : null;
  const keep = next === ACCOUNT_HOME ? '' : `?${new URLSearchParams({ next }).toString()}`;
  return (
    <AuthFrame
      heading="Sign in with a code"
      intro={
        to
          ? `Enter the code we sent to ${to}.`
          : 'We’ll send a one-time code to your email or mobile number.'
      }
    >
      <div className={result.text ? 'mb-6' : undefined}>
        <PageNotice text={result.text} tone="done" />
      </div>
      {to ? (
        <ActionForm
          action="/_cw/auth/otp-verify"
          name="otp"
          message={result.message}
          field={result.field}
          label="Enter your code"
        >
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="destination" value={to} />
          <TextField
            label="Code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{4,8}"
            required
            maxLength={8}
            {...flagged(result, 'otp', 'code')}
          />
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Sign in
          </button>
        </ActionForm>
      ) : (
        <ActionForm
          action="/_cw/auth/otp-request"
          name="otp"
          message={result.message}
          field={result.field}
          label="Send me a code"
        >
          <input type="hidden" name="next" value={next} />
          <TextField
            label="Email or mobile number"
            name="destination"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={EMAIL_MAX_LENGTH}
            {...flagged(result, 'otp', 'destination')}
          />
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Send the code
          </button>
        </ActionForm>
      )}
      <div className="mt-8 flex flex-col items-start gap-1 border-t border-line pt-6">
        {to ? (
          <Link href={`${ACCOUNT_PATHS.otp}${keep}`} prefetch={false} className={quietLink}>
            Use a different email or number
          </Link>
        ) : null}
        <Link href={`${ACCOUNT_PATHS.login}${keep}`} prefetch={false} className={quietLink}>
          Sign in with your password
        </Link>
      </div>
    </AuthFrame>
  );
}
