import { notFound } from 'next/navigation';

/** Every path without a page of its own is the branded not-found page, inside the shell. */
export default function UnknownPage(): never {
  notFound();
}
