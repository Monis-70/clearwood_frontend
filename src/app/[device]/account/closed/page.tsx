import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthFrame } from '@/components/account/account-shell';
import { SignedOutHere } from '@/components/account/signed-out-here';
import { buttonClasses } from '@/components/ui/button';
import { CLOSE_WORDS } from '@/lib/account/words';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const metadata: Metadata = {
  title: 'Your account is closed',
  alternates: { canonical: ACCOUNT_PATHS.closed },
  robots: { index: false, follow: false },
};

/**
 * BC-29: where a closed account's shopper lands, signed out: the handoff's words, then what was
 * removed and what was kept (the lead's 12B). It needs no session and reads nothing, so it is the
 * same page for everyone; the home page stays as cached as it was.
 */
export default function AccountClosedPage() {
  return (
    <AuthFrame heading="Your account is closed">
      <SignedOutHere />
      <div className="flex flex-col gap-4" data-account-closed="">
        <p role="status" className="text-body-lg text-ink">
          {CLOSE_WORDS.thanks}
        </p>
        <p className="text-body text-ink-soft">{CLOSE_WORDS.erased}</p>
        <p className="mt-4">
          <Link href="/" prefetch={false} className={buttonClasses({ variant: 'secondary' })}>
            Continue shopping
          </Link>
        </p>
      </div>
    </AuthFrame>
  );
}
