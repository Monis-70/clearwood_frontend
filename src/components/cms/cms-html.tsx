import { clsx } from 'clsx';

import { hasVisibleHtml, sanitizeCmsHtml } from '@/lib/security/sanitize';

import { CmsLinks } from './cms-links';

/**
 * The one place CMS HTML reaches the page (RULES §8, DECISIONS D16/D38, Prompt 07 lead decision
 * 4): RICH_TEXT, CUSTOM_HTML, page bodies, help articles and FAQ answers are sanitised here, on
 * the server, with the backend's allowlist and the storefront's link rules, then rendered with
 * the prose styles. Markup that sanitises to nothing renders nothing.
 */
export function CmsHtml({
  html,
  allowIframes = true,
  pageTitle,
  className,
}: {
  html: string | null | undefined;
  /** Help articles and FAQ answers embed nothing. */
  allowIframes?: boolean;
  /** Drops a leading heading that repeats the page's own title. */
  pageTitle?: string;
  className?: string;
}) {
  const clean = sanitizeCmsHtml(html, { allowIframes, pageTitle });
  if (!hasVisibleHtml(clean)) return null;
  return (
    <>
      <div
        data-cms-html=""
        className={clsx('cw-prose', className)}
        // Sanitised on the server just above; nothing else is ever rendered as HTML.
        dangerouslySetInnerHTML={{ __html: clean }}
      />
      {clean.includes('data-cms-link') ? <CmsLinks /> : null}
    </>
  );
}
