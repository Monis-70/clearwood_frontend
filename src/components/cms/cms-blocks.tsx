import type { ReactNode } from 'react';

import type { BlockType } from '@shared/enums';

import type { BlockOf, CmsBlock } from '@/lib/cms/blocks';
import { renders } from '@/lib/cms/blocks';
import { getCategoryTree, getCollections } from '@/lib/data/catalog';
import { getSettings } from '@/lib/data/settings';

import {
  CategoryCircles,
  CountdownDeal,
  FeaturedCollection,
  ProductCarousel,
  ProductGrid,
} from './commerce-blocks';
import {
  BannerFull,
  BannerSplit,
  BrandStrip,
  CustomHtml,
  FaqAccordion,
  ImageWithText,
  InstagramGrid,
  LeadFormCta,
  RichText,
  Spacer,
  StoreLocator,
  Testimonials,
  TrustBadges,
  UspStrip,
  VideoEmbed,
} from './content-blocks';
import type { BlockContext } from './context';
import { HeroSlider } from './hero';

type Renderer<T extends BlockType> = (props: {
  block: BlockOf<T>;
  ctx: BlockContext;
}) => ReactNode | Promise<ReactNode>;

/**
 * THE block registry (Prompt 07, lead decision 2): one renderer per type in the pinned contracts.
 * Typed by `BlockType`, so a type added to the contracts without a renderer fails to compile.
 * NEWSLETTER_SIGNUP renders nothing until a newsletter API exists.
 */
const RENDERERS: { readonly [T in BlockType]: Renderer<T> } = {
  HERO_SLIDER: ({ block, ctx }) => <HeroSlider block={block} priority={ctx.priority} />,
  CATEGORY_CIRCLES: CategoryCircles,
  FEATURED_COLLECTION: FeaturedCollection,
  PRODUCT_GRID: ProductGrid,
  PRODUCT_CAROUSEL: ProductCarousel,
  BANNER_SPLIT: BannerSplit,
  BANNER_FULL: BannerFull,
  COUNTDOWN_DEAL: CountdownDeal,
  USP_STRIP: UspStrip,
  RICH_TEXT: RichText,
  IMAGE_WITH_TEXT: ImageWithText,
  VIDEO_EMBED: VideoEmbed,
  TESTIMONIALS: Testimonials,
  FAQ_ACCORDION: FaqAccordion,
  TRUST_BADGES: TrustBadges,
  STORE_LOCATOR: StoreLocator,
  NEWSLETTER_SIGNUP: () => null,
  LEAD_FORM_CTA: LeadFormCta,
  INSTAGRAM_GRID: InstagramGrid,
  BRAND_STRIP: BrandStrip,
  SPACER: Spacer,
  CUSTOM_HTML: CustomHtml,
};

/** Blocks drawn edge to edge, outside the band rhythm. */
const FULL_BLEED: ReadonlySet<BlockType> = new Set(['HERO_SLIDER', 'BANNER_FULL', 'SPACER']);
/** Blocks the composition puts on a cream band when the rhythm allows (§6.4). */
const PREFERS_CREAM: ReadonlySet<BlockType> = new Set([
  'USP_STRIP',
  'TRUST_BADGES',
  'TESTIMONIALS',
  'LEAD_FORM_CTA',
]);

/**
 * 14C (L11): the blocks the admin may put on the espresso band (CSS class `band-dark`), each drawn
 * through a band-aware section. The first such block of a page gets it; at most one per page.
 */
const MAY_GO_DARK: ReadonlySet<BlockType> = new Set([
  'IMAGE_WITH_TEXT',
  'RICH_TEXT',
  'TESTIMONIALS',
  'USP_STRIP',
  'BANNER_SPLIT',
]);

/** id → slug from collections and the category tree, read only when a carousel needs them. */
async function viewAllSources(blocks: readonly CmsBlock[]) {
  const carousels = blocks.filter(
    (block): block is BlockOf<'PRODUCT_CAROUSEL'> =>
      block.type === 'PRODUCT_CAROUSEL' && block.showViewAll,
  );
  const [collections, tree] = await Promise.all([
    carousels.some((block) => block.collectionId) ? getCollections().catch(() => []) : [],
    carousels.some((block) => block.categoryId) ? getCategoryTree().catch(() => []) : [],
  ]);
  const categories = new Map<string, string>();
  const walk = (nodes: typeof tree, depth = 0) => {
    for (const node of nodes) {
      categories.set(node.id, node.slug);
      if (depth < 6) walk(node.children ?? [], depth + 1);
    }
  };
  walk(tree);
  return {
    collections: new Map(collections.map((collection) => [collection.id, collection.slug])),
    categories,
  };
}

/**
 * A page's blocks in the admin's order (lead decisions 1, 2 and 9): a block whose data is empty
 * renders nothing; section bands alternate so no two cream bands touch (§6.1); the first hero's
 * first slide is the page's one priority image (when `priority`).
 */
export async function CmsBlocks({
  blocks,
  priority = true,
  pageTitle,
}: {
  blocks: readonly CmsBlock[];
  priority?: boolean;
  pageTitle?: string;
}) {
  const visible = blocks.filter(renders);
  if (visible.length === 0) return null;
  const [settings, sources] = await Promise.all([getSettings(), viewAllSources(visible)]);
  const monogram = settings.name?.charAt(0) ?? null;
  let heroSeen = false;
  let darkSeen = false;
  const recent: ('bg' | 'alt')[] = [];
  return visible.map((block, index) => {
    const isFirstHero = block.type === 'HERO_SLIDER' && !heroSeen;
    if (block.type === 'HERO_SLIDER') heroSeen = true;
    let band: BlockContext['band'] = 'bg';
    if (block.tone === 'dark' && !darkSeen && MAY_GO_DARK.has(block.type)) {
      // A tint in the rhythm: the blocks either side stay on paper.
      band = 'dark';
      darkSeen = true;
      recent.push('alt');
    } else if (!FULL_BLEED.has(block.type)) {
      const cream = PREFERS_CREAM.has(block.type) && !recent.slice(-2).includes('alt');
      band = cream ? 'alt' : 'bg';
      recent.push(band);
    }
    const ctx: BlockContext = {
      sectionId: block.anchorId ?? `block-${block.id}`,
      band,
      priority: priority && isFirstHero,
      showSavings: settings.showSavingsBadge,
      monogram,
      collectionSlugs: sources.collections,
      categorySlugs: sources.categories,
      // Only the page's opening block may repeat the title as its first heading.
      pageTitle: index === 0 ? pageTitle : undefined,
    };
    // Indexing the registry by the block's own type pairs each block with its renderer.
    const Render = RENDERERS[block.type] as Renderer<BlockType>;
    return <Render key={block.id} block={block} ctx={ctx} />;
  });
}
