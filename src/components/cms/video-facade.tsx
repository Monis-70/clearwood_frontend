'use client';

import { Play } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';

/**
 * VIDEO_EMBED as a facade (Prompt 07 B5): the poster and a play button until the shopper asks for
 * the video, so no third-party frame loads with the page and nothing plays by itself. Without
 * JavaScript the button is a link to the video. The frame comes only from the backend's iframe
 * allow-list (the CSP's `frame-src`).
 */
export function VideoFacade({
  src,
  title,
  children,
}: {
  src: string;
  title: string;
  children: ReactNode;
}) {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    const url = new URL(src);
    url.searchParams.set('autoplay', '1');
    return (
      <iframe
        ref={(element) => element?.focus()}
        src={url.toString()}
        title={title}
        // `fullscreen` in `allow` (an `allowfullscreen` beside it only draws a console warning).
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 size-full border-0"
      />
    );
  }
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        event.preventDefault();
        setPlaying(true);
      }}
      aria-label={`Play the video: ${title}`}
      className="group absolute inset-0 block"
    >
      {children}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-18 items-center justify-center rounded-pill bg-ink/75 text-ivory transition-transform duration-(--d-2) group-hover:scale-105 motion-reduce:transition-none">
          <Icon icon={Play} size={24} />
        </span>
      </span>
    </a>
  );
}
