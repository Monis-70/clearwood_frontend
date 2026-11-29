'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * Top-level navigation links prefetch on hover intent only (never in bulk on page load): the
 * mega panel's ~150 links would otherwise hammer the API and its rate limits. Only site paths
 * prefetch; an https, tel: or mailto: item is left to the browser.
 */
export function HoverPrefetchLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && href.startsWith('/')) router.prefetch(href);
      }}
    >
      {children}
    </Link>
  );
}
