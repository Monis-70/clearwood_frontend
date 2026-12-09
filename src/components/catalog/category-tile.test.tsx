import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { CategoryNode } from '@shared/types/catalog';

import { SIZES } from '@/lib/media/sizes';
import { cardImage, source } from '@/tests/fixtures/media';

import { CategoryCard, CategoryTile } from './category-tile';

const category = (iconMedia: CategoryNode['iconMedia']): CategoryNode => ({
  id: 'category-1',
  name: 'Fixture shelf',
  slug: 'fixture-shelf',
  path: 'fixture-shelf',
  depth: 0,
  position: 0,
  kind: 'STANDARD',
  leadFormKey: null,
  parentId: null,
  isActive: true,
  showInMenu: true,
  menuColumn: null,
  isFeatured: false,
  shortDescription: null,
  iconMediaId: iconMedia?.mediaId ?? null,
  iconMedia,
  productCountCache: 0,
  listingCount: 0,
  children: [],
});

/** A 4:5 upload with every rendition width the API may send for it. */
const tileImage = (labels: Array<[string, number]>) =>
  cardImage({
    width: 1200,
    height: 1500,
    sources: labels.flatMap(([label, width]) => [
      source(label, 'JPEG', width, width * 1.25),
      source(label, 'WEBP', width, width * 1.25),
    ]),
  });

const widthsOf = (srcset: string | null) =>
  (srcset ?? '').split(', ').map((candidate) => Number(candidate.split(' ')[1]?.replace('w', '')));

describe('CategoryTile image sharpness', () => {
  it('offers every rendition width the payload has, so a 2x desktop gets a >= 640w candidate', () => {
    const { container } = render(
      <CategoryTile
        category={category(
          tileImage([
            ['THUMB', 160],
            ['SMALL', 320],
            ['MEDIUM', 640],
            ['LARGE', 1024],
          ]),
        )}
      />,
    );
    const img = container.querySelector('img');
    const webp = container.querySelector('source[type="image/webp"]');
    expect(widthsOf(img?.getAttribute('srcset') ?? null)).toEqual([160, 320, 640, 1024]);
    expect(widthsOf(webp?.getAttribute('srcset') ?? null)).toEqual([160, 320, 640, 1024]);
    expect(Math.max(...widthsOf(img?.getAttribute('srcset') ?? null))).toBeGreaterThanOrEqual(640);
    expect(img).toHaveAttribute('sizes', SIZES.tile);
  });

  it('offers what the category tree sends since BC-11 (SMALL to LARGE) and never the original', () => {
    const media = tileImage([
      ['SMALL', 320],
      ['MEDIUM', 640],
      ['LARGE', 1024],
    ]);
    const { container } = render(<CategoryTile category={category(media)} />);
    const srcset = container.querySelector('img')?.getAttribute('srcset') ?? '';
    expect(widthsOf(srcset)).toEqual([320, 640, 1024]);
    expect(srcset).not.toContain(media.url);
  });

  it('gives each layout the sizes of its real width: the landing rail and the collections grid', () => {
    const media = tileImage([
      ['SMALL', 320],
      ['LARGE', 1024],
    ]);
    for (const slot of ['subTile', 'gridTile'] as const) {
      const { container, unmount } = render(
        <CategoryTile category={category(media)} slot={slot} />,
      );
      expect(container.querySelector('img')).toHaveAttribute('sizes', SIZES[slot]);
      unmount();
    }
  });
});

describe('CategoryTile, one tile system (14C B4)', () => {
  it('draws a tile without an image as a frame with the name below it, like one with an image', () => {
    const media = tileImage([['MEDIUM', 640]]);
    for (const icon of [media, null]) {
      const { getByRole, unmount } = render(<CategoryTile category={category(icon)} />);
      const [frame, label] = [...getByRole('link').children];
      expect(frame?.className).toContain('aspect-[4/5]');
      expect(frame).not.toHaveTextContent('Fixture shelf');
      expect(label).toHaveTextContent('Fixture shelf');
      unmount();
    }
  });
});

describe('CategoryCard (BC-12)', () => {
  it('counts what the listing shows (listingCount), not the direct links', () => {
    const node = { ...category(null), productCountCache: 2, listingCount: 7 };
    const { container, rerender } = render(<CategoryCard category={node} />);
    expect(container).toHaveTextContent('7 products');
    expect(container).not.toHaveTextContent('2 products');
    rerender(<CategoryCard category={{ ...node, listingCount: 0 }} />);
    expect(container).not.toHaveTextContent(/products?/);
  });

  it('names the category on the type scale, body-lg, not an off-scale 17 px (UX_AUDIT_12 row 20)', () => {
    const { getByText } = render(<CategoryCard category={category(null)} />);
    const name = getByText('Fixture shelf');
    expect(name).toHaveClass('text-body-lg');
    expect(name.className).not.toMatch(/text-\[\d+px\]/);
  });
});
