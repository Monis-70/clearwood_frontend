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
  const frame = announcement.isDismissible ? 'px-12' : 'px-(--cw-gutter)';
  return (
    <>
      <style>{`html[data-announcement-dismissed="${id}"] [data-announcement="${id}"]{display:none}`}</style>
      <div
        data-announcement={id}
        className={
          readable
            ? `relative flex h-(--cw-announcement-h) items-center justify-center text-small ${frame}`
            : `relative flex h-(--cw-announcement-h) items-center justify-center bg-cream text-small text-ink ${frame}`
        }
        style={readable ? { backgroundColor: background, color: text } : undefined}
      >
        {/* One line at every width: the message truncates, the link never does (03B T1). */}
        <p className="flex max-w-full min-w-0 items-baseline gap-1.5 whitespace-nowrap">
          <span className="min-w-0 truncate">{announcement.message}</span>
          {href && announcement.linkLabel ? (
            <Link
              href={href}
              prefetch={false}
              className="shrink-0 font-medium underline underline-offset-4"
            >
              {announcement.linkLabel}
            </Link>
          ) : null}
        </p>
        {announcement.isDismissible ? <AnnouncementDismiss id={id} /> : null}
      </div>
    </>
  );
}
