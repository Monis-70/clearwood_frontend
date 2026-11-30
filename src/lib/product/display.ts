import type { PriceBreakdown } from '@shared/types/pricing';

import { formatNumber, plural } from '@/lib/format/number';

/**
 * What the buy box says about price and availability, from API data only (Prompt 06 lead
 * decisions 3 and 5): nothing here adds, subtracts or multiplies money, and `stockQty` is never
 * an input.
 */

export interface PriceView {
  pricePaise: number;
  /** The MRP, only when the API returned a saving AND the settings allow showing it. */
  mrpPaise: number | null;
  savingsPercentBp: number | null;
  /** "+ 18% GST" or "Inclusive of all taxes", from the breakdown. */
  taxNote: string | null;
}

/** The first line of a `/price` breakdown (the selected variant, quantity 1). */
export function priceView(
  breakdown: PriceBreakdown | null | undefined,
  showSavings: boolean,
): PriceView | null {
  const line = breakdown?.lines[0];
  if (!breakdown || !line) return null;
  const saving =
    showSavings &&
    line.listPricePaise !== undefined &&
    line.listPricePaise > line.unitPricePaise &&
    line.savingsPaise > 0;
  return {
    pricePaise: line.unitPricePaise,
    mrpPaise: saving ? (line.listPricePaise ?? null) : null,
    savingsPercentBp: saving ? line.savingsPercentBp : null,
    taxNote: breakdown.pricesIncludeTax
      ? 'Inclusive of all taxes'
      : line.taxRateBp > 0
        ? `+ ${formatNumber(line.taxRateBp / 100)}% GST`
        : null,
  };
}

/** "about 4 weeks" (whole weeks from 14 days) or "about 10 days". */
export function leadTimeText(days: number | null | undefined): string | null {
  if (!days || days <= 0) return null;
  return days >= 14 && days % 7 === 0
    ? `about ${plural(days / 7, { one: 'week', other: 'weeks' })}`
    : `about ${plural(days, { one: 'day', other: 'days' })}`;
}

export type AvailabilityTone =
  'in-stock' | 'low-stock' | 'out-of-stock' | 'made-to-order' | 'pre-order';

export interface Availability {
  tone: AvailabilityTone;
  text: string;
  /** Whether "Add to cart" can work for this state. */
  purchasable: boolean;
}

/** The one availability line (§5.10), from `stockStatus` and the lead time. */
export function availabilityOf(
  stockStatus: string | null | undefined,
  leadTimeDays: number | null | undefined,
): Availability | null {
  const lead = leadTimeText(leadTimeDays);
  switch (stockStatus) {
    case 'IN_STOCK':
      return { tone: 'in-stock', text: 'In stock', purchasable: true };
    case 'LOW_STOCK':
      return { tone: 'low-stock', text: 'In stock: only a few left', purchasable: true };
    case 'OUT_OF_STOCK':
      return { tone: 'out-of-stock', text: 'Out of stock', purchasable: false };
    case 'MADE_TO_ORDER':
      return {
        tone: 'made-to-order',
        text: lead ? `Made to order: ready to ship in ${lead}` : 'Made to order',
        purchasable: true,
      };
    case 'PREORDER':
      return {
        tone: 'pre-order',
        text: lead ? `Pre-order: ships in ${lead}` : 'Pre-order',
        purchasable: true,
      };
    default:
      return null;
  }
}

/** India Post PIN: six digits, the first 1–9 (the backend's own rule). */
export const PINCODE_PATTERN = /^[1-9][0-9]{5}$/;

export function isPincode(value: string): boolean {
  return PINCODE_PATTERN.test(value);
}
