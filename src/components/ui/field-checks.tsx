'use client';

import { useEffect, useRef } from 'react';

import { fieldKindOf, fieldProblem } from '@/lib/forms/field-checks';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isField = (node: EventTarget | null): node is Field =>
  (node instanceof HTMLInputElement &&
    !['hidden', 'submit', 'button', 'checkbox', 'radio'].includes(node.type)) ||
  node instanceof HTMLSelectElement ||
  node instanceof HTMLTextAreaElement;

const problemOf = (field: Field) =>
  fieldProblem({
    kind: fieldKindOf({
      tagName: field.tagName,
      type: field instanceof HTMLSelectElement ? 'select' : field.type,
      name: field.name,
      autocomplete: field.getAttribute('autocomplete'),
    }),
    value: field.value,
    required: field.required,
    minLength: field instanceof HTMLSelectElement ? 0 : Math.max(field.minLength, 0),
  });

/** Shows (or clears) a field's problem in its own line, as the server's field problems read. */
function say(field: Field, problem: string | null) {
  if (!field.id) return;
  const lineId = `${field.id}-check`;
  let line = document.getElementById(lineId);
  const described = (field.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter((id) => id && id !== lineId);
  if (!problem) {
    line?.remove();
    field.removeAttribute('aria-invalid');
    if (described.length) field.setAttribute('aria-describedby', described.join(' '));
    else field.removeAttribute('aria-describedby');
    return;
  }
  if (!line) {
    line = document.createElement('p');
    line.id = lineId;
    line.className = 'text-small text-danger';
    // After the control (a select sits in a wrapper with its chevron).
    const anchor = field instanceof HTMLSelectElement ? (field.parentElement ?? field) : field;
    anchor.after(line);
  }
  line.textContent = problem;
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', [lineId, ...described].join(' '));
}

/**
 * 14A (Q3, UX_AUDIT_12 row 22): a plain form's fields checked as the shopper leaves each one, in
 * the glossary's words, at the field (`aria-invalid` and its description); a submit with problems
 * says them all and puts the keyboard on the first. Rendered inside the `<form>`, it only turns
 * the browser's own bubbles off once it runs: without JavaScript the form is as it was (the
 * browser's checks, then the server's answer). An empty field is only called out once the
 * shopper has typed in it, or on submit.
 */
export function FieldChecks() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = marker.current?.closest('form');
    if (!form) return;
    const typed = new WeakSet<Field>();
    // A press on one of the form's controls (its submit, "Send me a code"…) blurs the field
    // first: a message said then would move the control from under the pointer and the click
    // would be lost. The submit check says it instead.
    let pressing = false;
    form.noValidate = true;

    const onPress = (event: PointerEvent) => {
      pressing = Boolean((event.target as Element | null)?.closest('button, a[href], summary'));
    };
    const onRelease = () => window.setTimeout(() => (pressing = false), 0);
    const onLeave = (event: FocusEvent) => {
      const field = event.target;
      if (pressing || !isField(field) || (!field.value.trim() && !typed.has(field))) return;
      say(field, problemOf(field));
    };
    const onInput = (event: Event) => {
      const field = event.target;
      if (!isField(field)) return;
      typed.add(field);
      // A problem already said clears as soon as the field is right (never a new one mid-word).
      if (field.getAttribute('aria-invalid') === 'true' && !problemOf(field)) say(field, null);
    };
    const onSubmit = (event: SubmitEvent) => {
      const submitter = event.submitter as HTMLButtonElement | HTMLInputElement | null;
      if (submitter?.formNoValidate) return;
      const fields = [...form.elements].filter(
        (element): element is Field => isField(element) && !element.disabled,
      );
      const problems = fields
        .map((field) => [field, problemOf(field)] as const)
        .filter(
          ([field, problem]) =>
            problem && (typeof field.checkVisibility !== 'function' || field.checkVisibility()),
        );
      if (!problems.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      for (const [field, problem] of problems) say(field, problem);
      problems[0]?.[0].focus();
    };

    form.addEventListener('pointerdown', onPress);
    document.addEventListener('pointerup', onRelease);
    form.addEventListener('focusout', onLeave);
    form.addEventListener('input', onInput);
    form.addEventListener('submit', onSubmit);
    return () => {
      form.removeEventListener('pointerdown', onPress);
      document.removeEventListener('pointerup', onRelease);
      form.removeEventListener('focusout', onLeave);
      form.removeEventListener('input', onInput);
      form.removeEventListener('submit', onSubmit);
      form.noValidate = false;
    };
  }, []);

  return <span ref={marker} hidden />;
}
