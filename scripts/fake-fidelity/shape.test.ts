import { describe, expect, it } from 'vitest';

import { compareAnswers, compareShapes, shapeOf, type Answer } from './shape';

/** Prompt 12A A3: the comparator `npm run fake:fidelity` trusts. */
const ok = (data: unknown, meta: unknown = null): Answer => ({
  status: 200,
  body: { success: true, data, meta },
});
const refusal = (status: number, code: string): Answer => ({
  status,
  body: { success: false, error: { code, message: 'words differ', details: null, traceId: 't' } },
});
const SESSION = {
  id: 'sess_1',
  step: 'REVIEW',
  status: 'ACTIVE',
  quotedTotalPaise: 1_299_900,
  methods: [
    { provider: 'RAZORPAY', isAvailable: false, unavailableReason: 'text' },
    { provider: 'COD', isAvailable: true, unavailableReason: null },
  ],
};

describe('fake fidelity: shapes, not values', () => {
  it('finds nothing between two answers that differ only in values', () => {
    const other = {
      ...SESSION,
      id: 'sess_2',
      quotedTotalPaise: 5,
      methods: [...SESSION.methods].reverse(),
    };
    expect(compareAnswers(ok(SESSION), ok(other))).toEqual([]);
  });

  it('catches a renamed key as one missing and one extra', () => {
    const { quotedTotalPaise, ...rest } = SESSION;
    const renamed = { ...rest, quotedTotal: quotedTotalPaise };
    expect(compareAnswers(ok(renamed), ok(SESSION))).toEqual([
      { path: '$.data.quotedTotalPaise', kind: 'missing-key', fake: 'absent', real: 'number' },
      { path: '$.data.quotedTotal', kind: 'extra-key', fake: 'number', real: 'absent' },
    ]);
  });

  it('catches a missing key, also inside array items', () => {
    const lines = (withSku: boolean) => ({
      lines: [{ lineId: 'L1', qty: 1, ...(withSku ? { sku: 'CW-1' } : {}) }],
    });
    expect(compareAnswers(ok(lines(false)), ok(lines(true)))).toEqual([
      { path: '$.data.lines[].sku', kind: 'missing-key', fake: 'absent', real: 'string' },
    ]);
  });

  it('catches a type change', () => {
    expect(compareAnswers(ok({ ...SESSION, quotedTotalPaise: '12999' }), ok(SESSION))).toEqual([
      { path: '$.data.quotedTotalPaise', kind: 'type', fake: 'string', real: 'number' },
    ]);
  });

  it('catches a new error code and a different status', () => {
    expect(compareAnswers(refusal(422, 'CART_IS_EMPTY'), refusal(422, 'CART_EMPTY'))).toEqual([
      { path: '$.error.code', kind: 'error-code', fake: 'CART_IS_EMPTY', real: 'CART_EMPTY' },
    ]);
    expect(compareAnswers(refusal(400, 'CART_EMPTY'), refusal(422, 'CART_EMPTY'))).toEqual([
      { path: 'status', kind: 'status', fake: '400', real: '422' },
    ]);
  });

  it('catches an extra enum member, and one the fake never sends', () => {
    const withPaypal = {
      ...SESSION,
      methods: [
        ...SESSION.methods,
        { provider: 'PAYPAL', isAvailable: false, unavailableReason: null },
      ],
    };
    expect(compareAnswers(ok(withPaypal), ok(SESSION))).toEqual([
      {
        path: '$.data.methods[].provider',
        kind: 'enum-extra',
        fake: 'PAYPAL',
        real: 'COD|RAZORPAY',
      },
    ]);
    expect(compareAnswers(ok({ ...SESSION, step: 'ADDRESS' }), ok(SESSION))).toEqual([
      { path: '$.data.step', kind: 'enum-extra', fake: 'ADDRESS', real: 'REVIEW' },
      { path: '$.data.step', kind: 'enum-missing', fake: 'ADDRESS', real: 'REVIEW' },
    ]);
    // Data-dependent places can be excused, or every enum (a fixture's own order).
    expect(
      compareAnswers(ok({ ...SESSION, step: 'ADDRESS' }), ok(SESSION), {
        ignoreEnums: ['$.data.step'],
      }),
    ).toEqual([]);
    expect(
      compareAnswers(ok({ ...SESSION, step: 'ADDRESS' }), ok(SESSION), { enums: false }),
    ).toEqual([]);
  });

  it('compares the envelope and pagination meta like any other keys', () => {
    const meta = { page: 1, limit: 20, total: 3, totalPages: 1, hasNext: false };
    const { hasNext: _dropped, ...withoutHasNext } = meta;
    expect(compareAnswers(ok([], withoutHasNext), ok([], meta))).toEqual([
      { path: '$.meta.hasNext', kind: 'missing-key', fake: 'absent', real: 'boolean' },
    ]);
    expect(compareAnswers({ status: 200, body: { data: [] } }, ok([]))).toEqual([
      { path: '$.success', kind: 'missing-key', fake: 'absent', real: 'boolean' },
      { path: '$.meta', kind: 'missing-key', fake: 'absent', real: 'null' },
    ]);
  });

  it('never counts a null value or an empty list as a difference in shape', () => {
    expect(
      compareShapes(
        shapeOf({ orderId: null, items: [] }),
        shapeOf({ orderId: 'o1', items: [{ a: 1 }] }),
      ),
    ).toEqual([]);
    expect(shapeOf([{ note: null }, { note: 'Call first' }])).toEqual({
      kind: 'array',
      item: { kind: 'object', keys: { note: { kind: 'string', members: [], nullable: true } } },
    });
  });

  it('skips a free-form subtree by its place (a product’s JSON-LD), and only there (12B)', () => {
    const fake = ok({ jsonLd: [{ '@type': 'Product', name: 'x' }], price: { total: 1 } });
    const real = ok({
      jsonLd: [{ '@type': 'Product', name: 'x', brand: { name: 'y' } }],
      price: { total: 1, hsnCode: '9403' },
    });
    expect(compareAnswers(fake, real, { ignorePaths: ['$.data.jsonLd[]'] })).toEqual([
      { path: '$.data.price.hsnCode', kind: 'missing-key', fake: 'absent', real: 'string' },
    ]);
  });
});
