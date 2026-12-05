import 'server-only';

/**
 * Prompt 11 decision 9 (D60): one place in flight per checkout session in this process. A second
 * place for the same session (a no-JavaScript double submit, a second tab, a retry) waits for the
 * first to finish, then asks the API itself: by then the session has its order, and the API
 * answers with that order instead of making another (F8). The API's own guard is racy (A-003).
 */
const chains = new Map<string, Promise<unknown>>();

export async function oneAtATime<T>(id: string, work: () => Promise<T>): Promise<T> {
  const before = chains.get(id) ?? Promise.resolve();
  const run = before.then(work, work);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  chains.set(id, tail);
  try {
    return await run;
  } finally {
    if (chains.get(id) === tail) chains.delete(id);
  }
}

/** Sessions with a place waiting or running (tests). */
export const pendingPlaces = () => chains.size;
