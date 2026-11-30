import { describe, expect, it } from 'vitest';

import { apiClock, deadlineText, remaining } from './countdown';

describe('countdown arithmetic', () => {
  it('splits the time left into days, hours, minutes and seconds, and stops at zero', () => {
    const end = Date.UTC(2030, 0, 2, 0, 0, 0);
    expect(remaining(end, end - (86_400 + 3_600 + 60 + 1) * 1000)).toEqual({
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
      done: false,
    });
    expect(remaining(end, end + 5_000)).toMatchObject({ days: 0, seconds: 0, done: true });
  });

  it("counts against the API's clock, whatever the device's wall clock says", () => {
    // The device believes it is 2020; the API's Date header says 2030-01-01 00:00:00.
    const clock = apiClock('Tue, 01 Jan 2030 00:00:00 GMT', 1_000, 1_200);
    expect(clock).not.toBeNull();
    // 10 s of page time after the request's midpoint is 10 s of API time.
    expect(clock!(1_100 + 10_000)).toBe(Date.UTC(2030, 0, 1, 0, 0, 10));
    expect(apiClock(null, 0, 0)).toBeNull();
    expect(apiClock('yesterday', 0, 0)).toBeNull();
  });

  it("prints the deadline in the shop's time zone", () => {
    expect(deadlineText(Date.UTC(2035, 11, 30, 0, 0))).toBe('30 Dec 2035, 5:30 am');
  });
});
