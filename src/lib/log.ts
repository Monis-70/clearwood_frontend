const seen = new Set<string>();

/**
 * The single development logger. Each distinct message is written once, so a warning about a
 * missing image in a 24-card grid appears one time; production stays silent.
 */
export function devWarn(message: string): void {
  if (process.env.NODE_ENV === 'production' || seen.has(message)) return;
  seen.add(message);
  console.warn(`[clearwood] ${message}`);
}
