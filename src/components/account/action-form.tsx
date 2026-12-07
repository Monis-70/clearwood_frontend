'use client';

import { clsx } from 'clsx';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { FieldChecks } from '@/components/ui/field-checks';
import { postForm } from '@/lib/api/form-post';

/** When the form's own answer never came (offline, a timeout): the same words as `failed`. */
const FAILED = 'We couldn’t do that just now. Please try again.';

/**
 * Prompt 10 B1 (lead decision 3): every sign-in and account form. Without JavaScript it is a plain
 * POST to its route handler (PRG, the page shows the result). With JavaScript the same form is
 * sent for a JSON answer: a problem is said in place, the field to fix is marked and focused (or
 * the message, when no one field is at fault), and success goes where the handler says.
 * `customer` forms first make sure the session is fresh (D54), so a long-open page still works.
 */
export function ActionForm({
  action,
  name,
  message: initialMessage = null,
  field: initialField = null,
  problem: initialProblem = null,
  customer = false,
  tight = false,
  className,
  children,
  label,
}: {
  action: string;
  /** Names the message (`{name}-problem`), so a server-marked field can point at it. */
  name: string;
  /** The problem a 303 brought back, in the server's words. */
  message?: string | null;
  field?: string | null;
  /**
   * The problem's closed code, kept on the form as `data-problem` so a page can show help that
   * belongs to it (checkout's pincode help, Prompt 11) with or without JavaScript.
   */
  problem?: string | null;
  customer?: boolean;
  /** A one-button text action (make default, remove): no gap above the button. */
  tight?: boolean;
  /** Added to the form's own classes (`clsx`: client islands carry no tailwind-merge, D20). */
  className?: string;
  children: ReactNode;
  /** The form's accessible name, when its heading is not right above it. */
  label?: string;
}) {
  const alertId = `${name}-problem`;
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [state, setState] = useState({
    message: initialMessage,
    field: initialField,
    problem: initialProblem,
    attempt: 0,
  });
  const [busy, setBusy] = useState(false);

  // After an in-place answer, the field at fault is marked and focused; with none, the message
  // takes the focus. The first answer (a 303 back here) was marked by the server.
  useEffect(() => {
    const form = formRef.current;
    if (!form || state.attempt === 0) return;
    for (const element of form.querySelectorAll('[aria-invalid="true"]')) {
      element.removeAttribute('aria-invalid');
      const described = (element.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter((id) => id && id !== alertId);
      if (described.length > 0) element.setAttribute('aria-describedby', described.join(' '));
      else element.removeAttribute('aria-describedby');
    }
    if (!state.message) return;
    const target = state.field
      ? form.querySelector<HTMLElement>(`[name="${CSS.escape(state.field)}"]:not([type="hidden"])`)
      : null;
    if (target) {
      target.setAttribute('aria-invalid', 'true');
      const described = target.getAttribute('aria-describedby');
      target.setAttribute('aria-describedby', described ? `${alertId} ${described}` : alertId);
      target.focus();
    } else {
      alertRef.current?.focus();
    }
  }, [state, alertId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    try {
      if (customer) {
        const { ensureSession } = await import('@/lib/session/browser-session');
        await ensureSession();
      }
      const answer = await postForm(action, form);
      if (answer.ok) {
        if (answer.expiresIn) {
          const { noteSignedIn } = await import('@/lib/session/browser-session');
          noteSignedIn(answer.expiresIn);
        }
        window.location.assign(answer.location);
        return;
      }
      if (answer.problem === 'session-ended') {
        window.location.assign(answer.location);
        return;
      }
      setState((previous) => ({
        message: answer.message ?? FAILED,
        field: answer.field ?? null,
        problem: answer.problem ?? null,
        attempt: previous.attempt + 1,
      }));
    } catch (error) {
      if ((error as { name?: string })?.name === 'SignedOutError') return;
      setState((previous) => ({
        message: FAILED,
        field: null,
        problem: null,
        attempt: previous.attempt + 1,
      }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      ref={formRef}
      method="post"
      action={action}
      onSubmit={submit}
      aria-busy={busy || undefined}
      aria-label={label}
      data-problem={state.problem ?? undefined}
      className={clsx('flex flex-col', tight ? 'gap-0' : 'gap-5', className)}
    >
      <p
        ref={alertRef}
        id={alertId}
        role="alert"
        tabIndex={-1}
        data-form-problem={state.message ? '' : undefined}
        className={clsx(
          'rounded-sm border-l-3 border-danger bg-cream px-4 py-3 text-body text-ink outline-none',
          !state.message && 'hidden',
        )}
      >
        {state.message}
      </p>
      {children}
      <FieldChecks />
    </form>
  );
}
