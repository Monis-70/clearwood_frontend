import Link from 'next/link';

import { quietLink } from '@/components/account/account-shell';
import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { buttonClasses } from '@/components/ui/button';
import type { PanelReason } from '@/lib/checkout/model';
import { panelWords } from '@/lib/checkout/words';
import { ASSISTED_FORM_TITLE } from '@/lib/cms/forms';
import { telHref, whatsappHref } from '@/lib/contact';
import type { SiteSettings } from '@/lib/data/settings';

/**
 * Prompt 11 decision 5 (D59): what stands in place of Place order when cash on delivery can't take
 * this order. The heading comes from facts (the session, or place's own refusal), never from the
 * API's text; the ways to finish the order are the admin's own numbers (WhatsApp with the pieces
 * already typed, the phone), with the email as a last resort, and the admin's assisted-order
 * enquiry form when one is set (BC-35, D74).
 */
export function AssistedPanel({
  reason,
  maxPaise = null,
  settings,
  message,
  changeHref = null,
}: {
  reason: PanelReason | 'not-serviceable';
  maxPaise?: number | null;
  settings: Pick<SiteSettings, 'whatsapp' | 'phone' | 'email' | 'assistedEnquiryForm'>;
  /** The WhatsApp message (`orderMessage`): names and quantities only. */
  message?: string;
  /** "Change address", when the address is what stands in the way. */
  changeHref?: string | null;
}) {
  const words = panelWords(reason, maxPaise);
  return (
    <div className="rounded-md border border-line bg-cream p-5" data-assisted-panel={reason}>
      <p className="text-body-lg font-medium text-ink">{words.heading}</p>
      <p className="mt-1 text-body text-ink-soft">{words.body}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {settings.whatsapp ? (
          <a
            href={whatsappHref(settings.whatsapp, message)}
            className={buttonClasses({ variant: 'primary' })}
            rel="noopener noreferrer"
            target="_blank"
          >
            WhatsApp us
          </a>
        ) : null}
        {settings.phone ? (
          <a href={telHref(settings.phone)} className={buttonClasses({ variant: 'secondary' })}>
            Call {settings.phone}
          </a>
        ) : null}
        {settings.assistedEnquiryForm ? (
          <EnquiryButton
            formKey={settings.assistedEnquiryForm}
            title={ASSISTED_FORM_TITLE}
            context={message ? { message } : undefined}
            className={buttonClasses({ variant: 'secondary' })}
          >
            Send us an enquiry
          </EnquiryButton>
        ) : null}
        {!settings.whatsapp && !settings.phone && settings.email ? (
          <a href={`mailto:${settings.email}`} className={buttonClasses({ variant: 'secondary' })}>
            Email {settings.email}
          </a>
        ) : null}
      </div>
      {changeHref ? (
        <p className="mt-2">
          <Link href={changeHref} prefetch={false} className={quietLink}>
            Change address
          </Link>
        </p>
      ) : null}
    </div>
  );
}
