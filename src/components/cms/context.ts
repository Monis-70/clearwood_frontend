import type { Band } from '@/components/layout/section';

/** What every block renderer may use besides its own data (Prompt 07). */
export interface BlockContext {
  /** The section's id: the admin's anchor, else one derived from the block. */
  sectionId: string;
  /**
   * Section bands alternate (§6.1): at most one cream band in any three sections; 'dark' is the
   * page's one espresso band (14C), on the block whose CSS class the admin set to `band-dark`.
   */
  band: Band;
  /** True for the first hero only: its first slide is the page's one priority image. */
  priority: boolean;
  showSavings: boolean;
  monogram: string | null;
  /** id → slug, for a carousel's "View all" (collections and categories). */
  collectionSlugs: ReadonlyMap<string, string>;
  categorySlugs: ReadonlyMap<string, string>;
  /** On a CMS page: its title, so rich text does not repeat it as its first heading. */
  pageTitle?: string;
}
