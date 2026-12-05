/**
 * Prompt 10 B1: the account forms' JavaScript path posts the same form to the same route handler
 * and asks for JSON (`/_cw/auth/*`, `/_cw/account/*`), so a problem shows in place and nothing
 * typed is lost. The handler answers 303 without JavaScript; this is never the API itself.
 */
export interface FormAnswer {
  ok: boolean;
  location: string;
  problem?: string;
  /** The problem in the server's words (the browser carries no table of them). */
  message?: string;
  field?: string | null;
  expiresIn?: number | null;
  /** Checkout's place (Prompt 11, decision 9): the attempt may still be running; send it again. */
  retry?: boolean;
}

export async function postForm(action: string, form: HTMLFormElement): Promise<FormAnswer> {
  const body = new URLSearchParams();
  new FormData(form).forEach((value, name) => {
    if (typeof value === 'string') body.append(name, value);
  });
  const response = await fetch(action, {
    method: 'POST',
    body,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`The form answered ${response.status}`);
  return (await response.json()) as FormAnswer;
}
