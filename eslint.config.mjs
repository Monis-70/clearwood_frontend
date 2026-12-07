import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The same files eslint-config-next registers its plugins for; a .cjs file (the PM2 config)
    // gets ESLint's defaults instead of rules whose plugins it never loads.
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'smart'],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'jsx-a11y/anchor-is-valid': 'error',
      'jsx-a11y/click-events-have-key-events': 'error',
      'jsx-a11y/no-static-element-interactions': 'error',
      'jsx-a11y/no-noninteractive-element-interactions': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['axios', 'ky', 'node-fetch', 'swr', 'framer-motion', 'motion', 'lodash*'],
              message:
                'HTTP goes through src/lib/api; motion and utilities use the platform (RULES D10).',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'Use src/lib/preferences.ts (UI preferences only).' },
        { name: 'sessionStorage', message: 'Nothing personal goes to browser storage (RULES §8).' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'localStorage', message: 'Use src/lib/preferences.ts.' },
        {
          object: 'window',
          property: 'sessionStorage',
          message: 'Nothing personal goes to browser storage.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/api/**', 'src/tests/**', '**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='fetch']",
          message: 'Call the typed API layer (src/lib/api) instead of fetch().',
        },
      ],
    },
  },
  {
    files: [
      'src/lib/preferences.ts',
      'src/lib/recent-searches.ts',
      'src/lib/shopper-hints.ts',
      'src/lib/recently-viewed.ts',
    ],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
  {
    files: [
      'scripts/**/*.{mjs,ts,cts}',
      '*.config.{ts,mts,mjs}',
      'e2e/**/*.ts',
      'e2e-real/**/*.ts',
      'e2e-dev/**/*.ts',
    ],
    rules: { 'no-console': 'off' },
  },
  {
    files: [
      'src/tests/**',
      '**/*.test.{ts,tsx}',
      'e2e/**/*.ts',
      'e2e-real/**/*.ts',
      'e2e-dev/**/*.ts',
    ],
    rules: { 'no-restricted-properties': 'off', 'no-restricted-globals': 'off' },
  },
  globalIgnores([
    '.next/**',
    '.next-e2e/**',
    '.next-dev-e2e/**',
    '.next-seo/**',
    'out/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    'src/contracts/shared/**',
    'docs/**',
    '.research/**',
    '.artifacts/**',
  ]),
]);
