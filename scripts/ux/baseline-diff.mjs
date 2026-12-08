// 14C (B4, B6): how far each visual baseline moved. Compares the e2e/*-snapshots PNGs of the
// working tree with another version of them, a folder holding e2e/ (B2's copy is
// .artifacts/design-14c/baselines-before) or a git revision, and prints, for each file that
// differs, its changed pixels and their share of the image (a pixel counts when any channel
// differs; a change of size counts the area that is not shared).
//   node scripts/ux/baseline-diff.mjs --from <folder|revision> [--only <regexp>]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const from = option('--from') ?? path.join('.artifacts', 'design-14c', 'baselines-before');
const only = option('--only') ? new RegExp(option('--only')) : null;

const files = readdirSync('e2e', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.endsWith('-snapshots'))
  .flatMap((entry) =>
    readdirSync(path.join('e2e', entry.name))
      .filter((name) => name.endsWith('.png'))
      .map((name) => `e2e/${entry.name}/${name}`),
  )
  .filter((file) => !only || only.test(file));

function previous(file) {
  if (existsSync(from)) {
    const copy = path.join(from, file);
    return existsSync(copy) ? readFileSync(copy) : null;
  }
  try {
    return execFileSync('git', ['show', `${from}:${file}`], {
      encoding: 'buffer',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

const pixels = (buffer) => sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

let moved = 0;
for (const file of files) {
  const before = previous(file);
  const after = readFileSync(file);
  if (!before) {
    console.log(`${file}: new`);
    moved += 1;
    continue;
  }
  if (before.equals(after)) continue;
  const [a, b] = await Promise.all([pixels(before), pixels(after)]);
  const width = Math.min(a.info.width, b.info.width);
  const height = Math.min(a.info.height, b.info.height);
  let changed = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * a.info.width + x) * 4;
      const j = (y * b.info.width + x) * 4;
      if (
        a.data[i] !== b.data[j] ||
        a.data[i + 1] !== b.data[j + 1] ||
        a.data[i + 2] !== b.data[j + 2] ||
        a.data[i + 3] !== b.data[j + 3]
      )
        changed += 1;
    }
  }
  const total = Math.max(a.info.width * a.info.height, b.info.width * b.info.height);
  changed += total - width * height;
  const size =
    a.info.width === b.info.width && a.info.height === b.info.height
      ? `${b.info.width}×${b.info.height}`
      : `${a.info.width}×${a.info.height} → ${b.info.width}×${b.info.height}`;
  if (changed === 0) continue;
  moved += 1;
  console.log(
    `${path.basename(file)}: ${changed} px changed (${((changed / total) * 100).toFixed(2)} %), ${size}`,
  );
}
console.log(`${moved} of ${files.length} baselines differ from ${from}.`);
