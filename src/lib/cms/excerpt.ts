/**
 * Whether an excerpt was cut from the body it introduces (the API derives help-article excerpts
 * from their text): shown above that body it would only repeat its opening, often mid-sentence.
 * Compared as words, ignoring markup, entities, punctuation and a trailing ellipsis.
 */
export function repeatsBody(excerpt: string, bodyHtml: string): boolean {
  const words = (value: string) =>
    value
      .replace(/<[^>]*>/g, ' ')
      .replace(/&[a-z0-9#]+;/gi, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .toLowerCase();
  const lead = words(excerpt.replace(/(?:\.\.\.|…)\s*$/, ''));
  return lead.length > 0 && words(bodyHtml).startsWith(lead);
}
