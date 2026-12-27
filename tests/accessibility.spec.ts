// The results of the accessibility checks: the file, the fingerprint that makes a result old, and what the pages show of them.
import { execFileSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import {
  checks,
  faultsOf,
  fingerprintOf,
  readAt,
  readResults,
  sharedFiles,
  sharedFingerprint,
  stateOf,
  type Result,
} from '../scripts/docs/results.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const tags = globSync('pages/ubc-*.html', { cwd: root })
  .map((path) => path.slice('pages/'.length, -'.html'.length))
  .sort()

/** A small element, made for this test. */
const made: Record<string, string> = {
  'src/elements/made.ts': `import { UbcElement } from '../base.ts'\nimport { one } from '../made/one.ts'\n/** An element. */\nexport class Made extends UbcElement {\n  size = one + 1\n}\n`,
  'src/made/one.ts': `// A number.\nexport const one = 1\n`,
  'src/base.ts': `export class UbcElement {}\n`,
  'src/language.ts': '',
  'src/theme.css': `ubc-made { display: block }\n`,
}
const withChange = (path: string, text: string) => (file: string) => (file === path ? text : made[file]!)
const from = (file: string) => made[file]!

const result = (more: Partial<Result>): Result => ({
  element: 'ubc-made',
  check: 'keyboard',
  version: '0.5.0',
  date: '2026-12-27',
  who: 'accessibility tester',
  browser: 'Firefox 146',
  screenReader: '',
  result: 'passed',
  words: '',
  fingerprint: fingerprintOf('ubc-made', from),
  shared: sharedFingerprint(from),
  ...more,
})

test.describe('the results of the accessibility checks', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

  test('a changed line in an element makes its fingerprint new, and a changed space or comment does not', () => {
    const now = fingerprintOf('ubc-made', from)
    expect(now).toMatch(/^[0-9a-f]{16}$/)
    const spaced = `import { UbcElement } from '../base.ts'\nimport { one } from "../made/one.ts";\n\n// Why it is so.\nexport class Made extends UbcElement {\n      size = one + 1;\n}\n`
    expect(fingerprintOf('ubc-made', withChange('src/elements/made.ts', spaced))).toBe(now)
    expect(fingerprintOf('ubc-made', withChange('src/made/one.ts', `export const one = 1 // one\n`))).toBe(now)
    expect(
      fingerprintOf(
        'ubc-made',
        withChange('src/elements/made.ts', made['src/elements/made.ts']!.replace('+ 1', '+ 2')),
      ),
    ).not.toBe(now)
    // A file that the element imports counts too.
    expect(fingerprintOf('ubc-made', withChange('src/made/one.ts', `export const one = 2\n`))).not.toBe(now)
  })

  test('the code that all elements share has a fingerprint of its own, so one change there does not make each result old', () => {
    expect(sharedFiles).toEqual(['src/base.ts', 'src/language.ts', 'src/theme.css'])
    const changed = withChange('src/base.ts', `export class UbcElement { more = 1 }\n`)
    expect(fingerprintOf('ubc-made', changed)).toBe(fingerprintOf('ubc-made', from))
    expect(sharedFingerprint(changed)).not.toBe(sharedFingerprint(from))
    expect(sharedFingerprint(withChange('src/theme.css', `/* The look. */\nubc-made {\n  display: block;\n}\n`))).toBe(
      sharedFingerprint(from),
    )
    expect(sharedFingerprint(withChange('src/theme.css', `ubc-made { display: grid }\n`))).not.toBe(
      sharedFingerprint(from),
    )
  })

  test('a check has passed, has a known problem, was done before the code changed, or is not done yet', () => {
    const now = fingerprintOf('ubc-made', from)
    expect(stateOf([], 'ubc-made', 'keyboard', now)).toEqual({ state: 'none' })
    expect(stateOf([result({})], 'ubc-made', 'phone', now)).toEqual({ state: 'none' })
    expect(stateOf([result({})], 'ubc-made', 'keyboard', now)).toMatchObject({
      state: 'passed',
      result: { version: '0.5.0' },
    })
    expect(stateOf([result({})], 'ubc-made', 'keyboard', 'another')).toMatchObject({ state: 'changed' })
    // The newest result counts, by its date and then by its place in the file.
    const two = [result({ date: '2026-12-28', result: 'problem', words: 'Remove has no name.' }), result({})]
    expect(stateOf(two, 'ubc-made', 'keyboard', now)).toMatchObject({
      state: 'problem',
      result: { words: 'Remove has no name.' },
    })
    expect(
      stateOf([...two, result({ date: '2026-12-28', version: '0.5.1' })], 'ubc-made', 'keyboard', now),
    ).toMatchObject({
      state: 'passed',
      result: { version: '0.5.1' },
    })
  })

  test('a result with a field that is missing or wrong is a fault, in words that say what to write', () => {
    const known = ['ubc-made']
    expect(faultsOf([result({})], known)).toEqual([])
    expect(faultsOf([result({ element: 'ubc-other' })], known).join()).toContain('ubc-other')
    expect(faultsOf([result({ check: 'eyes' as never })], known).join()).toContain('eyes')
    expect(faultsOf([result({ date: '27 December' })], known).join()).toContain('2026-12-27')
    expect(faultsOf([result({ who: '' })], known).join()).toContain('who')
    expect(faultsOf([result({ result: 'problem' })], known).join()).toContain('words')
    expect(faultsOf([result({ check: 'screen-reader' })], known).join()).toContain('screenReader')
  })

  test('accessibility/results.json has no fault, names no expert result that nobody made, and each fingerprint is that of its version', () => {
    const results = readResults()
    expect(faultsOf(results, tags)).toEqual([])
    expect(results.length).toBeGreaterThan(20)
    // Nothing in the repository says that the expert checked an element. Take this line out with the first real result.
    expect(results.filter(({ check }) => check === 'keyboard' || check === 'screen-reader')).toEqual([])
    const released = execFileSync('git', ['tag'], { cwd: root, encoding: 'utf8' }).split('\n')
    for (const each of results) {
      if (!released.includes(`v${each.version}`)) continue // a copy of the repository with no tags
      const then = readAt(`v${each.version}`)
      expect(fingerprintOf(each.element, then), `${each.element} ${each.check} ${each.version}`).toBe(each.fingerprint)
      expect(sharedFingerprint(then), `${each.element} ${each.check} ${each.version}`).toBe(each.shared)
    }
  })

  test('the pages show each result of the file, and no other', () => {
    const results = readResults()
    const page = read('docs/accessibility.html')
    const rows = [...page.matchAll(/<tr id="check-([\w-]+)">([\s\S]*?)<\/tr>/g)].map(([, tag, row]) => ({
      tag: tag!,
      cells: [...row!.matchAll(/<td class="(\w+)">([\s\S]*?)<\/td>/g)].map(([, state, words]) => ({
        state: state!,
        version: /\d+\.\d+\.\d+/.exec(words!)?.[0],
      })),
    }))
    expect(rows.map(({ tag }) => tag).sort()).toEqual(tags)
    for (const { tag, cells } of rows) {
      expect(cells, tag).toHaveLength(checks.length)
      checks.forEach(({ id }, at) => {
        const ofCheck = results.filter(({ element, check }) => element === tag && check === id)
        const { state, version } = cells[at]!
        if (!ofCheck.length) expect({ state, version }, `${tag} ${id}`).toEqual({ state: 'none', version: undefined })
        else
          expect(
            ofCheck.map((each) => each.version),
            `${tag} ${id}`,
          ).toContain(version)
      })
    }
    // The overview of an element has the same four, with a link to its line.
    const overview = read('docs/ubc-upload.html')
    const chips = [...overview.matchAll(/<a href="accessibility\.html#check-ubc-upload" class="check (\w+)">/g)].map(
      ([, state]) => state,
    )
    expect(chips).toEqual(rows.find(({ tag }) => tag === 'ubc-upload')!.cells.map(({ state }) => state))
    // Each state has a sign and a word, and not only a colour.
    for (const [state, words] of Object.entries({ passed: '✓ Passed', changed: '↻ Changed since', none: '– Not yet' }))
      if (page.includes(`<td class="${state}">`)) expect(page.replace(/<[^>]+>/g, ''), state).toContain(words)
  })
})
