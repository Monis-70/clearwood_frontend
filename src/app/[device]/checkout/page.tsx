import { randomUUID } from 'node:crypto';

import type { Metadata } from 'next';
import Link from 'next/link';

import type { AddressDto } from '@shared/types/cart';
import type { CheckoutSessionDto, OrderAddressDto } from '@shared/types/order';

import { quietLink } from '@/components/account/account-shell';
import { ActionForm } from '@/components/account/action-form';
import { AddressFields, type AddressDefaults } from '@/components/account/address-fields';
import { SigningInPage } from '@/components/account/states';
import { AssistedPanel } from '@/components/checkout/assisted';
import { BackToCart, CheckoutUnavailable } from '@/components/checkout/states';
import { CheckoutSteps, SummaryPanel } from '@/components/checkout/summary';
import { Container } from '@/components/layout/container';
import { SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { Checkbox, Radio, TextArea, TextField } from '@/components/ui/field';
import { loginPath } from '@/lib/account/next';
import { resolveCustomer } from '@/lib/account/session';
import { currentSession } from '@/lib/api/personal';
import { toCartView } from '@/lib/cart/model';
import { checkoutLines, isPlaced, orderMessage, sessionIdOf } from '@/lib/checkout/model';
import { checkoutFlag, checkoutResultOf, type CheckoutResult } from '@/lib/checkout/page';
import { readAddresses } from '@/lib/data/account';
import { readCart } from '@/lib/data/cart';
import { readCheckout } from '@/lib/data/checkout';
import { getSettings, type SiteSettings } from '@/lib/data/settings';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { CART_PATH, CHECKOUT_PATH } from '@/lib/urls';

/** Per request with the shopper's own session (D50, D58): blocks, never streams. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Checkout',
  alternates: { canonical: CHECKOUT_PATH },
  robots: { index: false, follow: false },
};

const FORM = 'details';
const ADDRESS_FIELDS = new Set([
  'fullName',
  'phone',
  'pincode',
  'line1',
  'line2',
  'landmark',
  'city',
  'stateCode',
]);

const sectionTitle = 'font-display text-h3 text-ink';
const choiceClass = 'w-full items-start rounded-md border border-line p-4 has-checked:border-ink';

/** A session's address as the form's defaults (a guest back from the review with "Change"). */
const defaultsOf = (address: OrderAddressDto | null): AddressDefaults | null =>
  address
    ? {
        fullName: address.fullName,
        phone: address.phone,
        pincode: address.pincode,
        line1: address.line1,
        line2: address.line2,
        landmark: address.landmark,
        city: address.city,
        stateCode: address.stateCode,
      }
    : null;

const sameAddress = (saved: AddressDto, used: OrderAddressDto | null) =>
  used !== null &&
  saved.pincode === used.pincode &&
  saved.line1 === used.line1 &&
  saved.fullName === used.fullName;

function SavedAddress({ address }: { address: AddressDto }) {
  return (
    <span className="flex flex-col">
      <span className="font-medium text-ink">
        {address.label ?? address.fullName}
        {address.isDefaultShipping ? (
          <>
            {' '}
            <span className="ml-1 text-small font-normal text-ink-soft">· Default</span>
          </>
        ) : null}
      </span>
      <span className="text-small text-ink-soft">
        {[address.label ? address.fullName : null, address.line1, address.line2]
          .filter(Boolean)
          .join(', ')}
      </span>
      <span className="text-small text-ink-soft">
        {address.city}, {address.state} {address.pincode}
      </span>
      {address.serviceability?.isServiceable === false ? (
        <span className="text-small font-medium text-danger">We don’t deliver here yet</span>
      ) : null}
    </span>
  );
}

/** A signed-in customer's delivery and billing: the book, default first (decision 1). */
function CustomerAddresses({
  book,
  used,
  result,
  help,
}: {
  book: AddressDto[];
  used: OrderAddressDto | null;
  result: CheckoutResult;
  help: React.ReactNode;
}) {
  const flag = checkoutFlag(result, FORM);
  const sorted = [...book].sort(
    (a, b) => Number(b.isDefaultShipping) - Number(a.isDefaultShipping),
  );
  if (sorted.length === 0) {
    return (
      <section aria-labelledby="delivery-title" className="flex flex-col gap-5">
        <h2 id="delivery-title" className={sectionTitle}>
          Delivery address
        </h2>
        <p className="-mt-3 text-small text-ink-soft">We’ll add it to your address book.</p>
        <input type="hidden" name="addressId" value="new" />
        <input type="hidden" name="billingSame" value="on" />
        <AddressFields flag={flag} afterPincode={help} />
      </section>
    );
  }
  const wantsNew = result.field !== null && ADDRESS_FIELDS.has(result.field);
  const chosen = wantsNew
    ? 'new'
    : ((sorted.find((address) => sameAddress(address, used)) ?? sorted[0])?.id ?? 'new');
  const billing = sorted.find((address) => address.isDefaultBilling) ?? sorted[0];
  return (
    <>
      <fieldset className="cw-ship flex flex-col gap-3">
        <legend className={`${sectionTitle} mb-3`}>Delivery address</legend>
        {sorted.map((address, index) => (
          <Radio
            key={address.id}
            name="addressId"
            value={address.id}
            defaultChecked={chosen === address.id}
            className={choiceClass}
            label={<SavedAddress address={address} />}
            {...(index === 0 ? flag('addressId') : {})}
          />
        ))}
        <Radio
          name="addressId"
          value="new"
          defaultChecked={chosen === 'new'}
          className={choiceClass}
          label={<span className="font-medium text-ink">A new address</span>}
        />
        <div className="cw-ship-new flex flex-col gap-5 pt-2">
          <p className="text-small text-ink-soft">We’ll add it to your address book.</p>
          <AddressFields flag={flag} required={false} />
        </div>
        {help}
      </fieldset>
      <div className="cw-billing flex flex-col gap-3">
        <Checkbox
          name="billingSame"
          label="Bill to the delivery address"
          defaultChecked={result.field !== 'billingAddressId'}
        />
        <fieldset className="cw-billing-fields flex flex-col gap-3">
          <legend className={`${sectionTitle} mb-3`}>Billing address</legend>
          {sorted.map((address, index) => (
            <Radio
              key={address.id}
              name="billingAddressId"
              value={address.id}
              defaultChecked={address.id === billing?.id}
              className={choiceClass}
              label={<SavedAddress address={address} />}
              {...(index === 0 ? flag('billingAddressId') : {})}
            />
          ))}
        </fieldset>
      </div>
    </>
  );
}

/** A guest's contact, delivery and billing (decision 2): `addressCreateSchema` with the lookup. */
function GuestDetails({
  prefill,
  result,
  help,
}: {
  prefill: CheckoutSessionDto | null;
  result: CheckoutResult;
  help: React.ReactNode;
}) {
  const flag = checkoutFlag(result, FORM);
  const billingOpen =
    result.field?.startsWith('billing-') === true || (prefill !== null && !prefill.sameAsShipping);
  return (
    <>
      <section aria-labelledby="contact-title" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="contact-title" className={sectionTitle}>
            Contact
          </h2>
          <p className="text-small text-ink-soft">
            Have an account?{' '}
            <Link href={loginPath(CHECKOUT_PATH)} prefetch={false} className={quietLink}>
              Sign in
            </Link>
          </p>
        </div>
        <TextField
          label="Email"
          name="contactEmail"
          type="email"
          autoComplete="email"
          required
          maxLength={EMAIL_MAX_LENGTH}
          hint="With your order number, it finds your order on Track an order."
          defaultValue={prefill?.contactEmail ?? undefined}
          {...flag('contactEmail')}
        />
        <TextField
          label="Mobile number"
          name="contactPhone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          maxLength={16}
          hint="A 10-digit Indian mobile number, for the delivery team."
          defaultValue={prefill?.contactPhone ?? undefined}
          {...flag('contactPhone')}
        />
      </section>
      <section aria-labelledby="delivery-title" className="flex flex-col gap-5">
        <h2 id="delivery-title" className={sectionTitle}>
          Delivery address
        </h2>
        <AddressFields
          defaults={defaultsOf(prefill?.shippingAddress ?? null)}
          flag={flag}
          phoneOptional
          phoneHint="Leave it empty to use the mobile number above."
          afterPincode={help}
        />
      </section>
      <div className="cw-billing flex flex-col gap-3">
        <Checkbox
          name="billingSame"
          label="Bill to the delivery address"
          defaultChecked={!billingOpen}
        />
        <fieldset className="cw-billing-fields flex flex-col gap-5">
          <legend className={`${sectionTitle} mb-3`}>Billing address</legend>
          <AddressFields
            prefix="billing-"
            defaults={
              prefill && !prefill.sameAsShipping ? defaultsOf(prefill.billingAddress) : null
            }
            flag={flag}
            required={false}
            phoneOptional
            phoneHint="Leave it empty to use the mobile number above."
          />
        </fieldset>
      </div>
    </>
  );
}

function PincodeHelp({ settings, message }: { settings: SiteSettings; message: string }) {
  return (
    <div className="cw-pincode-help" data-pincode-help="">
      <AssistedPanel reason="not-serviceable" settings={settings} message={message} />
    </div>
  );
}

/**
 * Prompt 11 B1 (decisions 1 and 2, D58): `/checkout`, the shopper's details. A guest gives an
 * email and a mobile number and fills the address (sign-in offered, never required); a customer
 * picks from the address book, default first, or adds one to it. Billing is the delivery address
 * unless unticked; an optional note travels with init (F8). Submitting calls init, then 303s to
 * the review; back from the review with "Change" (`?session=`), it PATCHes that session instead,
 * which checks the pincode as init does (BC-33, D74). Without JavaScript every part is a plain
 * form; with it, a problem is said in place and nothing typed is lost.
 */
export default async function CheckoutPage({ searchParams }: PageProps<'/[device]/checkout'>) {
  const search = await searchParams;
  // The trap first (D54): a shopper whose access cookie is gone never reaches the API as a guest.
  const session = await currentSession();
  if (session.customer.refresh && !session.customer.access) {
    return <SigningInPage next={CHECKOUT_PATH} />;
  }
  const [shopper, read, settings] = await Promise.all([
    resolveCustomer(session),
    readCart(),
    getSettings(),
  ]);
  if (shopper.kind === 'refresh') return <SigningInPage next={CHECKOUT_PATH} />;
  if (shopper.kind === 'blocked') {
    return <SignInFirst href={loginPath(CHECKOUT_PATH, shopper.problem)} />;
  }
  if (shopper.kind === 'failed' || read.status === 'failed') {
    return <CheckoutUnavailable retry={CHECKOUT_PATH} />;
  }

  const cart = read.data;
  const view = toCartView(cart);
  if (!cart || view.lines.length === 0) return <BackToCart />;
  if (!cart.isCheckoutReady || cart.blockingCount > 0) return <BackToCart issues />;

  const customer = shopper.kind === 'customer';
  const back = sessionIdOf(search.session);
  const [book, earlier] = await Promise.all([
    customer ? readAddresses(shopper.session) : null,
    back ? readCheckout(shopper.session, back) : null,
  ]);
  if (book && book.status !== 'ok') return <CheckoutUnavailable retry={CHECKOUT_PATH} />;
  const prefill = earlier?.status === 'ok' && !isPlaced(earlier.data) ? earlier.data : null;

  const result = checkoutResultOf(search);
  const lines = checkoutLines(cart.breakdown, view.lines);
  const help = (
    <PincodeHelp
      settings={settings}
      message={orderMessage(lines.map((line) => ({ name: line.view?.name ?? '', qty: line.qty })))}
    />
  );

  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-h1 text-ink">Checkout</h1>
        <CheckoutSteps current="details" />
      </div>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <ActionForm
          action="/_cw/checkout/details"
          name={FORM}
          customer={customer}
          message={result.message}
          field={result.field}
          problem={result.problem}
          label="Your details"
          className="max-w-2xl gap-8"
        >
          <input type="hidden" name="key" value={randomUUID()} />
          {prefill?.status === 'ACTIVE' ? (
            <input type="hidden" name="sessionId" value={prefill.id} />
          ) : null}
          {customer && book?.status === 'ok' ? (
            <CustomerAddresses
              book={book.data}
              used={prefill?.shippingAddress ?? null}
              result={result}
              help={help}
            />
          ) : (
            <GuestDetails prefill={prefill} result={result} help={help} />
          )}
          <TextArea
            label="Order note"
            optionalLabel="(optional)"
            name="note"
            maxLength={1000}
            hint="Anything we should know about your order or its delivery."
            // BC-36: back from the review with "Change", the note is the session's own.
            defaultValue={prefill?.customerNote ?? undefined}
            {...checkoutFlag(result, FORM)('note')}
          />
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <button type="submit" className={buttonClasses({ variant: 'primary' })}>
              Continue to review
            </button>
            <Link href={CART_PATH} prefetch={false} className={quietLink}>
              Back to your cart
            </Link>
          </div>
        </ActionForm>
        <SummaryPanel lines={lines} breakdown={cart.breakdown} />
      </div>
    </Container>
  );
}
