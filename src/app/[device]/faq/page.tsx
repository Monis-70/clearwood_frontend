import type { Metadata } from 'next';
import Link from 'next/link';

import { CmsHtml } from '@/components/cms/cms-html';
import { Container } from '@/components/layout/container';
import { LoadProblem } from '@/components/layout/page-message';
import { Breadcrumbs, JsonLd } from '@/components/seo/structured-data';
import { buttonClasses, textLinkClasses } from '@/components/ui/button';
import { faqAnchor, faqSections } from '@/lib/cms/faq';
import { getFaqGroups, getFaqs } from '@/lib/data/cms';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { pageOpenGraph } from '@/lib/open-graph';
import { isIndexable } from '@/lib/seo';
import { absoluteUrl, FAQ_PATH } from '@/lib/urls';

/**
 * Prompt 07: every question the admin publishes (lead decision 6), grouped by the admin's FAQ
 * groups with jump links, each answer deep-linkable (`/faq#q-{id}` opens its `<details>`), and a
 * search that works without JavaScript (a GET form; the API's own `q`). Searches are not indexed.
 */
export const instant = false;

const queryOf = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value.trim().slice(0, 120) : '';

export async function generateMetadata({
  searchParams,
}: PageProps<'/[device]/faq'>): Promise<Metadata> {
  const [q, settings] = await Promise.all([
    searchParams.then((search) => queryOf(search.q)),
    getSettings(),
  ]);
  const title = q ? `Questions about “${q}”` : 'Frequently asked questions';
  return {
    title,
    alternates: { canonical: FAQ_PATH },
    openGraph: pageOpenGraph({
      title,
      description: settings.description,
      path: FAQ_PATH,
      siteName: settings.name,
    }),
    robots: q ? { index: false, follow: isIndexable() } : undefined,
  };
}

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export default async function FaqPage({ searchParams }: PageProps<'/[device]/faq'>) {
  const q = queryOf((await searchParams).q);
  const found = await orUnavailable(
    Promise.all([getFaqGroups(), getFaqs(q || undefined)]),
    'questions',
  );
  if (found === UNAVAILABLE) {
    return (
      <Container className="pt-6 pb-(--cw-section-y)">
        <Breadcrumbs
          trail={[
            { name: 'Home', path: '/' },
            { name: 'Questions', path: FAQ_PATH },
          ]}
        />
        <h1 className="mt-6 font-display text-h1 text-ink">Frequently asked questions</h1>
        <LoadProblem
          what="the questions"
          retry={q ? `${FAQ_PATH}?${new URLSearchParams({ q }).toString()}` : FAQ_PATH}
          className="mt-8 max-w-(--cw-prose)"
        />
      </Container>
    );
  }
  const [groups, faqs] = found;
  const sections = faqSections(groups, faqs);
  const count = sections.reduce((total, section) => total + section.faqs.length, 0);

  return (
    <Container className="pt-6 pb-(--cw-section-y)">
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Questions', path: FAQ_PATH },
        ]}
      />
      <h1 className="mt-6 font-display text-h1 text-ink">Frequently asked questions</h1>
      <form role="search" method="get" action={FAQ_PATH} className="mt-8 flex max-w-xl gap-3">
        <label htmlFor="faq-search" className="sr-only">
          Search the questions
        </label>
        <input
          id="faq-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search the questions"
          className="block h-13 w-full min-w-0 rounded-sm border border-input bg-porcelain px-3.5 text-[16px] text-ink placeholder:text-ink-soft/80"
        />
        <button
          type="submit"
          className={buttonClasses({ variant: 'secondary', className: 'shrink-0' })}
        >
          Search
        </button>
      </form>
      {q ? (
        <p role="status" className="mt-4 text-body text-ink-soft">
          {count === 1 ? '1 answer' : `${count} answers`} for “{q}”.{' '}
          <Link href={FAQ_PATH} prefetch={false} className={textLinkClasses}>
            Show all questions
          </Link>
        </p>
      ) : null}
      {!q && sections.length > 1 ? (
        <nav aria-label="Topics" className="mt-8">
          <ul className="flex flex-wrap gap-2">
            {sections.map((section) => (
              <li key={section.anchor}>
                <a
                  href={`#${section.anchor}`}
                  className={buttonClasses({ variant: 'quiet', size: 'chip' })}
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {count === 0 ? (
        <p className="mt-10 max-w-(--cw-prose) text-body-lg text-ink-soft">
          {q
            ? 'No answer matches those words. Try fewer or different ones.'
            : 'There are no questions here yet.'}
        </p>
      ) : (
        <div className="mt-10 flex flex-col gap-12">
          {sections.map((section) => (
            <section
              key={section.anchor}
              id={section.anchor}
              aria-labelledby={`${section.anchor}-title`}
              className="scroll-mt-28"
            >
              <h2 id={`${section.anchor}-title`} className="font-display text-h2 text-ink">
                {section.title}
              </h2>
              {section.description ? (
                <p className="mt-2 max-w-(--cw-prose) text-body text-ink-soft">
                  {section.description}
                </p>
              ) : null}
              <div className="mt-4 max-w-(--cw-prose) divide-y divide-line border-y border-line">
                {section.faqs.map((faq) => (
                  <details key={faq.id} className="group">
                    <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
                      {faq.question}
                      <span
                        aria-hidden="true"
                        className="text-h4 text-ink-soft transition-transform duration-(--d-2) group-open:rotate-45 motion-reduce:transition-none"
                      >
                        +
                      </span>
                    </summary>
                    <div id={faqAnchor(faq)} className="scroll-mt-28 pb-4">
                      <CmsHtml html={faq.answer} allowIframes={false} className="text-ink-soft" />
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {!q && count > 0 ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            url: absoluteUrl(FAQ_PATH),
            mainEntity: sections.flatMap((section) =>
              section.faqs.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: { '@type': 'Answer', text: plain(faq.answer) },
              })),
            ),
          }}
        />
      ) : null}
    </Container>
  );
}
