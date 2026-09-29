import { MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { Icon } from '@/components/ui/icon';
import type { NavEntry } from '@/lib/navigation';

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const whatsappHref = (digits: string) => `https://wa.me/${digits}`;

/** §5.2 utility bar (≥ 1024 only): TOP_BAR items left; phone, WhatsApp, Track order right. */
export function UtilityBar({
  items,
  phone,
  whatsapp,
}: {
  items: NavEntry[];
  phone: string | null;
  whatsapp: string | null;
}) {
  return (
    <div
      data-header-utility
      className="hidden h-(--cw-utility-h) bg-cream text-small text-ink-soft lg:block"
    >
      <Container width="wide" className="flex h-full items-center justify-between gap-6">
        <ul className="flex min-w-0 items-center gap-6">
          {items.map((item) => (
            <li key={item.id} className="truncate">
              {item.href ? (
                <Link
                  href={item.href}
                  prefetch={false}
                  className={
                    item.highlighted
                      ? 'inline-flex h-10 items-center text-walnut hover:text-ink'
                      : 'inline-flex h-10 items-center hover:text-ink'
                  }
                >
                  {item.label}
                  {item.badge ? <span className="ml-2 text-ink-soft">{item.badge}</span> : null}
                </Link>
              ) : (
                <span>{item.label}</span>
              )}
            </li>
          ))}
        </ul>
        <ul className="flex shrink-0 items-center gap-6">
          {phone ? (
            <li>
              <a
                href={telHref(phone)}
                className="inline-flex h-10 items-center gap-2 tabular hover:text-ink"
              >
                <Icon icon={Phone} size={16} />
                {phone}
              </a>
            </li>
          ) : null}
          {whatsapp ? (
            <li>
              <a
                href={whatsappHref(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 hover:text-ink"
              >
                <Icon icon={MessageCircle} size={16} />
                WhatsApp
              </a>
            </li>
          ) : null}
          <li>
            <Link
              href="/track-order"
              prefetch={false}
              className="inline-flex h-10 items-center hover:text-ink"
            >
              Track order
            </Link>
          </li>
        </ul>
      </Container>
    </div>
  );
}
