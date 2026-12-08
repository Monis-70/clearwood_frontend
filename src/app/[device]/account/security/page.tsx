import type { Metadata } from 'next';
import Link from 'next/link';

import type { SessionDto } from '@shared/types/auth';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { formatDate } from '@/components/account/order-card';
import { PageNotice } from '@/components/account/page-notice';
import { PasswordField } from '@/components/account/password-field';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { deviceName } from '@/lib/account/device';
import { accountState, flagged, resultOf } from '@/lib/account/page';
import { CLOSE_WORDS, PASSWORD_RULE, SESSIONS_FORM, SET_PASSWORD } from '@/lib/account/words';
import { currentSession } from '@/lib/api/personal';
import { readSessions } from '@/lib/data/account';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Security',
  alternates: { canonical: ACCOUNT_PATHS.security },
  robots: { index: false, follow: false },
};

/**
 * BC-27 (backend `ffd202b`): one row per signed-in device, in the handoff's words. This device is
 * labelled; every other one can be signed out, or all of them at once.
 */
function Sessions({ sessions }: { sessions: readonly SessionDto[] | null }) {
  const others = sessions?.filter((row) => !row.isCurrent).length ?? 0;
  return (
    <section aria-labelledby="sessions-title" className="mt-12 max-w-xl" data-sessions="">
      <h2 id="sessions-title" className="font-display text-h3 text-ink">
        Where you’re signed in
      </h2>
      {sessions === null ? (
        <p className="mt-2 text-body text-ink-soft" data-sessions-unavailable="">
          We couldn’t load your devices just now. Please try again in a moment.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {sessions.map((row) => {
              const device = deviceName(row);
              const signedIn = formatDate(row.createdAt);
              const active = formatDate(row.lastUsedAt);
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"
                  data-session={row.isCurrent ? 'current' : 'other'}
                >
                  <div className="min-w-0">
                    <p className="text-body font-medium text-ink">{device}</p>
                    <p className="text-small text-ink-soft">
                      {[
                        signedIn ? `Signed in ${signedIn}` : null,
                        active ? `Last active ${active}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  {row.isCurrent ? (
                    <p className="text-small font-medium text-walnut">This device</p>
                  ) : (
                    <ActionForm
                      action="/_cw/account/session-end"
                      name={`session-${row.id}`}
                      customer
                      label={`Sign out ${device}`}
                      tight
                    >
                      <input type="hidden" name="id" value={row.id} />
                      <button type="submit" className={quietLink}>
                        Sign out<span className="sr-only"> {device}</span>
                      </button>
                    </ActionForm>
                  )}
                </li>
              );
            })}
          </ul>
          {others > 0 ? (
            <ActionForm
              action="/_cw/account/sessions-end-others"
              name="sessions-others"
              customer
              label="Sign out everywhere else"
              className="mt-6"
            >
              <div>
                <button
                  type="submit"
                  className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                >
                  Sign out everywhere else
                </button>
              </div>
            </ActionForm>
          ) : null}
          <p className="mt-4 text-small text-ink-soft">
            A device you sign out can stay signed in for up to 15 minutes.
          </p>
        </>
      )}
    </section>
  );
}

/**
 * Prompt 10 B3 (lead decision 9): change the password; BC-27: where the customer is signed in.
 * The sessions are read beside `/auth/me`, not after it (no new waterfall), and only with an
 * access cookie to read them with.
 */
export default async function SecurityPage({
  searchParams,
}: PageProps<'/[device]/account/security'>) {
  const [state, search, sessions] = await Promise.all([
    accountState(ACCOUNT_PATHS.security),
    searchParams,
    currentSession().then((session) => (session.customer.access ? readSessions(session) : null)),
  ]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.security} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.security} heading="Security" />;
  }
  const result = resultOf(search);
  // A sessions form's problem, sent back without JavaScript, is the page's notice.
  const sessionsProblem = search.form === SESSIONS_FORM ? result.message : null;
  // BC-43 (13B, lead decision L5): an account a code made sets its first password.
  const setting = state.customer.hasPassword === false;
  const title = setting ? 'Set a password' : 'Change your password';
  return (
    <AccountShell
      current="security"
      heading="Security"
      notice={
        sessionsProblem ? (
          <PageNotice text={sessionsProblem} tone="problem" />
        ) : (
          <PageNotice text={result.text} tone="done" signedIn={result.signedIn} />
        )
      }
    >
      <section aria-labelledby="password-title" className="max-w-xl" data-password-section="">
        <h2 id="password-title" className="font-display text-h3 text-ink">
          {title}
        </h2>
        <p className="mt-2 text-body text-ink-soft" data-other-devices="">
          {setting
            ? 'Your account has no password yet. Setting one also signs you out on every other device. You stay signed in here.'
            : 'Changing your password also signs you out on every other device. You stay signed in here.'}
        </p>
        <ActionForm
          action="/_cw/account/password"
          name="password"
          customer
          message={sessionsProblem ? null : result.message}
          field={sessionsProblem ? null : result.field}
          label={title}
          className="mt-6"
        >
          <input
            type="text"
            name="username"
            autoComplete="username"
            defaultValue={state.customer.email ?? state.customer.phone ?? ''}
            hidden
            readOnly
          />
          {setting ? (
            <input type="hidden" name="mode" value={SET_PASSWORD} />
          ) : (
            <PasswordField
              label="Current password"
              name="currentPassword"
              autoComplete="current-password"
              required
              maxLength={200}
              {...flagged(result, 'password', 'currentPassword')}
            />
          )}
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
              {setting ? 'Set password' : 'Change password'}
            </button>
          </div>
        </ActionForm>
      </section>
      <Sessions sessions={sessions?.status === 'ok' ? sessions.data : null} />
      <section aria-labelledby="close-title" className="mt-12 max-w-xl" data-close-section="">
        <h2 id="close-title" className="font-display text-h3 text-ink">
          Close your account
        </h2>
        <p className="mt-2 text-body text-ink-soft">{CLOSE_WORDS.explain}</p>
        <p className="mt-4">
          <Link
            href={ACCOUNT_PATHS.closeAccount}
            prefetch={false}
            className={buttonClasses({ variant: 'destructive', size: 'compact' })}
          >
            Close my account
          </Link>
        </p>
      </section>
    </AccountShell>
  );
}
