import 'react';

declare module 'react' {
  /** CSS custom properties (`--cw-*`, `--font-*`) are valid inline style keys. */
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
}
