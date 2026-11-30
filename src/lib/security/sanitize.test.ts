import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { hasVisibleHtml, sanitizeCmsHtml } = await import('./sanitize');

afterEach(() => vi.unstubAllEnvs());

describe('sanitizeCmsHtml (the backend allowlist, applied again on the server)', () => {
  it('keeps formatting, lists and safe links', () => {
    const html =
      '<p>Wipe with a <strong>dry</strong> cloth.</p><ul><li>No polish</li></ul><a href="https://example.com/care" target="_blank">Care guide</a>';
    expect(sanitizeCmsHtml(html)).toBe(
      '<p>Wipe with a <strong>dry</strong> cloth.</p><ul><li>No polish</li></ul><a href="https://example.com/care" target="_blank" rel="noopener noreferrer nofollow">Care guide</a>',
    );
  });

  it('drops scripts with their content, event handlers, styles and dangerous schemes', () => {
    const html =
      '<p onclick="steal()" style="position:fixed">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><img src="data:image/svg+xml,evil" onerror="x()"><scr<script>ipt>alert(2)</script>';
    const clean = sanitizeCmsHtml(html);
    expect(clean).not.toMatch(/script|onclick|onerror|style=|javascript:|data:/i);
    expect(clean).toContain('<p>Hi</p>');
  });

  it('keeps only allowlisted iframes, and none when iframes are off', () => {
    const youtube = '<iframe src="https://www.youtube.com/embed/x"></iframe>';
    expect(sanitizeCmsHtml(youtube)).toBe(
      '<iframe src="https://www.youtube.com/embed/x" loading="lazy"></iframe>',
    );
    expect(sanitizeCmsHtml('<iframe src="https://evil.example/x"></iframe>')).toBe('');
    expect(sanitizeCmsHtml(youtube, { allowIframes: false })).toBe('');
    expect(sanitizeCmsHtml(null)).toBe('');
  });
});

describe('sanitizeCmsHtml: links and structure (Prompt 07, lead decision 4)', () => {
  it('keeps site links in the app: a path, no target, marked for prefetch and soft navigation', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://clearwood.example');
    const html =
      '<a href="/sofas?inStockOnly=true" target="_blank" rel="nofollow">Sofas</a>' +
      '<a href="https://clearwood.example/about-us#workshop">About</a>' +
      '<a href="/media/brochure.pdf">Brochure</a><a href="#delivery">Delivery</a>';
    expect(sanitizeCmsHtml(html)).toBe(
      '<a href="/sofas?inStockOnly=true" data-prefetch data-cms-link>Sofas</a>' +
        '<a href="/about-us#workshop" data-prefetch data-cms-link>About</a>' +
        '<a href="/media/brochure.pdf">Brochure</a><a href="#delivery">Delivery</a>',
    );
  });

  it('marks other hosts as external, look-alikes included, and drops protocol-relative links', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://clearwood.example');
    const clean = sanitizeCmsHtml(
      '<a href="https://clearwood.example.evil.test/x" data-cms-link data-prefetch>A</a>' +
        '<a href="//evil.test/x">B</a>',
    );
    expect(clean).toBe(
      '<a href="https://clearwood.example.evil.test/x" rel="noopener noreferrer">A</a><a>B</a>',
    );
  });

  it('lets tel: and mailto: open in place', () => {
    expect(
      sanitizeCmsHtml(
        '<a href="tel:+919800000000" target="_blank">Call</a><a href="mailto:hi@clearwood.example" rel="x">Mail</a>',
      ),
    ).toBe('<a href="tel:+919800000000">Call</a><a href="mailto:hi@clearwood.example">Mail</a>');
  });

  it("drops admin classes, demotes h1 and drops a leading heading that repeats the page's title", () => {
    expect(sanitizeCmsHtml('<h1 class="fixed inset-0">Terms</h1><p class="x">Body</p>')).toBe(
      '<h2>Terms</h2><p>Body</p>',
    );
    const policy = '<h2>Cancellation &amp; refunds</h2>\n<h3>Before we start</h3><p>Free.</p>';
    expect(sanitizeCmsHtml(policy, { pageTitle: 'Cancellation & Refunds' })).toBe(
      '<h3>Before we start</h3><p>Free.</p>',
    );
    expect(sanitizeCmsHtml(policy, { pageTitle: 'Something else' })).toBe(policy);
  });

  it('tells empty markup from content', () => {
    expect(hasVisibleHtml(sanitizeCmsHtml('<p> </p><script>x()</script>'))).toBe(false);
    expect(hasVisibleHtml('<p>Hi</p>')).toBe(true);
    expect(hasVisibleHtml('<img src="https://x.example/a.jpg">')).toBe(true);
  });
});
