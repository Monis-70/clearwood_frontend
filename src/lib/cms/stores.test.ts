import { describe, expect, it } from 'vitest';

import { clockTime, mailtoHref, openingHoursLines } from './stores';

const day = (name: string, opens = '10:00', closes = '19:00', closed = false) => ({
  day: name,
  opens,
  closes,
  closed,
});

describe('store helpers', () => {
  it('writes times the way the shop says them', () => {
    expect(clockTime('10:00')).toBe('10 am');
    expect(clockTime('19:30')).toBe('7:30 pm');
    expect(clockTime('00:15')).toBe('12:15 am');
    expect(clockTime('12:00')).toBe('12 pm');
    expect(clockTime('late')).toBe('late');
  });

  it('groups consecutive days with the same hours, in week order', () => {
    const hours = [
      day('SUN', '00:00', '00:00', true),
      ...['MON', 'TUE', 'WED', 'THU', 'FRI'].map((name) => day(name)),
      day('SAT', '10:00', '20:00'),
    ];
    expect(openingHoursLines(hours)).toEqual([
      { days: 'Mon – Fri', time: '10 am – 7 pm' },
      { days: 'Sat', time: '10 am – 8 pm' },
      { days: 'Sun', time: 'Closed' },
    ]);
    // A gap in the week never joins two runs.
    expect(openingHoursLines([day('MON'), day('WED')])).toEqual([
      { days: 'Mon', time: '10 am – 7 pm' },
      { days: 'Wed', time: '10 am – 7 pm' },
    ]);
  });

  it('builds a mailto link only for a plain address', () => {
    expect(mailtoHref('hello@clearwood.example')).toBe('mailto:hello@clearwood.example');
    expect(mailtoHref('a@b.co?bcc=x@y.z')).toBeNull();
    expect(mailtoHref(null)).toBeNull();
  });
});
