import 'server-only';

/**
 * Development and preview diagnostics only: the last API calls the server made, shown on
 * `/_cw/status`. A call is recorded only when a request really left the process (a cache miss),
 * so the log is the honest count of API traffic. Nothing personal passes through the server.
 */
export interface ApiCallRecord {
  at: string;
  method: string;
  /** The endpoint template (`/catalog/products/{slug}`), never the filled path. */
  path: string;
  status: number;
  ms: number;
  attempt: number;
}

const LIMIT = 200;
const calls: ApiCallRecord[] = [];
let total = 0;

export function recordApiCall(record: ApiCallRecord): void {
  total += 1;
  calls.push(record);
  if (calls.length > LIMIT) calls.splice(0, calls.length - LIMIT);
}

export function apiCallLog(): { total: number; recent: readonly ApiCallRecord[] } {
  return { total, recent: [...calls].reverse() };
}
