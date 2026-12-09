import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ProductDetailDto } from '@shared/types/storefront';

import { AssuranceRow } from './product-sections';

const detail = (facts: Partial<ProductDetailDto>) =>
  ({
    manufacturedInHouse: false,
    warrantyMonths: null,
    assemblyRequired: false,
    ...facts,
  }) as ProductDetailDto;

describe('AssuranceRow (14C B4, outcome 3)', () => {
  it('leads with the workshop, then the warranty and assembly, each at body size from its field', () => {
    const { getAllByRole } = render(
      <AssuranceRow
        detail={detail({ manufacturedInHouse: true, warrantyMonths: 24, assemblyRequired: true })}
      />,
    );
    const items = getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Made in our own workshop',
      '2-year warranty',
      'Assembly required',
    ]);
    for (const item of items) expect(item.querySelector('.text-body')).not.toBeNull();
  });

  it('claims nothing a field does not say', () => {
    const { container, getAllByRole } = render(
      <AssuranceRow detail={detail({ warrantyMonths: 18 })} />,
    );
    expect(getAllByRole('listitem').map((item) => item.textContent)).toEqual(['18-month warranty']);
    expect(container).not.toHaveTextContent(/workshop|assembly/i);
    expect(render(<AssuranceRow detail={detail({})} />).container).toBeEmptyDOMElement();
  });
});
