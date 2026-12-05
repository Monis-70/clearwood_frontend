'use client';

import { clsx } from 'clsx';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { postForm } from '@/lib/api/form-post';

const BUSY_TRIES = 5;
const BUSY_WAIT_MS = 2_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STILL = 'Still placing your order… This can take a moment. Please keep this page open.';
const LOST =
  'We couldn’t hear back just now. Please press the button again: your order is placed only once.';

/**
 * Prompt 11 B2 (decision 9, D60): Place order (or "Place order at ₹Y" after a price change). The
 * key is the server's, one per rendered review, and every retry of this attempt sends it again
 * with the same body. Without JavaScript it is a plain POST (PRG). With it: the button is disabled
 * while the attempt is in flight; "still placing" sends the same attempt again; no answer at all
 * keeps the same key for the next press; any other answer goes where the handler says (the
 * confirmation, or the review with its problem and a fresh key).
 */
export function PlaceOrderForm({
  action,
  sessionId,
  placeKey,
  shown,
  label,
  buttonClass,
  customer = false,
}: {
  action: '/_cw/checkout/place' | '/_cw/checkout/accept';
  sessionId: string;
  placeKey: string;
  /** What the page showed (`lineId:total,…`), so a changed price can mark its lines. */
  shown: string;
  label: string;
  buttonClass: string;
  customer?: boolean;
}) {
  const inFlight = useRef(false);
  const [state, setState] = useState<'idle' | 'busy' | 'still' | 'lost'>('idle');

  // Back to this page from the confirmation: a restored copy could offer Place order again, so
  // the review is asked for afresh (it then says the order was placed, decision 1).
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    const form = event.currentTarget;
    setState('busy');
    try {
      if (customer) {
        const { ensureSession } = await import('@/lib/session/browser-session');
        await ensureSession();
      }
      for (let attempt = 1; ; attempt += 1) {
        const answer = await postForm(action, form);
        if (answer.ok || !answer.retry || attempt >= BUSY_TRIES) {
          window.location.assign(answer.location);
          return;
        }
        setState('still');
        await sleep(BUSY_WAIT_MS);
      }
    } catch (error) {
      if ((error as { name?: string })?.name === 'SignedOutError') return;
      inFlight.current = false;
      setState('lost');
    }
  };

  const busy = state === 'busy' || state === 'still';
  return (
    <form
      method="post"
      action={action}
      onSubmit={submit}
      aria-busy={busy || undefined}
      className="flex flex-col items-stretch gap-3"
      data-place-form={action.endsWith('accept') ? 'accept' : 'place'}
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="key" value={placeKey} />
      <input type="hidden" name="shown" value={shown} />
      <button
        type="submit"
        disabled={busy}
        className={clsx(buttonClass, busy && 'cursor-progress')}
      >
        {busy ? 'Placing your order…' : label}
      </button>
      <p role="status" className={clsx('text-small text-ink-soft', state !== 'still' && 'sr-only')}>
        {state === 'still' ? STILL : ''}
      </p>
      {state === 'lost' ? (
        <p
          role="alert"
          className="rounded-sm border-l-3 border-danger bg-cream px-4 py-3 text-body text-ink"
          data-place-lost=""
        >
          {LOST}
        </p>
      ) : null}
    </form>
  );
}
