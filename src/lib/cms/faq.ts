import type { Faq, FaqGroup } from '@/lib/data/cms';

/**
 * The FAQ page's sections (Prompt 07, lead decision 6): the admin's FAQ groups in their order,
 * each with its questions in their order; questions without a (live) group come last. Questions
 * targeted at a product or a category belong on those pages and are left out here.
 */
export interface FaqSection {
  anchor: string;
  title: string;
  description: string | null;
  faqs: Faq[];
}

const ELSEWHERE = new Set(['PRODUCT', 'CATEGORY']);

export function faqSections(groups: readonly FaqGroup[], faqs: readonly Faq[]): FaqSection[] {
  const shown = faqs
    .filter((faq) => !ELSEWHERE.has(faq.visibility))
    .sort((a, b) => a.position - b.position);
  const known = new Set(groups.map((group) => group.id));
  const sections: FaqSection[] = groups
    .map((group) => ({
      anchor: `faq-${group.slug}`,
      title: group.name,
      description: group.description,
      faqs: shown.filter((faq) => faq.faqCategoryId === group.id),
    }))
    .filter((section) => section.faqs.length > 0);
  const others = shown.filter((faq) => !faq.faqCategoryId || !known.has(faq.faqCategoryId));
  if (others.length > 0) {
    sections.push({
      anchor: 'faq-other',
      title: sections.length > 0 ? 'Other questions' : 'Questions',
      description: null,
      faqs: others,
    });
  }
  return sections;
}

/** The anchor of one question's answer (a closed `<details>` opens when the URL targets it). */
export const faqAnchor = (faq: Pick<Faq, 'id'>) => `q-${faq.id}`;
