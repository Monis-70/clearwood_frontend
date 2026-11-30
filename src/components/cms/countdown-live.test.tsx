import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { CountdownLive } from './countdown-live';

describe('CountdownLive (Prompt 07, lead decision 3)', () => {
  it('prints the deadline while the live timer is still loading', () => {
    // renderToString does not wait for the lazy timer: this is what a server sends before the
    // timer's chunk has loaded, and what a page without JavaScript keeps.
    const html = renderToString(
      <CountdownLive endsAt={Date.parse('2030-01-01T00:00:00Z')} deadline="1 Jan 2030, 5:30 am" />,
    );
    expect(html.replace(/<!-- -->/g, '')).toContain('Ends 1 Jan 2030, 5:30 am');
  });
});
