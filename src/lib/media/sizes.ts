/**
 * The single source of every `sizes` attribute (DESIGN_LANGUAGE §3.2, from the §2.2 table).
 * A slot's frame width at each breakpoint decides which rendition the browser downloads, so
 * a component never writes its own `sizes`.
 */
export const SIZES = {
  /** Product card: 2 / 3 / 4 columns, never wider than 322 px (D1). */
  card: '(min-width: 1280px) 322px, (min-width: 1024px) 304px, (min-width: 768px) 244px, 46vw',
  /** Category / room / collection tile (4:5). */
  tile: '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 46vw',
  /** Hero and full-bleed banners. */
  hero: '100vw',
  /** PDP hero image (58 % column from 1024). */
  pdpHero: '(min-width: 1024px) 58vw, 100vw',
  /** Footer image panel: the wide container minus its gutters. */
  footerPanel: '(min-width: 1440px) 1360px, calc(100vw - 2 * var(--cw-gutter, 16px))',
  /** Store photo (3:2) in a footer or store column. */
  storePhoto: '(min-width: 1024px) 280px, (min-width: 768px) 45vw, 92vw',
  /** Fixed-size marks. */
  icon: '40px',
  avatar: '48px',
  swatch: '20px',
} as const;

export type ImageSlot = keyof typeof SIZES;

export function sizesFor(slot: ImageSlot): string {
  return SIZES[slot];
}
