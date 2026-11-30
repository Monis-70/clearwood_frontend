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

const WARNED = Symbol.for('clearwood.serverWarnOnce');

/**
 * The messages already written, kept on `globalThis`: a production server loads this module once
 * per route bundle, and a module-level set would let each copy write the same warning again.
 */
function warnedMessages(): Set<string> {
  const store = globalThis as typeof globalThis & { [WARNED]?: Set<string> };
  store[WARNED] ??= new Set<string>();
  return store[WARNED];
}

/**
 * A server-side warning written once per process in every environment (an unknown CMS block type
 * is worth knowing about in production too). Never in the browser.
 */
export function serverWarnOnce(message: string): void {
  if (typeof window !== 'undefined') return;
  const warned = warnedMessages();
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[clearwood] ${message}`);
}
