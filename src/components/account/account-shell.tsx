import Link from 'next/link';
import type { ReactNode } from 'react';

import { Container } from '@/components/layout/container';
import { cn } from '@/lib/cn';
import { ACCOUNT_PATHS, WISHLIST_PATH } from '@/lib/urls';

import { SignOutForm } from './sign-out';

export type AccountSection = 'home' | 'orders' | 'addresses' | 'profile' | 'security';

export const ACCOUNT_SECTIONS: ReadonlyArray<{
  key: AccountSection | 'wishlist';
  href: string;
  label: string;
  description: string;
}> = [
  {
    key: 'orders',
    href: ACCOUNT_PATHS.orders,
    label: 'Orders',
    description: 'Track and review your orders',
  },
  {
    key: 'addresses',
    href: ACCOUNT_PATHS.addresses,
    label: 'Addresses',
    description: 'Where we deliver and bill',
  },
  {
    key: 'profile',
    href: ACCOUNT_PATHS.profile,
    label: 'Profile',
    description: 'Your name, email, phone and updates',
  },
  {
    key: 'security',
    href: ACCOUNT_PATHS.security,
    label: 'Security',
    description: 'Your password and other devices',
  },
  { key: 'wishlist', href: WISHLIST_PATH, label: 'Wishlist', description: 'Pieces you saved' },
];

export const quietLink =
  'cw-hit min-h-11 inline-flex items-center text-small font-medium text-ink underline underline-offset-4 hover:text-ink-soft';

/**
 * Prompt 10 B3 (PAGE_BLUEPRINTS §9): the account's frame. From 1024 px a sidebar (sections, sign
 * out); on phones the account home is the list of sections and every other page links back to it.
 * Every link is `prefetch={false}` (lead decision 9).
 */
export function AccountShell({
  current,
  heading,
  notice,
  children,
}: {
  current: AccountSection;
  heading: ReactNode;
  notice?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Your account" className="max-lg:hidden">
          <ul className="flex flex-col gap-1 border-l border-line">
            <li>
              <Link
                href={ACCOUNT_PATHS.home}
                prefetch={false}
                aria-current={current === 'home' ? 'page' : undefined}
                className={cn(
                  '-ml-px flex min-h-11 items-center border-l-2 pl-4 text-body',
                  current === 'home'
                    ? 'border-ink font-medium text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink',
                )}
              >
                Your account
              </Link>
            </li>
            {ACCOUNT_SECTIONS.map((section) => (
              <li key={section.key}>
                <Link
                  href={section.href}
                  prefetch={false}
                  aria-current={section.key === current ? 'page' : undefined}
                  className={cn(
                    '-ml-px flex min-h-11 items-center border-l-2 pl-4 text-body',
                    section.key === current
                      ? 'border-ink font-medium text-ink'
                      : 'border-transparent text-ink-soft hover:text-ink',
                  )}
                >
                  {section.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 pl-4">
            <SignOutForm className={quietLink}>Sign out</SignOutForm>
          </div>
        </nav>
        <div className="min-w-0">
          {current === 'home' ? null : (
            <Link href={ACCOUNT_PATHS.home} prefetch={false} className={cn(quietLink, 'lg:hidden')}>
              ← Your account
            </Link>
          )}
          <h1 className="font-display text-h1 text-ink">{heading}</h1>
          {notice ? <div className="mt-4">{notice}</div> : null}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </Container>
  );
}

/** The narrow, centred frame of the sign-in pages (§9: forms one column, 28 rem). */
export function AuthFrame({
  heading,
  intro,
  children,
}: {
  heading: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Container className="py-(--cw-section-y)">
      <div className="mx-auto w-full max-w-md">
        <h1 className="font-display text-h1 text-ink">{heading}</h1>
        {intro ? <div className="mt-3 text-body-lg text-ink-soft">{intro}</div> : null}
        <div className="mt-8">{children}</div>
      </div>
    </Container>
  );
}
