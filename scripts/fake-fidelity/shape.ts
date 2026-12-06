/**
 * Prompt 12A A3: the shape of an API answer, and the differences between two answers to the same
 * request. Shapes, never values: keys, types, enum members (UPPER_SNAKE strings), the envelope,
 * pagination meta, the HTTP status and the error code. A value one side leaves null or an array
 * it leaves empty says nothing about its shape, so it never counts as a difference.
 */

export type Kind = 'null' | 'string' | 'number' | 'boolean' | 'array' | 'object';

export interface Shape {
  /** `null` only when nothing but null was seen at this place. */
  kind: Kind;
  /** Null was seen here as well as `kind`. */
  nullable?: boolean;
  /** Enum-like strings seen here (UPPER_SNAKE), sorted. */
  members?: string[];
  /** An array's items, merged; null when every array seen here was empty. */
  item?: Shape | null;
  /** An object's keys. */
  keys?: Record<string, Shape>;
}

export type DifferenceKind =
  'status' | 'error-code' | 'missing-key' | 'extra-key' | 'type' | 'enum-missing' | 'enum-extra';

export interface Difference {
  path: string;
  kind: DifferenceKind;
  /** What the fake answered here, and what the real API answered. */
  fake: string;
  real: string;
}

/** One recorded answer: the HTTP status and the parsed JSON body (or a note when it was not JSON). */
export interface Answer {
  status: number;
  body: unknown;
}

const ENUM_LIKE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

const kindOf = (value: unknown): Kind =>
  value === null || value === undefined
    ? 'null'
    : Array.isArray(value)
      ? 'array'
      : typeof value === 'object'
        ? 'object'
        : typeof value === 'number' || typeof value === 'bigint'
          ? 'number'
          : typeof value === 'boolean'
            ? 'boolean'
            : 'string';

export function shapeOf(value: unknown): Shape {
  const kind = kindOf(value);
  switch (kind) {
    case 'string':
      return { kind, members: ENUM_LIKE.test(value as string) ? [value as string] : [] };
    case 'array': {
      const items = value as unknown[];
      return {
        kind,
        item: items.length === 0 ? null : items.map(shapeOf).reduce(mergeShapes),
      };
    }
    case 'object': {
      const keys: Record<string, Shape> = {};
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        if (child !== undefined) keys[key] = shapeOf(child);
      }
      return { kind, keys };
    }
    default:
      return { kind };
  }
}

/** Two shapes seen at one place (the items of one array): the union of what each allows. */
export function mergeShapes(a: Shape, b: Shape): Shape {
  if (a.kind === 'null') return b.kind === 'null' ? a : { ...b, nullable: true };
  if (b.kind === 'null') return { ...a, nullable: true };
  // Two kinds at one place: keep the first, so the comparison reports the place.
  if (a.kind !== b.kind) return a;
  const merged: Shape = { kind: a.kind };
  if (a.nullable || b.nullable) merged.nullable = true;
  if (a.kind === 'string') {
    merged.members = [...new Set([...(a.members ?? []), ...(b.members ?? [])])].sort();
  }
  if (a.kind === 'array') {
    merged.item = a.item && b.item ? mergeShapes(a.item, b.item) : (a.item ?? b.item ?? null);
  }
  if (a.kind === 'object') {
    const keys: Record<string, Shape> = { ...a.keys };
    for (const [key, shape] of Object.entries(b.keys ?? {})) {
      const known = keys[key];
      keys[key] = known ? mergeShapes(known, shape) : shape;
    }
    merged.keys = keys;
  }
  return merged;
}

const describe = (shape: Shape) =>
  shape.kind === 'string' && shape.members?.length ? 'enum' : shape.kind;

export interface CompareOptions {
  /** Compare enum members (off for answers whose values depend on the data, such as a fixture). */
  enums?: boolean;
  /** Places (`$.data.status`) whose enum members may differ. */
  ignoreEnums?: readonly string[];
  /** Places whose whole subtree is free-form data (schema.org JSON-LD), never a contract. */
  ignorePaths?: readonly string[];
}

function compareEnums(fake: Shape, real: Shape, path: string): Difference[] {
  const fakeMembers = new Set(fake.members ?? []);
  const realMembers = new Set(real.members ?? []);
  const differences: Difference[] = [];
  for (const member of fakeMembers) {
    if (!realMembers.has(member)) {
      const others = [...realMembers].join('|') || 'text';
      differences.push({ path, kind: 'enum-extra', fake: member, real: others });
    }
  }
  for (const member of realMembers) {
    if (!fakeMembers.has(member)) {
      const others = [...fakeMembers].join('|') || 'text';
      differences.push({ path, kind: 'enum-missing', fake: others, real: member });
    }
  }
  return differences;
}

function compareKeys(
  fake: Shape,
  real: Shape,
  options: CompareOptions,
  path: string,
): Difference[] {
  const fakeKeys = fake.keys ?? {};
  const realKeys = real.keys ?? {};
  const differences: Difference[] = [];
  for (const [key, theirs] of Object.entries(realKeys)) {
    if (!(key in fakeKeys)) {
      const at = `${path}.${key}`;
      differences.push({ path: at, kind: 'missing-key', fake: 'absent', real: describe(theirs) });
    }
  }
  for (const [key, own] of Object.entries(fakeKeys)) {
    const at = `${path}.${key}`;
    const theirs = realKeys[key];
    if (theirs) differences.push(...compareShapes(own, theirs, options, at));
    else differences.push({ path: at, kind: 'extra-key', fake: describe(own), real: 'absent' });
  }
  return differences;
}

/** Where the fake's shape differs from the real API's. */
export function compareShapes(
  fake: Shape,
  real: Shape,
  options: CompareOptions = {},
  path = '$',
): Difference[] {
  if (fake.kind === 'null' || real.kind === 'null') return [];
  if (options.ignorePaths?.includes(path)) return [];
  if (fake.kind !== real.kind) {
    return [{ path, kind: 'type', fake: describe(fake), real: describe(real) }];
  }
  if (fake.kind === 'object') return compareKeys(fake, real, options, path);
  if (fake.kind === 'array') {
    return fake.item && real.item ? compareShapes(fake.item, real.item, options, `${path}[]`) : [];
  }
  if (fake.kind === 'string' && options.enums !== false && !options.ignoreEnums?.includes(path)) {
    return compareEnums(fake, real, path);
  }
  return [];
}

const errorCode = (body: unknown): string | null => {
  const error = (body as { error?: { code?: unknown } } | null)?.error;
  return typeof error?.code === 'string' ? error.code : null;
};

/** The differences between the fake's answer and the real API's answer to one request. */
export function compareAnswers(
  fake: Answer,
  real: Answer,
  options: CompareOptions = {},
): Difference[] {
  const differences: Difference[] = [];
  if (fake.status !== real.status) {
    const [own, theirs] = [String(fake.status), String(real.status)];
    differences.push({ path: 'status', kind: 'status', fake: own, real: theirs });
  }
  const fakeCode = errorCode(fake.body);
  const realCode = errorCode(real.body);
  if (fakeCode !== realCode) {
    differences.push({
      path: '$.error.code',
      kind: 'error-code',
      fake: fakeCode ?? 'none',
      real: realCode ?? 'none',
    });
  }
  // The error code is compared above as a code, not again as an enum member.
  const ignoreEnums = [...(options.ignoreEnums ?? []), '$.error.code'];
  return [
    ...differences,
    ...compareShapes(shapeOf(fake.body), shapeOf(real.body), { ...options, ignoreEnums }),
  ];
}
