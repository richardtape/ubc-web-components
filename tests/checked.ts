// Says which pages of examples/ a spec gives to `checkExamples`, so that docs.spec.ts checks only the other pages.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Test } from '../scripts/tests/facts.ts'
import { listTests } from '../scripts/tests/list.ts'

/** The pages of the tests that `checkExamples` made, in a list of tests. The code of such a test is in tests/pages.ts,
 * and the group around it has the path of its page as the title. */
export const checkedIn = (tests: Test[]): string[] =>
  [...new Set(tests.filter(({ helper }) => helper === 'tests/pages.ts').map(({ title }) => title.at(-2)!))].sort()

/** The pages that a spec gives to `checkExamples`. Playwright lists the tests of the specs that call it, and opens no browser.
 * That takes under a second. A spec that asks for this list is not in it: it would ask without end. */
export function checkedPages(): string[] {
  const specs = globSync('*.spec.ts', { cwd: import.meta.dirname }).filter((file) => {
    const text = readFileSync(join(import.meta.dirname, file), 'utf8')
    return text.includes('checkExamples(') && !text.includes('checkedPages(')
  })
  return checkedIn(listTests(specs.map((file) => `tests/${file}`)))
}
