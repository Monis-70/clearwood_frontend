import { describe, expect, it } from 'vitest';

import {
  absoluteUrl,
  categoryPath,
  collectionPath,
  helpArticlePath,
  isExternalHref,
  lastSegment,
  navItemHref,
  pagePath,
  productPath,
  safeHref,
} from './urls';

const node = (overrides: Partial<Parameters<typeof navItemHref>[0]>) => ({
  type: 'URL' as const,
  url: null,
  categorySlug: null,
  collectionSlug: null,
  ...overrides,
});

describe('canonical paths', () => {
  it('matches the backend canonicals', () => {
    expect(productPath('teak-bed')).toBe('/products/teak-bed');
    expect(categoryPath('sofas')).toBe('/sofas');
    expect(collectionPath('monsoon-edit')).toBe('/collections/monsoon-edit');
    expect(pagePath('about-us')).toBe('/about-us');
    expect(pagePath('home')).toBe('/');
    expect(helpArticlePath('returns')).toBe('/help/articles/returns');
  });

  it('encodes each slug once', () => {
    expect(productPath('a b/c')).toBe('/products/a%20b%2Fc');
  });

  it('takes the last segment of nested category paths', () => {
    expect(lastSegment('/sofas/fabric-sofas')).toBe('fabric-sofas');
    expect(lastSegment('sofas/')).toBe('sofas');
    expect(lastSegment('/')).toBe('');
  });

  it('builds absolute URLs from NEXT_PUBLIC_SITE_URL', () => {
    expect(absoluteUrl('/products/teak-bed')).toBe('http://localhost:3001/products/teak-bed');
  });

  it('refuses to build absolute URLs without a site URL', () => {
    const saved = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    try {
      expect(() => absoluteUrl('/')).toThrow('NEXT_PUBLIC_SITE_URL');
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = saved;
    }
  });
});

describe('navItemHref', () => {
  it('builds CATEGORY links from the slug, never from the API url', () => {
    expect(navItemHref(node({ type: 'CATEGORY', url: '/c/sofas', categorySlug: 'sofas' }))).toBe(
      '/sofas',
    );
    expect(navItemHref(node({ type: 'CATEGORY', url: '/c/sofas' }))).toBeNull();
  });

  it('builds COLLECTION links from the slug', () => {
    expect(navItemHref(node({ type: 'COLLECTION', collectionSlug: 'new-in' }))).toBe(
      '/collections/new-in',
    );
    expect(navItemHref(node({ type: 'COLLECTION' }))).toBeNull();
  });

  it('gives LEAD_FORM no href (it opens the enquiry dialog)', () => {
    expect(navItemHref(node({ type: 'LEAD_FORM', url: '/whatever' }))).toBeNull();
  });

  it('uses the admin url for URL and PAGE items when it is safe', () => {
    expect(navItemHref(node({ type: 'URL', url: '/about-us' }))).toBe('/about-us');
    expect(navItemHref(node({ type: 'PAGE', url: 'https://maps.example.test/x' }))).toBe(
      'https://maps.example.test/x',
    );
    expect(navItemHref(node({ type: 'URL', url: 'javascript:alert(1)' }))).toBeNull();
    expect(navItemHref(node({ type: 'URL', url: null }))).toBeNull();
  });
});

describe('safeHref', () => {
  it('allows site-relative, http(s), mailto and tel links only', () => {
    expect(safeHref('/contact')).toBe('/contact');
    expect(safeHref(' tel:+910000000000 ')).toBe('tel:+910000000000');
    expect(safeHref('mailto:someone@example.test')).toBe('mailto:someone@example.test');
    expect(safeHref('//evil.test/x')).toBeNull();
    expect(safeHref('data:text/html,x')).toBeNull();
    expect(safeHref('')).toBeNull();
    expect(safeHref(undefined)).toBeNull();
  });

  it('spots external links', () => {
    expect(isExternalHref('https://example.test')).toBe(true);
    expect(isExternalHref('/sofas')).toBe(false);
  });
});
