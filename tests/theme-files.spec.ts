// The files of src/theme/ and the list that puts them in order. The build makes dist/theme.css from them.
import { globSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { joinTheme, themeFiles } from '../scripts/theme.ts'

test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

const root = join(import.meta.dirname, '..')

test('each file of src/theme/ is in the list, once', () => {
  const listed = themeFiles.map(({ file }) => file)
  expect(new Set(listed).size).toBe(listed.length)
  expect([...listed].sort()).toEqual(globSync('*.css', { cwd: join(root, 'src/theme') }).sort())
})

test('joinTheme gives one layer, in order, and refuses a rule outside it', () => {
  const a = '/* One. */\n@layer ubc {\n  a {\n    color: red;\n  }\n}\n'
  const b = '@layer ubc {\n  b {\n    color: blue;\n  }\n}\n'
  const joined = joinTheme([a, b])
  expect(joined.match(/@layer/g)).toHaveLength(1)
  expect(joined).toContain('/* One. */')
  expect(joined.indexOf('color: red')).toBeLessThan(joined.indexOf('color: blue'))
  expect(() => joinTheme(['a { color: red }\n'])).toThrow('@layer ubc')
  // A rule after the end of the layer is outside it too.
  expect(() => joinTheme([`${b}a { color: red }\n`])).toThrow('@layer ubc')
})

/** Rules that name an element of another file, and why they stay. */
const exceptions: { file: string; has: string; why: string }[] = [
  {
    file: 'band.css',
    has: '[data-ubc-band]',
    why: 'An element in a band has the colour of the page behind it, so this rule names each one.',
  },
  {
    file: 'timer.css',
    has: '[slot="timer"]',
    why: 'The place of ubc-timer on a stage has the name of its slot, and not the tag.',
  },
]
/** The frame of a page. A pattern can have a look for each of them. */
const frames = ['ubc-app', 'ubc-stage']

test('an element has its rules in its own files', () => {
  const names = globSync('src/elements/*.ts', { cwd: root }).map((path) => `ubc-${basename(path, '.ts')}`)
  const faults: string[] = []
  const used = new Set<string>()
  for (const { file, tags } of themeFiles) {
    const css = readFileSync(join(root, 'src/theme', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    // What stands before a bracket, and is no @media.
    for (const [, prelude] of css.matchAll(/([^{};]+)\{/g)) {
      const selector = prelude!.trim().replace(/\s+/g, ' ')
      const named = [...new Set([...selector.matchAll(/(?<![\w.-])ubc-[a-z]+(?![\w-])/g)].map(([tag]) => tag))]
      if (selector.startsWith('@') || !named.some((tag) => names.includes(tag))) continue
      const own = tags.length ? tags : frames
      if (named.some((tag) => own.includes(tag))) continue
      const exception = exceptions.find((each) => each.file === file && selector.includes(each.has))
      if (exception) used.add(exception.why)
      else faults.push(`${file}: ${selector}`)
    }
  }
  expect(faults, 'Move the rule to the file of its element, or add an exception with the reason').toEqual([])
  // An exception that nothing needs any more goes.
  expect(exceptions.filter(({ why }) => !used.has(why))).toEqual([])
})
