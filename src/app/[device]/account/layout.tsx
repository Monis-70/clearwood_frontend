import { NoWhatsApp } from '@/components/shell/whatsapp-button';

/**
 * 12A B (D67): no floating WhatsApp button anywhere in the account, the sign-in pages and the
 * future cancel and close-account pages included (`src/lib/shell/whatsapp.ts`).
 */
export default function AccountLayout({ children }: LayoutProps<'/[device]/account'>) {
  return (
    <>
      <NoWhatsApp />
      {children}
    </>
  );
}
