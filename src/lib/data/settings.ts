import 'server-only';

import { z } from 'zod';

import { leadFormKeySchema } from '@shared/schemas/catalogAdmin';
import {
  ASSISTED_ENQUIRY_FORM_SETTING,
  TYPICAL_ETA_DAYS_SETTING,
  typicalEtaDaysSchema,
  type TypicalEtaDays,
} from '@shared/schemas/cms';

import { systemRoutes } from '@/lib/api/endpoints';
import { isApiError } from '@/lib/api/errors';
import { serverGet } from '@/lib/api/server';
import { safeHref } from '@/lib/urls';

/**
 * `GET /settings/public`: a flat key → value map (41 keys locally). The shared contract has no
 * type for it, so this is its boundary: every key is read defensively and the admin-editable key
 * wins over the older one (RULES §4). Nothing here has a hardcoded fallback value.
 */
export interface SiteSettings {
  keyCount: number;
  name: string | null;
  titleTemplate: string | null;
  description: string | null;
  phone: string | null;
  /** Digits only, for wa.me links. */
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  businessHours: string | null;
  gstin: string | null;
  uspLines: string[];
  social: Array<{ network: SocialNetwork; url: string }>;
  announcementEnabled: boolean;
  newsletterEnabled: boolean;
  /** `pricing.show_savings_badge`: whether a card may show "16% off". */
  showSavingsBadge: boolean;
  freeShippingThresholdPaise: number | null;
  /** `catalog.default_page_size`: products per listing page (the admin's setting, 1–100). */
  catalogPageSize: number | null;
  /** BC-38 `shipping.typical_eta_days`: the shop-wide estimate shown until a pincode is known. */
  typicalEtaDays: TypicalEtaDays | null;
  /** BC-35 `checkout.assisted_enquiry_form`: the form key the assisted-order panel offers. */
  assistedEnquiryForm: string | null;
}

export const SOCIAL_NETWORKS = [
  'instagram',
  'facebook',
  'youtube',
  'pinterest',
  'linkedin',
] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

const raw = z.record(z.string(), z.unknown());

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const first = (...values: unknown[]): string | null => {
  for (const value of values) {
    const found = text(value);
    if (found) return found;
  }
  return null;
};

const paise = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

const pageSize = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 100 ? value : null;

export function readSettings(input: unknown): SiteSettings {
  const parsed = raw.safeParse(input);
  const map = parsed.success ? parsed.data : {};
  const lines = Array.isArray(map['site.usp_lines'])
    ? map['site.usp_lines']
    : [map['site.usp_line']];
  const whatsapp = first(map['site.whatsapp_number'], map['site.whatsapp'])?.replace(/\D/g, '');
  return {
    keyCount: Object.keys(map).length,
    name: text(map['site.name']),
    titleTemplate: text(map['seo.default_title_template']),
    description: text(map['seo.default_description']),
    phone: first(map['site.contact_phone'], map['site.phone']),
    whatsapp: whatsapp ? whatsapp : null,
    email: first(map['site.support_email'], map['site.email']),
    address: text(map['site.address']),
    businessHours: text(map['site.business_hours']),
    gstin: text(map['site.gstin_display']),
    uspLines: lines.map(text).filter((line): line is string => line !== null),
    social: SOCIAL_NETWORKS.flatMap((network) => {
      const url = safeHref(text(map[`site.social.${network}`]));
      return url ? [{ network, url }] : [];
    }),
    announcementEnabled: map['site.announcement_enabled'] === true,
    newsletterEnabled: map['site.newsletter_enabled'] === true,
    showSavingsBadge: map['pricing.show_savings_badge'] === true,
    freeShippingThresholdPaise: paise(map['pricing.free_shipping_threshold_paise']),
    catalogPageSize: pageSize(map['catalog.default_page_size']),
    typicalEtaDays: typicalEtaDaysSchema.safeParse(map[TYPICAL_ETA_DAYS_SETTING]).data ?? null,
    assistedEnquiryForm:
      leadFormKeySchema.safeParse(map[ASSISTED_ENQUIRY_FORM_SETTING]).data ?? null,
  };
}

/**
 * Cached for 300 s and tagged `settings` (RULES §8); deduplicated within a render. When the API
 * can't answer, no settings (every key unset, so whatever one switches on stays off): the shell's
 * rule since Prompt 03, now every page's, so a page never fails for want of them (14A Q6, D88).
 */
export async function getSettings(): Promise<SiteSettings> {
  try {
    const { data } = await serverGet<unknown>(systemRoutes.settings);
    return readSettings(data);
  } catch (error) {
    if (!isApiError(error)) throw error;
    return readSettings(null);
  }
}
