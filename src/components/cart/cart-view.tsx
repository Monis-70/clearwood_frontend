'use client';

import { clsx as cn } from 'clsx';
import { Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { buttonClasses } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { announce } from '@/lib/announce';
import type { CartView as View, IssueView, LineView } from '@/lib/cart/model';
import { formatPaise, plural } from '@/lib/format/number';
import { CART_PATH, CHECKOUT_PAGE_LIVE, CHECKOUT_PATH, productPath } from '@/lib/urls';

/** The browser side of the actions loads on the first one (`src/lib/cart/runtime.ts`). */
const loadRuntime = () => import('@/lib/cart/runtime');

export interface Notice {
  tone: 'done' | 'problem';
  text: string;
}

export interface Contact {
  whatsappHref: string | null;
  phoneHref: string | null;
  phone: string | null;
}

const ACTION = (action: string) => `/_cw/cart/${action}`;

/**
 * The cart version this page shows: every cart form names it, so a form from a stale tab is
 * refused by the API (409, BC-24) instead of acting on a cart the shopper has not seen.
 */
const VersionContext = createContext(0);
function Stamp() {
  return <input type="hidden" name="version" value={use(VersionContext)} />;
}

function fieldsOf(event: FormEvent<HTMLFormElement>): Record<string, string> {
  const submitter = (event.nativeEvent as SubmitEvent).submitter;
  const data = new FormData(event.currentTarget);
  if (submitter instanceof HTMLButtonElement && submitter.name) {
    data.set(submitter.name, submitter.value);
  }
  const fields: Record<string, string> = {};
  data.forEach((value, name) => {
    if (typeof value === 'string') fields[name] = value;
  });
  return fields;
}

function Issues({ issues, id }: { issues: IssueView[]; id?: string }) {
  if (issues.length === 0) return null;
  return (
    <ul id={id} className="mt-2 flex flex-col gap-1">
      {issues.map((issue) => (
        <li
          key={issue.code}
          className={cn(
            'text-small',
            issue.severity === 'BLOCKING' ? 'text-danger' : 'text-warning',
          )}
        >
          {issue.text}
        </li>
      ))}
    </ul>
  );
}

/**
 * Prompt 09 B1: `/cart`'s island, fed the server's view (decision 1: rendered per request). Every
 * action is a real `<form method="post">` to `/_cw/cart/*` (decision 6: it works without
 * JavaScript, PRG); with JavaScript the same action runs in place, one at a time, and the result
 * is shown and announced. Money is the API's, formatted here, never computed (decision 3).
 */
export function CartView({
  initial,
  notice: initialNotice,
  contact,
  typicalEta = null,
  empty,
}: {
  initial: View;
  notice: Notice | null;
  contact: Contact;
  /** BC-38: the shop's typical estimate in words, said until the cart has a pincode. */
  typicalEta?: string | null;
  /** The empty cart (server-rendered: copy, "Shop all furniture", new arrivals). */
  empty: ReactNode;
}) {
  const [view, setView] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState(initialNotice);
  // One action at a time, whatever the render timing: a second press is ignored (D51).
  const inFlight = useRef(false);
  // The control an action started from. When the action takes it away (its line left the cart) or
  // disables it (a stepper at its bound), the keyboard goes to the result, never to <body>.
  const origin = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const [settled, setSettled] = useState(0);
  useEffect(() => {
    const from = origin.current;
    origin.current = null;
    if (!from) return;
    if (from.isConnected && from.matches(':disabled')) {
      const other = from.closest('form')?.querySelector<HTMLElement>('button:not(:disabled)');
      (other ?? noticeRef.current)?.focus();
    } else if (!from.isConnected || document.activeElement === document.body) {
      noticeRef.current?.focus();
    }
  }, [settled]);

  // The page says this browser has (or has no) cart, and drops a PRG message from the address.
  useEffect(() => {
    void import('@/lib/shopper-hints').then(({ CART_HINT, setCount }) =>
      setCount(CART_HINT, view.quantityTotal),
    );
  }, [view.quantityTotal]);
  useEffect(() => {
    if (window.location.search) window.history.replaceState(window.history.state, '', CART_PATH);
  }, []);

  const submit = (action: string, key: string) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fields = fieldsOf(event);
    setBusy(key);
    try {
      const { runCartAction } = await loadRuntime();
      const result = await runCartAction(action, fields, view);
      if (result.view) setView(result.view);
      setNotice({ tone: result.tone, text: result.message });
      announce(result.message);
    } catch {
      const text = 'We couldn’t do that just now. Please try again.';
      setNotice({ tone: 'problem', text });
      announce(text);
    } finally {
      inFlight.current = false;
      setBusy(null);
      setSettled((count) => count + 1);
    }
  };

  const form = (action: string, key: string) => ({
    method: 'post' as const,
    action: ACTION(action),
    onSubmit: submit(action, key),
    'aria-busy': busy === key || undefined,
  });

  const quiet =
    'min-h-11 text-small font-medium text-ink underline underline-offset-4 hover:text-ink-soft';
  const isEmpty = view.lines.length === 0 && view.saved.length === 0;

  return (
    <VersionContext value={view.version}>
      <div data-cart-view="">
        <h1 className="font-display text-h1 text-ink">Your cart</h1>
        {/* The result of the last action: `announce()` speaks it, so this is not a live region too. */}
        <p
          ref={noticeRef}
          tabIndex={-1}
          data-cart-notice={notice?.tone}
          className={cn(
            'mt-3 text-body outline-none',
            !notice && 'sr-only',
            notice?.tone === 'problem' ? 'text-danger' : 'text-success',
          )}
        >
          {notice?.text}
        </p>
        {isEmpty ? (
          empty
        ) : (
          <div className="mt-6 flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-12">
            <div className="min-w-0">
              {view.lines.length > 0 ? (
                <p className="text-body text-ink-soft">
                  {plural(view.quantityTotal, { one: 'piece', other: 'pieces' })}
                </p>
              ) : null}
              {view.issues.length > 0 || view.fixable ? (
                <div
                  className="mt-4 rounded-sm border-l-3 border-danger bg-cream px-5 py-4"
                  data-cart-issues=""
                >
                  <p className="text-body font-medium text-ink">Some pieces need your attention</p>
                  <Issues issues={view.issues} />
                  {view.fixable ? (
                    <form {...form('fix', 'fix')} className="mt-3">
                      <button
                        type="submit"
                        className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                      >
                        Fix my cart
                      </button>
                      <p className="mt-2 text-small text-ink-soft">
                        Removes what we can’t send and lowers quantities to what we can.
                      </p>
                    </form>
                  ) : null}
                </div>
              ) : null}
              {view.priceChanges.length > 0 ? (
                <div className="mt-4 rounded-sm bg-cream px-5 py-4" data-price-changes="">
                  <p className="text-body font-medium text-ink">
                    Prices changed since you added these
                  </p>
                  <ul className="mt-1 text-small text-ink-soft">
                    {view.priceChanges.map((change) => (
                      <li key={change.lineId}>
                        {change.name}: now {formatPaise(change.currentPaise)} (was{' '}
                        {formatPaise(change.previousPaise)})
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {view.lines.length > 0 ? (
                <ul
                  aria-label="Pieces in your cart"
                  className="mt-4 divide-y divide-line border-y border-line"
                >
                  {view.lines.map((line, index) => (
                    <Line
                      key={line.id}
                      line={line}
                      priority={index === 0}
                      form={form}
                      busy={busy}
                    />
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-body text-ink-soft">
                  Nothing in your cart right now. Your saved pieces are below.
                </p>
              )}
              {view.saved.length > 0 ? (
                <section aria-labelledby="saved-title" className="mt-10">
                  <h2 id="saved-title" className="font-display text-h3 text-ink">
                    Saved for later
                  </h2>
                  <ul className="mt-4 divide-y divide-line border-y border-line">
                    {view.saved.map((line) => (
                      <li key={line.id} className="flex gap-4 py-5" data-saved-line={line.id}>
                        <Thumb line={line} />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={productPath(line.slug)}
                            prefetch={false}
                            className="cw-hit text-body font-medium text-ink hover:underline"
                          >
                            {line.name}
                          </Link>
                          {line.details ? (
                            <p className="text-small text-ink-soft">{line.details}</p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap gap-x-6">
                            <form {...form('restore', `restore-${line.id}`)}>
                              <Stamp />
                              <input type="hidden" name="lineId" value={line.id} />
                              <button
                                type="submit"
                                className={quiet}
                                aria-label={`Move to cart: ${line.name}`}
                              >
                                Move to cart
                              </button>
                            </form>
                            <form {...form('remove', `remove-${line.id}`)}>
                              <Stamp />
                              <input type="hidden" name="lineId" value={line.id} />
                              <button type="submit" className={cn(quiet, 'text-danger')}>
                                Remove<span className="sr-only"> {line.name}</span>
                              </button>
                            </form>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
            {view.summary ? (
              <Summary view={view} form={form} contact={contact} typicalEta={typicalEta} />
            ) : null}
          </div>
        )}
      </div>
    </VersionContext>
  );
}

type FormProps = (
  action: string,
  key: string,
) => {
  method: 'post';
  action: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  'aria-busy': true | undefined;
};

function Thumb({ line, priority = false }: { line: LineView; priority?: boolean }) {
  return (
    <div className="relative size-24 shrink-0 overflow-hidden rounded-md bg-oat md:size-30">
      {line.image ? (
        <ResponsiveImage
          image={line.image}
          slot="cartLine"
          alt=""
          priority={priority}
          className="size-full"
        />
      ) : null}
    </div>
  );
}

function Line({
  line,
  priority,
  form,
  busy,
}: {
  line: LineView;
  priority: boolean;
  form: FormProps;
  busy: string | null;
}) {
  const quiet =
    'min-h-11 text-small font-medium text-ink underline underline-offset-4 hover:text-ink-soft';
  const issuesId = line.issues.length > 0 ? `issues-${line.id}` : undefined;
  const atMin = line.qty <= line.minQty;
  const atMax = line.maxQty !== null && line.qty >= line.maxQty;
  return (
    <li
      className="flex gap-4 py-5"
      data-cart-line={line.id}
      aria-busy={busy?.endsWith(line.id) || undefined}
    >
      <Thumb line={line} priority={priority} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-x-4">
          <div className="min-w-0 flex-1">
            <Link
              href={productPath(line.slug)}
              prefetch={false}
              className="cw-hit text-body font-medium text-ink hover:underline"
            >
              {line.name}
            </Link>
            {line.details ? <p className="text-small text-ink-soft">{line.details}</p> : null}
            {line.madeToOrder ? (
              <p className="mt-1 text-small text-walnut">
                Made to order
                {line.leadTimeDays
                  ? ` · ships in about ${plural(line.leadTimeDays, { one: 'day', other: 'days' })}`
                  : ''}
              </p>
            ) : null}
          </div>
          <p className="shrink-0 text-body font-medium text-ink tabular" data-line-amount="">
            {formatPaise(line.amountPaise)}
          </p>
        </div>
        <p className="mt-1 text-small text-ink-soft tabular">
          {formatPaise(line.unitPricePaise)} each
          {line.listPricePaise !== null ? (
            <>
              {' '}
              <s>
                <span className="sr-only">was </span>
                {formatPaise(line.listPricePaise)}
              </s>
            </>
          ) : null}
        </p>
        <Issues issues={line.issues} id={issuesId} />
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <form
            {...form('quantity', `quantity-${line.id}`)}
            className="flex items-center rounded-pill border border-line"
          >
            <Stamp />
            <input type="hidden" name="lineId" value={line.id} />
            <button
              type="submit"
              name="qty"
              value={line.qty - 1}
              disabled={atMin}
              aria-label={`Decrease quantity of ${line.name}`}
              aria-describedby={issuesId}
              className="inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon icon={Minus} size={20} />
            </button>
            <output aria-live="polite" className="w-10 text-center text-body tabular">
              <span className="sr-only">Quantity of {line.name}: </span>
              {line.qty}
            </output>
            <button
              type="submit"
              name="qty"
              value={line.qty + 1}
              disabled={atMax}
              aria-label={`Increase quantity of ${line.name}`}
              aria-describedby={issuesId}
              className="inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon icon={Plus} size={20} />
            </button>
          </form>
          <form {...form('save', `save-${line.id}`)}>
            <Stamp />
            <input type="hidden" name="lineId" value={line.id} />
            <button type="submit" className={quiet} aria-label={`Save for later: ${line.name}`}>
              Save for later
            </button>
          </form>
          <form {...form('wishlist', `wishlist-${line.id}`)}>
            <Stamp />
            <input type="hidden" name="lineId" value={line.id} />
            <button type="submit" className={quiet} aria-label={`Move to wishlist: ${line.name}`}>
              Move to wishlist
            </button>
          </form>
          <form {...form('remove', `remove-${line.id}`)}>
            <Stamp />
            <input type="hidden" name="lineId" value={line.id} />
            <button type="submit" className={cn(quiet, 'text-danger')}>
              Remove<span className="sr-only"> {line.name}</span>
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}

function Summary({
  view,
  form,
  contact,
  typicalEta,
}: {
  view: View;
  form: FormProps;
  contact: Contact;
  typicalEta: string | null;
}) {
  const summary = view.summary;
  if (!summary) return null;
  const coupon = view.coupon;
  const delivery = view.delivery;
  const couponProblemId = coupon && !coupon.applied ? 'coupon-problem' : undefined;
  return (
    <aside
      aria-labelledby="summary-title"
      className="rounded-md bg-cream p-6 lg:sticky lg:top-[calc(var(--cw-header-height,152px)+1rem)]"
      data-cart-summary=""
    >
      <h2 id="summary-title" className="font-display text-h3 text-ink">
        Order summary
      </h2>
      <dl className="mt-4 flex flex-col gap-2 text-body">
        {summary.rows.map((row) => (
          <div
            key={row.key}
            className="flex items-baseline justify-between gap-4"
            data-summary-row={row.key}
          >
            <dt className="text-ink-soft">{row.label}</dt>
            <dd className="text-ink tabular">
              {row.text ?? `${row.sign}${formatPaise(row.amountPaise)}`}
            </dd>
          </div>
        ))}
        <div
          className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-3"
          data-summary-row="total"
        >
          <dt className="font-medium text-ink">Total</dt>
          <dd className="text-h4 font-medium text-ink tabular">
            {formatPaise(summary.totalPaise)}
          </dd>
        </div>
      </dl>
      {summary.includedTaxPaise > 0 ? (
        <p className="mt-1 text-small text-ink-soft">
          Includes {formatPaise(summary.includedTaxPaise)} GST
        </p>
      ) : null}
      {summary.savingsPaise > 0 ? (
        <p className="mt-1 text-small font-medium text-success">
          You save {formatPaise(summary.savingsPaise)}
        </p>
      ) : null}

      <div className="mt-6 border-t border-line pt-5">
        {coupon?.applied ? (
          <form
            {...form('coupon-remove', 'coupon-remove')}
            className="flex items-center justify-between gap-3"
          >
            <Stamp />
            <p className="text-small text-ink">
              Coupon <span className="font-medium">{coupon.code}</span> applied
            </p>
            <button
              type="submit"
              className="min-h-11 text-small font-medium text-danger underline underline-offset-4"
            >
              Remove coupon
            </button>
          </form>
        ) : (
          <form {...form('coupon', 'coupon')}>
            <Stamp />
            <label htmlFor="cart-coupon" className="text-small font-medium text-ink">
              Coupon code
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="cart-coupon"
                name="code"
                required
                minLength={2}
                maxLength={40}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="go"
                aria-invalid={couponProblemId ? true : undefined}
                aria-describedby={couponProblemId}
                defaultValue={coupon && !coupon.applied ? coupon.code : undefined}
                className="h-11 min-w-0 flex-1 rounded-sm border border-input bg-porcelain px-3 text-[16px] text-ink uppercase"
              />
              <button
                type="submit"
                className={buttonClasses({ variant: 'secondary', size: 'compact' })}
              >
                Apply
              </button>
            </div>
            {couponProblemId ? (
              <p id={couponProblemId} className="mt-2 text-small text-danger">
                {coupon?.problem}
              </p>
            ) : null}
          </form>
        )}
      </div>

      <div className="mt-5 border-t border-line pt-5">
        <form {...form('pincode', 'pincode')}>
          <Stamp />
          <label htmlFor="cart-pincode" className="text-small font-medium text-ink">
            Delivery pincode
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="cart-pincode"
              name="pincode"
              required
              inputMode="numeric"
              autoComplete="postal-code"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              enterKeyHint="go"
              title="Six digits that don’t start with 0"
              defaultValue={delivery?.pincode}
              className="h-11 w-32 rounded-sm border border-input bg-porcelain px-3 text-[16px] text-ink tabular"
            />
            <button
              type="submit"
              className={buttonClasses({ variant: 'secondary', size: 'compact' })}
            >
              Check
            </button>
          </div>
        </form>
        {delivery ? (
          <p
            className={cn('mt-2 text-small', delivery.serviceable ? 'text-ink' : 'text-danger')}
            data-delivery=""
          >
            {delivery.serviceable
              ? [
                  `Delivers to ${delivery.place ?? delivery.pincode}`,
                  delivery.etaMinDays !== null && delivery.etaMaxDays !== null
                    ? `in ${delivery.etaMinDays}–${delivery.etaMaxDays} days`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' ') +
                `. ${delivery.cod ? 'Cash on delivery is available.' : 'Cash on delivery is not available here.'}`
              : `We don’t deliver to ${delivery.pincode} yet.`}
          </p>
        ) : typicalEta ? (
          <p className="mt-2 text-small text-ink-soft" data-delivery-typical="">
            {typicalEta}
          </p>
        ) : null}
      </div>

      <div className="mt-6 border-t border-line pt-5">
        {CHECKOUT_PAGE_LIVE ? (
          <a
            href={CHECKOUT_PATH}
            className={buttonClasses({ variant: 'primary', className: 'w-full' })}
            data-cart-checkout=""
          >
            Checkout
          </a>
        ) : null}
        {contact.whatsappHref || contact.phoneHref ? (
          // Prompt 11 (decision 10): talking to us stays, as the second way to order.
          <div data-cart-order="" className={cn(CHECKOUT_PAGE_LIVE && 'mt-5')}>
            <p className="text-body font-medium text-ink">
              {CHECKOUT_PAGE_LIVE ? 'Rather talk to us?' : 'Ready to order?'}
            </p>
            <p className="mt-1 text-small text-ink-soft">
              {CHECKOUT_PAGE_LIVE
                ? 'We’ll take your order on WhatsApp or the phone.'
                : 'Talk to us and we’ll take it from here.'}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {contact.whatsappHref ? (
                <a
                  href={contact.whatsappHref}
                  className={buttonClasses({
                    variant: CHECKOUT_PAGE_LIVE ? 'secondary' : 'primary',
                  })}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  WhatsApp us
                </a>
              ) : null}
              {contact.phoneHref ? (
                <a href={contact.phoneHref} className={buttonClasses({ variant: 'secondary' })}>
                  Call {contact.phone}
                </a>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
