'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const SITE_PATH = /^\/(?![/\\])/;

/**
 * Site links inside CMS HTML stay in the app (Prompt 07, lead decision 4): the server marks them
 * (`data-cms-link`, `src/lib/security/sanitize.ts`), and one delegated listener turns a plain
 * left click into a client navigation. Modified clicks, downloads and anything that is not a site
 * path are left to the browser. Several instances on a page act once: the first prevents the
 * default and the others see it.
 */
export function CmsLinks() {
  const router = useRouter();
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>(
        '[data-cms-html] a[data-cms-link]',
      );
      const href = link?.getAttribute('href');
      if (!link || !href || !SITE_PATH.test(href) || link.hasAttribute('download')) return;
      event.preventDefault();
      router.push(href);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [router]);
  return null;
}
