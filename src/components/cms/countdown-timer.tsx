'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Icon } from '@/components/ui/icon';
import { readApiClock } from '@/lib/api/clock';
import { remaining } from '@/lib/cms/countdown';

const two = (value: number) => String(value).padStart(2, '0');

/** Where the pointer and keyboard focus are: either one on the timer holds it. */
type Presence = { pointer: boolean; focus: boolean };

/**
 * The live countdown (lazy chunk; Prompt 07, lead decision 3). Its first render, also the
 * server's, prints the deadline; once the API's clock is known (the `Date` header of one
 * `GET /version`), it counts down against that clock, never the device's. A visible button pauses
 * and resumes it (WCAG 2.2.2); under reduced motion it starts paused. It holds while the pointer
 * or keyboard focus is on it and catches up when they leave; a press of its button is the
 * shopper's own choice and applies at once, even with the pointer or focus still there. At zero
 * it says so.
 */
export default function CountdownTimer({ endsAt, deadline }: { endsAt: number; deadline: string }) {
  const [clock, setClock] = useState<((monotonic: number) => number) | null>(null);
  const [now, setNow] = useState<number | null>(null);
  // Only read once the clock is known (after hydration), so the server's render always matches.
  const [paused, setPaused] = useState(
    () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [held, setHeld] = useState(false);
  const on = useRef<Presence>({ pointer: false, focus: false });
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void readApiClock().then((next) => {
      if (live && next) {
        setClock(() => next);
        setNow(next(performance.now()));
      }
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!clock || paused || held) return;
    const timer = window.setInterval(() => setNow(clock(performance.now())), 1_000);
    return () => window.clearInterval(timer);
  }, [clock, paused, held]);

  const left = clock && now !== null ? remaining(endsAt, now) : null;
  const running = left !== null && !left.done;

  // Hold while the pointer or keyboard focus is on the running timer (the hero's rule).
  useEffect(() => {
    const element = row.current;
    if (!running || !clock || !element) return;
    const hold = (change: Partial<Presence>) => {
      Object.assign(on.current, change);
      const next = on.current.pointer || on.current.focus;
      // The deadline never moved: a running timer shows the true time again once it is let go.
      if (!next && !paused) setNow(clock(performance.now()));
      setHeld(next);
    };
    const enter = () => hold({ pointer: true });
    const leave = () => hold({ pointer: false });
    const focusIn = () => hold({ focus: true });
    const focusOut = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) {
        hold({ focus: false });
      }
    };
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('focusin', focusIn);
    element.addEventListener('focusout', focusOut);
    return () => {
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('focusin', focusIn);
      element.removeEventListener('focusout', focusOut);
    };
  }, [running, clock, paused]);

  if (!clock || left === null) {
    return <p className="text-body text-ink">Ends {deadline}</p>;
  }
  if (left.done) {
    return <p className="text-body font-medium text-ink">This offer has ended</p>;
  }
  return (
    <div ref={row} className="flex items-center gap-2">
      <p className="text-body text-ink">
        <span className="sr-only">Ends {deadline}. Time left: </span>
        <span aria-hidden="true">Ends in </span>
        <span role="timer" className="font-medium tabular">
          {left.days > 0 ? `${left.days}d ` : ''}
          {two(left.hours)}:{two(left.minutes)}:{two(left.seconds)}
        </span>
      </p>
      <button
        type="button"
        aria-label={paused ? 'Resume the countdown' : 'Pause the countdown'}
        onClick={() => {
          // The shopper's own choice: it applies at once, with the pointer or focus still here.
          on.current = { pointer: false, focus: false };
          setHeld(false);
          setNow(clock(performance.now()));
          setPaused(!paused);
        }}
        className="inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6"
      >
        <Icon icon={paused ? Play : Pause} size={20} />
      </button>
    </div>
  );
}
