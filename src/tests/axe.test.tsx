import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from './axe';

describe('axeViolations', () => {
  it('reports real violations and passes clean markup', async () => {
    const bad = render(
      <main>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- the violation under test */}
        <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      </main>,
    );
    expect((await axeViolations(bad.container)).join('\n')).toContain('image-alt');
    bad.unmount();

    const good = render(
      <main>
        <h1>Title</h1>
        <button type="button">Action</button>
      </main>,
    );
    expect(await axeViolations(good.container)).toEqual([]);
  });
});
