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
  '*': ['class', 'id', 'dir', 'lang', 'title'],
  a: ['href', 'name', 'target', 'rel'],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'loading'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
  col: ['span'],
};

export interface SanitizeOptions {
  /** Drop iframes entirely (FAQ answers and help articles have no reason to embed anything). */
  allowIframes?: boolean;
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
      a: (tagName, attribs) => {
        const next: Record<string, string> = { ...attribs };
        if (next.target === '_blank') next.rel = 'noopener noreferrer nofollow';
        return { tagName, attribs: next };
      },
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

/** Markup that is safe to render with `dangerouslySetInnerHTML`. */
export function sanitizeCmsHtml(html: string | null | undefined, options: SanitizeOptions = {}) {
  if (!html) return '';
  return sanitizeHtml(html, optionsFor(options));
}
