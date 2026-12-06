import type { SessionDto } from '@shared/types/auth';

type Table = ReadonlyArray<readonly [RegExp, string]>;

// Order matters: Edge, Opera and Samsung Internet also say "Chrome", and Chrome says "Safari".
const BROWSERS: Table = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\bOPR\/|\bOpera\b/, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\bFxiOS\/|\bFirefox\//, 'Firefox'],
  [/\bCriOS\/|\bChrom(?:e|ium)\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//, 'Safari'],
];
// An iPhone also says "Mac OS X", and Android also says "Linux".
const SYSTEMS: Table = [
  [/\biPhone\b/, 'iPhone'],
  [/\biPad\b/, 'iPad'],
  [/\bAndroid\b/, 'Android'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
  [/\bLinux\b/, 'Linux'],
];

const first = (agent: string, table: Table) =>
  table.find(([pattern]) => pattern.test(agent))?.[1] ?? null;

/** "Chrome on Android" from a `User-Agent`; one of the two when only one is known; else null. */
export function browserOnSystem(agent: string | null): string | null {
  if (!agent) return null;
  const browser = first(agent, BROWSERS);
  const system = first(agent, SYSTEMS);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system;
}

/**
 * BC-27 (backend `ffd202b`): a session's device in words: the label its sign-in gave it
 * (`deviceLabel`), else the browser and the system read from its `userAgent`, else "Unknown
 * device".
 */
export function deviceName(session: Pick<SessionDto, 'deviceLabel' | 'userAgent'>): string {
  return session.deviceLabel?.trim() || browserOnSystem(session.userAgent) || 'Unknown device';
}
