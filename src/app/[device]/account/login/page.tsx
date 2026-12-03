import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthFrame, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { PasswordField } from '@/components/account/password-field';
import { buttonClasses } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ACCOUNT_HOME, safeNext } from '@/lib/account/next';
import { flagged, resultOf } from '@/lib/account/page';
import { getCapabilities } from '@/lib/data/capabilities';
import { ACCOUNT_PATHS } from '@/lib/urls';

/** Read per request (`next`, the result codes); never redirects, so there is no loop (D54). */
export const instant = false;

export const metadata: Metadata = {
  title: 'Sign in',
  alternates: { canonical: ACCOUNT_PATHS.login },
  robots: { index: false, follow: false },
};

/** Prompt 10 B1: sign in with an email (or phone) and a password (lead decisions 1, 3, 6). */
export default async function LoginPage({ searchParams }: PageProps<'/[device]/account/login'>) {
  const [search, capabilities] = await Promise.all([searchParams, getCapabilities()]);
  const next = safeNext(search.next);
  const result = resultOf(search);
  const keep = next === ACCOUNT_HOME ? '' : `?${new URLSearchParams({ next }).toString()}`;
  return (
    <AuthFrame
      heading="Sign in"
      intro="Welcome back. Sign in to see your orders, your addresses and the pieces you saved."
    >
      {result.text ? (
        <div className="mb-6">
          <PageNotice text={result.text} tone="done" />
        </div>
      ) : (
        <PageNotice text={null} tone="done" />
      )}
      <ActionForm
        action="/_cw/auth/login"
        name="login"
        message={result.message}
        field={result.field}
        label="Sign in"
      >
        <input type="hidden" name="next" value={next} />
        <TextField
          label="Email or mobile number"
          name="identifier"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={200}
          {...flagged(result, 'login', 'identifier')}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          maxLength={200}
          {...flagged(result, 'login', 'password')}
        />
        <button type="submit" className={buttonClasses({ variant: 'primary' })}>
          Sign in
        </button>
      </ActionForm>
      <div className="mt-8 flex flex-col items-start gap-1 border-t border-line pt-6">
        {capabilities.mail ? (
          <Link href={ACCOUNT_PATHS.forgot} prefetch={false} className={quietLink}>
            Forgot your password?
          </Link>
        ) : null}
        {capabilities.otp ? (
          <Link href={`${ACCOUNT_PATHS.otp}${keep}`} prefetch={false} className={quietLink}>
            Sign in with a one-time code instead
          </Link>
        ) : null}
        <p className="text-body text-ink-soft">
          New to ClearWood?{' '}
          <Link href={`${ACCOUNT_PATHS.register}${keep}`} prefetch={false} className={quietLink}>
            Create an account
          </Link>
        </p>
        {capabilities.mail ? null : (
          <p className="text-small text-ink-soft">
            Forgot your password?{' '}
            <Link href={ACCOUNT_PATHS.forgot} prefetch={false} className={quietLink}>
              Here’s how we can help
            </Link>
          </p>
        )}
      </div>
    </AuthFrame>
  );
}
