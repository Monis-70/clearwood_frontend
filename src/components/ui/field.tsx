import { ChevronDown } from 'lucide-react';
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

import { cn } from '@/lib/cn';

import { Icon } from './icon';

const CONTROL =
  'block w-full rounded-sm border border-input bg-porcelain px-3.5 text-[16px] text-ink ' +
  'placeholder:text-ink-soft/80 transition-[border-color] duration-(--d-1) ' +
  'aria-invalid:border-2 aria-invalid:border-danger';

interface FieldFrame {
  label: string;
  hint?: ReactNode;
  error?: string;
  /** Visually shown after the label for optional fields. */
  optionalLabel?: string;
}

function Frame({
  id,
  label,
  hint,
  error,
  optionalLabel,
  children,
}: FieldFrame & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-ink">
        {label}
        {optionalLabel ? <span className="font-normal text-ink-soft"> {optionalLabel}</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-small text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-small text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: ReactNode) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

/** §5.12: 52 px, visible label above, helper or error below, 16 px text (no iOS zoom). */
export function TextField({
  label,
  hint,
  error,
  optionalLabel,
  id: givenId,
  className,
  ...rest
}: FieldFrame & InputHTMLAttributes<HTMLInputElement>) {
  const generated = useId();
  const id = givenId ?? generated;
  return (
    <Frame id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      <input
        id={id}
        className={cn(CONTROL, 'h-13', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...rest}
      />
    </Frame>
  );
}

export function TextArea({
  label,
  hint,
  error,
  optionalLabel,
  id: givenId,
  className,
  ...rest
}: FieldFrame & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generated = useId();
  const id = givenId ?? generated;
  return (
    <Frame id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      <textarea
        id={id}
        className={cn(CONTROL, 'min-h-28 py-3', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...rest}
      />
    </Frame>
  );
}

/** A native `<select>` with a custom chevron (no custom listbox in v1). */
export function Select({
  label,
  hint,
  error,
  optionalLabel,
  id: givenId,
  className,
  children,
  ...rest
}: FieldFrame & SelectHTMLAttributes<HTMLSelectElement>) {
  const generated = useId();
  const id = givenId ?? generated;
  return (
    <Frame id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      <div className="relative">
        <select
          id={id}
          className={cn(CONTROL, 'h-13 appearance-none pr-10', className)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          {...rest}
        >
          {children}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-soft">
          <Icon icon={ChevronDown} size={20} />
        </span>
      </div>
    </Frame>
  );
}

/** 22 px box, 44 px hit area through the label (§5.12). */
export function Checkbox({
  label,
  className,
  ...rest
}: { label: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink',
        className,
      )}
    >
      <input
        type="checkbox"
        className="size-[22px] shrink-0 rounded-sm border-2 border-input accent-clay-dark"
        {...rest}
      />
      <span>{label}</span>
    </label>
  );
}

export function Radio({
  label,
  className,
  ...rest
}: { label: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink',
        className,
      )}
    >
      <input type="radio" className="size-[22px] shrink-0 accent-clay-dark" {...rest} />
      <span>{label}</span>
    </label>
  );
}
