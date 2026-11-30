import { MessageCircle } from 'lucide-react';

import { Icon } from '@/components/ui/icon';

import { whatsappHref } from './utility-bar';

/**
 * B9: the floating WhatsApp button, from `site.whatsapp_number` (falling back to `site.whatsapp`,
 * resolved in the settings reader). Hidden when no number is set; clear of the safe areas. The
 * product page's sticky bar publishes `--cw-fab-lift` while it is up, and the button moves above
 * it (a transform, so it is not a layout shift).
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
      className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 inline-flex size-14 translate-y-[calc(var(--cw-fab-lift,0px)*-1)] items-center justify-center rounded-pill bg-success text-white shadow-1 transition-transform duration-(--d-1) hover:scale-105 active:scale-95"
    >
      <Icon icon={MessageCircle} size={24} />
    </a>
  );
}
