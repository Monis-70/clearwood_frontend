import type { CancelBlockedReason } from '@shared/enums';
import type { OrderDto } from '@shared/types/order';

import Link from 'next/link';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { ContactUs } from '@/components/account/contact-us';
import { PageNotice } from '@/components/account/page-notice';
import { buttonClasses } from '@/components/ui/button';
import { TextArea, TextField } from '@/components/ui/field';
import { flagged, type PageResult } from '@/lib/account/page';
import {
  CANCEL_BLOCKED_WORDS,
  CANCEL_CONFIRMATION,
  CANCEL_NOTE_MAX,
  cancelBlockedWords,
  cancelNotice,
  orderStatusWords,
} from '@/lib/account/words';
import { formatPaise, plural } from '@/lib/format/number';
import { orderPath } from '@/lib/urls';

/**
 * Why an order cannot be cancelled online (BC-9), on the order page and the cancel page. Past the
 * cancellation window (backend `d62f98f`, lead decision L4) with the ways to reach the shop
 * (`ContactUs`): only we can cancel it now.
 */
export function CancelBlocked({
  reason,
  className,
  children,
}: {
  reason: CancelBlockedReason | null;
  className: string;
  children: string;
}) {
  if (reason === 'WINDOW_CLOSED') {
    return (
      <div className={className} data-cancel-blocked={reason}>
        <ContactUs>{children}</ContactUs>
      </div>
    );
  }
  return (
    <p className={className} data-cancel-blocked={reason ?? undefined}>
      {children}
    </p>
  );
}

/**
 * BC-9 (backend `3fab82c`): an order's cancel page. The form only while the API says the order
 * can be cancelled (`cancellable`); otherwise why not, by `cancelBlockedReason`, in the handoff's
 * words. Without JavaScript a plain POST and a 303 (PRG); with it, the typed confirmation is
 * checked in place (`ActionForm`). After a refused cancel (`refused`, 409 ORDER_NOT_CANCELLABLE)
 * the order was read again, and its reason is the page's notice; past the window, the ways to
 * reach the shop follow it.
 */
export function CancelOrder({
  order,
  result,
  refused,
}: {
  order: OrderDto;
  result: PageResult;
  refused: boolean;
}) {
  const back = orderPath(order.orderNumber);
  const blocked = order.cancellable
    ? null
    : (cancelBlockedWords(order.cancelBlockedReason) ?? CANCEL_BLOCKED_WORDS.DISPATCHED);
  const pieces = order.items.reduce((sum, item) => sum + item.qty, 0);
  // A refused cancel, or one that crossed a change (A-016: a payment, or any other), is said
  // against the order as it is now (13A, D79): above the form, never as the form's own problem.
  const said = cancelNotice(order, result.problem, refused);
  return (
    <AccountShell
      current="orders"
      heading={
        <>
          Cancel order <span className="whitespace-nowrap">{order.orderNumber}</span>
        </>
      }
      notice={
        <PageNotice
          text={said.text ?? result.text}
          tone={said.text ? 'problem' : 'done'}
          signedIn={result.signedIn}
        />
      }
    >
      <div className="flex max-w-xl flex-col gap-6" data-cancel-order={order.orderNumber}>
        <p className="text-body text-ink-soft" data-cancel-summary="">
          {orderStatusWords(order.status)} · {plural(pieces, { one: 'piece', other: 'pieces' })} ·{' '}
          {formatPaise(order.grandTotalPaise)}
        </p>
        {blocked ? (
          <>
            {said.refused ? (
              order.cancelBlockedReason === 'WINDOW_CLOSED' ? (
                <ContactUs />
              ) : null
            ) : (
              <CancelBlocked reason={order.cancelBlockedReason} className="text-body text-ink">
                {blocked}
              </CancelBlocked>
            )}
            <p>
              <Link href={back} prefetch={false} className={quietLink}>
                Back to the order
              </Link>
            </p>
          </>
        ) : (
          <ActionForm
            action="/_cw/account/cancel"
            name="cancel"
            customer
            message={said.changed ? null : result.message}
            field={said.changed ? null : result.field}
            label={`Cancel order ${order.orderNumber}`}
          >
            <input type="hidden" name="order" value={order.orderNumber} />
            <p className="text-body text-ink">Cancelling stops this order. It can’t be undone.</p>
            <TextField
              label={`Type ${CANCEL_CONFIRMATION} to confirm`}
              name="confirm"
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              {...flagged(result, 'cancel', 'confirm')}
            />
            <TextArea
              label="Anything you’d like us to know?"
              optionalLabel="(optional)"
              name="note"
              rows={3}
              maxLength={CANCEL_NOTE_MAX}
              {...flagged(result, 'cancel', 'note')}
            />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="submit" className={buttonClasses({ variant: 'destructive' })}>
                Cancel order
              </button>
              <Link href={back} prefetch={false} className={quietLink}>
                Keep my order
              </Link>
            </div>
          </ActionForm>
        )}
      </div>
    </AccountShell>
  );
}
