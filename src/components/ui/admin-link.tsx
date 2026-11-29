import Link from 'next/link';
import type { AnchorHTMLAttributes, ReactNode } from 'react';

import { isDeviceHref } from '@/lib/urls';

/**
 * A link the admin entered (menu item, banner button, announcement link), already passed through
 * `safeHref`. Site paths use the router without prefetching; https, tel: and mailto: are plain
 * anchors the browser handles. `newTab` opens a new tab, except for tel:/mailto:, which open the
 * phone or mail app in place.
 */
export function AdminLink({
  href,
  newTab = false,
  children,
  ...rest
}: {
  href: string;
  newTab?: boolean;
  children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel' | 'children'>) {
  const blank = newTab && !isDeviceHref(href);
  const target = blank ? '_blank' : undefined;
  const rel = blank ? 'noopener noreferrer' : undefined;
  if (href.startsWith('/')) {
    return (
      <Link href={href} prefetch={false} target={target} rel={rel} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target={target} rel={rel} {...rest}>
      {children}
    </a>
  );
}
