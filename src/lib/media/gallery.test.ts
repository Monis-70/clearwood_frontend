import { describe, expect, it } from 'vitest';

import type { ResolvedImage } from './markup';
import { galleryRatio, type Slide } from './gallery';

const photo = (width: number, height: number): Slide => ({
  kind: 'image',
  key: `${width}x${height}`,
  image: { width, height } as ResolvedImage,
});

describe('galleryRatio (14C B4, outcome 5)', () => {
  it('takes the first photo’s own proportions', () => {
    expect(galleryRatio([photo(1000, 1000), photo(1600, 900)])).toBe('1000 / 1000');
    expect(galleryRatio([photo(1200, 1000)])).toBe('1200 / 1000');
  });

  it('holds an upright piece at 4:5 and a wide one at 3:2', () => {
    expect(galleryRatio([photo(900, 1600)])).toBe('800 / 1000');
    expect(galleryRatio([photo(2400, 1000)])).toBe('1500 / 1000');
  });

  it('falls back to 4:3 without a photo', () => {
    expect(galleryRatio([{ kind: 'video', key: 'v', url: '/v.mp4', label: 'Video' }])).toBe(
      '4 / 3',
    );
    expect(galleryRatio([])).toBe('4 / 3');
  });
});
