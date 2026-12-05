import { NoWhatsApp } from '@/components/shell/whatsapp-button';

/** 12A B (D67): no floating WhatsApp button while tracking an order (`src/lib/shell/whatsapp.ts`). */
export default function TrackOrderLayout({ children }: LayoutProps<'/[device]/track-order'>) {
  return (
    <>
      <NoWhatsApp />
      {children}
    </>
  );
}
