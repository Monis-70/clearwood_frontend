/**
 * The single source of every `sizes` attribute (DESIGN_LANGUAGE §3.2, from the §2.2 table).
 * A slot's frame width at each breakpoint decides which rendition the browser downloads, so
 * a component never writes its own `sizes`. Lengths only: a `sizes` attribute cannot read CSS
 * custom properties, so the gutters (16 / 20 / 24 / 32 / 40 px from 375 / 480 / 768 / 1024 / 1280)
 * are written out.
 */
export const SIZES = {
  /** Product card: 2 / 3 / 4 columns, never wider than 322 px (D1). */
  card: '(min-width: 1280px) 322px, (min-width: 1024px) 304px, (min-width: 768px) 244px, 46vw',
  /**
   * Category tile (4:5) in the home rail: 46 % of the wide container on phones, 30 % from 640,
   * 4.5 visible from 1024 (`(100 % − 3 gaps) / 4.5`), 286 px at the 1360 px container.
   */
  tile: '(min-width: 1440px) 287px, (min-width: 1024px) calc(22.3vw - 30px), (min-width: 640px) 30vw, 44vw',
  /**
   * BC-11: a landing's sub-category tile (4:5), drawn from 768 (chips below): 30 % of the wide
   * container to 1023, 5.5 visible from 1024 (`(100 % − 4 gaps) / 5.5`), 230 px at the 1360 px
   * container.
   */
  subTile: '(min-width: 1440px) 230px, (min-width: 1024px) calc(18.2vw - 30px), calc(30vw - 14px)',
  /** BC-11: a 4:5 tile in the 2 / 3 / 4-column grid of `/collections`, 322 px at 1360 px. */
  gridTile:
    '(min-width: 1440px) 322px, (min-width: 1024px) calc(25vw - 36px), (min-width: 768px) calc(33.3vw - 29px), calc(50vw - 26px)',
  /** Hero and full-bleed banners. */
  hero: '100vw',
  /** PDP hero image (58 % column from 1024). */
  pdpHero: '(min-width: 1024px) 58vw, 100vw',
  /** PDP gallery images after the first: pairs in the 58 % column; full-bleed slides on phones. */
  pdpPair: '(min-width: 1024px) 29vw, 100vw',
  /** PDP thumbnails (64 px squares) and the dimension sheet. */
  pdpThumb: '64px',
  /** Prompt 09: a cart line's square (96 px on phones, 120 px from 768). */
  cartLine: '(min-width: 768px) 120px, 96px',
  pdpSheet: '(min-width: 1024px) 640px, 92vw',
  /** The lightbox: the whole viewport, so the largest rendition wins on large screens. */
  lightbox: '100vw',
  /** Footer image panel, alone: the wide container minus its gutters. */
  footerPanel:
    '(min-width: 1440px) 1360px, (min-width: 1280px) calc(100vw - 80px), (min-width: 1024px) calc(100vw - 64px), (min-width: 768px) calc(100vw - 48px), (min-width: 480px) calc(100vw - 40px), calc(100vw - 32px)',
  /** Footer image panel beside its text (7 of 12 columns from 768). */
  footerPanelSplit:
    '(min-width: 1440px) 794px, (min-width: 1024px) calc(58.4vw - 38px), (min-width: 768px) calc(58.4vw - 28px), (min-width: 480px) calc(100vw - 40px), calc(100vw - 32px)',
  /** Store photo (3:2) in a footer or store column. */
  storePhoto: '(min-width: 1024px) 280px, (min-width: 768px) 45vw, 92vw',
  /** Prompt 07: half of the wide container from 768 (image with text, split banners, CTAs). */
  half: '(min-width: 1440px) 660px, (min-width: 768px) calc(50vw - 48px), calc(100vw - 32px)',
  /** Prompt 07: Instagram-style squares, 3 across on phones, 6 from 768. */
  insta: '(min-width: 1440px) 220px, (min-width: 768px) 16vw, 33vw',
  /** Prompt 07: a brand logo in its 128 × 48 box. */
  logo: '128px',
  /** Fixed-size marks. */
  icon: '40px',
  avatar: '48px',
  swatch: '20px',
} as const;

export type ImageSlot = keyof typeof SIZES;

export function sizesFor(slot: ImageSlot): string {
  return SIZES[slot];
}
