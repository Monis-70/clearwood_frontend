import { randomUUID } from 'node:crypto';

import { fillPath, type EndpointDef } from '../../src/lib/api/endpoint';

import type { Answer } from './shape';

/**
 * Prompt 12A A3: one side of a fidelity run. A shopper's own cookie jar, the CSRF header the API
 * asks for once a customer cookie exists, an Idempotency-Key on every route that takes one, and a
 * record of every answer under the step's name. Paths come only from the endpoint registry.
 * Loopback only: this script writes (customers, carts, orders) and must never reach a real site.
 */
const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;

export interface CallOptions {
  params?: Readonly<Record<string, string | number>>;
  query?: Readonly<Record<string, string | number | boolean>>;
  body?: unknown;
  /** Send this key (a replay); otherwise a fresh one on every route that takes a key. */
  idempotencyKey?: string;
}

export class SideClient {
  private readonly jar = new Map<string, string>();

  constructor(
    readonly origin: string,
    readonly answers = new Map<string, Answer>(),
  ) {
    if (!LOOPBACK.test(origin)) throw new Error(`Refusing ${origin}: this machine only.`);
  }

  /** A shopper with no cookies, recording into the same answers (a guest beside a customer). */
  stranger(): SideClient {
    return new SideClient(this.origin, this.answers);
  }

  async call(step: string, def: EndpointDef, options: CallOptions = {}): Promise<Answer> {
    if (this.answers.has(step)) throw new Error(`Step "${step}" recorded twice`);
    const prefix = def.base === 'root' ? '' : '/api/v1';
    const url = new URL(`${this.origin}${prefix}${fillPath(def.path, options.params)}`);
    for (const [name, value] of Object.entries(options.query ?? {})) {
      url.searchParams.set(name, String(value));
    }
    const headers: Record<string, string> = { accept: 'application/json' };
    if (options.body !== undefined) headers['content-type'] = 'application/json';
    if (this.jar.size > 0) {
      headers.cookie = [...this.jar].map(([name, value]) => `${name}=${value}`).join('; ');
    }
    const csrf = this.jar.get('cw_cus_csrf');
    if (def.csrf && csrf) headers['x-csrf-token'] = csrf;
    if (def.idempotent || options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey ?? randomUUID();
    }
    const response = await fetch(url, {
      method: def.method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      redirect: 'manual',
    });
    this.keep(response.headers.getSetCookie());
    const text = await response.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { notJson: response.headers.get('content-type') ?? 'unknown' };
    }
    const answer = { status: response.status, body };
    this.answers.set(step, answer);
    return answer;
  }

  private keep(lines: string[]) {
    for (const line of lines) {
      const [pair = '', ...attributes] = line.split(';');
      const at = pair.indexOf('=');
      if (at <= 0) continue;
      const name = pair.slice(0, at).trim();
      const value = pair.slice(at + 1).trim();
      const expired = attributes.some((attribute) => {
        const [key = '', setting = ''] = attribute.trim().split('=');
        if (key.toLowerCase() === 'max-age') return Number(setting) <= 0;
        if (key.toLowerCase() === 'expires') return Date.parse(setting) <= Date.now();
        return false;
      });
      if (expired || value === '') this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }
}

/** `data` of an envelope answer, or null. */
export function dataOf<T>(answer: Answer): T | null {
  const body = answer.body as { success?: unknown; data?: unknown } | null;
  return body && body.success === true ? (body.data as T) : null;
}
