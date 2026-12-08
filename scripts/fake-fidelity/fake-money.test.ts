import { describe, expect, it } from 'vitest';

import { breakdownOf, type FakeCart } from '../../e2e/fake-api/cart';
import { lineProduct } from '../../e2e/fake-api/pdp';

/**
 * 13B A2 (lead decision L3; backend `430edee`, A-076): the fake prices GST as the engine does, per
 * head. Intra-state, CGST and SGST are each the taxable value at half the rate, rounded on their
 * own, so they are always equal and the tax is even; inclusive prices hold taxable + tax exactly.
 * Before A2 the fake split nothing (every head 0) and rounded one total (an odd tax on 18,999).
 */
function cartOf(lines: ReadonlyArray<{ slug: string; qty: number }>): FakeCart {
  return {
    id: 'fake-money-test',
    version: 0,
    lines: lines.map((line, index) => {
      const product = lineProduct(line.slug, null);
      if (!product) throw new Error(`no fixture product ${line.slug}`);
      return {
        id: `line-${index + 1}`,
        slug: line.slug,
        variantId: product.variant.id,
        qty: line.qty,
        saved: false,
        lastUnit: product.variant.price,
        addedUnit: product.variant.price,
      };
    }),
    coupon: null,
    pincode: null,
    lists: [],
    stock: new Map(),
    price: new Map(),
    unavailable: new Set(),
    retired: new Set(),
    conflictNext: false,
    failNext: false,
    slowNextMs: 0,
  };
}

describe('the fake cart’s GST (A-076)', () => {
  const breakdown = breakdownOf(
    cartOf([
      { slug: 'fixture-card-1', qty: 1 },
      { slug: 'fixture-card-2', qty: 2 },
    ]),
  );

  it('splits every line into equal CGST and SGST halves that make up its tax', () => {
    expect(breakdown.lines.length).toBe(2);
    for (const line of breakdown.lines) {
      expect(line.taxSplit.cgstPaise).toBeGreaterThan(0);
      expect(line.taxSplit.cgstPaise).toBe(line.taxSplit.sgstPaise);
      expect(line.taxSplit.igstPaise).toBe(0);
      expect(line.taxPaise).toBe(line.taxSplit.cgstPaise + line.taxSplit.sgstPaise);
      // The inclusive price holds the taxable value and the tax, to the paisa.
      expect(line.taxablePaise + line.taxPaise).toBe(line.totalPaise);
    }
  });

  it('gives the order its own heads and the engine version that prices per head', () => {
    expect(breakdown.engineVersion).toBe(3);
    expect(breakdown.taxSplit.cgstPaise).toBeGreaterThan(0);
    expect(breakdown.taxSplit.cgstPaise).toBe(breakdown.taxSplit.sgstPaise);
    expect(breakdown.taxPaise).toBe(breakdown.taxSplit.cgstPaise + breakdown.taxSplit.sgstPaise);
  });

  it('prices ₹18,999 at ₹2,898.16 of GST, where one rounded total said ₹2,898.15', () => {
    const one = breakdownOf(cartOf([{ slug: 'fixture-card-1', qty: 1 }]));
    expect(one.subtotalPaise).toBe(18_999_00);
    expect(one.taxPaise).toBe(2_898_16);
  });
});
