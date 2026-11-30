/**
 * What renders a resolved image: its types and the two helpers <picture> markup needs. Kept
 * apart from the resolver so a client island (the PDP gallery) does not ship the resolver.
 */
export interface ImageCandidate {
  url: string;
  width: number;
  height: number;
}

export interface ImageSourceSet {
  format: string;
  /** The MIME type for `<source type>`. */
  type: string;
  /** Ascending by width, one per width. */
  candidates: ImageCandidate[];
}

export interface ResolvedImage {
  alt: string;
  /** Intrinsic size of `src`, for the `<img>` attributes that reserve the frame. */
  width: number;
  height: number;
  /** Always set: the image's dominant colour, else the oat token. */
  placeholderColor: string;
  /** Only when the caller asked for it (the LCP or hero image). */
  lqip: string | null;
  /** The focal point in percent, for `object-position`. */
  focal: { x: number; y: number } | null;
  /** AVIF, then WebP, then the source format; the last set belongs to the `<img>` itself. */
  sources: ImageSourceSet[];
  /** The largest source-format candidate no wider than 1024 px. */
  src: string;
}

/** `srcset` text for one set: each candidate's URL untouched, followed by its width. */
export function srcSetOf(set: ImageSourceSet): string {
  return set.candidates.map((candidate) => `${candidate.url} ${candidate.width}w`).join(', ');
}

/** `object-position` for a resolved focal point; centred when there is none. */
export function objectPositionOf(image: Pick<ResolvedImage, 'focal'>): string {
  return image.focal ? `${image.focal.x}% ${image.focal.y}%` : '50% 50%';
}
