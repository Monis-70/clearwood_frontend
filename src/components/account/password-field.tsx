'use client';

import { clsx } from 'clsx';
import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';

/**
 * Prompt 10 B1: a password field with a real show/hide toggle (`aria-pressed`), drawn like
 * `TextField` (§5.12). The toggle needs JavaScript, so it shows only when it runs (`cw-js-only`).
 */
export function PasswordField({
  label,
  hint,
  error,
  id: givenId,
  className,
  ...rest
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const generated = useId();
  const id = givenId ?? generated;
  const [shown, setShown] = useState(false);
  const described = [error ? `${id}-error` : hint ? `${id}-hint` : null, rest['aria-describedby']]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          {...rest}
          id={id}
          type={shown ? 'text' : 'password'}
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={error ? true : rest['aria-invalid']}
          aria-describedby={described || undefined}
          className={clsx(
            'block h-13 w-full rounded-sm border border-input bg-porcelain pr-14 pl-3.5 text-[16px] text-ink',
            'transition-[border-color] duration-(--d-1) aria-invalid:border-2 aria-invalid:border-danger',
            className,
          )}
        />
        <button
          type="button"
          aria-pressed={shown}
          aria-controls={id}
          aria-label={shown ? 'Hide password' : 'Show password'}
          onClick={() => setShown((value) => !value)}
          className="cw-js-only absolute top-1/2 right-1 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-pill text-ink-soft hover:bg-ink/6 hover:text-ink"
        >
          <Icon icon={shown ? EyeOff : Eye} size={20} />
        </button>
      </div>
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
