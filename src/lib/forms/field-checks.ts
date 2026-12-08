import { tenDigitMobile } from '@/lib/checkout/model';

/**
 * 14A (Q3, UX_AUDIT_12 row 22): what a plain form's field says when the shopper leaves it, with
 * JavaScript (`FieldChecks`). The kind comes from the field's own attributes, so a form opts in by
 * rendering `<FieldChecks />` and nothing else; the words are the glossary's
 * (docs/COPY_GLOSSARY.md). Without JavaScript nothing changes: the browser's checks, then the
 * server's answer. Pure, so it is unit-tested.
 */
export type FieldKind =
  'email' | 'mobile' | 'pincode' | 'password' | 'identifier' | 'text' | 'choice';

export interface FieldFacts {
  tagName: string;
  type: string;
  name: string;
  autocomplete: string | null;
}

export function fieldKindOf({ tagName, type, name, autocomplete }: FieldFacts): FieldKind {
  const tokens = (autocomplete ?? '').toLowerCase().split(/\s+/);
  if (tagName.toUpperCase() === 'SELECT') return 'choice';
  if (type === 'email' || tokens.includes('email')) return 'email';
  if (type === 'tel' || tokens.includes('tel')) return 'mobile';
  if (tokens.includes('postal-code') || /pincode$/i.test(name)) return 'pincode';
  if (type === 'password') return 'password';
  if (name === 'identifier' || name === 'contact') return 'identifier';
  return 'text';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PINCODE = /^[1-9][0-9]{5}$/;

/**
 * Backend `2a470a8`: every email column holds 191 characters, so the API refuses a longer email
 * (422 `too_big`). Every email input stops there (`maxLength`), and the servers check it too.
 */
export const EMAIL_MAX_LENGTH = 191;

export const FIELD_WORDS = {
  email: {
    missing: 'Please enter your email.',
    // The enquiry form's words; never an example address (gate G-A: no hardcoded contact data).
    invalid: 'Please check this email.',
  },
  mobile: {
    missing: 'Please enter your mobile number.',
    invalid: 'Please enter a 10-digit mobile number.',
  },
  pincode: { missing: 'Please enter your pincode.', invalid: 'Please enter a 6-digit pincode.' },
  password: { missing: 'Please enter your password.', invalid: 'This is too short.' },
  identifier: {
    missing: 'Please enter your email or mobile number.',
    invalid: 'Please enter an email or a 10-digit mobile number.',
  },
  text: { missing: 'Please fill this in.', invalid: 'This is too short.' },
  choice: { missing: 'Please choose one.', invalid: 'Please choose one.' },
} as const satisfies Record<FieldKind, { missing: string; invalid: string }>;

export interface FieldValue {
  kind: FieldKind;
  value: string;
  required: boolean;
  /** The field's `minlength`, 0 when it has none. */
  minLength: number;
}

/** The field's problem in the glossary's words, or `null` when it is fine. */
export function fieldProblem({ kind, value, required, minLength }: FieldValue): string | null {
  const given = value.trim();
  const words = FIELD_WORDS[kind];
  if (!given) return required ? words.missing : null;
  const short = minLength > 0 && given.length < minLength;
  switch (kind) {
    case 'email':
      return EMAIL.test(given) ? null : words.invalid;
    case 'mobile':
      return tenDigitMobile(given) ? null : words.invalid;
    case 'pincode':
      return PINCODE.test(given) ? null : words.invalid;
    case 'identifier':
      return EMAIL.test(given) || tenDigitMobile(given) ? null : words.invalid;
    case 'password':
      return short ? `Please use at least ${minLength} characters.` : null;
    case 'choice':
      return null;
    case 'text':
      return short ? words.invalid : null;
  }
}
