import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { Icon } from './icon';

/** §5.16: the real element's box in the media tint; a slow opacity pulse, static under reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('animate-skeleton rounded-sm bg-bg-media', className)} />
  );
}

/** Native `<details>` accordion: in-page search and print still see the content. */
export function Accordion({
  title,
  defaultOpen = false,
  className,
  children,
}: {
  title: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className={cn('group border-b border-line', className)}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 text-h4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="text-ink-soft transition-transform duration-(--d-2) ease-out group-open:rotate-180">
          <Icon icon={ChevronDown} size={20} />
        </span>
      </summary>
      <div className="pb-5 text-body text-ink-soft">{children}</div>
    </details>
  );
}
