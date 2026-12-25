// The build makes the styles of the elements small. They give the browser the same rules as before.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { smallStyles } from '../scripts/styles.ts'
import { quietButton } from '../src/quiet.ts'

/** The styles that a file has in one more place: the words of a source are in the list and in the card. */
const sourceStyles = /sourceStyles = `([^`]*)`/.exec(readFileSync(join(import.meta.dirname, '../src/elements/sources.ts'), 'utf8'))![1]!

const root = join(import.meta.dirname, '..')
/** The styles in a file, as the script has them when it runs. */
const stylesIn = (source: string) => [...source.matchAll(/(?:[sS]tyles|quietButton) = (`[^`]*`)/g)]
  .map((match) => new Function('quietButton', 'sourceStyles', `return ${match[1]}`)(quietButton, sourceStyles) as string)
/** What the browser reads. */
const rules = (page: Page, css: string) => page.evaluate((css) => {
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
    for (const [, css] of smallStyles(source, path).matchAll(/(?:[sS]tyles|quietButton) = `([^`]*)`/g)) expect(css, path).not.toMatch(/\/\*|\n/)
  }
  expect(count).toBeGreaterThan(100)
})

for (const [what, css] of Object.entries({
  'the marks of a comment in strings': 'a::before { content: "/*" }\n b { color: red }\n c::before { content: \'*/\' }',
  'the marks of a comment in a url': 'a { background: url(data:image/svg+xml,/*x*/y) }\n b { color: red }',
  'a bracket in a string in a url': 'a { background: url("a)/*b*/c") }\n b { color: red }',
  'a line in a string': 'a::before { content: "x\\\\\n  y" }',
  'apostrophes in comments': '/* don\'t */ a { color: red } /* can\'t */ b { color: blue }',
  'a comment about url(': '/* url( */ a { color: red }',
  'a comment and a line end between two values': 'a { margin: 1px/* x */\n2px }',
  'a comment after a brace': 'a {/* x */color: red;/* y */margin: 0 }',
}))
  test(`the same rules with ${what}`, async ({ page }) => {
    const found = await rules(page, stylesIn(`static styles = \`${css}\``)[0]!)
    expect(found.length).toBeGreaterThan(0)
    expect(await rules(page, stylesIn(small(css))[0]!)).toEqual(found)
  })

test('code in the styles stays as it is', () => {
  const css = 'a { color: ${on // a remark\n ? 1 : 2} }'
  expect(small(css)).toBe(`static styles = \`${css}\``)
})

test('the build stops, with the file and the place, at styles that it could damage', () => {
  for (const css of ['a/**/.b { color: red }', 'a/* x */b { color: red }', 'a { margin: 1px/**/2px }']) expect(() => small(css), css).toThrow(/^made-up\.ts: a comment in the styles touches the words on both sides\. .*Near: a/)
  expect(() => smallStyles('static styles = `a { ${on ? `b: c` : ""} }`', 'made-up.ts')).toThrow(/^made-up\.ts: the styles have a backtick in them/)
  expect(() => smallStyles('static styles = `a::before { content: "\\`" }`', 'made-up.ts')).toThrow(/backtick/)
})
