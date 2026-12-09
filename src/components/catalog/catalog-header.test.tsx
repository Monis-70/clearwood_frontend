import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CatalogHeader } from './catalog-header';

const base = {
  crumbs: [{ name: 'Home', path: '/' }],
  eyebrow: 'Living room',
  title: 'Sofas',
  count: 12,
  banner: null,
  mobileBanner: null,
};

describe('CatalogHeader (14C B4, outcome 4)', () => {
  it('holds the eyebrow, the h1, the count, the description and the sub-categories in one band', () => {
    const { container, getByRole } = render(
      <CatalogHeader {...base} shortDescription="Made to order in our workshop.">
        <ul aria-label="Sub-categories">
          <li>Three-seaters</li>
        </ul>
      </CatalogHeader>,
    );
    const band = container.querySelector('[data-listing-header]');
    expect(band).not.toBeNull();
    expect(band).toContainElement(getByRole('heading', { level: 1, name: 'Sofas' }));
    expect(band).toHaveTextContent('Living room');
    expect(band).toHaveTextContent('12 products');
    expect(band).toHaveTextContent('Made to order in our workshop.');
    expect(band).toContainElement(getByRole('list', { name: 'Sub-categories' }));
  });

  it('clamps a long description behind a native "Read more", and leaves a short one whole', () => {
    const long = 'A long description of the category. '.repeat(8).trim();
    const { container, rerender } = render(<CatalogHeader {...base} shortDescription={long} />);
    expect(container.querySelector('details summary')).toHaveTextContent('Read more');
    rerender(<CatalogHeader {...base} shortDescription="Short." />);
    expect(container.querySelector('details')).toBeNull();
    expect(container).toHaveTextContent('Short.');
  });
});
