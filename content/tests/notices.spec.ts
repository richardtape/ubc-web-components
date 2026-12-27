// The licences of the libraries go with each copy of the package.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { notices } from '../scripts/notices.ts'

test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'no page here'))

test('the folder that an app serves has the notice of each library', () => {
  const text = readFileSync(new URL('./real/dist/content/THIRD_PARTY_NOTICES.txt', import.meta.url), 'utf8')
  for (const words of [
    'Ron Kok',
    'The MathJax Consortium',
    'Martin Hensel',
    'Apache License',
    'END OF TERMS AND CONDITIONS',
    'cheminfo',
    'Actelion Pharmaceuticals Ltd.',
    'Knut Sveidqvist',
    'Braintree',
    'stix-two-math-OFL.txt',
  ])
    expect(text).toContain(words)
})

test('a library that is not in the package has no notice, and one that nobody looked at stops the build', () => {
  expect(notices(['temml'])).not.toContain('Actelion')
  expect(() => notices(['temml', 'left-pad'])).toThrow('left-pad is in the package')
})
