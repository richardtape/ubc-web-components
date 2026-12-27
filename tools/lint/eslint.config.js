// The rules of the code. The paths start at the root of the repository, because run.js starts ESLint there.
import tseslint from 'typescript-eslint'
import { limits } from './limits.js'
import { fileLimit, lineCount } from './sizes.js'

const free = '^_'

export default [
  { ignores: ['**/*.js', '**/*.mjs', '**/*.cjs', 'tests/dist/', 'content/tests/dist/', 'content/tests/real/'] },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    // A comment in a file cannot switch a rule off.
    linterOptions: { noInlineConfig: true },
    plugins: { '@typescript-eslint': tseslint.plugin },
    // These rules must pass everywhere.
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: free,
          varsIgnorePattern: free,
          caughtErrorsIgnorePattern: free,
          destructuredArrayIgnorePattern: free,
        },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'no-empty': 'error',
      '@typescript-eslint/no-unused-expressions': 'error',
      '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    },
  },
  {
    // A test loads a file in the page with `import('/src/x.ts' as string)`. Without the cast, tsc looks for that file.
    files: ['tests/**/*.ts', 'content/tests/**/*.ts'],
    rules: { '@typescript-eslint/no-unnecessary-type-assertion': ['error', { typesToIgnore: ['string'] }] },
  },
  {
    // The limits, for the code that goes to the browser. eslint-suppressions.json has the known faults of the last three.
    files: ['src/**/*.ts', 'content/src/**/*.ts'],
    rules: {
      'max-lines': ['error', { ...lineCount, max: fileLimit }],
      'max-lines-per-function': ['error', { ...lineCount, max: 60 }],
      complexity: ['error', 15],
      'no-nested-ternary': 'error',
    },
  },
  ...Object.entries(limits).map(([path, { lines }]) => ({
    files: [path],
    rules: { 'max-lines': ['error', { ...lineCount, max: lines }] },
  })),
]
