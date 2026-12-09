import { ChevronDown, Hammer, ShieldCheck, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';

import type { ProductDetailDto } from '@shared/types/storefront';

import { LazyRail } from '@/components/layout/lazy-rail';
import { Section } from '@/components/layout/section';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { CARD_ROWS, ProductCard } from '@/components/product/product-card';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import type { ProductFaq } from '@/lib/data/product';
import {
  formatDimensions,
  formatLength,
  formatNumber,
  formatWeight,
  paragraphs,
  plural,
} from '@/lib/format';
import type { ResolvedImage } from '@/lib/media/resolve';

/** Plain text (F2): one `<p>` per paragraph, single line breaks kept, never HTML. */
export function PlainText({ text, className }: { text: string | null; className?: string }) {
  const blocks = paragraphs(text);
  if (blocks.length === 0) return null;
  return (
    <div className={className ?? 'flex max-w-[68ch] flex-col gap-4 text-body text-ink-soft'}>
      {blocks.map((block, index) => (
        <p key={index} className="whitespace-pre-line">
          {block}
        </p>
      ))}
    </div>
  );
}

/** The buy box's static top: badges (≤ 2), the h1, the subtitle and short description, ratings. */
export function ProductHeader({ detail }: { detail: ProductDetailDto }) {
  const rating = detail.ratingCount > 0 ? detail.ratingAvgBp / 10_000 : null;
  return (
    <div className="flex flex-col gap-2">
      {detail.badges.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Highlights">
          {detail.badges.slice(0, 2).map((badge) => (
            <li key={badge.code}>
              <Badge label={badge.label} color={badge.color} />
            </li>
          ))}
        </ul>
      ) : null}
      <h1 className="font-display text-h2 text-ink lg:text-h1">{detail.name}</h1>
      {detail.subtitle ? <p className="text-body text-ink-soft">{detail.subtitle}</p> : null}
      {rating !== null ? (
        <p className="text-small text-ink-soft">
          <span className="font-medium text-ink tabular">{rating.toFixed(1)}</span> out of 5 ·{' '}
          {plural(detail.ratingCount, { one: 'rating', other: 'ratings' })}
        </p>
      ) : null}
      {detail.shortDescription ? (
        <p className="max-w-[60ch] text-body text-ink-soft">{detail.shortDescription}</p>
      ) : null}
    </div>
  );
}

/** "2-year warranty", "18-month warranty". */
const warranty = (months: number) =>
  months % 12 === 0
    ? `${formatNumber(months / 12)}-year warranty`
    : `${formatNumber(months)}-month warranty`;

/**
 * §5.9.10, 14C B4 (outcome 3): ClearWood's promise where the shopper decides, beside the buy
 * button — each fact only from its own field (the workshop from `manufacturedInHouse`, the
 * warranty from `warrantyMonths`, assembly from `assemblyRequired`; the lead time is the
 * availability line's, per variant), and no returns promise. Drawn on the server: no JavaScript.
 */
export function AssuranceRow({ detail }: { detail: ProductDetailDto }) {
  const facts = [
    detail.manufacturedInHouse ? { icon: Hammer, text: 'Made in our own workshop' } : null,
    detail.warrantyMonths ? { icon: ShieldCheck, text: warranty(detail.warrantyMonths) } : null,
    detail.assemblyRequired ? { icon: Wrench, text: 'Assembly required' } : null,
  ].filter((fact) => fact !== null);
  if (facts.length === 0) return null;
  return (
    <ul
      data-assurance=""
      className="flex flex-col divide-y divide-walnut/15 rounded-md bg-cream px-4"
    >
      {facts.map((fact) => (
        <li key={fact.text} className="flex min-h-12 items-center gap-3 py-2">
          <Icon icon={fact.icon} size={20} className="shrink-0 text-walnut" />
          <span className="text-body font-medium text-ink">{fact.text}</span>
        </li>
      ))}
    </ul>
  );
}

function Accordion({
  title,
  open = false,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group/acc border-b border-line">
      <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <h2 className="text-h4 font-semibold text-ink">{title}</h2>
        <Icon
          icon={ChevronDown}
          size={20}
          className="shrink-0 text-ink-soft transition-transform duration-(--d-2) group-open/acc:rotate-180"
        />
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

function Dimensions({ detail, sheets }: { detail: ProductDetailDto; sheets: ResolvedImage[] }) {
  const { dimensions } = detail;
  const rows: Array<[string, string]> = [];
  const cm = formatDimensions(dimensions, 'cm');
  const inches = formatDimensions(dimensions, 'in');
  if (cm && inches) rows.push(['Overall', `${cm} (${inches})`]);
  if (dimensions.seatHeightMm) {
    rows.push([
      'Seat height',
      `${formatLength(dimensions.seatHeightMm, 'cm')} (${formatLength(dimensions.seatHeightMm, 'in')})`,
    ]);
  }
  if (dimensions.weightGrams) rows.push(['Weight', formatWeight(dimensions.weightGrams)]);
  if (rows.length === 0 && sheets.length === 0) return null;
  return (
    <Accordion title="Dimensions" open>
      {/* 14C B4 (outcome 5): the drawing beside the measurements, readable, never the page's largest. */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
        {rows.length > 0 ? (
          <table className="w-full max-w-[40rem] text-body">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-b border-line last:border-0">
                  <th scope="row" className="w-40 py-2 pr-4 text-left font-normal text-ink-soft">
                    {label}
                  </th>
                  <td className="py-2 text-ink tabular">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {sheets.length > 0 ? (
          <div
            data-dimension-sheets=""
            className="flex w-full max-w-[24rem] shrink-0 flex-col gap-3"
          >
            {sheets.map((sheet, index) => (
              <a
                key={index}
                href={sheet.src}
                target="_blank"
                rel="noopener noreferrer"
                className="block overflow-hidden rounded-md bg-oat"
              >
                <ResponsiveImage image={sheet} slot="pdpSheet" fit="contain" />
                <span className="sr-only">Open the dimension drawing full size</span>
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </Accordion>
  );
}

/** Below the panel (§5.9): native `<details>` accordions; Description and Dimensions open. */
export function ProductInformation({
  detail,
  faqs,
  sheets,
}: {
  detail: ProductDetailDto;
  faqs: ProductFaq[];
  sheets: ResolvedImage[];
}) {
  const specs = detail.specs.filter((group) => group.items.length > 0);
  const care = paragraphs(detail.careInstructions).length > 0;
  const made = paragraphs(detail.manufacturingNote).length > 0;
  return (
    <div className="border-t border-line">
      {paragraphs(detail.description).length > 0 ? (
        <Accordion title="Description" open>
          <PlainText text={detail.description} />
        </Accordion>
      ) : null}
      {specs.length > 0 ? (
        <Accordion title="Specifications">
          <div className="grid gap-6 md:grid-cols-2">
            {specs.map((group) => (
              <table key={group.groupId ?? group.groupName} className="w-full text-body">
                <caption className="pb-2 text-left text-small font-semibold text-ink">
                  {group.groupName}
                </caption>
                <tbody>
                  {group.items.map((item) => (
                    <tr key={item.attributeId} className="border-b border-line last:border-0">
                      <th
                        scope="row"
                        className="w-1/2 py-2 pr-4 text-left font-normal text-ink-soft"
                      >
                        {item.label}
                      </th>
                      <td className="py-2 text-ink">
                        {item.value}
                        {item.unit ? ` ${item.unit}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </Accordion>
      ) : null}
      <Dimensions detail={detail} sheets={sheets} />
      {care ? (
        <Accordion title="Materials & care">
          <PlainText text={detail.careInstructions} />
        </Accordion>
      ) : null}
      {made ? (
        // 14C (L14): the workshop is claimed only from its own field, not from the note's presence.
        <Accordion title={detail.manufacturedInHouse ? 'Made in our workshop' : 'How it’s made'}>
          <PlainText text={detail.manufacturingNote} />
        </Accordion>
      ) : null}
      {faqs.length > 0 ? (
        <Accordion title="Questions">
          <div className="flex max-w-[68ch] flex-col divide-y divide-line">
            {faqs.map((faq) => (
              <details key={faq.id} className="group/faq py-3">
                <summary className="cursor-pointer list-none text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {faq.question}
                </summary>
                <div
                  className="mt-2 text-body text-ink-soft [&_a]:text-action [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5"
                  // Sanitised on the server with the backend's allowlist (RULES §8).
                  dangerouslySetInnerHTML={{ __html: faq.answerHtml }}
                />
              </details>
            ))}
          </div>
        </Accordion>
      ) : null}
    </div>
  );
}

const GROUP_TITLES: Partial<Record<string, string>> = {
  COMPLEMENTARY: 'Complete the look',
  BUNDLE_ITEM: 'Complete the look',
  FREQUENTLY_BOUGHT: 'Often bought together',
  SIMILAR: 'Similar pieces',
  ALTERNATIVE: 'Similar pieces',
  VARIANT_OF_STYLE: 'In the same style',
};

/**
 * Relation rails below the fold: curated groups, else "You may also like" (§5.9). Server-rendered
 * cards in a lazy rail: the arrows' code loads only when a rail nears the viewport.
 */
export function ProductRails({
  detail,
  showSavings,
  monogram,
}: {
  detail: ProductDetailDto;
  showSavings: boolean;
  monogram: string | null;
}) {
  const groups = detail.relationGroups.filter((group) => group.items.length > 0);
  const rails =
    groups.length > 0
      ? groups.map((group) => ({
          key: group.type,
          title: GROUP_TITLES[group.type] ?? 'You may also like',
          cards: group.items,
        }))
      : detail.related.length > 0
        ? [{ key: 'related', title: 'You may also like', cards: detail.related }]
        : [];
  return rails.map((rail) => (
    <Section key={rail.key} title={rail.title} width="wide">
      <LazyRail label={rail.title} variant="cards">
        {rail.cards.map((card) => (
          <li key={card.slug} className={`snap-start ${CARD_ROWS}`}>
            <ProductCard card={card} showSavings={showSavings} monogram={monogram} />
          </li>
        ))}
      </LazyRail>
    </Section>
  ));
}
