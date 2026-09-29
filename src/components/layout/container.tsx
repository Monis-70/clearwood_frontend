import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';

import { cn } from '@/lib/cn';

type Width = 'wide' | 'page' | 'prose';

const WIDTH: Record<Width, string> = {
  wide: 'max-w-(--cw-container-wide)',
  page: 'max-w-(--cw-container)',
  prose: 'max-w-(--cw-prose)',
};

/** §2.1: centred, gutter-padded. Backgrounds go full-bleed; content never does. */
export function Container<T extends ElementType = 'div'>({
  as,
  width = 'page',
  className,
  children,
  ...rest
}: {
  as?: T;
  width?: Width;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>) {
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag className={cn('mx-auto w-full px-(--cw-gutter)', WIDTH[width], className)} {...rest}>
      {children}
    </Tag>
  );
}
