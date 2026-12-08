import type { Metadata } from 'next';
import Link from 'next/link';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { ContactUs } from '@/components/account/contact-us';
import { PageNotice } from '@/components/account/page-notice';
import { PasswordField } from '@/components/account/password-field';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { accountState, flagged, resultOf } from '@/lib/account/page';
import {
  CLOSE_CODE_SENT,
  CLOSE_CODE_STEP,
  CLOSE_WITHOUT_CODES,
  CLOSE_WORDS,
  closeByCodeWords,
  closeCodeSent,
} from '@/lib/account/words';
import { getCapabilities } from '@/lib/data/capabilities';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Close your account',
  alternates: { canonical: ACCOUNT_PATHS.closeAccount },
  robots: { index: false, follow: false },
};

/**
 * BC-29 (backend `657f09d`): the customer closes their own account, in the handoff's words. The
 * typed confirmation, then re-authentication. BC-43 (backend `66d7056`, 13B, lead decision L5):
 * an account with a password gives it; one a code made (`hasPassword` false) gets a code sent to
 * its own phone, else its email, while one-time codes are live (RULES §3.3), and the ways to
 * reach us while they are not. Without JavaScript every step is a POST and a 303.
 */
export default async function CloseAccountPage({
  searchParams,
}: PageProps<'/[device]/account/security/close'>) {
  const [state, search, capabilities] = await Promise.all([
    accountState(ACCOUNT_PATHS.closeAccount),
    searchParams,
    getCapabilities(),
  ]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.closeAccount} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.closeAccount} heading="Close your account" />;
  }
  const result = resultOf(search);
  const passwordless = state.customer.hasPassword === false;
  const destination = state.customer.phone ?? state.customer.email;
  const codes = passwordless && capabilities.otp && destination !== null;
  const codeStep = codes && search.step === CLOSE_CODE_STEP;
  const sent = codeStep && search.done === CLOSE_CODE_SENT && destination;
  const keep = (
    <Link href={ACCOUNT_PATHS.security} prefetch={false} className={quietLink}>
      Keep my account
    </Link>
  );
  return (
    <AccountShell
      current="security"
      heading="Close your account"
      notice={
        <PageNotice
          text={sent ? closeCodeSent(sent) : result.text}
          tone="done"
          signedIn={result.signedIn}
        />
      }
    >
      <div className="flex max-w-xl flex-col gap-6" data-close-account="">
        <p className="text-body text-ink">{CLOSE_WORDS.explain}</p>
        {passwordless && !codes ? (
          <>
            <ContactUs>{CLOSE_WITHOUT_CODES}</ContactUs>
            <p>{keep}</p>
          </>
        ) : passwordless && !codeStep ? (
          <ActionForm
            action="/_cw/account/close-code"
            name="close-code"
            customer
            message={result.message}
            field={result.field}
            label="Send me a code"
          >
            <p className="text-body text-ink" data-close-code="">
              {closeByCodeWords(destination ?? '')}
            </p>
            <input type="hidden" name="destination" value={destination ?? ''} />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="submit" className={buttonClasses({ variant: 'secondary' })}>
                Send me a code
              </button>
              {keep}
            </div>
          </ActionForm>
        ) : (
          <ActionForm
            action="/_cw/account/close"
            name="close"
            customer
            message={result.message}
            field={result.field}
            label="Close your account"
          >
            <TextField
              label="Type CLOSE MY ACCOUNT to confirm"
              name="confirm"
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              {...flagged(result, 'close', 'confirm')}
            />
            {codeStep ? (
              <>
                <input type="hidden" name="via" value="code" />
                <input type="hidden" name="destination" value={destination ?? ''} />
                <TextField
                  label="Code"
                  name="code"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{4,8}"
                  maxLength={8}
                  {...flagged(result, 'close', 'code')}
                />
              </>
            ) : (
              <>
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  defaultValue={state.customer.email ?? state.customer.phone ?? ''}
                  hidden
                  readOnly
                />
                <PasswordField
                  label="Your password"
                  name="password"
                  autoComplete="current-password"
                  required
                  maxLength={200}
                  {...flagged(result, 'close', 'password')}
                />
              </>
            )}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="submit" className={buttonClasses({ variant: 'destructive' })}>
                Close my account
              </button>
              {keep}
            </div>
          </ActionForm>
        )}
        {codeStep ? (
          <div className="flex flex-col gap-1" data-close-code="">
            <ActionForm
              action="/_cw/account/close-code"
              name="close-code"
              customer
              label="Send me a new code"
              tight
            >
              <input type="hidden" name="destination" value={destination ?? ''} />
              <input type="hidden" name="step" value={CLOSE_CODE_STEP} />
              <div>
                <button type="submit" className={quietLink}>
                  Send me a new code
                </button>
              </div>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </AccountShell>
  );
}
