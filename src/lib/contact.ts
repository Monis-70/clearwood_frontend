/** The shop's phone and WhatsApp links, from the numbers in settings (never hardcoded). */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** `wa.me` with an optional pre-filled message (the PDP customise panel). */
export const whatsappHref = (digits: string, text?: string) =>
  `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
