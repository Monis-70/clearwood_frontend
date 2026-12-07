import type { Metadata } from 'next';

import { EnquiryOnPage } from '@/components/enquiry/enquiry-on-page';
import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { Breadcrumbs } from '@/components/seo/structured-data';
import { textLinkClasses } from '@/components/ui/button';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { FORM_MENUS, offeredForms, type OfferedForm } from '@/lib/cms/forms';
import { telHref, whatsappHref } from '@/lib/contact';
import { getCategoryTree } from '@/lib/data/catalog';
import { getCmsHome } from '@/lib/data/cms';
import { getMenu } from '@/lib/data/navigation';
import { getSettings } from '@/lib/data/settings';
import { UNAVAILABLE, type Unavailable } from '@/lib/data/unavailable';
import { isDevice, type Device } from '@/lib/device';
import { pageOpenGraph } from '@/lib/open-graph';
import { UNAVAILABLE_METADATA } from '@/lib/seo';
import { enquiryPath } from '@/lib/urls';

/**
 * Prompt 07: a lead form as a page (lead decision 6), the enquiry dialog's twin, so a banner, a
 * slide or a menu link can open a form. The proxy 404s keys no live surface offers; the title is
 * the offering surface's own words. The form needs JavaScript (the API takes JSON); without it,
 * the shop's phone and WhatsApp are the way to enquire.
 */
export const instant = false;

async function offeredForm(
  formKey: string,
  device: Device,
): Promise<OfferedForm | null | Unavailable> {
  // A form no answered source offers is unknown; one a failed source may offer can't be told (D88).
  let failed = false;
  function soft<T>(read: Promise<T>, fallback: T): Promise<T> {
    return read.catch(() => {
      failed = true;
      return fallback;
    });
  }
  const [tree, home, settings, ...menus] = await Promise.all([
    soft(getCategoryTree(), []),
    soft(getCmsHome(device), null),
    getSettings(),
    ...FORM_MENUS.map((key) => soft(getMenu(key), null)),
  ]);
  const form =
    offeredForms({
      menus,
      tree,
      blocks: home?.blocks ?? [],
      assisted: settings.assistedEnquiryForm,
    }).get(formKey) ?? null;
  return form ?? (failed ? UNAVAILABLE : null);
}

export async function generateMetadata({
  params,
}: PageProps<'/[device]/enquiry/[formKey]'>): Promise<Metadata> {
  const { device, formKey } = await params;
  const [form, settings] = await Promise.all([
    offeredForm(formKey, isDevice(device) ? device : 'desktop'),
    getSettings(),
  ]);
  if (form === UNAVAILABLE) return UNAVAILABLE_METADATA;
  if (!form) return {};
  // A form without its own intro is described by the shop's own description (14A Q5).
  const description = form.intro ?? settings.description;
  return {
    title: form.title,
    ...(description ? { description } : {}),
    alternates: { canonical: enquiryPath(form.key) },
    openGraph: pageOpenGraph({
      title: form.title,
      description,
      path: enquiryPath(form.key),
      siteName: settings.name,
    }),
  };
}

export default async function EnquiryPage({ params }: PageProps<'/[device]/enquiry/[formKey]'>) {
  const { device, formKey } = await params;
  const [form, settings] = await Promise.all([
    offeredForm(formKey, isDevice(device) ? device : 'desktop'),
    getSettings(),
  ]);
  if (form === UNAVAILABLE) {
    return <PageUnavailable what="this form" retry={enquiryPath(formKey)} />;
  }
  if (!form) return <NotFoundPage />;
  const hasContact = Boolean(settings.phone || settings.whatsapp || settings.businessHours);
  return (
    <Container className="pt-6 pb-(--cw-section-y)">
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: form.title, path: enquiryPath(form.key) },
        ]}
      />
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <div className="max-w-(--cw-prose)">
          <h1 className="font-display text-h1 text-ink">{form.title}</h1>
          {form.intro ? <p className="mt-4 text-body-lg text-ink-soft">{form.intro}</p> : null}
          <noscript>
            <p className="mt-6 text-body text-ink">
              This form needs JavaScript. Please call or message us instead.
            </p>
          </noscript>
          <div className="mt-8 hidden [.js_&]:block">
            <EnquiryOnPage formKey={form.key} />
          </div>
        </div>
        {hasContact ? (
          <aside
            aria-labelledby="enquiry-contact"
            className="self-start rounded-md bg-bg-media p-6"
          >
            <h2 id="enquiry-contact" className="font-display text-h4 text-ink">
              Other ways to reach us
            </h2>
            <ul className="mt-4 flex flex-col gap-1 text-body">
              {settings.phone ? (
                <li>
                  <a
                    href={telHref(settings.phone)}
                    className={`${textLinkClasses} inline-flex min-h-11 items-center tabular`}
                  >
                    Call {settings.phone}
                  </a>
                </li>
              ) : null}
              {settings.whatsapp ? (
                <li>
                  <a
                    href={whatsappHref(settings.whatsapp, form.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${textLinkClasses} inline-flex min-h-11 items-center`}
                  >
                    WhatsApp us<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ) : null}
              {settings.businessHours ? (
                <li className="text-small text-ink-soft">{settings.businessHours}</li>
              ) : null}
            </ul>
          </aside>
        ) : null}
      </div>
    </Container>
  );
}
