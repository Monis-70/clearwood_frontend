import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const { CmsLinks } = await import('./cms-links');

afterEach(() => {
  push.mockReset();
  document.body.innerHTML = '';
});

function page() {
  const html = document.createElement('div');
  html.setAttribute('data-cms-html', '');
  html.innerHTML =
    '<a id="site" href="/sofas" data-cms-link>Sofas</a>' +
    '<a id="file" href="/sofas" data-cms-link download>File</a>' +
    '<a id="outside" href="/chairs">Chairs</a>';
  document.body.append(html);
  render(<CmsLinks />);
  return (id: string, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
    document.getElementById(id)?.dispatchEvent(event);
    return event;
  };
}

describe('CmsLinks', () => {
  it('turns a plain click on a marked site link into a client navigation', () => {
    const click = page();
    expect(click('site').defaultPrevented).toBe(true);
    expect(push).toHaveBeenCalledWith('/sofas');
  });

  it('leaves modified clicks, downloads and unmarked links to the browser', () => {
    const click = page();
    expect(click('site', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(click('file').defaultPrevented).toBe(false);
    expect(click('outside').defaultPrevented).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });
});
