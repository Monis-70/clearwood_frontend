/**
 * CMS media as `pageRenderer.service.ts` `mediaDto()` returns it at the pinned backend commit
 * (BC-1: an absolute `url` on the original and on every source). The shared contract does not
 * export this shape yet (contract gap, DECISIONS D13), so it is declared here, once, from the
 * backend source and the Prisma model's nullability. `path` is a storage key: never read it.
 */
export interface CmsMediaSourceDto {
  label: string;
  path: string;
  url: string;
  width: number;
  height: number;
  format: string;
  deviceTarget: string;
}

export interface CmsMediaDto {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  altText: string | null;
  blurhash: string | null;
  lqip: string | null;
  dominantColorHex: string | null;
  mimeType: string;
  sources: CmsMediaSourceDto[];
}
