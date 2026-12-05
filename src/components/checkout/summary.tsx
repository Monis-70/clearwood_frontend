import type { PriceBreakdown } from '@shared/types/pricing';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { moneySummary, type LineView } from '@/lib/cart/model';
import { cn } from '@/lib/cn';
import { formatPaise, plural } from '@/lib/format/number';

/**
 * Prompt 11 (D58): checkout's server-rendered pieces. Money is always a breakdown's field (the
 * cart's on Details, the session's on the review: D53's rows); names and images are the cart's.
 */

export function CheckoutSteps({ current }: { current: 'details' | 'review' }) {
  const steps = [
    { key: 'details', label: 'Your details' },
    { key: 'review', label: 'Review and place' },
  ] as const;
  return (
    <ol
      className="flex flex-wrap gap-x-6 gap-y-1 text-small text-ink-soft"
      aria-label="Checkout steps"
    >
      {steps.map((step, index) => (
        <li
          key={step.key}
          aria-current={step.key === current ? 'step' : undefined}
          className={cn(step.key === current && 'font-medium text-ink')}
        >
          {index + 1}. {step.label}
        </li>
      ))}
    </ol>
  );
}

/** One line as the order will have it: the cart's name and picture, the breakdown's money. */
export interface CheckoutLine {
  id: string;
  view: LineView | null;
  qty: number;
  totalPaise: number;
  changed: boolean;
}

export function checkoutLines(
  breakdown: Pick<PriceBreakdown, 'lines'>,
  views: readonly LineView[],
  changed: ReadonlySet<string> = new Set(),
): CheckoutLine[] {
  const byId = new Map(views.map((view) => [view.id, view]));
  return breakdown.lines.map((line) => ({
    id: line.lineId,
    view: byId.get(line.lineId) ?? null,
    qty: line.qty,
    totalPaise: line.totalPaise,
    changed: changed.has(line.lineId),
  }));
}

export function OrderLines({
  lines,
  compact = false,
}: {
  lines: CheckoutLine[];
  compact?: boolean;
}) {
  return (
    <ul className="divide-y divide-line" data-checkout-lines="">
      {lines.map((line) => (
        <li
          key={line.id}
          className="flex items-start gap-4 py-4"
          data-checkout-line={line.id}
          data-changed={line.changed ? '' : undefined}
        >
          <div
            className={cn(
              'relative shrink-0 overflow-hidden rounded-md bg-oat',
              compact ? 'size-16' : 'size-20 md:size-24',
            )}
          >
            {line.view?.image ? (
              <ResponsiveImage
                image={line.view.image}
                slot="cartLine"
                alt=""
                className="size-full"
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-body font-medium text-ink">
              {line.view?.name ?? 'A piece in your cart'}
            </p>
            {line.view?.details ? (
              <p className="text-small text-ink-soft">{line.view.details}</p>
            ) : null}
            <p className="text-small text-ink-soft">Quantity {line.qty}</p>
            {line.changed ? (
              <p className="mt-1 text-small font-medium text-danger" data-line-changed="">
                Price changed
              </p>
            ) : null}
          </div>
          <p className="shrink-0 text-body text-ink tabular">{formatPaise(line.totalPaise)}</p>
        </li>
      ))}
    </ul>
  );
}

export function MoneySummary({ breakdown }: { breakdown: PriceBreakdown }) {
  const summary = moneySummary(breakdown);
  return (
    <>
      <dl className="flex flex-col gap-2 text-body">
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
    </>
  );
}

/** The sticky summary beside a checkout form (PAGE_BLUEPRINTS §8). */
export function SummaryPanel({
  title = 'Order summary',
  lines,
  breakdown,
  children,
}: {
  title?: string;
  lines: CheckoutLine[];
  breakdown: PriceBreakdown;
  children?: React.ReactNode;
}) {
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  return (
    <aside
      aria-labelledby="checkout-summary-title"
      className="rounded-md bg-cream p-6 lg:sticky lg:top-[calc(var(--cw-header-height,152px)+1rem)]"
      data-checkout-summary=""
    >
      <h2 id="checkout-summary-title" className="font-display text-h3 text-ink">
        {title}
      </h2>
      <p className="mt-1 text-small text-ink-soft">
        {plural(count, { one: 'piece', other: 'pieces' })}
      </p>
      <div className="mt-2">
        <OrderLines lines={lines} compact />
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <MoneySummary breakdown={breakdown} />
      </div>
      {children}
    </aside>
  );
}
