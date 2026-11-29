import { describe, expect, it } from 'vitest';

import type { ResolveResultDto } from '@shared/types/storefront';

import { decideRoot, safeRedirectPath } from './resolve-root';

const resolved = (overrides: Partial<ResolveResultDto>): ResolveResultDto => ({
  type: 'NOT_FOUND',
  path: '/',
  entity: null,
  redirectTo: null,
  statusCode: 404,
  ...overrides,
});
const category = (slug: string) =>
  resolved({ type: 'CATEGORY', entity: { id: slug, slug, name: slug, type: 'CATEGORY' } });

describe('decideRoot', () => {
  it('renders a category at its one-segment path', () => {
    expect(decideRoot(['sofas'], category('sofas'))).toEqual({ kind: 'category', slug: 'sofas' });
  });

  it('301s a nested path whose last segment is a category to /{last}', () => {
    expect(decideRoot(['sofas', 'fabric-sofas'], category('fabric-sofas'))).toEqual({
      kind: 'redirect',
      location: '/fabric-sofas',
      status: 301,
    });
  });

  it('301s a product slug at the root to /products/{slug}', () => {
    const product = resolved({
      type: 'PRODUCT',
      entity: { id: 'p', slug: 'teak-bed', name: 'Bed', type: 'PRODUCT' },
    });
    expect(decideRoot(['teak-bed'], product)).toEqual({
      kind: 'redirect',
      location: '/products/teak-bed',
      status: 301,
    });
  });

  it('follows the backend’s renamed-slug redirect, but only to a path on this site', () => {
    expect(decideRoot(['old'], resolved({ type: 'CATEGORY', redirectTo: '/new' }))).toEqual({
      kind: 'redirect',
      location: '/new',
      status: 301,
    });
    expect(
      decideRoot(['old'], resolved({ type: 'CATEGORY', redirectTo: 'https://evil.example/' })),
    ).toEqual({ kind: 'notFound' });
  });

  it('is a page only when the CMS has one (Prompt 07), otherwise NOT_FOUND is a 404', () => {
    expect(decideRoot(['about-us'], resolved({}), true)).toEqual({
      kind: 'page',
      slug: 'about-us',
    });
    expect(decideRoot(['about-us'], resolved({}))).toEqual({ kind: 'notFound' });
    expect(decideRoot(['a', 'about-us'], resolved({}), true)).toEqual({ kind: 'notFound' });
    expect(decideRoot(['x'], null)).toEqual({ kind: 'notFound' });
  });

  it('never claims a reserved first segment, even when a category has that slug', () => {
    expect(decideRoot(['products'], category('products'))).toEqual({ kind: 'notFound' });
    expect(decideRoot(['cart'], category('cart'))).toEqual({ kind: 'notFound' });
    expect(decideRoot([], category('sofas'))).toEqual({ kind: 'notFound' });
  });
});

describe('safeRedirectPath (open-redirect guard)', () => {
  it('keeps same-site paths, with their query', () => {
    expect(safeRedirectPath('/sofas')).toBe('/sofas');
    expect(safeRedirectPath(' /sofas?sort=NEWEST ')).toBe('/sofas?sort=NEWEST');
  });

  it.each([
    '//evil.example/x',
    '/\\evil.example',
    'https://evil.example/',
    'javascript:alert(1)',
    'sofas',
    '/so fas',
    '',
    null,
    undefined,
  ])('refuses %s', (value) => {
    expect(safeRedirectPath(value)).toBeNull();
  });
});
