import 'server-only';

import { z } from 'zod';

import { contentRoutes } from '@/lib/api/endpoints';
import { serverGet, serverGetOrNull } from '@/lib/api/server';
import { parseBlocks, type BlockImage, type CmsBlock } from '@/lib/cms/blocks';
import { cmsMedia, parsed } from '@/lib/cms/records';
import { apiDevice, type Device } from '@/lib/device';

/**
 * Prompt 07 readers for CMS content (DECISIONS D13: declared from the backend source, parsed at
 * the boundary). Every read is cached by the endpoint registry (`cms` + its own tag, 300 s,
 * per device where the API varies by device), so a warm render calls the API zero times and an
 * admin write shows in a second or two through `/_cw/revalidate`.
 */

const optionalText = z
  .string()
  .nullable()
  .optional()
  .transform((value) => value?.trim() || null)
  .catch(null);

const pageSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  type: z.string().catch('STANDARD'),
  excerpt: optionalText,
  seo: z
    .object({
      title: optionalText,
      description: optionalText,
      keywords: optionalText,
      canonicalUrl: optionalText,
      noIndex: z.boolean().catch(false),
      ogMedia: cmsMedia.nullable().catch(null),
    })
    .catch({
      title: null,
      description: null,
      keywords: null,
      canonicalUrl: null,
      noIndex: false,
      ogMedia: null,
    }),
  heroMedia: cmsMedia.nullable().catch(null),
  publishedAt: optionalText,
  updatedAt: optionalText,
  blocks: z.array(z.unknown()).catch([]),
});

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  /** STANDARD, LANDING, POLICY, HOME, CATEGORY_LANDING or HELP. */
  type: string;
  excerpt: string | null;
  seo: {
    title: string | null;
    description: string | null;
    keywords: string | null;
    canonicalUrl: string | null;
    noIndex: boolean;
    ogImage: BlockImage | null;
  };
  heroMedia: BlockImage | null;
  publishedAt: string | null;
  updatedAt: string | null;
  /** In the API's order, unknown types and malformed rows already dropped. */
  blocks: CmsBlock[];
}

function toPage(data: unknown, what: string): CmsPage | null {
  const page = parsed(pageSchema, data, what);
  if (!page) return null;
  const { seo, blocks, ...rest } = page;
  return {
    ...rest,
    seo: {
      title: seo.title,
      description: seo.description,
      keywords: seo.keywords,
      canonicalUrl: seo.canonicalUrl,
      noIndex: seo.noIndex,
      ogImage: seo.ogMedia,
    },
    blocks: parseBlocks(blocks),
  };
}

/** The published home page for a device class, or null (none published, or the API said 404). */
export async function getCmsHome(device: Device): Promise<CmsPage | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.home, {
    query: { device: apiDevice(device) },
    device,
  });
  return toPage(data, 'home page');
}

/** A live CMS page, or null: unknown, draft, archived, not yet live and expired are all 404s. */
export async function getCmsPage(slug: string, device: Device): Promise<CmsPage | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.page, {
    params: { slug },
    query: { device: apiDevice(device) },
    device,
  });
  return toPage(data, `page ${slug}`);
}

/* -------------------------------------------------------------------- FAQ */

const faqSchema = z.object({
  id: z.string(),
  faqCategoryId: z.string().nullable().catch(null),
  question: z.string().min(1),
  answer: z.string().min(1),
  visibility: z.string().catch('GLOBAL'),
  position: z.number().catch(0),
});
export type Faq = z.infer<typeof faqSchema>;

const faqGroupSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string().min(1),
  description: optionalText,
  position: z.number().catch(0),
  isActive: z.boolean().catch(true),
});
export type FaqGroup = z.infer<typeof faqGroupSchema>;

/** The API's maximum page of FAQs (`faqPublicQuerySchema`: default 50, max 100). */
const FAQ_LIMIT = 100;

/** Active FAQs in the API's order; `q` is the API's own search. */
export async function getFaqs(q?: string): Promise<Faq[]> {
  const { data } = await serverGet<unknown[]>(contentRoutes.faqs, {
    query: { limit: FAQ_LIMIT, q: q || undefined },
  });
  return (Array.isArray(data) ? data : [])
    .map((row) => parsed(faqSchema, row, 'faq'))
    .filter((faq): faq is Faq => faq !== null);
}

/** The admin's FAQ groups, active ones in their order. */
export async function getFaqGroups(): Promise<FaqGroup[]> {
  const { data } = await serverGet<unknown[]>(contentRoutes.faqCategories);
  return (Array.isArray(data) ? data : [])
    .map((row) => parsed(faqGroupSchema, row, 'faq group'))
    .filter((group): group is FaqGroup => group !== null && group.isActive)
    .sort((a, b) => a.position - b.position);
}

/* ------------------------------------------------------------ help centre */

export interface HelpCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  children: HelpCategory[];
}

export interface HelpArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
}

export interface HelpArticle extends HelpArticleSummary {
  bodyHtml: string;
  categoryId: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  related: HelpArticleSummary[];
}

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

function helpCategory(value: unknown, depth = 0): HelpCategory | null {
  if (!isRecord(value) || value.isActive === false || value.deletedAt) return null;
  const id = text(value.id);
  const slug = text(value.slug);
  const name = text(value.name);
  if (!id || !slug || !name) return null;
  return {
    id,
    slug,
    name,
    description: text(value.description),
    children:
      depth < 3 && Array.isArray(value.children)
        ? value.children
            .map((child) => helpCategory(child, depth + 1))
            .filter((child): child is HelpCategory => child !== null)
        : [],
  };
}

function articleSummary(value: unknown): HelpArticleSummary | null {
  if (!isRecord(value)) return null;
  const id = text(value.id);
  const slug = text(value.slug);
  const title = text(value.title);
  return id && slug && title ? { id, slug, title, excerpt: text(value.excerpt) } : null;
}

const summaries = (value: unknown) =>
  (Array.isArray(value) ? value : [])
    .map(articleSummary)
    .filter((article): article is HelpArticleSummary => article !== null);

/** The help centre's categories (a tree) and its featured articles. */
export async function getHelpOverview(): Promise<{
  categories: HelpCategory[];
  featured: HelpArticleSummary[];
}> {
  const data = await serverGetOrNull<unknown>(contentRoutes.help);
  const overview = isRecord(data) ? data : {};
  return {
    categories: (Array.isArray(overview.categories) ? overview.categories : [])
      .map((category) => helpCategory(category))
      .filter((category): category is HelpCategory => category !== null),
    featured: summaries(overview.featured),
  };
}

/** A help category with its articles, or null when it does not exist. */
export async function getHelpCategory(
  slug: string,
): Promise<{ category: HelpCategory; articles: HelpArticleSummary[] } | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.helpCategory, {
    params: { categorySlug: slug },
  });
  const category = helpCategory(data);
  return category && isRecord(data) ? { category, articles: summaries(data.articles) } : null;
}

/** A published help article (its body still to be sanitised on render), or null. */
export async function getHelpArticle(slug: string): Promise<HelpArticle | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.helpArticle, { params: { slug } });
  const summary = articleSummary(data);
  if (!summary || !isRecord(data)) return null;
  return {
    ...summary,
    bodyHtml: typeof data.bodyHtml === 'string' ? data.bodyHtml : '',
    categoryId: text(data.helpCategoryId),
    seoTitle: text(data.seoTitle),
    seoDescription: text(data.seoDescription),
    publishedAt: text(data.publishedAt),
    related: summaries(data.related),
  };
}
