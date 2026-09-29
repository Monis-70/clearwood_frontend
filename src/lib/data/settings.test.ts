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
      'site.free_shipping_threshold': 999900,
    });
    expect(settings).toMatchObject({
      keyCount: 14,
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
});
