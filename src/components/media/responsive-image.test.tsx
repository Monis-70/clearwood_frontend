import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { resolveImage, type ResolvedImage } from '@/lib/media/resolve';
import { sizesFor } from '@/lib/media/sizes';
import { axeViolations } from '@/tests/axe';
import { cardImage, cmsMedia } from '@/tests/fixtures/media';

import { ResponsiveImage } from './responsive-image';

const card = resolveImage(cardImage(), { frame: 1, slot: 'test-card' }) as ResolvedImage;

describe('ResponsiveImage', () => {
  it('renders a picture: WebP source, source-format img, slot sizes, intrinsic size, lazy fade', async () => {
    const { container } = render(<ResponsiveImage image={card} slot="card" />);
    const sources = container.querySelectorAll('source');
    expect([...sources].map((source) => source.getAttribute('type'))).toEqual(['image/webp']);
    expect(sources[0]?.getAttribute('sizes')).toBe(sizesFor('card'));
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', card.src);
    expect(img).toHaveAttribute('width', '800');
    expect(img).toHaveAttribute('height', '800');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('data-fade');
    expect(img).not.toHaveAttribute('fetchpriority');
    expect(img?.getAttribute('srcset')).toContain('800w');
    expect(img?.getAttribute('style')).toContain('aspect-ratio: 800 / 800');
    expect(img?.getAttribute('style')).toContain('background-color: rgb(248, 248, 248)');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('marks the one priority image eager and high priority, without a fade', () => {
    const { container } = render(<ResponsiveImage image={card} slot="card" priority />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('fetchpriority', 'high');
    expect(img).not.toHaveAttribute('data-fade');
  });

  it('art-directs with media sources ahead of the format sources', () => {
    const hero = resolveImage(cmsMedia(), { frame: 'natural', slot: 'test-hero' }) as ResolvedImage;
    const { container } = render(
      <ResponsiveImage
        image={hero}
        slot="hero"
        art={[{ media: '(max-width: 767px)', image: card }]}
      />,
    );
    const media = [...container.querySelectorAll('source')].map((source) =>
      source.getAttribute('media'),
    );
    expect(media.slice(0, 2)).toEqual(['(max-width: 767px)', '(max-width: 767px)']);
    expect(media.slice(2).every((value) => value === null)).toBe(true);
  });

  it('lets a caller mark an image decorative', () => {
    const { container } = render(<ResponsiveImage image={card} slot="card" alt="" />);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });
});
