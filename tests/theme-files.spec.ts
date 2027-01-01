// The files of src/theme/ and the list that puts them in order. The build makes dist/theme.css from them.
import { execFileSync, spawnSync } from 'node:child_process'
import { globSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { joinTheme, themeFiles, themeValues } from '../scripts/theme.ts'
import { documented } from './values.ts'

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
  {
    file: 'timer.css',
    has: ':root',
    why: 'The page keeps room for the strip of ubc-timer, in a value that only it sets.',
  },
  { file: 'table.css', has: 'data-', why: 'ubc-table puts these attributes in the table of the page.' },
  { file: 'prose.css', has: '.ubc-notes', why: 'The box that markdownToHtml makes, and ubc-prose too.' },
  { file: 'prose.css', has: '.ubc-simple', why: 'The same box, with the tables of a text.' },
]
/** The selectors of a stylesheet with no comments. A rule inside another rule is for the same element, so it is not here. */
function selectorsOf(css: string): string[] {
  const around: string[] = []
  const found: string[] = []
  for (const [, prelude, mark] of css.matchAll(/([^{};]*)([{};])/g)) {
    const words = prelude!.trim().replace(/\s+/g, ' ')
    if (mark === '}') around.pop()
    if (mark !== '{') continue
    if (!words.startsWith('@') && around.every((each) => each.startsWith('@'))) found.push(words)
    around.push(words)
  }
  return found
}

/** The frame of a page. A pattern can have a look for each of them. */
const frames = ['ubc-app', 'ubc-stage']

test('an element has its rules in its own files', () => {
  const names = globSync('src/elements/*.ts', { cwd: root }).map((path) => `ubc-${basename(path, '.ts')}`)
  const faults: string[] = []
  const used = new Set<string>()
  for (const { file, tags } of themeFiles) {
    const css = readFileSync(join(root, 'src/theme', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    for (const selector of selectorsOf(css)) {
      const named = [...new Set([...selector.matchAll(/(?<![\w.-])ubc-[a-z]+(?![\w-])/g)].map(([tag]) => tag))]
      // In the file of an element, a rule that names no element would be for other parts of the page too.
      if (!tags.length && !named.some((tag) => names.includes(tag))) continue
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

test('theme.css does not carry the list', () => {
  const css = readFileSync(join(root, 'dist/theme.css'), 'utf8')
  expect(css).toMatch(
    /^\/\* The look of UBC Web Components\. theme-values\.txt, in this folder, lists each named value/,
  )
  expect(css).not.toMatch(/^ *--ubc-[\w-]+ \| /m)
})

test('theme-values.txt has the list', () => {
  const list = documented(readFileSync(join(root, 'dist/theme-values.txt'), 'utf8'))
  expect([...list.keys()]).toEqual([...documented(themeValues()).keys()])
  expect(list.size).toBeGreaterThan(50)
})

test('check-theme works in the package', ({ browserName: _ }, info) => {
  // An app has the package with no src/, and its own copy of playwright-core.
  const app = info.outputPath('app')
  mkdirSync(join(app, 'node_modules'), { recursive: true })
  symlinkSync(join(root, 'node_modules/playwright-core'), join(app, 'node_modules/playwright-core'))
  const packed = execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', app], {
    cwd: root,
    encoding: 'utf8',
  })
  const [{ filename }] = JSON.parse(packed) as [{ filename: string }]
  execFileSync('tar', ['-xzf', join(app, filename), '-C', app])
  const check = (sheet: string) =>
    spawnSync(process.execPath, [join(app, 'package/dist/scripts/check-theme.js'), sheet], { encoding: 'utf8' })
  const good = check(join(root, 'examples/themes/lab-bench.css'))
  expect(good.status, good.stderr).toBe(0)
  const wrong = join(app, 'wrong.css')
  writeFileSync(wrong, ':root { --ubc-no-such-value: 1px }\n')
  const bad = check(wrong)
  expect(bad.status).toBe(1)
  expect(bad.stdout + bad.stderr).toContain('There is no value --ubc-no-such-value.')
  expect(bad.stdout + bad.stderr).toContain('theme-values.txt')
})
