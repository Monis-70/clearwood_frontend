'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Icon } from '@/components/ui/icon';
import { readApiClock } from '@/lib/api/clock';
import { remaining } from '@/lib/cms/countdown';

const two = (value: number) => String(value).padStart(2, '0');

/**
 * The live countdown (lazy chunk; Prompt 07, lead decision 3). Its first render, also the
 * server's, prints the deadline; once the API's clock is known (the `Date` header of one
 * `GET /version`), it counts down against that clock, never the device's. A visible button pauses
 * and resumes it (WCAG 2.2.2); under reduced motion it starts paused. At zero it says so.
 */
export default function CountdownTimer({ endsAt, deadline }: { endsAt: number; deadline: string }) {
  const [clock, setClock] = useState<((monotonic: number) => number) | null>(null);
  const [now, setNow] = useState<number | null>(null);
  // Only read once the clock is known (after hydration), so the server's render always matches.
  const [paused, setPaused] = useState(
    () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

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
    if (!clock || paused) return;
    const timer = window.setInterval(() => setNow(clock(performance.now())), 1_000);
    return () => window.clearInterval(timer);
  }, [clock, paused]);

  if (!clock || now === null) {
    return <p className="text-body text-ink">Ends {deadline}</p>;
  }
  const left = remaining(endsAt, now);
  if (left.done) {
    return <p className="text-body font-medium text-ink">This offer has ended</p>;
  }
  return (
    <div className="flex items-center gap-2">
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
          if (paused) setNow(clock(performance.now()));
          setPaused(!paused);
        }}
        className="inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6"
      >
        <Icon icon={paused ? Play : Pause} size={20} />
      </button>
    </div>
  );
}
