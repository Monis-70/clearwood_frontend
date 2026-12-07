import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import StickyBar from './sticky-bar';

describe('the phone’s sticky bar (UX_AUDIT_12 row 27)', () => {
  it('says the chosen option’s stock beside the price, in short forms of the panel’s words', () => {
    const words = {
      'in-stock': 'In stock',
      'low-stock': 'Only a few left',
      'out-of-stock': 'Out of stock',
      'made-to-order': 'Made to order',
      'pre-order': 'Pre-order',
    } as const;
    for (const [tone, word] of Object.entries(words)) {
      const { container, unmount } = render(
        <StickyBar
          shown
          name="Fixture lounge chair"
          pricePaise={18_999_00}
          stock={tone as keyof typeof words}
          action={<button type="button">Add to cart</button>}
        />,
      );
      expect(container.querySelector(`[data-sticky-stock="${tone}"]`), tone).toHaveTextContent(
        word,
      );
      expect(container).toHaveTextContent('₹18,999');
      unmount();
    }
    const { container } = render(
      <StickyBar shown name="Fixture lounge chair" pricePaise={null} action={null} />,
    );
    expect(container.querySelector('[data-sticky-stock]')).toBeNull();
  });
});
