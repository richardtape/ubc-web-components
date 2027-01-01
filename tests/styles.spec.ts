// The build makes the styles of the elements small. They give the browser the same rules as before.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { smallStyles, smallTheme } from '../scripts/styles.ts'
import { themeSource, themeValues } from '../scripts/theme.ts'
import { quietButton } from '../src/quiet.ts'

/** The styles that a file has in one more place: the words of a source are in the list and in the card. */
const sourceStyles = /sourceStyles =\s+`([^`]*)`/.exec(
  readFileSync(join(import.meta.dirname, '../src/elements/sources.ts'), 'utf8'),
)![1]!

const root = join(import.meta.dirname, '..')
/** The styles in a file, as the script has them when it runs. */
const stylesIn = (source: string) => {
  // Long styles give a name to a selector that they use often. A name that is made in another way becomes a rule of its own.
  const given = [...source.matchAll(/^const \w+ = (?:'[^'\n]*'|`[^`\n]*`)$/gm)].map(([line]) => `${line};`).join('')
  const known = new Set([...given.matchAll(/const (\w+) =/g)].map(([, name]) => name))
  return [...source.matchAll(/(?:[sS]tyles|quietButton) =\s+(`[^`]*`)/g)].map(([, css]) => {
    const others = [...css!.matchAll(/\$\{(\w+)\}/g)].map(([, name]) => name!)
    const made = [...new Set(others)].filter(
      (name) => !known.has(name) && name !== 'quietButton' && name !== 'sourceStyles',
    )
    const rest = made.map((name) => `const ${name} = '${name} { color: red }';`).join('')
    return new Function('quietButton', 'sourceStyles', `${given}${rest}return ${css}`)(
      quietButton,
      sourceStyles,
    ) as string
  })
}
/** What the browser reads. */
const rules = (page: Page, css: string) =>
  page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    return [...sheet.cssRules].map((rule) => rule.cssText)
  }, css)
const small = (css: string) => smallStyles(`static styles = \`${css}\``, 'made-up.ts')

test('each file of styles gives the same rules, and no comment or line end stays', async ({ page }) => {
  let count = 0
  for (const path of globSync('src/**/*.ts', { cwd: root })) {
    const source = readFileSync(join(root, path), 'utf8')
    const [before, after] = [stylesIn(source), stylesIn(smallStyles(source, path))]
    expect(after).toHaveLength(before.length)
    for (const [i, css] of before.entries()) {
      const found = await rules(page, css)
      expect(await rules(page, after[i]!), path).toEqual(found)
      count += found.length
    }
    for (const [, css] of smallStyles(source, path).matchAll(/(?:[sS]tyles|quietButton) =\s+`([^`]*)`/g))
      expect(css, path).not.toMatch(/\/\*|\n/)
  }
  expect(count).toBeGreaterThan(100)
})

for (const [what, css] of Object.entries({
  'the marks of a comment in strings': 'a::before { content: "/*" }\n b { color: red }\n c::before { content: \'*/\' }',
  'the marks of a comment in a url': 'a { background: url(data:image/svg+xml,/*x*/y) }\n b { color: red }',
  'a bracket in a string in a url': 'a { background: url("a)/*b*/c") }\n b { color: red }',
  'a line in a string': 'a::before { content: "x\\\\\n  y" }',
  'apostrophes in comments': "/* don't */ a { color: red } /* can't */ b { color: blue }",
  'a comment about url(': '/* url( */ a { color: red }',
  'a comment and a line end between two values': 'a { margin: 1px/* x */\n2px }',
  'a comment after a brace': 'a {/* x */color: red;/* y */margin: 0 }',
}))
  test(`the same rules with ${what}`, async ({ page }) => {
    const found = await rules(page, stylesIn(`static styles = \`${css}\``)[0]!)
    expect(found.length).toBeGreaterThan(0)
    expect(await rules(page, stylesIn(small(css))[0]!)).toEqual(found)
  })

test('styles that begin on the line after the = get as small as the others', () => {
  const css = '\n  a { color: red }\n  /* why */\n  b { color: blue }\n'
  const [near, far] = ['static styles = ', 'static styles =\n    '].map((start) =>
    smallStyles(`${start}\`${css}\``, 'made-up.ts'),
  )
  expect(near).toBe('static styles = ` a { color: red } b { color: blue } `')
  expect(far).toBe('static styles =\n    ` a { color: red } b { color: blue } `')
  expect(stylesIn(`static styles =\n    \`${css}\``)).toEqual([css])
})

test('code in the styles stays as it is', () => {
  const css = 'a { color: ${on // a remark\n ? 1 : 2} }'
  expect(small(css)).toBe(`static styles = \`${css}\``)
})

test('the build stops, with the file and the place, at styles that it could damage', () => {
  for (const css of ['a/**/.b { color: red }', 'a/* x */b { color: red }', 'a { margin: 1px/**/2px }'])
    expect(() => small(css), css).toThrow(
      /^made-up\.ts: a comment in the styles touches the words on both sides\. .*Near: a/,
    )
  expect(() => smallStyles('static styles = `a { ${on ? `b: c` : ""} }`', 'made-up.ts')).toThrow(
    /^made-up\.ts: the styles have a backtick in them/,
  )
  expect(() => smallStyles('static styles = `a::before { content: "\\`" }`', 'made-up.ts')).toThrow(/backtick/)
})

test('theme.css in dist/ gives the same rules, and keeps what an app reads', async ({ page }) => {
  const source = `/*\n${themeValues()}*/\n\n${themeSource()}`
  const built = smallTheme(source)
  expect(readFileSync(join(root, 'dist/theme.css'), 'utf8')).toBe(built)
  const found = await rules(page, source)
  expect(found.join('').length).toBeGreaterThan(50_000)
  expect(await rules(page, built)).toEqual(found)

  const list = source.slice(0, source.indexOf('*/') + 2)
  expect(built.startsWith(list)).toBe(true)
  expect(built).toMatch(/--ubc-color-brand: [^;]+; \/\* the colour of a department/)
  const base = (css: string) => css.match(/^ *--ubc-[\w-]+: [^\n]*; \/\*.*\*\/$/gm)
  expect(base(built)).toEqual(base(source))
  expect(built.slice(list.length).replace(/^ *--ubc-.*$/gm, ''), 'a comment that explains a rule').not.toContain('/*')
})

test('theme.css: what looks like a comment in a string or an address stays, and a comment never joins two words', () => {
  const list = '/* --ubc-a | 1 | The first. */\n'
  const theme = (css: string) => smallTheme(list + css).slice(list.length)
  expect(theme('a { content: "/* no */"; background: url(x/*y*/z) }')).toBe(
    'a { content: "/* no */"; background: url(x/*y*/z) }',
  )
  expect(theme('a/* one */b { color: red }')).toBe('a b { color: red }')
  expect(theme('/* it\'s a quotation mark */\na { color: red } /* and "another */\nb { color: blue }')).toBe(
    'a { color: red }\nb { color: blue }',
  )
  expect(() => smallTheme('a { color: red }')).toThrow('must begin with the comment')
})
