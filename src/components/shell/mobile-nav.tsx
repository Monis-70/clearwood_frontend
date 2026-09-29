'use client';

import { Menu } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';

import { IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

import type { MobileNavData } from './mobile-nav-drawer';

const MobileNavDrawer = dynamic(() => import('./mobile-nav-drawer'), { ssr: false });

/** The hamburger (< 1024). The drawer's code downloads on the first tap. */
export function MobileNav({ data }: { data: MobileNavData }) {
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  return (
    <>
      <IconButton
        label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="lg:hidden"
        onClick={() => {
          setRequested(true);
          setOpen(true);
        }}
      >
        <Icon icon={Menu} size={24} />
      </IconButton>
      {requested ? <MobileNavDrawer data={data} open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}
