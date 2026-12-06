import { describe, expect, it } from 'vitest';

import type { CategoryNode } from '@shared/types/catalog';

import { ASSISTED_FORM_TITLE, offeredForms } from './forms';

const service = { isActive: true, leadFormKey: 'bulk-order', name: 'Bulk orders', children: [] };

describe('offeredForms', () => {
  it('offers the assisted-order form the settings name, with its own title (BC-35)', () => {
    const forms = offeredForms({ menus: [], tree: [], blocks: [], assisted: 'assisted-order' });
    expect(forms.get('assisted-order')).toEqual({
      key: 'assisted-order',
      title: ASSISTED_FORM_TITLE,
      intro: null,
    });
    expect(offeredForms({ menus: [], tree: [], blocks: [], assisted: null }).size).toBe(0);
  });

  it('keeps the title of a surface that already offers the same form', () => {
    const forms = offeredForms({
      menus: [],
      tree: [service as unknown as CategoryNode],
      blocks: [],
      assisted: 'bulk-order',
    });
    expect(forms.get('bulk-order')?.title).toBe('Bulk orders');
  });
});
