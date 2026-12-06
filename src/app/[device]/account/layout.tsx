import { NoWhatsApp } from '@/components/shell/whatsapp-button';

/**
 * 12A B (D67): no floating WhatsApp button anywhere in the account, the sign-in pages, an order's
 * cancel page (BC-9) and the close-account pages (BC-29) included (`src/lib/shell/whatsapp.ts`).
 */
export default function AccountLayout({ children }: LayoutProps<'/[device]/account'>) {
  return (
    <>
      <NoWhatsApp />
      {children}
    </>
  );
}
