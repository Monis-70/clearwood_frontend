'use client';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { buttonClasses } from '@/components/ui/button';
import { telHref, whatsappHref } from '@/lib/contact';

import { usePdp } from './pdp-state';

/** §5.9.9 "Customise this": WhatsApp with the product, variant and link pre-filled, the phone, and the enquiry when a form is offered. */
export default function CustomisePanel({
  whatsapp,
  phone,
  enquiry,
}: {
  whatsapp: string | null;
  phone: string | null;
  enquiry: { formKey: string; title: string } | null;
}) {
  const { data, selection, variantId } = usePdp();
  const choice = data.options.attributes
    .map(
      (attribute) =>
        attribute.values.find((value) => value.valueId === selection[attribute.attributeId])?.label,
    )
    .filter(Boolean)
    .join(' / ');
  const link = new URL(data.url);
  if (variantId) link.searchParams.set('variant', variantId);
  const message = `Hello! I'd like to customise ${data.name}${choice ? ` (${choice})` : ''}: ${link.toString()}`;
  if (!whatsapp && !phone && !enquiry) return null;
  return (
    <section aria-labelledby="customise-heading" className="rounded-md bg-cream p-5">
      <h2 id="customise-heading" className="text-body font-semibold text-ink">
        Customise this
      </h2>
      <p className="mt-1 text-small text-ink-soft">
        Want a different size, wood or fabric? Talk to our workshop.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {whatsapp ? (
          <a
            href={whatsappHref(whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: 'secondary', size: 'compact' })}
          >
            WhatsApp the workshop
          </a>
        ) : null}
        {phone ? (
          <a href={telHref(phone)} className={buttonClasses({ variant: 'quiet', size: 'compact' })}>
            Call {phone}
          </a>
        ) : null}
        {enquiry ? (
          <EnquiryButton
            formKey={enquiry.formKey}
            title={enquiry.title}
            context={{ productSlug: data.slug, message }}
            className={buttonClasses({ variant: 'quiet', size: 'compact' })}
          >
            Send a request
          </EnquiryButton>
        ) : null}
      </div>
    </section>
  );
}
