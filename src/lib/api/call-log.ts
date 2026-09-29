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

/**
 * A wall-clock stamp from the timing API: telemetry may run during a prerender, where Cache
 * Components forbids reading the current time through `Date`.
 */
export function stamp(): string {
  return new Date(performance.timeOrigin + performance.now()).toISOString();
}

/** One server render (one request) and the distinct API reads it asked for. */
export interface RenderRecord {
  id: number;
  at: string;
  reads: string[];
}

const RENDER_LIMIT = 50;
const renders: RenderRecord[] = [];
let renderCount = 0;

export function recordRender(): RenderRecord {
  renderCount += 1;
  const record: RenderRecord = { id: renderCount, at: stamp(), reads: [] };
  renders.push(record);
  if (renders.length > RENDER_LIMIT) renders.splice(0, renders.length - RENDER_LIMIT);
  return record;
}

export function recordApiCall(record: ApiCallRecord): void {
  total += 1;
  calls.push(record);
  if (calls.length > LIMIT) calls.splice(0, calls.length - LIMIT);
}

/**
 * `renders`: what each request asked for (after per-request dedupe). `recent`: what actually
 * reached the API (cache misses). A prerendered page served from the cache appears in neither.
 */
export function apiCallLog(): {
  total: number;
  recent: readonly ApiCallRecord[];
  renders: readonly RenderRecord[];
} {
  return { total, recent: [...calls].reverse(), renders: [...renders].reverse() };
}
