import { describe, expect, it } from 'vitest';

import { readSettings } from './settings';

describe('readSettings', () => {
  it('prefers the admin-editable keys (RULES §4)', () => {
    const settings = readSettings({
      'site.name': 'Workshop',
      'site.contact_phone': '+91 11111 11111',
      'site.phone': '+91 22222 22222',
      'site.whatsapp_number': '+91 33333-33333',
      'site.whatsapp': '914444444444',
      'site.support_email': 'help@example.test',
      'site.email': 'old@example.test',
      'site.usp_lines': ['One', '  ', 'Two', 3],
      'site.usp_line': 'Old line',
      'site.social.instagram': 'https://instagram.example.test/x',
      'site.social.facebook': 'javascript:alert(1)',
      'site.announcement_enabled': true,
      'pricing.free_shipping_threshold_paise': 5000000,
    });
    expect(settings).toMatchObject({
      keyCount: 13,
      name: 'Workshop',
      phone: '+91 11111 11111',
      whatsapp: '913333333333',
      email: 'help@example.test',
      uspLines: ['One', 'Two'],
      social: [{ network: 'instagram', url: 'https://instagram.example.test/x' }],
      announcementEnabled: true,
      newsletterEnabled: false,
      freeShippingThresholdPaise: 5000000,
    });
  });

  it('falls back to the older keys and to nothing at all', () => {
    const settings = readSettings({
      'site.phone': '+91 22222 22222',
      'site.whatsapp': 'none',
      'site.usp_line': 'Old line',
      'pricing.free_shipping_threshold_paise': 12.5,
    });
    expect(settings).toMatchObject({
      phone: '+91 22222 22222',
      whatsapp: null,
      email: null,
      name: null,
      uspLines: ['Old line'],
      freeShippingThresholdPaise: null,
    });
    expect(readSettings(null)).toMatchObject({ keyCount: 0, uspLines: [], social: [] });
  });

  it('reads the typical delivery estimate only in its own shape (BC-38)', () => {
    const typical = (value: unknown) =>
      readSettings({ 'shipping.typical_eta_days': value }).typicalEtaDays;
    expect(typical({ min: 3, max: 6 })).toEqual({ min: 3, max: 6 });
    for (const bad of [{ min: 6, max: 3 }, { min: 0, max: 3 }, '3-6', { min: 3, max: 6, x: 1 }]) {
      expect(typical(bad)).toBeNull();
    }
    expect(readSettings({}).typicalEtaDays).toBeNull();
  });

  it('reads the assisted-order form key only when it is one (BC-35)', () => {
    const assisted = (value: unknown) =>
      readSettings({ 'checkout.assisted_enquiry_form': value }).assistedEnquiryForm;
    expect(assisted('assisted-order')).toBe('assisted-order');
    for (const bad of ['Assisted Order', '', 7, null]) expect(assisted(bad)).toBeNull();
  });
});
