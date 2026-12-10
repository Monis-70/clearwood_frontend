import type { Metadata } from 'next';
import Link from 'next/link';

import { ACCOUNT_SECTIONS, AccountShell, quietLink } from '@/components/account/account-shell';
import { OrderCard } from '@/components/account/order-card';
import { PageNotice } from '@/components/account/page-notice';
import { SignOutForm } from '@/components/account/sign-out';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { accountState, resultOf } from '@/lib/account/page';
import { readOrders } from '@/lib/data/account';
import { ACCOUNT_PATHS } from '@/lib/urls';

/** Per request with the customer's own session (lead decision 9); blocks, never streams. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Your account',
  alternates: { canonical: ACCOUNT_PATHS.home },
  robots: { index: false, follow: false },
};

/**
 * Prompt 10 B3: the account home. A guest is sent to the login (decision 1); a signed-in shopper
 * whose access cookie is gone sees "Signing you in…" (decision 4); the customer sees their recent
 * orders and every section (on phones this is the account's menu, PAGE_BLUEPRINTS §9).
 */
export default async function AccountPage({ searchParams }: PageProps<'/[device]/account'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.home), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.home} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed') return <AccountUnavailable retry={ACCOUNT_PATHS.home} />;
  const result = resultOf(search);
  const read = await readOrders(state.session, { limit: 3 });
  const orders = read.status === 'ok' ? { status: 'ok' as const, data: read.data.orders } : read;
  const first = state.customer.name?.trim().split(/\s+/)[0];
  return (
    <AccountShell
      current="home"
      heading={first ? `Hello, ${first}` : 'Your account'}
      notice={<PageNotice text={result.text} tone="done" signedIn={result.signedIn} />}
    >
      <section aria-labelledby="recent-orders" data-recent-orders="">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="recent-orders" className="font-display text-h3 text-ink">
            Recent orders
          </h2>
          {orders.status === 'ok' && orders.data.length > 0 ? (
            <Link href={ACCOUNT_PATHS.orders} prefetch={false} className={quietLink}>
              All orders
            </Link>
          ) : null}
        </div>
        {orders.status !== 'ok' ? (
          <p className="mt-3 text-body text-ink-soft">
            We couldn’t load your orders just now. Please try again in a moment.
          </p>
        ) : orders.data.length === 0 ? (
          <div className="mt-3">
            <p className="text-body text-ink-soft">You haven’t placed an order yet.</p>
            <Link
              href="/products"
              prefetch={false}
              className={buttonClasses({
                variant: 'secondary',
                size: 'compact',
                className: 'mt-4',
              })}
            >
              Shop all furniture
            </Link>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {orders.data.slice(0, 3).map((order) => (
              <OrderCard key={order.orderNumber} order={order} />
            ))}
          </ul>
        )}
      </section>
      <nav aria-label="Account sections" className="mt-10">
        {/* 14C (V24): a designed set, so five sections never end in a half-empty row. */}
        <ul data-set="account-sections" className="cw-set-cards">
          {ACCOUNT_SECTIONS.map((section) => (
            <li key={section.key}>
              <Link
                href={section.href}
                prefetch={false}
                className="flex h-full min-h-11 flex-col rounded-md bg-cream px-5 py-4 hover:bg-oat"
              >
                <span className="text-body font-medium text-ink">{section.label}</span>
                <span className="text-small text-ink-soft">{section.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-8 lg:hidden">
        <SignOutForm className={buttonClasses({ variant: 'secondary', size: 'compact' })}>
          Sign out
        </SignOutForm>
      </div>
    </AccountShell>
  );
}
