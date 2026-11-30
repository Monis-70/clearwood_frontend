import 'server-only';

import sanitizeHtml from 'sanitize-html';

/**
 * RULES §8: CMS HTML (FAQ answers today; RICH_TEXT, CUSTOM_HTML and help articles in Prompt 07)
 * is rendered only after a server-side re-sanitise with the backend's own allowlist
 * (`backend/src/modules/cms/htmlSanitizer.ts`, mirrored here). The backend sanitises at write
 * time; this second pass means a bad row, a restored backup or a bypassed admin write can never
 * reach a shopper's browser as live markup. Server only: it never ships to the client.
 */
export const DEFAULT_IFRAME_HOSTS = [
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
] as const;

// prettier-ignore
const ALLOWED_TAGS = [
  'p', 'br', 'hr', 'div', 'span', 'section', 'article',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'mark', 'small',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'blockquote', 'pre', 'code',
  'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  'iframe',
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions['allowedAttributes'] = {
  // No `class` (unlike the backend): the storefront's utility classes would otherwise be
  // reachable from admin HTML (`fixed inset-0` over the page); the prose styles come from the
  // container instead.
  '*': ['id', 'dir', 'lang', 'title'],
  a: ['href', 'name', 'target', 'rel', 'data-prefetch', 'data-cms-link'],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'loading'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
  col: ['span'],
};

export interface SanitizeOptions {
  /** Drop iframes entirely (FAQ answers and help articles have no reason to embed anything). */
  allowIframes?: boolean;
  /**
   * The page's own title: a leading heading that repeats it is dropped, so the page shows its
   * `h1` once (policy pages often begin their body with their own title).
   */
  pageTitle?: string;
}

/**
 * Prompt 07, lead decision 4: a link to this site (a path, or an absolute URL of the site) stays
 * in the app: it becomes a path, loses `target`, and is marked for hover prefetch and soft
 * navigation; any other http(s) link gets `rel="noopener noreferrer"` (plus `nofollow` with
 * `target=_blank`, as the backend does); `tel:` and `mailto:` open in place.
 */
function siteLink(href: string): string | null {
  if (/^\/(?![/\\])/.test(href)) return href;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site || !/^https?:\/\//i.test(href)) return null;
  try {
    const url = new URL(href);
    const own = new URL(site);
    return url.origin === own.origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

/** A page of this site worth prefetching: not the API, not media, not a file. */
const PAGE_PATH = /^\/(?!api\/|media\/|_next\/)[^?#.]*(?:[?#].*)?$/;

function transformLink(tagName: string, attribs: sanitizeHtml.Attributes) {
  const next: Record<string, string> = { ...attribs };
  delete next['data-prefetch'];
  delete next['data-cms-link'];
  const href = next.href?.trim() ?? '';
  const site = siteLink(href);
  if (site !== null) {
    next.href = site;
    delete next.target;
    delete next.rel;
    if (PAGE_PATH.test(site)) {
      next['data-prefetch'] = '';
      next['data-cms-link'] = '';
    }
  } else if (/^https?:\/\//i.test(href)) {
    next.rel = next.target === '_blank' ? 'noopener noreferrer nofollow' : 'noopener noreferrer';
  } else if (/^(?:tel|mailto):/i.test(href)) {
    delete next.target;
    delete next.rel;
  }
  return { tagName, attribs: next };
}

function optionsFor({ allowIframes = true }: SanitizeOptions): sanitizeHtml.IOptions {
  return {
    allowedTags: allowIframes ? ALLOWED_TAGS : ALLOWED_TAGS.filter((tag) => tag !== 'iframe'),
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'], iframe: ['https'] },
    allowProtocolRelative: false,
    allowedIframeHostnames: [...DEFAULT_IFRAME_HOSTS],
    allowIframeRelativeUrls: false,
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'template'],
    transformTags: {
      // The page owns its one h1 (WCAG, SEO).
      h1: 'h2',
      a: transformLink,
      iframe: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, loading: 'lazy', referrerpolicy: 'no-referrer' },
      }),
    },
    disallowedTagsMode: 'discard',
    enforceHtmlBoundary: true,
    exclusiveFilter: (frame) => frame.tag === 'iframe' && !frame.attribs.src,
  };
}

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** Markup that is safe to render with `dangerouslySetInnerHTML`. */
export function sanitizeCmsHtml(html: string | null | undefined, options: SanitizeOptions = {}) {
  if (!html) return '';
  const clean = sanitizeHtml(html, optionsFor(options));
  const title = options.pageTitle?.trim().toLowerCase();
  if (!title) return clean;
  const leading = /^\s*<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>\s*/i.exec(clean);
  return leading && plain(leading[2] ?? '') === title ? clean.slice(leading[0].length) : clean;
}

/** Whether sanitised HTML shows anything: text, an image or an embed. */
export function hasVisibleHtml(html: string): boolean {
  return /<(?:img|iframe)\b/i.test(html) || plain(html).length > 0;
}
