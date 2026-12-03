'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { buttonClasses } from '@/components/ui/button';
import { loginPath } from '@/lib/account/next';

/**
 * Prompt 10 B2 (lead decision 4, D54): the page a personal page renders when the shopper is
 * signed in but the server saw no usable access cookie. The server never refreshes (D6): this
 * script refreshes once in the browser (one at a time across tabs) and reloads with `?signed=1`,
 * which also stops a second attempt if the cookie still does not arrive. Without JavaScript, or
 * when that fails, it offers "Sign in again".
 */
export function SigningIn({ next }: { next: string }) {
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('signed')) {
      // Already tried once since the server saw no access cookie: offer the sign-in instead.
      void Promise.resolve().then(() => setStuck(true));
      return;
    }
    import('@/lib/session/browser-session')
      .then(({ ensureSession }) => ensureSession({ since: performance.timeOrigin }))
      .then((state) => {
        if (state !== 'customer') {
          setStuck(true);
          return;
        }
        url.searchParams.set('signed', '1');
        window.location.replace(url.toString());
      })
      .catch((error: unknown) => {
        // A refused refresh is already on its way to the login page.
        if ((error as { name?: string })?.name !== 'SignedOutError') setStuck(true);
      });
  }, []);

  return (
    <div className="mx-auto flex max-w-(--cw-prose) flex-col items-start gap-4 py-(--cw-section-y)">
      <h1 className="font-display text-h1 text-ink" data-signing-in="">
        <span className="cw-js-only">{stuck ? 'Please sign in again' : 'Signing you in…'}</span>
        <span className="cw-no-js">Please sign in again</span>
      </h1>
      <p className="cw-js-only text-body-lg text-ink-soft" role="status">
        {stuck
          ? 'We couldn’t restore your session on this device.'
          : 'One moment while we restore your session.'}
      </p>
      <p className="cw-no-js text-body-lg text-ink-soft">
        For your security, your session needs a fresh sign-in on this device.
      </p>
      <Link
        href={loginPath(next)}
        prefetch={false}
        className={buttonClasses({ variant: stuck ? 'primary' : 'secondary', className: 'mt-2' })}
      >
        Sign in again
      </Link>
    </div>
  );
}
