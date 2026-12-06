import type { Metadata } from 'next';
import Link from 'next/link';

import type { ProductCardDto } from '@shared/types/storefront';

import { PageNotice } from '@/components/account/page-notice';
import { SigningInPage } from '@/components/account/states';
import { CartPromo } from '@/components/cart/cart-promo';
import { CartView, type Notice } from '@/components/cart/cart-view';
import { Container } from '@/components/layout/container';
import { SignInFirst } from '@/components/layout/page-message';
import { ProductRail } from '@/components/product/product-rail';
import { buttonClasses } from '@/components/ui/button';
import { loginPath } from '@/lib/account/next';
import { resultOf } from '@/lib/account/page';
import { resolveCustomer } from '@/lib/account/session';
import { toCartView } from '@/lib/cart/model';
import { DONE_WORDS, isDoneCode, problemWords } from '@/lib/cart/words';
import { typicalEtaWords } from '@/lib/checkout/words';
import { telHref, whatsappHref } from '@/lib/contact';
import { readCart } from '@/lib/data/cart';
import { getNewArrivals } from '@/lib/data/catalog';
import { getBanners } from '@/lib/data/content';
import { getSettings } from '@/lib/data/settings';
import { CART_PATH } from '@/lib/urls';

/** Per request with the shopper's own session (lead decision 1, D50): blocks, never streams. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Your cart',
  alternates: { canonical: '/cart' },
  robots: { index: false, follow: false },
};

const EMPTY_RAIL = 8;

/** The PRG result a no-JavaScript form came back with (a closed set of codes, never text). */
function noticeOf(search: Record<string, string | string[] | undefined>): Notice | null {
  // Prompt 10: back from sign-in, what the merge did (D55).
  const welcome = resultOf(search);
  if (welcome.signedIn && welcome.text) return { tone: 'done', text: welcome.text };
  const done = search.done;
  if (isDoneCode(done)) return { tone: 'done', text: DONE_WORDS[done] };
  const problem = problemWords(search.problem);
  return problem ? { tone: 'problem', text: problem } : null;
}

/**
 * Prompt 09 B1: `/cart`. Rendered per request with the shopper's `cw_cart` session (no cookie:
 * the empty cart, no API call); `noindex`; every amount is the API's. Without JavaScript every
 * action is a form (PRG through `/_cw/cart/*`); with it the island acts in place. Prompt 10 (D54):
 * a signed-in shopper is never shown as a guest: without a usable access cookie the page signs
 * them in again first.
 */
export default async function CartPage({ params, searchParams }: PageProps<'/[device]/cart'>) {
  const [{ device }, search] = await Promise.all([params, searchParams]);
  const deviceClass = device === 'mobile' ? 'mobile' : 'desktop';
  const [shopper, read, settings, banners] = await Promise.all([
    resolveCustomer(),
    readCart(),
    getSettings(),
    getBanners('CART_PROMO', deviceClass).catch(() => []),
  ]);
  if (shopper.kind === 'refresh') return <SigningInPage next={CART_PATH} />;
  if (shopper.kind === 'blocked') {
    return <SignInFirst href={loginPath(CART_PATH, shopper.problem)} />;
  }
  const signedIn = resultOf(search).signedIn;

  if (read.status === 'failed') {
    return (
      <Container width="wide" className="py-(--cw-section-y)">
        <h1 className="font-display text-h1 text-ink">Your cart</h1>
        <p role="alert" className="mt-4 max-w-(--cw-prose) text-body-lg text-ink-soft">
          We couldn’t load your cart just now. Your pieces are safe; please try again in a moment.
        </p>
        <Link
          href="/cart"
          prefetch={false}
          className={buttonClasses({ variant: 'secondary', className: 'mt-6' })}
        >
          Try again
        </Link>
      </Container>
    );
  }

  const view = toCartView(read.data);
  const isEmpty = view.lines.length === 0 && view.saved.length === 0;
  const arrivals: ProductCardDto[] = isEmpty
    ? await getNewArrivals(EMPTY_RAIL).catch(() => [])
    : [];
  const empty = (
    <div className="mt-4" data-cart-empty="">
      <p className="text-body-lg text-ink-soft">Your cart is empty.</p>
      <Link
        href="/products"
        prefetch={false}
        className={buttonClasses({ variant: 'primary', className: 'mt-6' })}
      >
        Shop all furniture
      </Link>
      {arrivals.length > 0 ? (
        <section aria-labelledby="cart-new-title" className="mt-(--cw-section-y)">
          <h2 id="cart-new-title" className="mb-(--cw-heading-gap) font-display text-h2 text-ink">
            New arrivals
          </h2>
          <ProductRail
            label="New arrivals"
            cards={arrivals}
            showSavings={settings.showSavingsBadge}
            monogram={settings.name?.charAt(0) ?? null}
          />
        </section>
      ) : null}
    </div>
  );

  return (
    <>
      {signedIn ? <PageNotice text={null} tone="done" signedIn /> : null}
      <Container width="wide" className="pt-(--cw-section-y) pb-(--cw-section-y)">
        <CartView
          initial={view}
          notice={noticeOf(search)}
          contact={{
            whatsappHref: settings.whatsapp ? whatsappHref(settings.whatsapp) : null,
            phoneHref: settings.phone ? telHref(settings.phone) : null,
            phone: settings.phone,
          }}
          typicalEta={typicalEtaWords(settings.typicalEtaDays)}
          empty={empty}
        />
      </Container>
      <CartPromo banners={banners} />
    </>
  );
}
