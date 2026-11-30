'use client';

import { Suspense, type ComponentType } from 'react';

import { gatedLazy, whenNear } from '@/lib/lazy-hydrate';

type TimerProps = { endsAt: number; deadline: string };

const Timer = gatedLazy<TimerProps>(
  () =>
    import('./countdown-timer').then((module): { default: ComponentType<TimerProps> } => ({
      default: module.default,
    })),
  () => whenNear('[data-countdown]'),
);

/**
 * The countdown's code downloads when a deal comes within 600 px of the viewport; until then the
 * server's HTML (the printed deadline) stays, in a box the live timer keeps the size of.
 */
export function CountdownLive(props: TimerProps) {
  return (
    <div data-countdown="" className="flex min-h-11 items-center">
      <Suspense fallback={null}>
        <Timer {...props} />
      </Suspense>
    </div>
  );
}
