import type { GalleryItemDto } from '@shared/types/media';
import type { ImageSourceDto, ProductImageDto } from '@shared/types/storefront';

import type { CmsMediaDto } from '@/lib/media/cms-media';

/**
 * Media fixtures shaped exactly like the local API's answers at the pinned commit (a demo card:
 * 1200×900 original, SMALL 320×240, MEDIUM 640×480, SQUARE 800×800, JPEG + WEBP each).
 * The host is the tests' fake loopback API; nothing here is business content.
 */
const MEDIA = 'http://127.0.0.1:7999/media/products/fixture';

export const source = (
  label: string,
  format: string,
  width: number,
  height: number,
): ImageSourceDto => ({
  label,
  format,
  width,
  height,
  url: `${MEDIA}-${label.toLowerCase()}-${width}x${height}.${format.toLowerCase()}`,
});

export const cardImage = (overrides: Partial<ProductImageDto> = {}): ProductImageDto => ({
  mediaId: 'media-card-1',
  url: `${MEDIA}-original.jpg`,
  alt: 'Fixture table, front view',
  width: 1200,
  height: 900,
  blurhash: 'L,Psq*t7tRxu~qofayj[NGj[RiWB',
  lqip: 'data:image/webp;base64,UklGRlQAAABXRUJQ',
  dominantColorHex: '#F8F8F8',
  focalPoint: null,
  sources: [
    source('SMALL', 'JPEG', 320, 240),
    source('SMALL', 'WEBP', 320, 240),
    source('MEDIUM', 'JPEG', 640, 480),
    source('MEDIUM', 'WEBP', 640, 480),
    source('SQUARE', 'JPEG', 800, 800),
    source('SQUARE', 'WEBP', 800, 800),
  ],
  ...overrides,
});

export const galleryItem = (overrides: Partial<GalleryItemDto> = {}): GalleryItemDto => ({
  mediaId: 'media-gallery-1',
  productMediaId: 'product-media-1',
  role: 'GALLERY',
  position: 1,
  alt: null,
  width: 2000,
  height: 2000,
  focalPoint: { x: 2500, y: 7500 },
  blurhash: null,
  lqip: null,
  url: `${MEDIA}-gallery-original.jpg`,
  deviceTarget: 'ALL',
  attributeValueId: null,
  variantId: null,
  sources: [
    { label: 'LARGE', format: 'JPEG', url: `${MEDIA}-large.jpg`, width: 1024, height: 1024 },
    { label: 'XLARGE', format: 'JPEG', url: `${MEDIA}-xlarge.jpg`, width: 1600, height: 1600 },
    { label: 'MEDIUM', format: 'WEBP', url: `${MEDIA}-medium.webp`, width: 640, height: 640 },
  ],
  ...overrides,
});

export const cmsMedia = (overrides: Partial<CmsMediaDto> = {}): CmsMediaDto => ({
  id: 'media-cms-1',
  url: `${MEDIA}-hero-original.jpg`,
  width: 3200,
  height: 1800,
  altText: 'A walnut bed in a sunlit room',
  blurhash: null,
  lqip: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==',
  dominantColorHex: '#8A6A4F',
  mimeType: 'image/jpeg',
  sources: [
    {
      ...source('DESKTOP', 'JPEG', 1920, 1080),
      path: 'cms/hero-desktop.jpg',
      deviceTarget: 'DESKTOP',
    },
    {
      ...source('DESKTOP', 'WEBP', 1920, 1080),
      path: 'cms/hero-desktop.webp',
      deviceTarget: 'DESKTOP',
    },
    { ...source('LARGE', 'JPEG', 1024, 576), path: 'cms/hero-large.jpg', deviceTarget: 'ALL' },
    { ...source('LARGE', 'WEBP', 1024, 576), path: 'cms/hero-large.webp', deviceTarget: 'ALL' },
    { ...source('LARGE', 'AVIF', 1024, 576), path: 'cms/hero-large.avif', deviceTarget: 'ALL' },
    { ...source('SQUARE', 'JPEG', 800, 800), path: 'cms/hero-square.jpg', deviceTarget: 'ALL' },
  ],
  ...overrides,
});
