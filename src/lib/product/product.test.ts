import { describe, expect, it } from 'vitest';

import type { PriceBreakdown } from '@shared/types/pricing';

import { availabilityOf, isPincode, leadTimeText, priceView } from './display';
import {
  choose,
  initialVariant,
  isPossible,
  selectionOf,
  unavailableReason,
  variantOf,
  variantParam,
  type ProductOptions,
} from './variants';

const value = (attributeId: string, valueId: string, label = valueId) => ({
  attributeId,
  attributeCode: attributeId,
  attributeName: attributeId,
  valueId,
  valueCode: valueId,
  label,
  description: null,
  colorHex: null,
  swatchMediaId: null,
  swatchImage: null,
  isAvailable: true,
  isInStock: true,
  variantIds: [],
  priceDeltaPaise: null,
});

const attribute = (id: string, values: string[]) => ({
  attributeId: id,
  code: id,
  name: id,
  inputType: 'SELECT',
  values: values.map((item) => value(id, item, item[0]?.toUpperCase() + item.slice(1))),
});

/** The local Amber sofa: sparse, one combination per colour, Beige out of stock. */
const AMBER: ProductOptions = {
  attributes: [
    attribute('colour', ['grey', 'navy', 'beige']),
    attribute('fabric', ['linen', 'velvet', 'cotton']),
  ],
  combinations: [
    { variantId: 'v-grey', valueIds: ['grey', 'linen'], isInStock: true },
    { variantId: 'v-navy', valueIds: ['navy', 'velvet'], isInStock: true },
    { variantId: 'v-beige', valueIds: ['beige', 'cotton'], isInStock: false },
  ],
  defaultVariantId: 'v-grey',
  resolvedVariantId: 'v-grey',
};

/** Size × finish with a hole (M + walnut) and an out-of-stock combination (S + teak). */
const TABLE: ProductOptions = {
  attributes: [attribute('size', ['s', 'm']), attribute('finish', ['teak', 'walnut'])],
  combinations: [
    { variantId: 's-teak', valueIds: ['s', 'teak'], isInStock: false },
    { variantId: 's-walnut', valueIds: ['s', 'walnut'], isInStock: true },
    { variantId: 'm-teak', valueIds: ['m', 'teak'], isInStock: true },
  ],
};

describe('variant selection', () => {
  it('reads the selection of a variant and finds the variant of a selection', () => {
    expect(selectionOf(AMBER, 'v-navy')).toEqual({ colour: 'navy', fabric: 'velvet' });
    expect(selectionOf(AMBER, 'nope')).toEqual({});
    expect(variantOf(AMBER, { colour: 'navy', fabric: 'velvet' })?.variantId).toBe('v-navy');
    expect(variantOf(AMBER, { colour: 'navy', fabric: 'linen' })).toBeNull();
    expect(variantOf(AMBER, { colour: 'navy' })).toBeNull();
  });

  it('cascades: every first-attribute value is possible, later ones depend on earlier choices', () => {
    const grey = selectionOf(AMBER, 'v-grey');
    expect(['grey', 'navy', 'beige'].map((id) => isPossible(AMBER, grey, 0, id))).toEqual([
      true,
      true,
      true,
    ]);
    expect(['linen', 'velvet', 'cotton'].map((id) => isPossible(AMBER, grey, 1, id))).toEqual([
      true,
      false,
      false,
    ]);
    expect(unavailableReason(AMBER, grey, 1)).toBe('Not available in Grey');
    expect(unavailableReason(AMBER, grey, 0)).toBe('Not available');
  });

  it('choosing a value moves later choices to a real combination, never a dead end', () => {
    expect(choose(AMBER, selectionOf(AMBER, 'v-grey'), 'colour', 'navy')).toEqual({
      selection: { colour: 'navy', fabric: 'velvet' },
      variantId: 'v-navy',
    });
    // An out-of-stock combination is still selectable (the buy box then says so).
    expect(choose(AMBER, selectionOf(AMBER, 'v-grey'), 'colour', 'beige').variantId).toBe(
      'v-beige',
    );
  });

  it('keeps a later choice that is still possible, else prefers an in-stock one', () => {
    const walnut = selectionOf(TABLE, 's-walnut');
    expect(choose(TABLE, walnut, 'size', 'm')).toEqual({
      selection: { size: 'm', finish: 'teak' },
      variantId: 'm-teak',
    });
    expect(choose(TABLE, selectionOf(TABLE, 'm-teak'), 'size', 's')).toEqual({
      selection: { size: 's', finish: 'teak' },
      variantId: 's-teak',
    });
    expect(choose(TABLE, selectionOf(TABLE, 'm-teak'), 'finish', 'walnut').variantId).toBeNull();
  });

  it('accepts ?variant only for a sellable variant of this product', () => {
    expect(variantParam(AMBER, 'v-navy')).toBe('v-navy');
    expect(variantParam(AMBER, ['v-beige', 'v-navy'])).toBe('v-beige');
    expect(variantParam(AMBER, 'other-product-variant')).toBeNull();
    expect(variantParam(AMBER, undefined)).toBeNull();
    expect(initialVariant(AMBER, null, null)).toBe('v-grey');
    expect(initialVariant(AMBER, 'v-navy', null)).toBe('v-navy');
    expect(initialVariant({ attributes: [], combinations: [] }, null, 'only')).toBe('only');
  });
});

const breakdown = (
  line: Partial<PriceBreakdown['lines'][number]>,
  pricesIncludeTax = false,
): PriceBreakdown =>
  ({
    pricesIncludeTax,
    lines: [
      {
        unitPricePaise: 3_299_900,
        listPricePaise: 3_899_900,
        savingsPaise: 600_000,
        savingsPercentBp: 1539,
        taxRateBp: 1800,
        ...line,
      },
    ],
  }) as PriceBreakdown;

describe('price view', () => {
  it('takes the price from the breakdown and shows savings only when returned and allowed', () => {
    expect(priceView(breakdown({}), true)).toEqual({
      pricePaise: 3_299_900,
      mrpPaise: 3_899_900,
      savingsPercentBp: 1539,
      taxNote: '+ 18% GST',
    });
    expect(priceView(breakdown({}), false)).toMatchObject({
      mrpPaise: null,
      savingsPercentBp: null,
    });
    expect(
      priceView(breakdown({ listPricePaise: 3_299_900, savingsPaise: 0 }), true),
    ).toMatchObject({ mrpPaise: null, savingsPercentBp: null });
  });

  it('says how tax applies, and has nothing to show without a line', () => {
    expect(priceView(breakdown({}, true), true)?.taxNote).toBe('Inclusive of all taxes');
    expect(priceView(breakdown({ taxRateBp: 0 }), true)?.taxNote).toBeNull();
    expect(priceView(breakdown({ taxRateBp: 1250 }), true)?.taxNote).toBe('+ 12.5% GST');
    expect(priceView(null, true)).toBeNull();
    expect(priceView({ lines: [] } as unknown as PriceBreakdown, true)).toBeNull();
  });
});

describe('availability', () => {
  it('states each stock status once, in plain words, with the lead time', () => {
    expect(availabilityOf('IN_STOCK', null)).toEqual({
      tone: 'in-stock',
      text: 'In stock',
      purchasable: true,
    });
    expect(availabilityOf('LOW_STOCK', null)?.text).toBe('In stock: only a few left');
    expect(availabilityOf('OUT_OF_STOCK', 10)).toMatchObject({
      text: 'Out of stock',
      purchasable: false,
    });
    expect(availabilityOf('MADE_TO_ORDER', 28)?.text).toBe(
      'Made to order: ready to ship in about 4 weeks',
    );
    expect(availabilityOf('MADE_TO_ORDER', null)?.text).toBe('Made to order');
    expect(availabilityOf('PREORDER', 10)?.text).toBe('Pre-order: ships in about 10 days');
    expect(availabilityOf('SOMETHING_NEW', null)).toBeNull();
  });

  it('words lead times in weeks only when they are whole weeks of two or more', () => {
    expect(leadTimeText(7)).toBe('about 7 days');
    expect(leadTimeText(35)).toBe('about 5 weeks');
    expect(leadTimeText(1)).toBe('about 1 day');
    expect(leadTimeText(0)).toBeNull();
  });

  it('accepts only real Indian PIN codes', () => {
    expect(['110001', '560034', '999999'].every(isPincode)).toBe(true);
    expect(['011001', '11000', '1100011', '11000a', ''].some(isPincode)).toBe(false);
  });
});
