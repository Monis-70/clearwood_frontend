import { telHref, whatsappHref } from '@/lib/contact';
import { getSettings } from '@/lib/data/settings';

import { quietLink } from './account-shell';

/**
 * Prompt 10 (RULES §3.5): where the API cannot send an email or a code (`/version` says `log`),
 * the page says how to reach the shop instead, from the admin's own settings (never hardcoded).
 */
export async function ContactUs({ children }: { children: string }) {
  const settings = await getSettings();
  const ways = [
    settings.phone ? { href: telHref(settings.phone), label: `Call ${settings.phone}` } : null,
    settings.whatsapp ? { href: whatsappHref(settings.whatsapp), label: 'WhatsApp us' } : null,
    settings.email ? { href: `mailto:${settings.email}`, label: `Email ${settings.email}` } : null,
  ].filter((way): way is { href: string; label: string } => way !== null);
  return (
    <div className="rounded-sm bg-cream px-5 py-4" data-contact-us="">
      <p className="text-body text-ink">{children}</p>
      {ways.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-x-6">
          {ways.map((way) => (
            <li key={way.href}>
              <a href={way.href} className={quietLink}>
                {way.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
