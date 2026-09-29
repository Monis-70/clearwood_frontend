/**
 * Response security headers, built in one place so next.config.ts and the tests agree.
 * The CSP decision (spike A10(d)) is recorded in docs/DECISIONS.md.
 */

/** The backend's iframe allow-list (backend/src/modules/cms/htmlSanitizer.ts). */
export const FRAME_HOSTS = [
  'https://www.youtube.com',
  'https://youtube.com',
  'https://www.youtube-nocookie.com',
  'https://player.vimeo.com',
] as const;

export interface HeaderOptions {
  production: boolean;
  mediaOrigins: readonly string[];
}

export function contentSecurityPolicy({ production, mediaOrigins }: HeaderOptions): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // Next streams the RSC payload as inline <script> tags whose content changes per page, so a
    // hash list cannot cover them; nonces would force every page to render dynamically.
    'script-src': ["'self'", "'unsafe-inline'", ...(production ? [] : ["'unsafe-eval'"])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...mediaOrigins],
    // `data:` carries only the inlined ₹ face (src/app/fonts/rupee.css, DECISIONS D17).
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...(production ? [] : ['ws:'])],
    'frame-src': [...FRAME_HOSTS],
    'media-src': ["'self'", ...mediaOrigins],
    'frame-ancestors': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'", 'blob:'],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

export function securityHeaders(options: HeaderOptions): { key: string; value: string }[] {
  const headers = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    {
      key: 'Permissions-Policy',
      value:
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), hid=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()',
    },
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(options) },
  ];
  if (options.production) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains',
    });
  }
  return headers;
}
