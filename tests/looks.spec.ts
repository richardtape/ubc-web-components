// The tool that compares the look of all examples, before and after a change of the styles: scripts/tests/looks.ts.
import { expect, test } from '@playwright/test'
import { compareLooks, readLook } from '../scripts/tests/looks.ts'
import { adjust, visit } from './pages.ts'

test.skip(({ browserName }) => browserName !== 'chromium', 'The tool uses Chromium only.')

const example = 'examples/message/smallest.html'
/** The value of a property on the elements whose path ends like this. */
const valuesOf = (look: Awaited<ReturnType<typeof readLook>>, end: RegExp, property: string) =>
  Object.entries(look)
    .filter(([path]) => end.test(path))
    .map(([, style]) => style[property])

test('readLook finds a style in a shadow root and in ::before', async ({ page }) => {
  await visit(page, example)
  await page.evaluate(() => {
    const host = document.body.appendChild(document.createElement('div'))
    const root = host.attachShadow({ mode: 'open' })
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('b { color: rgb(1, 2, 3) }')
    root.adoptedStyleSheets = [sheet]
    root.append(document.createElement('b'))
  })
  await adjust(page, 'h1::before { content: "x"; color: rgb(4, 5, 6) }')
  const look = await readLook(page)
  expect(valuesOf(look, /#shadow > b$/, 'color')).toContain('rgb(1, 2, 3)')
  expect(valuesOf(look, /h1::before$/, 'color')).toContain('rgb(4, 5, 6)')
  expect(valuesOf(look, /h1::after$/, 'color')).toEqual([]) // one that does not show has no line
})

test('compareLooks names the element and the property', async ({ page }) => {
  await visit(page, example)
  const before = await readLook(page)
  await adjust(page, 'h1 { accent-color: rgb(1, 2, 3) }')
  const lines = compareLooks(before, await readLook(page))
  expect(lines).toHaveLength(1)
  expect(lines[0]).toMatch(/h1.*accent-color.*auto.*rgb\(1, 2, 3\)/)
  expect(compareLooks(before, before)).toEqual([])
})

test('compareLooks says when an element is gone', () => {
  const style = { color: 'red' }
  expect(compareLooks({ 'html > p': style, html: style }, { html: style })).toEqual(['html > p: it is gone'])
  expect(compareLooks({ html: style }, { 'html > p': style, html: style })).toEqual(['html > p: it is new'])
})
