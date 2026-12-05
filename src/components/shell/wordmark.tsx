import Link from 'next/link';

import { cn } from '@/lib/cn';

/**
 * §5.3 provisional typographic wordmark — the single swap point for a real logo (there is no logo
 * setting). The words come from `site.name`: the first in Fraunces, the rest small caps beneath.
 */
export function Wordmark({ name, className }: { name: string | null; className?: string }) {
  const [first, ...rest] = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return (
    <Link
      href="/"
      aria-label={name ? `${name}, home` : 'Home'}
      className={cn(
        'cw-hit inline-flex shrink-0 flex-col items-start justify-center leading-none text-ink',
        className,
      )}
    >
      {first ? (
        <span className="font-display text-[22px] leading-none tracking-[-0.01em]">{first}</span>
      ) : (
        <span className="text-small font-medium">Home</span>
      )}
      {rest.length > 0 ? (
        <span className="mt-1 text-[9px] leading-none font-semibold tracking-[0.18em] text-ink-soft uppercase">
          {rest.join(' ')}
        </span>
      ) : null}
    </Link>
  );
}
