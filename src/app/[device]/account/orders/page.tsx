import type { Metadata } from 'next';
import Link from 'next/link';

import { AccountShell } from '@/components/account/account-shell';
import { OrderCard } from '@/components/account/order-card';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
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

/** Prompt 10 B3: the customer's orders, newest first as the API sends them. */
export default async function OrdersPage({ searchParams }: PageProps<'/[device]/account/orders'>) {
  const [state, search] = await Promise.all([accountState(ACCOUNT_PATHS.orders), searchParams]);
  if (state.kind === 'refresh') return <SigningInPage next={ACCOUNT_PATHS.orders} />;
  if (state.kind === 'failed')
    return <AccountUnavailable retry={ACCOUNT_PATHS.orders} heading="Orders" />;
  const result = resultOf(search);
  const orders = await readOrders(state.session);
  if (orders.status !== 'ok')
    return <AccountUnavailable retry={ACCOUNT_PATHS.orders} heading="Orders" />;
  return (
    <AccountShell
      current="orders"
      heading="Orders"
      notice={<PageNotice text={result.text} tone="done" signedIn={result.signedIn} />}
    >
      {orders.data.length === 0 ? (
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
        <ul className="divide-y divide-line border-y border-line" data-orders="">
          {orders.data.map((order) => (
            <OrderCard key={order.orderNumber} order={order} />
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
