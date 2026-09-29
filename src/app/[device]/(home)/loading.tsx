import { Container } from '@/components/layout/container';
import { Skeleton } from '@/components/ui/display';

/**
 * B11: shown only during a client navigation before the page arrives. It mirrors the home's
 * frames (hero band, 4:5 tiles, 1:1 cards) so the swap does not shift the layout.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="bg-bg-alt py-(--cw-section-hero-y)">
        <Container>
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-4 h-24 max-w-3xl" />
          <Skeleton className="mt-8 h-13 w-56 rounded-pill" />
        </Container>
      </div>
      <Container width="wide" className="py-(--cw-section-y)">
        <Skeleton className="mb-(--cw-heading-gap) h-8 w-64" />
        <div className="grid grid-cols-2 gap-(--cw-grid-gap) md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="aspect-[4/5]" />
          ))}
        </div>
      </Container>
    </div>
  );
}
