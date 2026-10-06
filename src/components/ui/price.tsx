import { formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';

/**
 * A price from integer paise (never computed here). Compare-at is struck through; the savings
 * percentage appears only when the storefront setting allows it and the API supplied it.
 */
export function Price({
  pricePaise,
  compareAtPricePaise = null,
  savingsPercentBp = null,
  showSavings = false,
  size = 'body',
  className,
  compareClassName,
}: {
  pricePaise: number;
  compareAtPricePaise?: number | null;
  savingsPercentBp?: number | null;
  showSavings?: boolean;
  size?: 'body' | 'lg';
  className?: string;
  /** e.g. a container query that drops the compare-at first on narrow cards. */
  compareClassName?: string;
}) {
  const compareAt =
    compareAtPricePaise !== null && compareAtPricePaise > pricePaise ? compareAtPricePaise : null;
  const percent =
    showSavings && compareAt !== null && savingsPercentBp !== null && savingsPercentBp > 0
      ? Math.round(savingsPercentBp / 100)
      : null;
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2 text-ink tabular', className)}>
      <span className={cn('font-medium', size === 'lg' ? 'text-h4' : 'text-body')}>
        {formatINR(pricePaise)}
      </span>
      {compareAt !== null ? (
        <s className={cn('text-small text-ink-soft', compareClassName)}>
          <span className="sr-only">Was </span>
          {formatINR(compareAt)}
        </s>
      ) : null}
      {percent !== null && percent > 0 ? (
        <span className="text-small font-medium text-success">{percent}% off</span>
      ) : null}
    </p>
  );
}
