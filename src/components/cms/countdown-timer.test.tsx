import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readApiClock } from '@/lib/api/clock';

import CountdownTimer from './countdown-timer';

vi.mock('@/lib/api/clock', () => ({ readApiClock: vi.fn() }));

const ENDS_AT = Date.parse('2030-01-01T00:00:00Z');
const DEADLINE = '1 Jan 2030, 5:30 am';

/** The API says it is `at`; the clock moves on with the page's monotonic time. */
function apiSays(at: number) {
  const start = performance.now();
  vi.mocked(readApiClock).mockResolvedValue((monotonic) => at + (monotonic - start));
}

function reducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduce && query.includes('reduce'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe('CountdownTimer (Prompt 07, lead decision 3)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date', 'performance'] });
    reducedMotion(false);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('prints the deadline until the API clock is known', () => {
    vi.mocked(readApiClock).mockReturnValue(new Promise(() => {}));
    render(<CountdownTimer endsAt={ENDS_AT} deadline={DEADLINE} />);
    expect(screen.getByText(`Ends ${DEADLINE}`)).toBeInTheDocument();
  });

  it('counts against the API clock even when the device clock is years ahead', async () => {
    vi.setSystemTime(Date.parse('2045-06-01T00:00:00Z'));
    apiSays(ENDS_AT - (2 * 86_400 + 3 * 3_600 + 4 * 60 + 5) * 1000);
    render(<CountdownTimer endsAt={ENDS_AT} deadline={DEADLINE} />);
    await act(async () => {});
    expect(screen.getByRole('timer')).toHaveTextContent('2d 03:04:05');
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('timer')).toHaveTextContent('2d 03:04:04');
    expect(screen.queryByText('This offer has ended')).not.toBeInTheDocument();
  });

  it('says the offer has ended once the API clock passes the deadline', async () => {
    vi.setSystemTime(Date.parse('2020-01-01T00:00:00Z'));
    apiSays(ENDS_AT - 1_500);
    render(<CountdownTimer endsAt={ENDS_AT} deadline={DEADLINE} />);
    await act(async () => {});
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:01');
    await act(async () => vi.advanceTimersByTime(2_000));
    expect(screen.getByText('This offer has ended')).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('starts paused under reduced motion, and the button resumes it', async () => {
    reducedMotion(true);
    apiSays(ENDS_AT - 60_000);
    render(<CountdownTimer endsAt={ENDS_AT} deadline={DEADLINE} />);
    await act(async () => {});
    expect(screen.getByRole('timer')).toHaveTextContent('00:01:00');
    await act(async () => vi.advanceTimersByTime(5_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:01:00');
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    await user.click(screen.getByRole('button', { name: 'Resume the countdown' }));
    expect(screen.getByRole('button', { name: 'Pause the countdown' })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:55');
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:54');
  });

  it('holds while the pointer is on it, and shows the true time again when it leaves', async () => {
    apiSays(ENDS_AT - 60_000);
    render(<CountdownTimer endsAt={ENDS_AT} deadline={DEADLINE} />);
    await act(async () => {});
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    await user.hover(screen.getByRole('timer'));
    await act(async () => vi.advanceTimersByTime(3_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:01:00');
    await user.unhover(screen.getByRole('timer'));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:57');
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:56');
  });

  it('holds while its button has keyboard focus; pressing it applies at once', async () => {
    apiSays(ENDS_AT - 60_000);
    render(<CountdownTimer endsAt={ENDS_AT} deadline={DEADLINE} />);
    await act(async () => {});
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    await user.tab();
    expect(screen.getByRole('button', { name: 'Pause the countdown' })).toHaveFocus();
    await act(async () => vi.advanceTimersByTime(3_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:01:00');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Resume the countdown' })).toHaveFocus();
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:57');
    await act(async () => vi.advanceTimersByTime(2_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:57');
    // Resumed with focus still on the button: it counts at once.
    await user.keyboard('{Enter}');
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:55');
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:54');
  });
});
