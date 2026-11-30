import { describe, expect, it } from 'vitest';

import { repeatsBody } from './excerpt';

const BODY =
  '<p>Choose your piece &mdash; fabric, finish &amp; size.</p><ol><li><strong>Check the lead time</strong> on the page.</li></ol>';

describe('repeatsBody', () => {
  it('recognises an excerpt cut from the body, even mid-sentence or mid-word', () => {
    expect(
      repeatsBody('Choose your piece — fabric, finish & size. Check the lead time', BODY),
    ).toBe(true);
    expect(repeatsBody('Choose your piece — fabric, finish & size. Check the le…', BODY)).toBe(
      true,
    );
  });

  it('keeps an excerpt written for the article', () => {
    expect(repeatsBody('How ordering works, in three steps.', BODY)).toBe(false);
    expect(repeatsBody('   ', BODY)).toBe(false);
  });
});
