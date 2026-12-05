import { NoWhatsApp } from '@/components/shell/whatsapp-button';

/** 12A B (D67): no floating WhatsApp button anywhere in checkout (`src/lib/shell/whatsapp.ts`). */
export default function CheckoutLayout({ children }: LayoutProps<'/[device]/checkout'>) {
  return (
    <>
      <NoWhatsApp />
      {children}
    </>
  );
}
