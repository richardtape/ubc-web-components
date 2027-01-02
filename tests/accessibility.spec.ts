// The results of the accessibility checks: the file, the fingerprint that makes a result old, and what the pages show of them.
import { execFileSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { marksOf, sharedLine, tableOf } from '../scripts/docs/checks.ts'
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
  'src/elements/made.ts': `import { UbcElement } from '../base.ts'\nimport { one } from '../made/one.ts'\n/** An element. */\nexport class Made extends UbcElement {\n  static styles = \`\n    :host { display: block }\n    p { margin: 0 }\n  \`\n  size = one + 1\n  other = document.createElement('ubc-other')\n  go(): void {\n    if (this.size) this.size++\n    this.other.focus()\n  }\n}\n`,
  'src/made/one.ts': `// A number.\nexport const one = 1\n`,
  'src/elements/other.ts': `/**\n * Another element.\n * @element ubc-other\n */\nexport class Other {\n  size = 3\n}\n`,
  'src/base.ts': `export class UbcElement {}\n`,
  'src/language.ts': '',
  'src/theme/page.css': `ubc-made { display: block; --_gap: var(--ubc-space-2) }\n`,
}
const from = (file: string): string => {
  const text = made[file]
  if (text === undefined) throw new Error(`There is no ${file}.`) // as the disk and git do
  return text
}
const withChange = (path: string, text: string) => (file: string) => (file === path ? text : from(file))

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

  test('a changed line in an element makes its fingerprint new, and a new format does not', () => {
    const now = fingerprintOf('ubc-made', from)
    const element = made['src/elements/made.ts']!
    const withElement = (text: string) => fingerprintOf('ubc-made', withChange('src/elements/made.ts', text))
    expect(now).toMatch(/^[0-9a-f]{16}$/)
    // Other quotes, semicolons, spaces and comments.
    expect(
      withElement(
        element
          .replace("'../made/one.ts'", '"../made/one.ts";')
          .replace('size = one + 1', '// Why.\n      size = one + 1;'),
      ),
    ).toBe(now)
    // A formatter with no semicolons guards a line that starts with a bracket.
    expect(withElement(element.replace('this.other.focus()', ';(this.other).focus()'))).toBe(now)
    // A comment and other line ends in the styles of the element.
    expect(
      withElement(
        element.replace(':host { display: block }', '/* The box. */\n    :host {\n      display: block\n    }'),
      ),
    ).toBe(now)
    expect(fingerprintOf('ubc-made', withChange('src/made/one.ts', `export const one = 1 // one\n`))).toBe(now)

    expect(withElement(element.replace('+ 1', '+ 2'))).not.toBe(now)
    expect(withElement(element.replace('display: block', 'display: grid'))).not.toBe(now)
    // A file that the element imports counts too.
    expect(fingerprintOf('ubc-made', withChange('src/made/one.ts', `export const one = 2\n`))).not.toBe(now)
  })

  test('the code of an element that it makes itself counts too, because it imports no line of it', () => {
    const now = fingerprintOf('ubc-made', from)
    const changed = withChange('src/elements/other.ts', made['src/elements/other.ts']!.replace('size = 3', 'size = 4'))
    expect(fingerprintOf('ubc-made', changed)).not.toBe(now)
    // The other way it does not count: ubc-other knows nothing of ubc-made.
    const back = withChange('src/elements/made.ts', made['src/elements/made.ts']!.replace('+ 1', '+ 2'))
    expect(fingerprintOf('ubc-other', back)).toBe(fingerprintOf('ubc-other', from))
  })

  test('the renderer of maths, a molecule or a diagram counts too: the element loads it, and imports no line of it', () => {
    const file = 'src/content/smiles.ts'
    const changed = (path: string) => (path === file ? `${read(path)}\nexport const more = 1\n` : read(path))
    expect(fingerprintOf('ubc-molecule', changed)).not.toBe(fingerprintOf('ubc-molecule'))
    expect(fingerprintOf('ubc-formula', changed)).toBe(fingerprintOf('ubc-formula'))
  })

  test('the code that all elements share has a fingerprint of its own, so one change there does not make each result old', () => {
    expect(sharedFiles).toEqual(expect.arrayContaining(['src/base.ts', 'src/language.ts', 'src/theme/page.css']))
    const changed = withChange('src/base.ts', `export class UbcElement { more = 1 }\n`)
    expect(fingerprintOf('ubc-made', changed)).toBe(fingerprintOf('ubc-made', from))
    expect(sharedFingerprint(changed)).not.toBe(sharedFingerprint(from))
    // A new format of the stylesheet: a comment, line ends, a last semicolon, and spaces in a named value.
    const again = `/* The look. */\nubc-made {\n  display: block;\n  --_gap: var( --ubc-space-2 );\n}\n`
    expect(sharedFingerprint(withChange('src/theme/page.css', again))).toBe(sharedFingerprint(from))
    expect(sharedFingerprint(withChange('src/theme/page.css', `ubc-made { display: grid }\n`))).not.toBe(
      sharedFingerprint(from),
    )
  })

  test('the styles of one element in the page count for that element alone', () => {
    const file = 'src/theme/upload.css'
    const withStyles = (text: string) => (path: string) => (path === file ? text : read(path))
    const all = (reader = read) => [
      fingerprintOf('ubc-upload', reader),
      fingerprintOf('ubc-timer', reader),
      sharedFingerprint(reader),
    ]
    const [upload, timer, shared] = all()
    const css = read(file)
    const [changedUpload, ...others] = all(withStyles(css.replace('display: block', 'display: grid')))
    expect(changedUpload).not.toBe(upload)
    expect(others).toEqual([timer, shared])
    expect(all(withStyles(`/* Why. */\n${css}`))).toEqual([upload, timer, shared])
    // The styles of ordinary HTML are for all elements.
    expect(sharedFiles).toContain('src/theme/controls.css')
    expect(sharedFiles).not.toContain(file)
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
      const now = fingerprintOf(tag)
      // What the page must show is what the file and the code of today give.
      const wanted = checks.map(({ id }) => {
        const found = stateOf(results, tag, id, now)
        return { state: found.state, version: found.state === 'none' ? undefined : found.result.version }
      })
      expect(cells, tag).toEqual(wanted)
    }
    // The list has each result of the file one time.
    const list = page.split('<h2 id="results">')[1]!.split('</table>')[0]!
    expect(list.match(/<tr><th scope="row">/g)).toHaveLength(results.length)
    for (const each of results) expect(list, each.element).toContain(`<code>${each.element}</code>`)
    // The overview of an element has the same four, with a link to its line.
    const overview = read('docs/ubc-upload.html')
    const chips = [...overview.matchAll(/<a href="accessibility\.html#check-ubc-upload" class="check (\w+)">/g)].map(
      ([, state]) => state,
    )
    expect(chips).toEqual(rows.find(({ tag }) => tag === 'ubc-upload')!.cells.map(({ state }) => state))
    expect(overview).toContain('<span>Accessibility checks:</span>')
  })

  test('each state has a sign and a word, and not only a colour', () => {
    const now = fingerprintOf('ubc-made', from)
    const problem = result({ check: 'screen-reader', result: 'problem', words: 'Remove has no name.' })
    const states = new Map([
      [
        'ubc-made',
        [
          stateOf([result({ check: 'automated' })], 'ubc-made', 'automated', now),
          stateOf([result({})], 'ubc-made', 'keyboard', 'another'),
          stateOf([problem], 'ubc-made', 'screen-reader', now),
          stateOf([], 'ubc-made', 'phone', now),
        ],
      ],
    ])
    const text = (html: string) => html.replace(/<[^>]+>/g, '')
    const table = tableOf(states, new Map([['ubc-made', 'Made']]), '0.5.1')
    for (const words of ['✓ Passed 0.5.0', '↻ Changed since 0.5.0', '! Problem 0.5.0', '– Not yet'])
      expect(text(table)).toContain(words)
    expect(table).toMatch(/<td class="problem"><b aria-hidden="true">!<\/b> Problem 0\.5\.0<\/td>/)
    const marks = text(marksOf('ubc-made', states.get('ubc-made')!))
    for (const words of [
      '✓ Automated passed 0.5.0',
      '↻ Expert, keyboard changed since 0.5.0',
      '! Expert, screen reader problem 0.5.0',
      '– Phone not yet',
    ])
      expect(marks).toContain(words)
  })

  test('the line about the shared code is there only for a result that the table shows', () => {
    const now = fingerprintOf('ubc-made', from)
    const shared = sharedFingerprint(from)
    const stateWith = (results: Result[]) => new Map([['ubc-made', [stateOf(results, 'ubc-made', 'keyboard', now)]]])
    expect(sharedLine(stateWith([result({})]), shared)).toBe('')
    expect(sharedLine(stateWith([result({ shared: '0000000000000000' })]), shared)).toContain(
      'changed after version 0.5.0',
    )
    // A newer result with the shared code of today takes the place of the old one.
    const two = [result({ shared: '0000000000000000' }), result({ date: '2027-01-05', version: '0.5.1' })]
    expect(sharedLine(stateWith(two), shared)).toBe('')
  })
})
