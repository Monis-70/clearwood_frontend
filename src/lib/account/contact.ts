import { ACCOUNT_PATHS } from '@/lib/urls';

/**
 * A-001 (backend `dcd74fa`, Prompt 12B-1): a new email or mobile number is stored only with a
 * one-time code sent to it (`PATCH /auth/me` with `emailCode` / `phoneCode`, OTP purpose
 * CONTACT_CHANGE). Between sending the codes and checking them, the profile page carries the new
 * details in its address (`?confirm=email.phone&email=…&phone=…`), as the sign-in code page carries
 * `?to=`. They are checked again on the way in, so the page only ever shows a well-formed value.
 */
export interface ContactStep {
  email: string | null;
  phone: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[1-9][0-9]{7,14}$/;

export const contactEmail = (value: unknown): string | null =>
  typeof value === 'string' && value.length <= 200 && EMAIL.test(value)
    ? value.toLowerCase()
    : null;

export const contactPhone = (value: unknown): string | null =>
  typeof value === 'string' && PHONE.test(value) ? value : null;

/** The step a 303 brought back to the profile, or `null` (none asked, or nothing well-formed). */
export function contactStepOf(search: Record<string, unknown>): ContactStep | null {
  const asked = new Set(typeof search.confirm === 'string' ? search.confirm.split('.') : []);
  const step = {
    email: asked.has('email') ? contactEmail(search.email) : null,
    phone: asked.has('phone') ? contactPhone(search.phone) : null,
  };
  return step.email || step.phone ? step : null;
}

/** The profile page with the step open for these details. */
export function contactStepPath(step: ContactStep): string {
  const params = new URLSearchParams({
    confirm: [step.email ? 'email' : null, step.phone ? 'phone' : null].filter(Boolean).join('.'),
  });
  if (step.email) params.set('email', step.email);
  if (step.phone) params.set('phone', step.phone);
  return `${ACCOUNT_PATHS.profile}?${params.toString()}`;
}

export function contactStepTitle(step: ContactStep): string {
  if (step.email && step.phone) return 'Confirm your new email and mobile number';
  return step.email ? 'Confirm your new email' : 'Confirm your new mobile number';
}
