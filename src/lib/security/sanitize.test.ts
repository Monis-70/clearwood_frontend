import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { sanitizeCmsHtml } = await import('./sanitize');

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
