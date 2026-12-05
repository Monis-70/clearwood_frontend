import { MessageCircle } from 'lucide-react';

import { Icon } from '@/components/ui/icon';

import { whatsappHref } from './utility-bar';

/**
 * B9: the floating WhatsApp button, from `site.whatsapp_number` (falling back to `site.whatsapp`,
 * resolved in the settings reader). Hidden when no number is set. 12A B (D67): it keeps 1 rem
 * clear of the safe areas (added to the inset, so it sits above a phone's home indicator); the
 * product page's sticky bar publishes `--cw-fab-lift` while it is up, and the button moves above
 * it (a transform, so it is not a layout shift); it is never shown on the routes in
 * `src/lib/shell/whatsapp.ts`, and on phones and tablets it steps aside while a text field has
 * focus (both in globals.css, no JavaScript).
 */
export function WhatsAppButton({
  number,
  siteName,
}: {
  number: string | null;
  siteName: string | null;
}) {
  if (!number) return null;
  return (
    <a
      href={whatsappHref(number)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={siteName ? `Chat with ${siteName} on WhatsApp` : 'Chat on WhatsApp'}
      data-whatsapp-button=""
      className="cw-fab fixed right-[calc(1rem+env(safe-area-inset-right,0px))] bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-20 inline-flex size-14 translate-y-[calc(var(--cw-fab-lift,0px)*-1)] items-center justify-center rounded-pill bg-success text-white shadow-1 transition-transform duration-(--d-1) hover:scale-105 active:scale-95"
    >
      <Icon icon={MessageCircle} size={24} />
    </a>
  );
}

/**
 * Rendered by the layout of every route in `NO_WHATSAPP_ROUTES`: while it is on the page the
 * floating button is not (globals.css), with or without JavaScript. When the shopper leaves the
 * route, Next keeps it in a hidden React `<Activity>` and the marker with it, marked
 * `display: none`; the CSS ignores a hidden marker, so the button is back at once.
 */
export function NoWhatsApp() {
  return <span hidden data-no-fab="" />;
}
