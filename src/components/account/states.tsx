import Link from 'next/link';

import { buttonClasses } from '@/components/ui/button';
import { Container } from '@/components/layout/container';

import { SigningIn } from './signing-in';

/** "Signing you in…" (the trap, D54) inside the page frame. */
export function SigningInPage({ next }: { next: string }) {
  return (
    <Container width="wide">
      <SigningIn next={next} />
    </Container>
  );
}

/** The API could not answer: said calmly, with a way to try again (never a dead end). */
export function AccountUnavailable({
  retry,
  heading = 'Your account',
}: {
  retry: string;
  heading?: string;
}) {
  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <h1 className="font-display text-h1 text-ink">{heading}</h1>
      <p role="alert" className="mt-4 max-w-(--cw-prose) text-body-lg text-ink-soft">
        We couldn’t load your account just now. Nothing is lost; please try again in a moment.
      </p>
      <Link
        href={retry}
        prefetch={false}
        className={buttonClasses({ variant: 'secondary', className: 'mt-6' })}
      >
        Try again
      </Link>
    </Container>
  );
}
