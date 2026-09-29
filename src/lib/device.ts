/**
 * The device class a page is rendered for. It comes from the user agent in `src/proxy.ts` (never
 * from a cookie) and selects the CMS blocks and banners the API returns for that device.
 */
export const DEVICES = ['desktop', 'mobile'] as const;
export type Device = (typeof DEVICES)[number];

/** The backend's own classifier (backend/src/modules/cms/cms.controller.ts:48-49), verbatim. */
const MOBILE_USER_AGENT = /mobile|android|iphone|ipad/i;

export function deviceFromUserAgent(userAgent: string | null): Device {
  return userAgent && MOBILE_USER_AGENT.test(userAgent) ? 'mobile' : 'desktop';
}

export function isDevice(value: string): value is Device {
  return (DEVICES as readonly string[]).includes(value);
}

/** The API's spelling of a device class (`?device=` on CMS and banner reads). */
export const apiDevice = (device: Device) => (device === 'mobile' ? 'MOBILE' : 'DESKTOP');
