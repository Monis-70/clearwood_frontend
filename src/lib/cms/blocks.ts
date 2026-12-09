import { BLOCK_TYPES, type BlockType } from '@shared/enums';
import type { ProductCardDto, PublicImageDto } from '@shared/types/storefront';

import { bannerCta, type BannerCta, type BannerCtaStyle } from '@/lib/banner';
import { serverWarnOnce } from '@/lib/log';
import type { CmsMediaDto } from '@/lib/media/cms-media';
import { safeHref } from '@/lib/urls';

import { parseBanner, parseStore, type Store } from './records';

/**
 * Prompt 07, the block model (lead decision 2). `GET /content/home` and `/content/pages/{slug}`
 * return blocks as `{id, type, position, anchorId, cssClass, config, data}`: `config` is what the
 * admin saved (tolerant: a draft can be half-filled), `data` what the backend hydrated
 * (`pageRenderer.service.ts:381-520`). Each type is read here into exactly what its renderer
 * needs; nothing is invented, and a block whose data is empty renders nothing (`renders`).
 * Unknown types are skipped (logged once on the server). Pure: the data layer and tests share it.
 */

export type BlockImage = CmsMediaDto | PublicImageDto;

export type Cta = BannerCta;

export interface HeroSlide {
  key: string;
  media: BlockImage | null;
  mobileMedia: BlockImage | null;
  alt: string | null;
  headline: string | null;
  subheadline: string | null;
  cta: Cta | null;
  textHex: string | null;
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorLocation: string | null;
  authorRole: string | null;
  quote: string;
  ratingBp: number | null;
  avatar: BlockImage | null;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

interface Base<T extends BlockType> {
  id: string;
  type: T;
  /** The admin's in-page anchor (`[a-zA-Z0-9_-]`, validated again here), or null. */
  anchorId: string | null;
  /**
   * 14C: 'dark' when the admin's CSS class names `band-dark` (HOME_CMS_RECIPE): the composition
   * may draw the block on the espresso band. Any other class is ignored, as before.
   */
  tone: 'dark' | null;
}

export type CmsBlock =
  | (Base<'HERO_SLIDER'> & { slides: HeroSlide[]; autoplayMs: number; showDots: boolean })
  | (Base<'CATEGORY_CIRCLES'> & {
      title: string | null;
      showLabels: boolean;
      categories: { id: string; slug: string; name: string; icon: BlockImage | null }[];
    })
  | (Base<'FEATURED_COLLECTION'> & {
      title: string | null;
      showViewAll: boolean;
      collection: {
        slug: string;
        name: string;
        description: string | null;
        banner: BlockImage | null;
      } | null;
      products: ProductCardDto[];
    })
  | (Base<'PRODUCT_GRID'> & {
      title: string | null;
      subtitle: string | null;
      columns: number;
      products: ProductCardDto[];
    })
  | (Base<'PRODUCT_CAROUSEL'> & {
      title: string | null;
      subtitle: string | null;
      showViewAll: boolean;
      collectionId: string | null;
      categoryId: string | null;
      products: ProductCardDto[];
    })
  | (Base<'BANNER_SPLIT'> & {
      panels: {
        key: string;
        media: BlockImage | null;
        headline: string | null;
        subheadline: string | null;
        cta: Cta | null;
      }[];
    })
  | (Base<'BANNER_FULL'> & {
      media: BlockImage | null;
      mobileMedia: BlockImage | null;
      alt: string | null;
      headline: string | null;
      subheadline: string | null;
      cta: Cta | null;
    })
  | (Base<'COUNTDOWN_DEAL'> & {
      headline: string | null;
      subheadline: string | null;
      /** Milliseconds since the epoch, from the block's `endsAt`; null when it does not parse. */
      endsAt: number | null;
      collection: { slug: string; name: string } | null;
      products: ProductCardDto[];
    })
  | (Base<'USP_STRIP'> & {
      items: { key: string; title: string; subtitle: string | null; media: BlockImage | null }[];
    })
  | (Base<'RICH_TEXT'> & { html: string; align: 'LEFT' | 'CENTER'; maxWidthPx: number | null })
  | (Base<'IMAGE_WITH_TEXT'> & {
      media: BlockImage | null;
      imagePosition: 'LEFT' | 'RIGHT';
      headline: string | null;
      body: string | null;
      cta: Cta | null;
    })
  | (Base<'VIDEO_EMBED'> & {
      embedUrl: string | null;
      caption: string | null;
      poster: BlockImage | null;
    })
  | (Base<'TESTIMONIALS'> & { title: string | null; items: Testimonial[] })
  | (Base<'FAQ_ACCORDION'> & { title: string | null; faqs: FaqItem[] })
  | (Base<'TRUST_BADGES'> & {
      items: { key: string; label: string; caption: string | null; media: BlockImage | null }[];
    })
  | (Base<'STORE_LOCATOR'> & { title: string | null; stores: Store[] })
  | Base<'NEWSLETTER_SIGNUP'>
  | (Base<'LEAD_FORM_CTA'> & {
      formKey: string | null;
      headline: string | null;
      subheadline: string | null;
      buttonLabel: string;
      media: BlockImage | null;
    })
  | (Base<'INSTAGRAM_GRID'> & {
      title: string | null;
      handle: string | null;
      items: { key: string; media: BlockImage; href: string | null }[];
    })
  | (Base<'BRAND_STRIP'> & {
      title: string | null;
      brands: { id: string; name: string; logo: BlockImage | null }[];
    })
  | (Base<'SPACER'> & { heightPx: number; showDivider: boolean })
  | (Base<'CUSTOM_HTML'> & { html: string });

export type BlockOf<T extends BlockType> = Extract<CmsBlock, { type: T }>;

/* ------------------------------------------------------------ tolerant readers */

type Rec = Record<string, unknown>;

const isRecord = (value: unknown): value is Rec =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const rec = (value: unknown): Rec => (isRecord(value) ? value : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;
const int = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;
const flag = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;
const ids = (value: unknown): string[] =>
  list(value).filter((entry): entry is string => typeof entry === 'string' && entry.length > 0);

/** Block media and banner/store images both carry `sources[]`; anything else is no image. */
function image(value: unknown): BlockImage | null {
  return isRecord(value) && Array.isArray(value.sources) ? (value as unknown as BlockImage) : null;
}

const card = (value: unknown): value is ProductCardDto =>
  isRecord(value) && typeof value.slug === 'string' && typeof value.name === 'string';
const cards = (value: unknown): ProductCardDto[] => list(value).filter(card);

const ANCHOR = /^[a-zA-Z0-9_-]{1,60}$/;

function cta(entry: Rec, style?: unknown): Cta | null {
  const ctaStyle =
    style === 'PRIMARY' || style === 'SECONDARY' || style === 'LINK'
      ? (style as BannerCtaStyle)
      : null;
  return bannerCta({ ctaLabel: text(entry.ctaLabel), ctaUrl: text(entry.ctaUrl), ctaStyle });
}

/** The hero's slides: the block's own slides in their order, then the HOME_HERO banners. */
function heroSlides(config: Rec, data: Rec): HeroSlide[] {
  const own = list(data.slides).length > 0 ? list(data.slides) : list(config.slides);
  const slides: HeroSlide[] = own.map((raw, index) => {
    const slide = rec(raw);
    return {
      key: `slide-${index}`,
      media: image(slide.media),
      mobileMedia: image(slide.mobileMedia),
      alt: text(slide.altText),
      headline: text(slide.headline),
      subheadline: text(slide.subheadline),
      cta: cta(slide),
      textHex: text(slide.textHex),
    };
  });
  for (const raw of list(data.banners)) {
    const banner = parseBanner(raw, 'hero banner');
    if (!banner) continue;
    slides.push({
      key: `banner-${banner.id}`,
      media: banner.media,
      mobileMedia: banner.mobileMedia,
      alt: text(banner.altText),
      headline: text(banner.headline),
      subheadline: text(banner.subheadline),
      cta: bannerCta(banner),
      textHex: text(banner.textHex),
    });
  }
  return slides.filter((slide) => slide.media || slide.headline);
}

/**
 * TESTIMONIALS: `testimonialIds`, else `featuredOnly`, then `limit`. The API applies them since
 * BC-20 was fixed (backend d75b0f7); applying them again keeps the block right on an older API.
 */
export function pickTestimonials(config: Rec, rows: unknown): Testimonial[] {
  const valid = list(rows)
    .map(rec)
    .filter((row) => typeof row.id === 'string' && text(row.authorName) && text(row.quote));
  const chosen = ids(config.testimonialIds);
  const picked =
    chosen.length > 0
      ? chosen.flatMap((id) => valid.filter((row) => row.id === id))
      : flag(config.featuredOnly, true)
        ? valid.filter((row) => row.isFeatured === true)
        : valid;
  return picked.slice(0, int(config.limit, 6, 1, 24)).map((row) => ({
    id: row.id as string,
    authorName: text(row.authorName) as string,
    authorLocation: text(row.authorLocation),
    authorRole: text(row.authorRole),
    quote: text(row.quote) as string,
    ratingBp: typeof row.ratingBp === 'number' ? row.ratingBp : null,
    avatar: image(row.avatar),
  }));
}

/**
 * STORE_LOCATOR: `storeIds`, when set, chooses and orders the stores. The API does it too since
 * BC-20 was fixed (backend d75b0f7); applying it again keeps the block right on an older API.
 */
export function pickStores(config: Rec, rows: unknown): Store[] {
  const stores = list(rows)
    .map(parseStore)
    .filter((store): store is Store => store !== null);
  const chosen = ids(config.storeIds);
  return chosen.length > 0
    ? chosen.flatMap((id) => stores.filter((store) => store.id === id))
    : stores;
}

const VIDEO_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
]);

/** An embeddable video address: https on the backend's iframe allow-list, else nothing. */
export function embeddableVideo(url: unknown): string | null {
  const value = text(url);
  if (!value) return null;
  try {
    const parsedUrl = new URL(value);
    return parsedUrl.protocol === 'https:' && VIDEO_HOSTS.has(parsedUrl.hostname)
      ? parsedUrl.toString()
      : null;
  } catch {
    return null;
  }
}

function read(
  type: BlockType,
  base: { id: string; anchorId: string | null; tone: 'dark' | null },
  config: Rec,
  data: Rec,
): CmsBlock {
  switch (type) {
    case 'HERO_SLIDER':
      return {
        ...base,
        type,
        slides: heroSlides(config, data),
        autoplayMs: int(config.autoplayMs, 6_000, 0, 30_000),
        showDots: flag(config.showDots, true),
      };
    case 'CATEGORY_CIRCLES':
      return {
        ...base,
        type,
        title: text(config.title),
        showLabels: flag(config.showLabels, true),
        categories: list(data.categories)
          .map(rec)
          .filter((row) => typeof row.id === 'string' && text(row.slug) && text(row.name))
          .map((row) => ({
            id: row.id as string,
            slug: text(row.slug) as string,
            name: text(row.name) as string,
            icon: image(row.icon),
          })),
      };
    case 'FEATURED_COLLECTION': {
      const collection = rec(data.collection);
      return {
        ...base,
        type,
        title: text(config.title),
        showViewAll: flag(config.showViewAll, true),
        collection:
          text(collection.slug) && text(collection.name)
            ? {
                slug: text(collection.slug) as string,
                name: text(collection.name) as string,
                description: text(collection.description),
                banner: image(collection.banner),
              }
            : null,
        products: cards(data.products).slice(0, int(config.limit, 8, 2, 24)),
      };
    }
    case 'PRODUCT_GRID':
      return {
        ...base,
        type,
        title: text(config.title),
        subtitle: text(config.subtitle),
        columns: int(config.columns, 4, 2, 6),
        products: cards(data.products).slice(0, int(config.limit, 8, 2, 48)),
      };
    case 'PRODUCT_CAROUSEL':
      return {
        ...base,
        type,
        title: text(config.title),
        subtitle: text(config.subtitle),
        showViewAll: flag(config.showViewAll, true),
        // "View all" goes to the source only when the products were not hand-picked.
        collectionId: ids(config.productIds).length === 0 ? text(config.collectionId) : null,
        categoryId:
          ids(config.productIds).length === 0 && !text(config.collectionId)
            ? text(config.categoryId)
            : null,
        products: cards(data.products).slice(0, int(config.limit, 12, 2, 48)),
      };
    case 'BANNER_SPLIT':
      return {
        ...base,
        type,
        panels: (list(data.panels).length > 0 ? list(data.panels) : list(config.panels))
          .map(rec)
          .map((panel, index) => ({
            key: `panel-${index}`,
            media: image(panel.media),
            headline: text(panel.headline),
            subheadline: text(panel.subheadline),
            cta: cta(panel),
          }))
          .filter((panel) => panel.media || panel.headline)
          .slice(0, 2),
      };
    case 'BANNER_FULL':
      return {
        ...base,
        type,
        media: image(data.media),
        mobileMedia: image(data.mobileMedia),
        alt: text(config.altText),
        headline: text(config.headline),
        subheadline: text(config.subheadline),
        cta: cta(config),
      };
    case 'COUNTDOWN_DEAL': {
      const collection = rec(data.collection);
      const endsAt = text(config.endsAt) ? Date.parse(config.endsAt as string) : Number.NaN;
      return {
        ...base,
        type,
        headline: text(config.headline),
        subheadline: text(config.subheadline),
        endsAt: Number.isFinite(endsAt) ? endsAt : null,
        collection:
          text(collection.slug) && text(collection.name)
            ? { slug: text(collection.slug) as string, name: text(collection.name) as string }
            : null,
        products: cards(data.products).slice(0, int(config.limit, 8, 2, 24)),
      };
    }
    case 'USP_STRIP':
      return {
        ...base,
        type,
        items: (list(data.items).length > 0 ? list(data.items) : list(config.items))
          .map(rec)
          .filter((item) => text(item.title))
          .map((item, index) => ({
            key: `item-${index}`,
            title: text(item.title) as string,
            subtitle: text(item.subtitle),
            media: image(item.media),
          })),
      };
    case 'RICH_TEXT':
      return {
        ...base,
        type,
        html: typeof config.html === 'string' ? config.html : '',
        align: config.align === 'CENTER' ? 'CENTER' : 'LEFT',
        maxWidthPx:
          typeof config.maxWidthPx === 'number' ? int(config.maxWidthPx, 720, 320, 1600) : null,
      };
    case 'IMAGE_WITH_TEXT':
      return {
        ...base,
        type,
        media: image(data.media),
        imagePosition: config.imagePosition === 'RIGHT' ? 'RIGHT' : 'LEFT',
        headline: text(config.headline),
        body: text(config.body),
        cta: cta(config),
      };
    case 'VIDEO_EMBED':
      return {
        ...base,
        type,
        embedUrl: embeddableVideo(config.url),
        caption: text(config.caption),
        poster: image(data.media),
      };
    case 'TESTIMONIALS':
      return {
        ...base,
        type,
        title: text(config.title),
        items: pickTestimonials(config, data.testimonials),
      };
    case 'FAQ_ACCORDION':
      return {
        ...base,
        type,
        title: text(config.title),
        faqs: list(data.faqs)
          .map(rec)
          .filter((row) => typeof row.id === 'string' && text(row.question) && text(row.answer))
          .map((row) => ({
            id: row.id as string,
            question: text(row.question) as string,
            answer: text(row.answer) as string,
          }))
          .slice(0, int(config.limit, 6, 1, 30)),
      };
    case 'TRUST_BADGES':
      return {
        ...base,
        type,
        items: (list(data.items).length > 0 ? list(data.items) : list(config.items))
          .map(rec)
          .filter((item) => text(item.label))
          .map((item, index) => ({
            key: `badge-${index}`,
            label: text(item.label) as string,
            caption: text(item.caption),
            media: image(item.media),
          })),
      };
    case 'STORE_LOCATOR':
      return { ...base, type, title: text(config.title), stores: pickStores(config, data.stores) };
    case 'NEWSLETTER_SIGNUP':
      return { ...base, type };
    case 'LEAD_FORM_CTA':
      return {
        ...base,
        type,
        formKey: text(config.leadFormKey),
        headline: text(config.headline),
        subheadline: text(config.subheadline),
        buttonLabel: text(config.buttonLabel) ?? 'Enquire now',
        media: image(data.media),
      };
    case 'INSTAGRAM_GRID':
      return {
        ...base,
        type,
        title: text(config.title),
        handle: text(config.handle),
        items: list(data.items)
          .map(rec)
          .flatMap((item, index) => {
            const media = image(item.media);
            return media
              ? [{ key: `post-${index}`, media, href: safeHref(text(item.linkUrl)) }]
              : [];
          }),
      };
    case 'BRAND_STRIP':
      return {
        ...base,
        type,
        title: text(config.title),
        brands: list(data.brands)
          .map(rec)
          .filter((row) => typeof row.id === 'string' && text(row.name))
          .map((row) => ({
            id: row.id as string,
            name: text(row.name) as string,
            logo: image(row.logo),
          })),
      };
    case 'SPACER':
      return {
        ...base,
        type,
        heightPx: int(config.heightPx, 48, 4, 200),
        showDivider: flag(config.showDivider, false),
      };
    case 'CUSTOM_HTML':
      return { ...base, type, html: typeof config.html === 'string' ? config.html : '' };
  }
}

const KNOWN: ReadonlySet<string> = new Set(BLOCK_TYPES);

/** The one CSS class the storefront reads from a block (14C): `band-dark`, among any others. */
function toneOf(cssClass: unknown): 'dark' | null {
  return typeof cssClass === 'string' && cssClass.split(/\s+/).includes('band-dark')
    ? 'dark'
    : null;
}

/** One API block, or null for an unknown type (logged once on the server) or a malformed row. */
export function parseBlock(raw: unknown): CmsBlock | null {
  if (!isRecord(raw) || typeof raw.type !== 'string' || typeof raw.id !== 'string') return null;
  if (!KNOWN.has(raw.type)) {
    serverWarnOnce(`cms: a block of unknown type "${raw.type.slice(0, 40)}" was skipped.`);
    return null;
  }
  const anchor =
    typeof raw.anchorId === 'string' && ANCHOR.test(raw.anchorId) ? raw.anchorId : null;
  return read(
    raw.type as BlockType,
    { id: raw.id, anchorId: anchor, tone: toneOf(raw.cssClass) },
    rec(raw.config),
    rec(raw.data),
  );
}

/** The page's blocks in the API's order (it sorts by position), unknown and malformed ones dropped. */
export function parseBlocks(raw: unknown): CmsBlock[] {
  return list(raw)
    .map(parseBlock)
    .filter((block): block is CmsBlock => block !== null);
}

/**
 * Whether a block shows anything (lead decision 2: empty data renders nothing, never an empty
 * frame). HTML blocks are checked again after sanitising, where an all-stripped body is empty too.
 */
export function renders(block: CmsBlock): boolean {
  switch (block.type) {
    case 'HERO_SLIDER':
      return block.slides.length > 0;
    case 'CATEGORY_CIRCLES':
      return block.categories.length > 0;
    case 'FEATURED_COLLECTION':
      return block.collection !== null && block.products.length > 0;
    case 'PRODUCT_GRID':
    case 'PRODUCT_CAROUSEL':
      return block.products.length > 0;
    case 'BANNER_SPLIT':
      return block.panels.length > 0;
    case 'BANNER_FULL':
      return block.media !== null;
    case 'COUNTDOWN_DEAL':
      return block.endsAt !== null && block.products.length > 0;
    case 'USP_STRIP':
    case 'TRUST_BADGES':
      return block.items.length > 0;
    case 'RICH_TEXT':
    case 'CUSTOM_HTML':
      return block.html.trim().length > 0;
    case 'IMAGE_WITH_TEXT':
      return Boolean(block.headline || block.body || block.media);
    case 'VIDEO_EMBED':
      return block.embedUrl !== null;
    case 'TESTIMONIALS':
      return block.items.length > 0;
    case 'FAQ_ACCORDION':
      return block.faqs.length > 0;
    case 'STORE_LOCATOR':
      return block.stores.length > 0;
    case 'NEWSLETTER_SIGNUP':
      // Lead decision 2: nothing until a newsletter API exists (RULES §3.3).
      return false;
    case 'LEAD_FORM_CTA':
      return block.formKey !== null && block.headline !== null;
    case 'INSTAGRAM_GRID':
      return block.items.length > 0;
    case 'BRAND_STRIP':
      return block.brands.length > 0;
    case 'SPACER':
      return true;
  }
}

/** A block worth a page: it renders and is more than breathing room. */
export function isSubstantive(block: CmsBlock): boolean {
  return block.type !== 'SPACER' && renders(block);
}
