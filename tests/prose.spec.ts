import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { spacing } from './look.ts'
import { adjust, axe, checkExamples, sideways, visit } from './pages.ts'

const reading = 'examples/prose/reading.html'
const parts = ['h4', 'h5', 'h6', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'blockquote', 'q', 'code', 'pre', 'kbd', 'img', 'figure', 'figcaption', 'hr', 'mark', 'del', 'aside.callout', 'aside.callout.warn']

const styles = (page: Page, selector: string, ...names: string[]) =>
  page.locator(selector).first().evaluate((el, names) => names.map((name) => getComputedStyle(el).getPropertyValue(name)), names)

checkExamples([reading, 'examples/prose/feedback.html'])

test('the reading has every part, with lists three deep and a table that scrolls in its own box', async ({ page }) => {
  await visit(page, reading, 320)
  for (const part of [...parts, 'ul ul ul', '.table-scroll > table']) expect(await page.locator(part).count(), part).toBeGreaterThan(0)
  expect(await page.locator('.table-scroll').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0)
  expect(await page.locator('img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(720)
})

test('no sideways scroll at 320 px, also with the text spacing of 1.4.12 and one word of 2,000 characters', async ({ page }) => {
  await visit(page, reading, 320, 640)
  expect(await sideways(page)).toBe(0)
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, dt, dd, blockquote, q, code, kbd, figcaption, mark, del')) el.append('w'.repeat(2000))
  })
  expect(await sideways(page)).toBe(0)
  await adjust(page, spacing)
  expect(await sideways(page)).toBe(0)
  // Code goes to a new line, so it is no extra stop for the keyboard.
  expect(await page.locator('pre').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('axe finds nothing, in light and in dark', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await visit(page, reading)
    expect(await axe(page), colorScheme).toEqual([])
  }
})

test('it looks the same with the scripts blocked', async ({ page }) => {
  await visit(page, reading)
  const withScripts = await page.screenshot({ fullPage: true })
  await page.unroute('http://ubc.test/**')
  await visit(page, reading, 1440, 900, false)
  expect(await page.evaluate(() => customElements.get('ubc-app'))).toBeUndefined()
  expect((await page.screenshot({ fullPage: true })).equals(withScripts)).toBe(true)
})

test('an app rule with one class wins over every prose rule', async ({ page }) => {
  await visit(page, reading)
  // In the same layer, so only the weight of the selectors decides. An app has its rules outside the layer, and those always win.
  const wanted = { 'margin-top': '7px', 'margin-bottom': '7px', 'padding-left': '7px', 'max-width': '777px', 'font-size': '17px', color: 'rgb(1, 2, 3)', 'background-color': 'rgb(4, 5, 6)', 'border-left-width': '5px' }
  await adjust(page, `@layer ubc { .own { ${Object.entries({ ...wanted, 'border-left-style': 'solid' }).map(([name, value]) => `${name}: ${value}`).join(';')} } }`)
  const wrong = await page.evaluate(([parts, wanted]) => parts.flatMap((part) => [...document.querySelectorAll(part)].flatMap((el) => {
    el.classList.add('own')
    const style = getComputedStyle(el)
    return Object.entries(wanted).filter(([name, value]) => style.getPropertyValue(name) !== value).map(([name]) => `${part} ${name}: ${style.getPropertyValue(name)}`)
  })), [parts, wanted] as const)
  expect(wrong).toEqual([])
})

test('forced colours: a quote, a callout and code each keep an edge or an indent', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, reading)
  const back = (await styles(page, 'body', 'background-color'))[0]
  for (const part of ['blockquote', '.callout', '.callout.warn', 'pre', 'p > code', 'kbd']) {
    const [width, line, color] = await styles(page, part, 'border-left-width', 'border-left-style', 'border-left-color')
    expect(parseFloat(width!), part).toBeGreaterThanOrEqual(1)
    expect(line, part).toBe('solid')
    expect(color, part).not.toBe(back)
    expect(color, part).not.toMatch(/^rgba\(.*, 0\)$/)
  }
  expect((await styles(page, 'mark', 'background-color'))[0], 'a mark').not.toBe(back)
})

test('check-theme tests text, muted, action and bad on code and on a callout', ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'the command chooses its own browser')
  const sheet = join(mkdtempSync(join(tmpdir(), 'prose-')), 'own.css')
  for (const [value, where] of [['--ubc-code-background', 'code'], ['--ubc-callout-background', 'a callout']]) {
    writeFileSync(sheet, `:root { ${value}: #777777 }`)
    const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/check-theme.ts', sheet], { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' })
    expect(status).toBe(1)
    for (const what of ['words', 'muted words', 'a link', 'bad news']) expect(stdout + stderr).toContain(`${what} on ${where}`)
  }
})

test('each named value changes its part, and a line of text is never wider than its value', async ({ page }) => {
  await visit(page, reading)
  await adjust(page, `:root { --ubc-prose-width: 300px; --ubc-code-font: serif; --ubc-code-background: rgb(1, 1, 1); --ubc-quote-edge: rgb(2, 2, 2);
    --ubc-callout-background: rgb(3, 3, 3); --ubc-callout-edge: rgb(4, 4, 4) }`)
  const widths = await page.locator('p, li, dd, blockquote, pre, figure, hr, .callout').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width))
  expect(Math.max(...widths)).toBeLessThanOrEqual(300)
  expect(await styles(page, 'p > code', 'font-family', 'background-color')).toEqual(['serif', 'rgb(1, 1, 1)'])
  expect(await styles(page, 'pre', 'background-color')).toEqual(['rgb(1, 1, 1)'])
  expect(await styles(page, 'pre > code', 'font-family')).toEqual(['serif'])
  expect(await styles(page, 'blockquote', 'border-left-color')).toEqual(['rgb(2, 2, 2)'])
  expect(await styles(page, '.callout', 'background-color', 'border-left-color')).toEqual(['rgb(3, 3, 3)', 'rgb(4, 4, 4)'])
})

test('lists that are not text keep their own look: links in ubc-app, and cards that the server wrote', async ({ page }) => {
  await visit(page, 'examples/app/everything.html', 1440, 900, false)
  expect(await styles(page, '[slot="nav"] li:last-child', 'margin-top', 'padding-left', 'list-style-type')).toEqual(['0px', '0px', 'none'])
  await page.locator('ubc-app').evaluate((el) => { el.innerHTML = '<ubc-cards><ul><li>One</li><li>Two</li></ul></ubc-cards>' })
  expect(await styles(page, 'ubc-cards li:last-child', 'margin-top', 'max-width')).toEqual(['0px', 'none'])
})

test('paragraphs in an item of a list have a space between them, and none at its start or its end', async ({ page }) => {
  await visit(page, reading)
  const list = (items: string) => page.evaluate((items) => {
    document.querySelector('main')!.innerHTML = `<p>Before</p><ul>${items}</ul><p>After</p>`
    // The space between each line of text and the next one.
    const lines = [...document.querySelectorAll('main > p, li, li > p')].flatMap((el) => [...el.childNodes]).filter((node) => node.nodeType === 3 && node.textContent!.trim()).map((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getBoundingClientRect().top
    }).sort((a, b) => a - b)
    return lines.slice(1).map((top, i) => Math.round(top - lines[i]!))
  }, items)
  const [before, between, after] = await list('<li>One</li><li>Two</li>')
  const oneLine = await page.locator('li').first().evaluate((el) => el.getBoundingClientRect().height)
  // As the Markdown reader writes it: words, then paragraphs.
  const [start, first, second, next, , , end] = await list('<li>One<p>More</p><p>Last</p></li><li>Two<p>More</p><p>Last</p></li>')
  expect([start, next, end]).toEqual([before, between, after])
  for (const space of [first!, second!]) expect(Math.abs(space - oneLine - 8)).toBeLessThanOrEqual(1)
  // As other tools write it: paragraphs alone.
  const [start2, first2, next2, , end2] = await list('<li><p>One</p><p>Last</p></li><li><p>Two</p><p>Last</p></li>')
  expect([start2, next2, end2]).toEqual([before, between, after])
  expect(Math.abs(first2! - oneLine - 8)).toBeLessThanOrEqual(1)
})

test('a join code has no background and no space around it', async ({ page }) => {
  for (const [path, code] of [['examples/app/presenter.html', 'code.join-code'], ['examples/themes/default/projector.html', '[slot="aside"] code']] as const) {
    await visit(page, path)
    expect(await styles(page, code, 'background-color', 'padding-left', 'border-left-width'), path).toEqual(['rgba(0, 0, 0, 0)', '0px', '0px'])
  }
})

test('the examples show no filler and no numbers in front of headings', () => {
  for (const path of [reading, 'examples/prose/feedback.html']) expect(readFileSync(path, 'utf8')).not.toMatch(/lorem|<h\d>\d/i)
})
