'use client';

import type { ReactNode } from 'react';

/**
 * Prompt 10 lead decision 8 (D56): sign-out is a POST form, so it works without JavaScript (the
 * server asks the API to end the session the access cookie names). With JavaScript the browser
 * signs out itself, so the refresh cookie travels and the API ends this device's whole session;
 * the cart and wishlist counts go, recently viewed stays, and the shopper goes home.
 */
export function SignOutForm({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <form
      method="post"
      action="/_cw/auth/logout"
      data-sign-out=""
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        try {
          const { signOut } = await import('@/lib/session/browser-session');
          await signOut();
          // A full load: nothing of the signed-in page stays in memory.
          const home = new URL('/', window.location.href).href;
          window.location.assign(home);
        } catch {
          form.submit();
        }
      }}
    >
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  );
}
