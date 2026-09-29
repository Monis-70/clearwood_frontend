import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** The type scale's `text-*` utilities are font sizes, not colours (globals.css @theme). */
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display',
            'h1',
            'h2',
            'h3',
            'h4',
            'eyebrow',
            'body-lg',
            'body',
            'small',
            'caption',
            'micro',
          ],
        },
      ],
      shadow: [{ shadow: ['1', '2'] }],
      rounded: [{ rounded: ['sm', 'md', 'lg', 'pill'] }],
    },
  },
});

/** Joins class names; later utilities win over earlier ones of the same kind. */
export function cn(...values: ClassValue[]): string {
  return merge(clsx(values));
}
