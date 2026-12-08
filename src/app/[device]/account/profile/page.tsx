import type { Metadata } from 'next';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { Checkbox, TextField } from '@/components/ui/field';
import { contactStepOf, contactStepTitle, type ContactStep } from '@/lib/account/contact';
import { accountState, flagged, resultOf, type PageResult } from '@/lib/account/page';
import { ACCOUNT_PROBLEM } from '@/lib/account/words';
import { getCapabilities } from '@/lib/data/capabilities';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Profile',
  alternates: { canonical: ACCOUNT_PATHS.profile },
  robots: { index: false, follow: false },
};

function Hidden({ step }: { step: ContactStep }) {
  return (
    <>
      {step.email ? <input type="hidden" name="email" value={step.email} /> : null}
      {step.phone ? <input type="hidden" name="phone" value={step.phone} /> : null}
    </>
  );
}

/**
 * A-001 (Prompt 12B-1): a new email or mobile number is saved only with the code sent to it.
 * Shown only while one-time codes are live (RULES §3.3); the rest of the profile was saved first.
 */
function ContactCodes({ step, result }: { step: ContactStep; result: PageResult }) {
  const title = contactStepTitle(step);
  const code = {
    inputMode: 'numeric',
    autoComplete: 'one-time-code',
    pattern: '[0-9]{4,8}',
  } as const;
  return (
    <section
      aria-labelledby="contact-step-title"
      className="mb-10 flex max-w-xl flex-col gap-4 rounded-md border border-line p-5"
      data-contact-step=""
    >
      <h2 id="contact-step-title" className="font-display text-h3 text-ink">
        {title}
      </h2>
      <p className="text-body text-ink-soft">{ACCOUNT_PROBLEM['contact-verify']}</p>
      <ActionForm
        action="/_cw/account/contact"
        name="contact"
        customer
        message={result.message}
        field={result.field}
        problem={result.problem}
        label={title}
      >
        <Hidden step={step} />
        {step.email ? (
          <TextField
            label={`Code sent to ${step.email}`}
            name="emailCode"
            required
            maxLength={8}
            {...code}
            {...flagged(result, 'contact', 'emailCode')}
          />
        ) : null}
        {step.phone ? (
          <TextField
            label={`Code sent to ${step.phone}`}
            name="phoneCode"
            required
            maxLength={8}
            {...code}
            {...flagged(result, 'contact', 'phoneCode')}
          />
        ) : null}
        <div>
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Confirm
          </button>
        </div>
      </ActionForm>
      <ActionForm action="/_cw/account/contact-code" name="contact-code" customer tight>
        <Hidden step={step} />
        <div>
          <button type="submit" className={quietLink}>
            Send a new code
          </button>
        </div>
      </ActionForm>
    </section>
  );
}

/** Prompt 10 B3: the customer's name, email, phone and update choices (`PATCH /auth/me`). */
export default async function ProfilePage({
  searchParams,
}: PageProps<'/[device]/account/profile'>) {
  const [state, search, capabilities] = await Promise.all([
    accountState(ACCOUNT_PATHS.profile),
    searchParams,
    getCapabilities(),
  ]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.profile} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') {
    return <AccountUnavailable retry={ACCOUNT_PATHS.profile} heading="Profile" />;
  }
  const result = resultOf(search);
  const step = capabilities.otp ? contactStepOf(search) : null;
  const { customer } = state;
  return (
    <AccountShell
      current="profile"
      heading="Profile"
      notice={<PageNotice text={result.text} tone="done" signedIn={result.signedIn} />}
    >
      {step ? <ContactCodes step={step} result={result} /> : null}
      <ActionForm
        action="/_cw/account/profile"
        name="profile"
        customer
        message={step ? null : result.message}
        field={step ? null : result.field}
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
          maxLength={EMAIL_MAX_LENGTH}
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
