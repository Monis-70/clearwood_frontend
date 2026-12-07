import { AdminLink } from '@/components/ui/admin-link';
import { readableColours } from '@/lib/color';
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
  const colours = readableColours(announcement.backgroundHex, announcement.textHex);
  const readable = colours !== null;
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
            ? `relative flex min-h-(--cw-announcement-h) items-center justify-center text-small max-sm:py-1.5 ${frame}`
            : `relative flex min-h-(--cw-announcement-h) items-center justify-center bg-cream text-small text-ink max-sm:py-1.5 ${frame}`
        }
        style={colours ? { backgroundColor: colours.background, color: colours.text } : undefined}
      >
        {/* One line from 640 px: the message truncates, the link never does (03B T1). Below 640
            the message may take two lines and the link wraps under it (14A, UX_AUDIT_14 F7):
            a phone at 320 had cut even a short message. */}
        <p className="flex max-w-full min-w-0 items-baseline gap-1.5 whitespace-nowrap max-sm:flex-wrap max-sm:justify-center max-sm:text-center">
          <span className="min-w-0 truncate max-sm:line-clamp-2 max-sm:whitespace-normal">
            {announcement.message}
          </span>
          {href && announcement.linkLabel ? (
            <AdminLink
              href={href}
              className="cw-hit shrink-0 font-medium underline underline-offset-4"
            >
              {announcement.linkLabel}
            </AdminLink>
          ) : null}
        </p>
        {announcement.isDismissible ? <AnnouncementDismiss id={id} /> : null}
      </div>
    </>
  );
}
