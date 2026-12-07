import { describe, expect, it } from 'vitest';

import { cmsMedia } from '@/tests/fixtures/media';

import { cmsPageMetadata } from './seo';

const SITE = 'https://clearwood.example';
const page = (seo: object = {}, extra: object = {}) => ({
  slug: 'about-us',
  title: 'About us',
  excerpt: 'Who we are.',
  seo: {
    title: 'About us',
    description: null,
    keywords: null,
    canonicalUrl: null,
    noIndex: false,
    ogImage: null,
    ...seo,
  },
  ...extra,
});

describe('cmsPageMetadata', () => {
  it('uses the template for the plain title, the SEO title as written, the excerpt as fallback', () => {
    const plain = cmsPageMetadata(page(), {
      indexable: true,
      siteUrl: SITE,
      siteName: 'ClearWood',
    });
    expect(plain.title).toBe('About us');
    expect(plain.description).toBe('Who we are.');
    expect(plain.alternates?.canonical).toBe('/about-us');
    expect(plain.robots).toBeUndefined();
    const custom = cmsPageMetadata(page({ title: 'Our workshop, since 2009', description: 'D' }), {
      indexable: true,
      siteUrl: SITE,
      siteName: 'ClearWood',
    });
    expect(custom.title).toEqual({ absolute: 'Our workshop, since 2009' });
    expect(custom.description).toBe('D');
  });

  it('keeps an admin canonical only on this site', () => {
    const canonical = (canonicalUrl: string) =>
      cmsPageMetadata(page({ canonicalUrl }), {
        indexable: true,
        siteUrl: SITE,
        siteName: 'ClearWood',
      }).alternates?.canonical;
    expect(canonical('/our-story')).toBe('/our-story');
    expect(canonical('https://clearwood.example/our-story?x=1')).toBe('/our-story?x=1');
    expect(canonical('https://elsewhere.example/our-story')).toBe('/about-us');
    expect(canonical('//elsewhere.example/x')).toBe('/about-us');
  });

  it('noindexes on request without turning indexing on outside production', () => {
    expect(
      cmsPageMetadata(page({ noIndex: true }), {
        indexable: true,
        siteUrl: SITE,
        siteName: 'ClearWood',
      }).robots,
    ).toEqual({ index: false, follow: true });
    expect(
      cmsPageMetadata(page({ noIndex: true }), {
        indexable: false,
        siteUrl: SITE,
        siteName: 'ClearWood',
      }).robots,
    ).toEqual({ index: false, follow: false });
  });

  it('shares the OG image the API sent', () => {
    const meta = cmsPageMetadata(page({ ogImage: cmsMedia() }), {
      indexable: true,
      siteUrl: SITE,
      siteName: 'ClearWood',
    });
    const images = meta.openGraph?.images as { url: string }[];
    expect(images[0]?.url).toMatch(/^https?:\/\//);
  });

  it('shares its own title, words and address without an image too (14A Q5)', () => {
    const meta = cmsPageMetadata(page({ canonicalUrl: '/our-story' }), {
      indexable: true,
      siteUrl: SITE,
      siteName: 'ClearWood',
    });
    expect(meta.openGraph).toMatchObject({
      type: 'website',
      siteName: 'ClearWood',
      title: 'About us',
      description: 'Who we are.',
      url: '/our-story',
    });
  });
});
