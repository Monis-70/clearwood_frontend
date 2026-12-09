import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { Container } from './container';

export type Band = 'bg' | 'alt' | 'dark';

/** A band's surface: paper, the cream band, or the espresso band (14C: at most one per page). */
export const bandClass = (band: Band) =>
  band === 'dark' ? 'cw-band-dark' : band === 'alt' ? 'bg-bg-alt' : 'bg-bg';
type Rhythm = 'section' | 'hero';

/**
 * §6.1: optional eyebrow → h2 → optional lead → content → optional "View all". Headings are
 * left-aligned at every width; the band colour alternates (never three tints in a row, §1.1).
 */
export function Section({
  id,
  band = 'bg',
  rhythm = 'section',
  width = 'wide',
  eyebrow,
  title,
  lead,
  action,
  labelledBy,
  block,
  className,
  children,
}: {
  id?: string;
  band?: Band;
  rhythm?: Rhythm;
  width?: 'wide' | 'page';
  eyebrow?: ReactNode;
  title?: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  /** When there is no visible title, the id of the element that names the section. */
  labelledBy?: string;
  /** The CMS block type this section renders (Prompt 07), as `data-block`. */
  block?: string;
  className?: string;
  children?: ReactNode;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      data-block={block}
      aria-labelledby={title ? headingId : labelledBy}
      className={cn(
        bandClass(band),
        rhythm === 'hero' ? 'py-(--cw-section-hero-y)' : 'py-(--cw-section-y)',
        className,
      )}
    >
      <Container width={width}>
        {title ? (
          <div className="mb-(--cw-heading-gap) flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="max-w-(--cw-prose)">
              {eyebrow ? <p className="mb-(--cw-eyebrow-gap) eyebrow">{eyebrow}</p> : null}
              <h2 id={headingId} className="font-display text-h2 text-text">
                {title}
              </h2>
              {lead ? <p className="mt-3 text-body-lg text-text-muted">{lead}</p> : null}
            </div>
            {action}
          </div>
        ) : null}
        {children}
      </Container>
    </section>
  );
}
