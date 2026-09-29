import Link from 'next/link';

import { AA_TEXT, contrastRatio, normaliseHex } from '@/lib/color';
import type { Announcement } from '@/lib/data/content';
import { devWarn } from '@/lib/log';
import { safeHref } from '@/lib/urls';

import { AnnouncementDismiss } from './announcement-dismiss';

/**
 * §5.1: rendered on the server. A dismissal stored by id is applied before paint (the pre-paint
 * script sets `data-announcement-dismissed` on <html>, and this rule hides the bar), so the bar
 * never appears and then vanishes. The record's colours are used only when they are AA.
 */
export function AnnouncementBar({ announcement }: { announcement: Announcement | null }) {
  if (!announcement) return null;
  const id = announcement.id.replace(/[^A-Za-z0-9_-]/g, '');
  const background = normaliseHex(announcement.backgroundHex);
  const text = normaliseHex(announcement.textHex);
  const readable =
    background !== null && text !== null && contrastRatio(text, background) >= AA_TEXT;
  if (!readable && (announcement.backgroundHex || announcement.textHex)) {
    devWarn('announcement: its colours are below 4.5:1 (or not colours); using ink on cream.');
  }
  const href = safeHref(announcement.linkUrl);
  return (
    <>
      <style>{`html[data-announcement-dismissed="${id}"] [data-announcement="${id}"]{display:none}`}</style>
      <div
        data-announcement={id}
        className={
          readable
            ? 'relative flex min-h-(--cw-announcement-h) items-center justify-center px-12 py-2 text-small'
            : 'relative flex min-h-(--cw-announcement-h) items-center justify-center bg-cream px-12 py-2 text-small text-ink'
        }
        style={readable ? { backgroundColor: background, color: text } : undefined}
      >
        <p className="text-center">
          {announcement.message}
          {href && announcement.linkLabel ? (
            <>
              {' '}
              <Link
                href={href}
                prefetch={false}
                className="font-medium underline underline-offset-4"
              >
                {announcement.linkLabel}
              </Link>
            </>
          ) : null}
        </p>
        {announcement.isDismissible ? <AnnouncementDismiss id={id} /> : null}
      </div>
    </>
  );
}
