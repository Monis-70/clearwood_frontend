import type { Metadata } from 'next';
import Link from 'next/link';

import { AccountShell } from '@/components/account/account-shell';
import { OrderCard } from '@/components/account/order-card';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { accountState, resultOf } from '@/lib/account/page';
import { readOrders } from '@/lib/data/account';
import { ACCOUNT_PATHS } from '@/lib/urls';

export const instant = false;

export const metadata: Metadata = {
  title: 'Orders',
  alternates: { canonical: ACCOUNT_PATHS.orders },
  robots: { index: false, follow: false },
};

/** `?page=` as the API's 1-based page; anything else is the first page. */
function pageOf(value: string | string[] | undefined): number {
  return typeof value === 'string' && /^[1-9][0-9]{0,4}$/.test(value) ? Number(value) : 1;
}

const pageHref = (page: number) =>
  page <= 1 ? ACCOUNT_PATHS.orders : `${ACCOUNT_PATHS.orders}?page=${page}`;

/** Prompt 10 B3: the customer's orders, newest first as the API sends them, a page at a time. */
export default async function OrdersPage({ searchParams }: PageProps<'/[device]/account/orders'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.orders), searchParams]);
  const page = pageOf(search.page);
  if (state.kind === 'refresh') return <SigningInPage next={pageHref(page)} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed')
    return <AccountUnavailable retry={pageHref(page)} heading="Orders" />;
  const result = resultOf(search);
  const orders = await readOrders(state.session, { page });
  if (orders.status !== 'ok') return <AccountUnavailable retry={pageHref(page)} heading="Orders" />;
  const { orders: list, hasNext, totalPages } = orders.data;
  return (
    <AccountShell
      current="orders"
      heading="Orders"
      notice={<PageNotice text={result.text} tone="done" signedIn={result.signedIn} />}
    >
      {list.length === 0 && page > 1 ? (
        <div>
          <p className="text-body text-ink-soft">There are no older orders.</p>
          <Link
            href={ACCOUNT_PATHS.orders}
            prefetch={false}
            className={buttonClasses({ variant: 'secondary', size: 'compact', className: 'mt-4' })}
          >
            Your latest orders
          </Link>
        </div>
      ) : list.length === 0 ? (
        <div>
          <p className="text-body text-ink-soft">You haven’t placed an order yet.</p>
          <Link
            href="/products"
            prefetch={false}
            className={buttonClasses({ variant: 'secondary', size: 'compact', className: 'mt-4' })}
          >
            Shop all furniture
          </Link>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line border-y border-line" data-orders="">
            {list.map((order) => (
              <OrderCard key={order.orderNumber} order={order} />
            ))}
          </ul>
          {page > 1 || hasNext ? (
            <nav
              aria-label="Order pages"
              className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3"
              data-order-pages=""
            >
              <p className="text-small text-ink-soft">
                Page {page} of {Math.max(totalPages, page)}
              </p>
              <div className="ml-auto flex flex-wrap gap-3">
                {page > 1 ? (
                  <Link
                    href={pageHref(page - 1)}
                    prefetch={false}
                    rel="prev"
                    className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                  >
                    Newer orders
                  </Link>
                ) : null}
                {hasNext ? (
                  <Link
                    href={pageHref(page + 1)}
                    prefetch={false}
                    rel="next"
                    className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                  >
                    Older orders
                  </Link>
                ) : null}
              </div>
            </nav>
          ) : null}
        </>
      )}
    </AccountShell>
  );
}
