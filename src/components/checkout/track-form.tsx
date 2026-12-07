'use client';

import { clsx } from 'clsx';
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';

import { FieldChecks } from '@/components/ui/field-checks';
import { trackAction } from '@/lib/checkout/track';
import {
  trackInput,
  trackMessage,
  type TrackState,
  type TrackView,
} from '@/lib/checkout/track-words';

function TrackResult({
  view,
  headingRef,
}: {
  view: TrackView;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const facts = [
    view.placed ? ['Placed', view.placed] : null,
    ['Pieces', view.pieces],
    ['Total', view.total],
    view.city ? ['Delivering to', view.city] : null,
    view.eta ? ['Estimated delivery', view.eta] : null,
  ].filter((fact): fact is string[] => fact !== null);
  return (
    <section
      aria-labelledby="track-result-title"
      className="mt-10 max-w-xl rounded-md bg-cream p-6"
      data-track-result={view.orderNumber}
    >
      <h2
        id="track-result-title"
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-h3 text-ink outline-none"
      >
        Order <span className="whitespace-nowrap">{view.orderNumber}</span>
      </h2>
      <p className="mt-1 text-h4 font-medium text-ink" data-track-status="">
        {view.status}
      </p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-body">
        {facts.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-ink-soft">{term}</dt>
            <dd className="text-ink tabular">{value}</dd>
          </div>
        ))}
      </dl>
      {view.steps.length > 0 ? (
        <ol className="mt-5 flex flex-col gap-2 border-l border-line pl-4" data-track-timeline="">
          {view.steps.map((step) => (
            <li key={step.key} className="text-small text-ink-soft">
              <span className="font-medium text-ink">{step.status}</span>
              {step.at ? ` · ${step.at}` : ''}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

/**
 * Prompt 11 B4 (decision 7, D61): the track form. Without JavaScript it posts to a server action
 * that answers with a 303 back to the page (`initial` is that answer); with JavaScript the
 * browser asks the API itself (a lazy chunk) and the answer appears in place: the field at fault
 * is marked and focused, a found order takes the focus. One sentence for any miss; nothing typed
 * is kept anywhere.
 */
export function TrackForm({
  children,
  buttonClass,
  initial,
}: {
  /** The two fields, server-rendered (§5.12). */
  children: ReactNode;
  buttonClass: string;
  /** What the no-JavaScript answer brought back (a found order, or a closed problem code). */
  initial: TrackState;
}) {
  const [local, setLocal] = useState<{ state: TrackState; attempt: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const state = local?.state ?? initial;
  const message = trackMessage(state);

  useEffect(() => {
    const form = formRef.current;
    if (!form || !local) return;
    for (const element of form.querySelectorAll('[aria-invalid="true"]')) {
      element.removeAttribute('aria-invalid');
    }
    if (local.state.kind === 'invalid') {
      const target = form.querySelector<HTMLElement>(`[name="${local.state.field}"]`);
      target?.setAttribute('aria-invalid', 'true');
      target?.focus();
    } else if (local.state.kind === 'found') {
      resultRef.current?.focus();
    } else {
      alertRef.current?.focus();
    }
  }, [local]);

  const answer = (next: TrackState) =>
    setLocal((previous) => ({ state: next, attempt: (previous?.attempt ?? 0) + 1 }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const input = trackInput(data.get('orderNumber'), data.get('contact'));
    if ('invalid' in input) {
      answer({ kind: 'invalid', field: input.invalid });
      return;
    }
    setBusy(true);
    try {
      const { trackInBrowser } = await import('@/lib/checkout/track-api');
      answer(await trackInBrowser(input));
    } catch {
      answer({ kind: 'failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <form
        ref={formRef}
        action={trackAction}
        onSubmit={submit}
        aria-busy={busy || undefined}
        aria-label="Track an order"
        className="flex max-w-xl flex-col gap-5"
        data-track-form=""
      >
        <p
          ref={alertRef}
          id="track-problem"
          role="alert"
          tabIndex={-1}
          data-track-problem={message ? state.kind : undefined}
          className={clsx(
            'rounded-sm border-l-3 border-danger bg-cream px-4 py-3 text-body text-ink outline-none',
            !message && 'hidden',
          )}
        >
          {message}
        </p>
        {children}
        <div>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? 'Looking for your order…' : 'Track order'}
          </button>
        </div>
        <FieldChecks />
      </form>
      {state.kind === 'found' ? <TrackResult view={state.view} headingRef={resultRef} /> : null}
    </>
  );
}
