import { describe, expect, it } from 'vitest';

import type { Faq, FaqGroup } from '@/lib/data/cms';

import { faqSections } from './faq';

const group = (id: string, position: number): FaqGroup => ({
  id,
  slug: `group-${id}`,
  name: `Group ${id}`,
  description: null,
  position,
  isActive: true,
});

const faq = (id: string, groupId: string | null, position: number, visibility = 'GLOBAL'): Faq => ({
  id,
  faqCategoryId: groupId,
  question: `Question ${id}?`,
  answer: `Answer ${id}.`,
  visibility,
  position,
});

describe('faqSections', () => {
  it("follows the admin's groups and orders, puts ungrouped questions last and skips empty groups", () => {
    const sections = faqSections(
      [group('a', 0), group('b', 1), group('empty', 2)],
      [
        faq('2', 'b', 1),
        faq('1', 'b', 0),
        faq('3', 'a', 0),
        faq('4', null, 0),
        faq('5', 'gone', 1),
      ],
    );
    expect(
      sections.map((section) => [section.anchor, section.faqs.map((item) => item.id)]),
    ).toEqual([
      ['faq-group-a', ['3']],
      ['faq-group-b', ['1', '2']],
      ['faq-other', ['4', '5']],
    ]);
    expect(sections[2]?.title).toBe('Other questions');
  });

  it('leaves out questions targeted at a product or a category', () => {
    const sections = faqSections(
      [group('a', 0)],
      [faq('1', 'a', 0), faq('2', 'a', 1, 'PRODUCT'), faq('3', 'a', 2, 'CATEGORY')],
    );
    expect(sections[0]?.faqs.map((item) => item.id)).toEqual(['1']);
  });
});
