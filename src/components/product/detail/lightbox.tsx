'use client';

import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { Dialog as Radix } from 'radix-ui';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { Slide } from '@/lib/media/gallery';

const MAX_ZOOM = 2;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/**
 * §5.14 lightbox (lazy chunk): the full viewport, the largest rendition the payload has, 2× zoom
 * (button, double-click, `+`/`-` or pinch), pointer pan while zoomed, arrow keys and swipes
 * between photos, Escape closes and focus returns to the photo that opened it (Radix).
 */
export default function Lightbox({
  slides,
  index,
  name,
  onIndexChange,
}: {
  slides: Slide[];
  index: number | null;
  name: string;
  onIndexChange: (index: number | null) => void;
}) {
  const images = slides.flatMap((slide, position) =>
    slide.kind === 'image' ? [{ slide, position }] : [],
  );
  const at = Math.max(
    0,
    images.findIndex((item) => item.position === index),
  );
  const current = images[at];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [moving, setMoving] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ distance: 0, zoom: 1, startX: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  const reset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const go = (step: number) => {
    if (images.length < 2) return;
    reset();
    const next = images[(at + step + images.length) % images.length];
    if (next) onIndexChange(next.position);
  };
  const limit = (level: number) => {
    const box = stage.current?.getBoundingClientRect();
    return { x: ((box?.width ?? 0) * (level - 1)) / 2, y: ((box?.height ?? 0) * (level - 1)) / 2 };
  };
  const zoomTo = (level: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, level));
    setZoom(next);
    const bounds = limit(next);
    setPan((value) => ({ x: clamp(value.x, bounds.x), y: clamp(value.y, bounds.y) }));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0 }[event.key];
    if (event.key === '+' || event.key === '=') zoomTo(MAX_ZOOM);
    else if (event.key === '-') zoomTo(1);
    else if (step === undefined) return;
    else if (zoom > 1) {
      const bounds = limit(zoom);
      const dx = event.key === 'ArrowLeft' ? 60 : event.key === 'ArrowRight' ? -60 : 0;
      const dy = event.key === 'ArrowUp' ? 60 : event.key === 'ArrowDown' ? -60 : 0;
      setPan((value) => ({ x: clamp(value.x + dx, bounds.x), y: clamp(value.y + dy, bounds.y) }));
    } else if (step !== 0) go(step);
    else return;
    event.preventDefault();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [a, b] = [...pointers.current.values()];
    gesture.current = {
      distance: a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
      zoom,
      startX: event.clientX,
    };
    setMoving(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [a, b] = [...pointers.current.values()];
    if (a && b && gesture.current.distance > 0) {
      zoomTo(gesture.current.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / gesture.current.distance));
    } else if (zoom > 1) {
      const bounds = limit(zoom);
      setPan((value) => ({
        x: clamp(value.x + event.clientX - previous.x, bounds.x),
        y: clamp(value.y + event.clientY - previous.y, bounds.y),
      }));
    }
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      setMoving(false);
      const swipe = event.clientX - gesture.current.startX;
      if (zoom === 1 && gesture.current.distance === 0 && Math.abs(swipe) > 60)
        go(swipe < 0 ? 1 : -1);
    }
  };

  const label = `${name}: photo ${at + 1} of ${images.length}`;
  return (
    <Radix.Root
      open={index !== null && current !== undefined}
      onOpenChange={(open) => {
        if (!open) {
          reset();
          onIndexChange(null);
        }
      }}
    >
      <Radix.Portal>
        <Radix.Content
          onOpenAutoFocus={() => {
            returnTo.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnTo.current?.focus();
          }}
          onKeyDown={onKeyDown}
          className="fixed inset-0 z-50 flex flex-col bg-porcelain pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] data-[state=open]:animate-[cw-fade-in_var(--d-2)_var(--ease-out)]"
        >
          <Radix.Title className="sr-only">{label}</Radix.Title>
          <Radix.Description className="sr-only">
            Use the arrow keys for the next photo, plus and minus to zoom.
          </Radix.Description>
          <div className="flex min-h-15 items-center justify-between gap-2 px-2 sm:px-4">
            <p aria-hidden="true" className="px-2 text-small text-ink-soft tabular">
              {at + 1} / {images.length}
            </p>
            <div className="flex items-center gap-1">
              <IconButton
                label={zoom > 1 ? 'Zoom out' : 'Zoom in'}
                onClick={() => zoomTo(zoom > 1 ? 1 : MAX_ZOOM)}
              >
                <Icon icon={zoom > 1 ? Minus : Plus} size={24} />
              </IconButton>
              <Radix.Close asChild>
                <IconButton label="Close photos">
                  <Icon icon={X} size={24} />
                </IconButton>
              </Radix.Close>
            </div>
          </div>
          <div className="relative min-h-0 flex-1">
            <div
              ref={stage}
              role="presentation"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onDoubleClick={() => zoomTo(zoom > 1 ? 1 : MAX_ZOOM)}
              className="absolute inset-0 touch-none overflow-hidden select-none"
              style={{ cursor: zoom > 1 ? 'grab' : 'zoom-in' }}
            >
              {current ? (
                <div
                  className="size-full motion-safe:transition-transform motion-safe:duration-(--d-2)"
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transitionDuration: moving ? '0ms' : undefined,
                  }}
                >
                  <ResponsiveImage
                    key={current.slide.key}
                    image={current.slide.image}
                    slot="lightbox"
                    priority
                    fit="contain"
                    className="pointer-events-none size-full bg-transparent! bg-none!"
                  />
                </div>
              ) : null}
            </div>
            {images.length > 1 ? (
              <>
                <IconButton
                  label="Previous photo"
                  onClick={() => go(-1)}
                  className="absolute top-1/2 left-2 -translate-y-1/2 bg-porcelain/90 shadow-1"
                >
                  <Icon icon={ChevronLeft} size={24} />
                </IconButton>
                <IconButton
                  label="Next photo"
                  onClick={() => go(1)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 bg-porcelain/90 shadow-1"
                >
                  <Icon icon={ChevronRight} size={24} />
                </IconButton>
              </>
            ) : null}
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
