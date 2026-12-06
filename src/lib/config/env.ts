import { z } from 'zod';

export { API_PREFIX } from '../api/prefix';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function isLoopbackOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return LOOPBACK_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

const origin = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//.test(value), 'must be an http(s) origin')
  .refine((value) => new URL(value).pathname === '/' && !value.endsWith('/'), {
    message: 'must be an origin without a path or trailing slash',
  });

const flag = z
  .enum(['0', '1', 'true', 'false', ''])
  .optional()
  .transform((value) => value === '1' || value === 'true');

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    CLEARWOOD_API_ORIGIN: origin,
    CLEARWOOD_MEDIA_ORIGINS: z
      .string()
      .trim()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .pipe(z.array(origin)),
    NEXT_PUBLIC_SITE_URL: origin,
    CLEARWOOD_REVALIDATE_SECRET: z.string().min(32).optional(),
    // BC-5: the API's INTERNAL_SSR_TOKEN (it refuses one shorter than 32), server side only.
    CLEARWOOD_INTERNAL_TOKEN: z.string().min(32).optional(),
    CLEARWOOD_PREVIEW_TOOLS: flag,
    CLEARWOOD_ALLOW_REMOTE_API: flag,
    // BC-28: read the development API's outbox (tests only; see `outboxCounts`).
    CLEARWOOD_DEV_OUTBOX: flag,
  })
  .superRefine((env, ctx) => {
    if (
      env.NODE_ENV !== 'production' &&
      !env.CLEARWOOD_ALLOW_REMOTE_API &&
      !isLoopbackOrigin(env.CLEARWOOD_API_ORIGIN)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CLEARWOOD_API_ORIGIN'],
        message:
          'development and tests only talk to a local API (127.0.0.1 or localhost); set CLEARWOOD_ALLOW_REMOTE_API=1 to override deliberately',
      });
    }
  });

export type ServerEnv = z.output<typeof serverEnvSchema>;

export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

type EnvSource = Readonly<Record<string, string | undefined>>;

/** Blank values count as unset, so `KEY=` in an env file never slips through as a value. */
function withoutBlanks(source: EnvSource): Record<string, string> {
  return Object.fromEntries(
    Object.entries(source).filter((entry): entry is [string, string] => Boolean(entry[1]?.trim())),
  );
}

export function parseServerEnv(source: EnvSource): ServerEnv {
  const result = serverEnvSchema.safeParse(withoutBlanks(source));
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new ConfigError(
      `Storefront configuration is invalid (see .env.example):\n${lines.join('\n')}`,
    );
  }
  return result.data;
}

/**
 * `/_cw/*` diagnostics: always in development, in a production build only with
 * CLEARWOOD_PREVIEW_TOOLS=1. Read at request time by the proxy, so a build never bakes it in.
 */
export function previewToolsEnabled(source: EnvSource): boolean {
  const flagValue = source.CLEARWOOD_PREVIEW_TOOLS?.trim();
  return source.NODE_ENV !== 'production' || flagValue === '1' || flagValue === 'true';
}

/**
 * BC-28 (backend `41903e2`): a development API keeps what its `log` mail and OTP drivers would
 * have sent in an outbox (`GET /api/v1/dev/outbox`), for tests to read. With
 * CLEARWOOD_DEV_OUTBOX=1 (only e2e:real's outbox server sets it), a local API, and a `/version`
 * that says it is not production, mail and one-time codes count as live: reset and code sign-in
 * are then proved against the real API. Read at request time, like the preview tools.
 */
export function outboxCounts(source: EnvSource, apiEnv: unknown): boolean {
  const value = source.CLEARWOOD_DEV_OUTBOX?.trim();
  return (
    (value === '1' || value === 'true') &&
    isLoopbackOrigin(source.CLEARWOOD_API_ORIGIN?.trim() ?? '') &&
    typeof apiEnv === 'string' &&
    apiEnv !== 'production'
  );
}
