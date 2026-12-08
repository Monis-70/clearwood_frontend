import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthFrame, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { PasswordField } from '@/components/account/password-field';
import { buttonClasses } from '@/components/ui/button';
import { Checkbox, TextField } from '@/components/ui/field';
import { ACCOUNT_HOME, safeNext } from '@/lib/account/next';
import { flagged, resultOf } from '@/lib/account/page';
import { PASSWORD_RULE } from '@/lib/account/words';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Create an account',
  alternates: { canonical: ACCOUNT_PATHS.register },
  robots: { index: false, follow: false },
};

/** Prompt 10 B1: create an account (the API signs the shopper in at once; lead decision 6). */
export default async function RegisterPage({
  searchParams,
}: PageProps<'/[device]/account/register'>) {
  const search = await searchParams;
  const next = safeNext(search.next);
  const result = resultOf(search);
  const keep = next === ACCOUNT_HOME ? '' : `?${new URLSearchParams({ next }).toString()}`;
  return (
    <AuthFrame
      heading="Create an account"
      intro="Track your orders, keep your addresses and find the pieces you saved, on any device."
    >
      <PageNotice text={null} tone="done" />
      <ActionForm
        action="/_cw/auth/register"
        name="register"
        message={result.message}
        field={result.field}
        label="Create an account"
      >
        <input type="hidden" name="next" value={next} />
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          {...flagged(result, 'register', 'name')}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={EMAIL_MAX_LENGTH}
          {...flagged(result, 'register', 'email')}
        />
        <TextField
          label="Mobile number"
          optionalLabel="(optional)"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={20}
          hint="For delivery updates. We never share it."
          {...flagged(result, 'register', 'phone')}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={200}
          hint={PASSWORD_RULE}
          {...flagged(result, 'register', 'password')}
        />
        <fieldset className="flex flex-col">
          <legend className="sr-only">Updates</legend>
          <Checkbox name="acceptsWhatsapp" label="Send order updates on WhatsApp" defaultChecked />
          <Checkbox name="marketingOptIn" label="Tell me about new pieces and offers by email" />
        </fieldset>
        <button type="submit" className={buttonClasses({ variant: 'primary' })}>
          Create an account
        </button>
      </ActionForm>
      <p className="mt-8 border-t border-line pt-6 text-body text-ink-soft">
        Already have an account?{' '}
        <Link href={`${ACCOUNT_PATHS.login}${keep}`} prefetch={false} className={quietLink}>
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
