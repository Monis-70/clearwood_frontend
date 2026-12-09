import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { BlockOf } from '@/lib/cms/blocks';
import { cmsMedia } from '@/tests/fixtures/media';

import type { BlockContext } from './context';
import { BrandStrip, InstagramGrid, TrustBadges, UspStrip } from './content-blocks';

const ctx: BlockContext = {
  sectionId: 'block-test',
  band: 'bg',
  priority: false,
  showSavings: false,
  monogram: null,
  collectionSlugs: new Map(),
  categorySlugs: new Map(),
};

const usp = (media: Array<ReturnType<typeof cmsMedia> | null>): BlockOf<'USP_STRIP'> =>
  ({
    type: 'USP_STRIP',
    id: 'usp',
    anchorId: null,
    items: media.map((item, index) => ({
      key: `item-${index}`,
      title: `Promise ${index + 1}`,
      subtitle: index === 0 ? 'A subtitle' : null,
      media: item,
    })),
  }) as unknown as BlockOf<'USP_STRIP'>;

describe('the promise strip and the trust badges (14C B4)', () => {
  it('never mixes an icon with bare text: icons only when every promise has one', () => {
    const mixed = render(<UspStrip block={usp([null, cmsMedia(), null, null])} ctx={ctx} />);
    expect(mixed.container.querySelectorAll('img')).toHaveLength(0);
    const items = mixed.container.querySelectorAll('[data-set="promises"] > li');
    expect(items).toHaveLength(4);
    for (const item of items) expect(item.className).toContain('border-t');
    mixed.unmount();

    const all = render(<UspStrip block={usp([cmsMedia(), cmsMedia()])} ctx={ctx} />);
    expect(all.container.querySelectorAll('img')).toHaveLength(2);
  });

  it('draws the badges as a designed set, marks only when every badge has one', () => {
    const block = {
      type: 'TRUST_BADGES',
      id: 'badges',
      anchorId: null,
      items: [
        { key: 'badge-0', label: 'Guarantee', caption: null, media: cmsMedia() },
        { key: 'badge-1', label: 'Warranty', caption: null, media: null },
      ],
    } as unknown as BlockOf<'TRUST_BADGES'>;
    const { container } = render(<TrustBadges block={block} ctx={ctx} />);
    expect(container.querySelector('[data-set="badges"]')).toHaveClass('cw-set');
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('draws the social tiles and the brands as designed sets, so two never leave a hole', () => {
    const social = {
      type: 'INSTAGRAM_GRID',
      id: 'insta',
      anchorId: null,
      title: null,
      handle: null,
      items: [
        { key: 'item-0', media: cmsMedia(), href: null },
        { key: 'item-1', media: cmsMedia(), href: null },
      ],
    } as unknown as BlockOf<'INSTAGRAM_GRID'>;
    const brands = {
      type: 'BRAND_STRIP',
      id: 'brands',
      anchorId: null,
      title: null,
      brands: [
        { id: 'b1', slug: 'one', name: 'One', logo: null },
        { id: 'b2', slug: 'two', name: 'Two', logo: null },
      ],
    } as unknown as BlockOf<'BRAND_STRIP'>;
    const { container } = render(
      <>
        <InstagramGrid block={social} ctx={ctx} />
        <BrandStrip block={brands} ctx={ctx} />
      </>,
    );
    expect(container.querySelector('[data-set="social"]')).toHaveClass('cw-set');
    expect(container.querySelector('[data-set="brands"]')).toHaveClass('cw-set');
  });
});
