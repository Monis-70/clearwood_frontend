// G-G — No production host: the production domain appears nowhere in code, scripts, tests or
// config. The only allowed place is a comment line in .env.example. (The pattern is assembled
// so this file does not match itself.)
import { read } from './lib.mjs';

const HOST = ['clearwoodfurnitures', 'shop'].join('.');

export const gate = {
  id: 'G-G',
  title: 'No production host',
  check(files) {
    const targets = files.filter(
      (file) => !file.startsWith('docs/') && !/\.(png|jpe?g|webp|avif|gif|ico|woff2?)$/i.test(file),
    );
    const findings = targets.flatMap((file) =>
      read(file)
        .split('\n')
        .flatMap((line, index) => {
          if (!line.toLowerCase().includes(HOST)) return [];
          if (file === '.env.example' && /^\s*#/.test(line)) return [];
          return [`${file}:${index + 1}: production host: ${line.trim().slice(0, 80)}`];
        }),
    );
    return { scanned: targets.length, findings };
  },
};
