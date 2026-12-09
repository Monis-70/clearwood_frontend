import { clsx } from 'clsx';
import type { CSSProperties } from 'react';

import { ResponsiveImage, type ArtDirection } from '@/components/media/responsive-image';
import { AdminLink } from '@/components/ui/admin-link';
import { buttonClasses } from '@/components/ui/button';
import type { BlockOf, HeroSlide } from '@/lib/cms/blocks';
import { heroText } from '@/lib/color';
import { resolveImage } from '@/lib/media/resolve';

import { HeroControls } from './hero-controls';

/** Headline size by length (as on the fallback hero, 03B T4), so a long one stays readable. */
function headlineSize(text: string): string {
  if (text.length <= 40) return 'text-h1 lg:text-display';
  if (text.length <= 80) return 'text-h2 lg:text-display-l';
  return 'text-h3 lg:text-display-m';
}

function Slide({
  slide,
  index,
  count,
  priority,
}: {
  slide: HeroSlide;
  index: number;
  count: number;
  priority: boolean;
}) {
  const desktop = resolveImage(slide.media, {
    frame: 16 / 9,
    slot: 'hero-desktop',
    crop: true,
    lqip: priority,
    alt: slide.alt ?? '',
  });
  const phone = resolveImage(slide.mobileMedia ?? slide.media, {
    frame: 4 / 5,
    slot: 'hero-mobile',
    crop: true,
    alt: slide.alt ?? '',
  });
  const art: ArtDirection[] =
    phone && desktop ? [{ media: '(max-width: 767px)', image: phone }] : [];
  const image = desktop ?? phone;
  const colours = image ? heroText(slide.textHex) : null;
  const style: CSSProperties | undefined = colours
    ? ({ color: colours.text, '--cw-panel-fg': colours.text } as CSSProperties)
    : undefined;
  return (
    <div
      role={count > 1 ? 'group' : undefined}
      aria-roledescription={count > 1 ? 'slide' : undefined}
      aria-label={count > 1 ? `${index + 1} of ${count}` : undefined}
      data-hero-slide={index}
      data-active={index === 0 ? '' : undefined}
      hidden={index > 0}
      className={clsx('absolute inset-0', image ? null : 'bg-cream')}
    >
      {image ? (
        <>
          <ResponsiveImage
            image={image}
            art={art}
            slot="hero"
            priority={priority}
            className="absolute inset-0 size-full"
          />
          <div
            aria-hidden="true"
            className={clsx(
              'absolute inset-0',
              colours?.scrim === 'ivory' ? 'cw-scrim-ivory' : 'cw-scrim-ink',
            )}
          />
        </>
      ) : null}
      <div className="absolute inset-0 mx-auto flex w-full max-w-(--cw-container-wide) items-end px-(--cw-gutter) pb-8 md:items-center md:pb-0">
        <div className="flex max-w-full flex-col gap-4 md:max-w-[60%] lg:max-w-[46%]" style={style}>
          {slide.headline ? (
            <h2
              className={clsx(
                'line-clamp-3 font-display md:line-clamp-none',
                image ? null : 'text-ink',
                headlineSize(slide.headline),
              )}
            >
              {slide.headline}
            </h2>
          ) : null}
          {slide.subheadline ? (
            <p className="line-clamp-2 text-body-lg md:line-clamp-none">{slide.subheadline}</p>
          ) : null}
          {slide.cta ? (
            <AdminLink
              href={slide.cta.href}
              className={buttonClasses({
                variant: slide.cta.variant,
                tone: image && slide.cta.variant !== 'primary' ? 'panel' : 'default',
                className: 'cw-hero-cta w-full self-start sm:w-auto',
              })}
            >
              {slide.cta.label}
            </AdminLink>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * HERO_SLIDER (DESIGN_LANGUAGE §6.3; lead decisions 1 and 3): every slide is rendered on the
 * server inside one fixed frame (16:9 up to 640 px from 768, 4:5 up to 560 px below), so changing
 * slides never moves the page. Only the first slide is visible without JavaScript, and its image
 * is the page's one priority image. The island adds autoplay, pause/play, dots and previous/next:
 * on a phone in a bar whose space is reserved before paint (`html.js`), from 768 in a pill on the
 * picture (14C), which takes no space.
 */
export function HeroSlider({
  block,
  priority,
}: {
  block: BlockOf<'HERO_SLIDER'>;
  priority: boolean;
}) {
  const count = block.slides.length;
  return (
    <section
      id={block.anchorId ?? undefined}
      data-hero=""
      data-block={block.type}
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      aria-label={count > 1 ? 'Featured' : (block.slides[0]?.headline ?? undefined)}
      className="relative bg-bg"
    >
      <div
        data-hero-frame=""
        aria-live="off"
        className="relative aspect-[4/5] max-h-[560px] w-full overflow-hidden bg-oat md:aspect-[16/9] md:max-h-[640px] md:min-h-[420px]"
      >
        {block.slides.map((slide, index) => (
          <Slide
            key={slide.key}
            slide={slide}
            index={index}
            count={count}
            priority={priority && index === 0}
          />
        ))}
      </div>
      {count > 1 ? (
        // 14C B4: from 768 the controls sit on the picture's bottom edge, a porcelain pill on the
        // right (the slide's words hold the left 60 %), not a band of their own; a phone keeps
        // the reserved bar, where the words fill the picture's foot.
        <div
          data-hero-controls=""
          className="mx-auto hidden h-14 w-full max-w-(--cw-container-wide) items-center px-(--cw-gutter) md:pointer-events-none md:absolute md:inset-x-0 md:bottom-5 md:h-auto md:justify-end md:[&>*]:pointer-events-auto md:[&>*]:w-auto md:[&>*]:rounded-pill md:[&>*]:bg-porcelain/90 md:[&>*]:px-3 md:[&>*]:py-1 [.js_&]:flex"
        >
          <HeroControls count={count} autoplayMs={block.autoplayMs} showDots={block.showDots} />
        </div>
      ) : null}
    </section>
  );
}
