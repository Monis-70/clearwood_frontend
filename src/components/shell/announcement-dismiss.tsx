'use client';

import { X } from 'lucide-react';

import { IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { dismissAnnouncement } from '@/lib/preferences';

/** The only interactive part of the announcement: remembers the id, hides the bar at once. */
export function AnnouncementDismiss({ id }: { id: string }) {
  return (
    <IconButton
      label="Dismiss announcement"
      tone="inherit"
      className="absolute top-1/2 right-1 z-10 -translate-y-1/2"
      onClick={() => dismissAnnouncement(id)}
    >
      <Icon icon={X} size={20} />
    </IconButton>
  );
}
