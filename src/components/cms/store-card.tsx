import { MapPin, Phone, Mail } from 'lucide-react';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { Icon } from '@/components/ui/icon';
import { mailtoHref, openingHoursLines } from '@/lib/cms/stores';
import type { Store } from '@/lib/cms/records';
import { telHref } from '@/lib/contact';
import { resolveImage } from '@/lib/media/resolve';
import { isExternalHref, safeHref } from '@/lib/urls';

/**
 * One showroom, as the API describes it (Prompt 07: `/stores` and STORE_LOCATOR): its photo when
 * it has one, address, phone, email, the week's hours and a directions link (the admin's maps URL;
 * no map is embedded). Nothing is shown that the record does not hold.
 */
export function StoreCard({
  store,
  headingLevel = 'h3',
}: {
  store: Store;
  headingLevel?: 'h2' | 'h3';
}) {
  const Heading = headingLevel;
  const photo = resolveImage(store.images[0], { frame: 3 / 2, slot: 'store-photo', crop: true });
  const locality = [store.city, store.state].filter(Boolean).join(', ');
  const lines = [
    store.addressLine1,
    store.addressLine2,
    [locality, store.pincode].filter(Boolean).join(' '),
  ].filter((line): line is string => Boolean(line?.trim()));
  const hours = openingHoursLines(store.openingHours);
  const maps = safeHref(store.mapsUrl);
  const email = mailtoHref(store.email);
  const linkClass =
    'inline-flex min-h-11 items-center gap-2 text-action underline decoration-1 underline-offset-4 hover:text-action-hover';
  return (
    <article className="flex h-full flex-col gap-4 rounded-md bg-bg-media p-5">
      {photo ? (
        <div className="relative -mx-5 -mt-5 aspect-[3/2] overflow-hidden rounded-t-md">
          <ResponsiveImage
            image={photo}
            slot="storePhoto"
            alt=""
            className="absolute inset-0 size-full"
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        {store.isFlagship ? <p className="eyebrow">Flagship showroom</p> : null}
        <Heading className="font-display text-h3 text-ink">{store.name}</Heading>
      </div>
      {lines.length > 0 ? (
        <address className="text-body text-ink-soft not-italic">
          {lines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      ) : null}
      {hours.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-small">
          {hours.map((row) => (
            <div key={row.days} className="contents">
              <dt className="text-ink">{row.days}</dt>
              <dd className="text-ink-soft tabular">{row.time}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="mt-auto flex flex-col">
        {store.phone ? (
          <a href={telHref(store.phone)} className={linkClass}>
            <Icon icon={Phone} size={20} />
            {store.phone}
          </a>
        ) : null}
        {email ? (
          <a href={email} className={linkClass}>
            <Icon icon={Mail} size={20} />
            {store.email}
          </a>
        ) : null}
        {maps ? (
          <a
            href={maps}
            {...(isExternalHref(maps) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={linkClass}
          >
            <Icon icon={MapPin} size={20} />
            Get directions
            {isExternalHref(maps) ? <span className="sr-only"> (opens in a new tab)</span> : null}
          </a>
        ) : null}
      </div>
    </article>
  );
}
