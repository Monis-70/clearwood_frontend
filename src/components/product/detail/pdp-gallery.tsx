'use client';

import { clsx as cn } from 'clsx';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { usePdp } from './pdp-state';

/**
 * The server renders the first pictures (pictures); only a variant's new gallery is drawn here,
 * with the image component downloaded then.
 */
const Picture = dynamic(
  () => import('@/components/media/responsive-image').then((module) => module.ResponsiveImage),
  { ssr: false },
);

export type GalleryPictures = Record<string, { main: ReactNode; thumb: ReactNode }>;

/** The lightbox (zoom, pan, pinch) downloads on the first click. */
const Lightbox = dynamic(() => import('./lightbox'), { ssr: false });

/** One frame for every slide; each use adds its own display and fill. */
const FRAME = 'relative aspect-[4/3] w-full overflow-hidden lg:rounded-md';

/**
 * §5.9 gallery, one markup for every width: below 1024 a full-bleed scroll-snap swipe rail with
 * an "n / N" counter; from 1024 a stacked grid (the first image full width, then pairs), with a
 * thumbnail rail pinned left from 1280. Every image opens the lightbox. Only the first image is
 * the page's priority image.
 */
export function PdpGallery({
  monogram,
  pictures,
}: {
  monogram: string | null;
  pictures: GalleryPictures;
}) {
  const { slides, data, pristine } = usePdp();
  const drawn = (key: string) => (pristine ? pictures[key] : undefined);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [requested, setRequested] = useState(false);
  const [current, setCurrent] = useState(0);
  const track = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const root = track.current;
    if (!root || slides.length < 2) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    for (const item of root.children) observer.observe(item);
    return () => observer.disconnect();
  }, [slides]);

  if (slides.length === 0) {
    return (
      <div className={cn(FRAME, 'flex items-center justify-center bg-cream')}>
        <span aria-hidden="true" className="font-display text-[120px] text-ink/12">
          {monogram ?? ''}
        </span>
        <span className="sr-only">No photos of {data.name} yet</span>
      </div>
    );
  }

  const open = (index: number) => {
    setRequested(true);
    setLightbox(index);
  };
  const show = (index: number) =>
    track.current?.children[index]?.scrollIntoView({
      block: 'start',
      inline: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });

  return (
    <div className="relative xl:grid xl:grid-cols-[64px_1fr] xl:gap-4">
      {slides.length > 1 ? (
        <ul aria-label="Photos" className="sticky top-24 hidden flex-col gap-2 self-start xl:flex">
          {slides.map((slide, index) =>
            slide.kind === 'image' ? (
              <li key={slide.key}>
                <button
                  type="button"
                  onClick={() => show(index)}
                  aria-label={`Show photo ${index + 1}`}
                  className="block size-16 overflow-hidden rounded-sm bg-oat outline-offset-2"
                >
                  {drawn(slide.key)?.thumb ?? (
                    <Picture image={slide.image} slot="pdpThumb" alt="" className="size-full" />
                  )}
                </button>
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      <div className="relative">
        <ul
          ref={track}
          aria-label={`Photos of ${data.name}`}
          className="-mx-(--cw-gutter) flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-2 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((slide, index) => (
            <li
              key={slide.key}
              data-index={index}
              className={cn('w-full shrink-0 snap-start', index === 0 && 'lg:col-span-2')}
            >
              {slide.kind === 'image' ? (
                <button
                  type="button"
                  onClick={() => open(index)}
                  aria-label={`Open photo ${index + 1} of ${slides.length} full screen`}
                  className={cn(FRAME, 'block cursor-zoom-in bg-oat outline-offset-[-4px]')}
                >
                  {drawn(slide.key)?.main ?? (
                    <Picture
                      image={slide.image}
                      slot={index === 0 ? 'pdpHero' : 'pdpPair'}
                      fit="contain"
                      className="absolute inset-0 size-full"
                    />
                  )}
                </button>
              ) : (
                <div className={cn(FRAME, 'block bg-oat')}>
                  <video
                    src={slide.url}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={slide.label}
                    className="absolute inset-0 size-full object-contain"
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
        {slides.length > 1 ? (
          <p
            aria-hidden="true"
            className="absolute right-3 bottom-3 rounded-pill bg-porcelain/90 px-3 py-1 text-small text-ink tabular lg:hidden"
          >
            {current + 1} / {slides.length}
          </p>
        ) : null}
      </div>
      {requested ? (
        <Lightbox slides={slides} index={lightbox} name={data.name} onIndexChange={setLightbox} />
      ) : null}
    </div>
  );
}
