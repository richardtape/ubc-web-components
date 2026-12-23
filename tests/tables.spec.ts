import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, expectFitted, pageScroll, settle, spacing, visit, wcag } from './look.ts'
import { open } from './open.ts'
import { declared, documented } from './values.ts'

const root = new URL('../', import.meta.url)
const example = 'examples/theme/tables.html'
const stage = 'examples/stage/table.html'
const sheet = readFileSync(new URL('examples/theme/tables.css', root), 'utf8')

const none = 'rgba(0, 0, 0, 0)'
const red = 'rgb(255, 0, 0)'
const blue = 'rgb(0, 0, 255)'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
})

/** Puts HTML in a page that has only our stylesheet. */
const write = async (page: Page, html: string, css = '') => {
  await open(page, example)
  await page.evaluate((html) => { document.body.innerHTML = html }, html)
  await adjust(page, css)
}

/** A computed value of each element that the selector finds. */
const styles = (page: Page, selector: string, property: string) =>
  page.locator(selector).evaluateAll((all, name) => all.map((el) => getComputedStyle(el).getPropertyValue(name)), property)

/** Which rows have a stripe: "-" for no and "#" for yes. */
const stripes = async (page: Page, rows = 'tr') => (await styles(page, rows, 'background-color')).map((color) => (color === none ? '-' : '#')).join('')

/** The colour that a named value gives here. */
const real = (page: Page, value: string) =>
  page.evaluate((value) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = value
    const { color } = getComputedStyle(probe)
    probe.remove()
    return color
  }, value)

const row = '<tr><td>a</td><td>b</td></tr>'
const headings = '<table><thead><tr><th scope="col">Name</th><th scope="col">Grade</th></tr></thead><tbody><tr><th scope="row">Ada</th><td>5</td></tr><tr><th scope="row">Bo</th><td>4</td></tr></tbody></table>'

test.describe('stripes', () => {
  test('every second row of a body has one, and each body starts again', async ({ page }) => {
    await write(page, `<table><thead>${row}${row}</thead><tbody>${row.repeat(5)}</tbody><tbody>${row.repeat(3)}</tbody><tfoot>${row}${row}</tfoot></table>`)
    expect(await stripes(page)).toBe('---#-#--#---')
    expect(new Set(await styles(page, 'tbody tr:nth-child(2)', 'background-color'))).toEqual(new Set([await real(page, 'var(--ubc-color-surface)')]))
  })

  test('they stay right when rows are hidden, shown and moved', async ({ page }) => {
    await write(page, `<table><tbody>${row.repeat(7)}</tbody></table>`)
    await page.evaluate(() => { for (const at of [1, 2, 4]) document.querySelectorAll('tr')[at]!.hidden = true })
    expect(await stripes(page, 'tr:not([hidden])')).toBe('-#-#')
    await page.evaluate(() => document.querySelector('tbody')!.prepend(document.querySelector('tr:last-child')!))
    expect(await stripes(page, 'tr:not([hidden])')).toBe('-#-#')
    await page.evaluate(() => { for (const each of document.querySelectorAll('tr')) each.hidden = false })
    expect(await stripes(page)).toBe('-#-#-#-')
  })

  test('a row of headings that is not in a thead has none, and does not count', async ({ page }) => {
    const heads = '<tr><th scope="col">a</th><th scope="col">b</th></tr>'
    await write(page, `<table>${heads}${row.repeat(3)}${heads}${row.repeat(2)}</table>`)
    expect(await stripes(page)).toBe('--#--#-')
  })

  test('one value changes them, and one value turns them off', async ({ page }) => {
    await write(page, `<table>${row.repeat(2)}</table>`, `:root { --ubc-table-stripe: ${red} }`)
    expect(await styles(page, 'tr', 'background-color')).toEqual([none, red])
    await adjust(page, ':root { --ubc-table-stripe: transparent }')
    expect(await stripes(page)).toBe('--')
  })

  test('rows have no line, until a value gives them one', async ({ page }) => {
    await write(page, `<table>${row.repeat(2)}</table>`)
    expect(new Set(await styles(page, 'td', 'border-bottom-color'))).toEqual(new Set([none]))
    await adjust(page, `:root { --ubc-table-line: ${red} }`)
    expect(new Set(await styles(page, 'td', 'border-bottom-color'))).toEqual(new Set([red]))
  })
})

test.describe('the first row and the first column', () => {
  const looks = `:root {
    --ubc-table-first-row-background: ${red}; --ubc-table-first-row-text: rgb(1, 1, 1); --ubc-table-first-row-weight: 300;
    --ubc-table-first-row-line: rgb(2, 2, 2); --ubc-table-first-row-line-width: 5px;
    --ubc-table-first-column-background: ${blue}; --ubc-table-first-column-text: rgb(3, 3, 3); --ubc-table-first-column-weight: 200;
    --ubc-table-first-column-line: rgb(4, 4, 4); --ubc-table-first-column-line-width: 7px;
  }`
  const look = (page: Page, selector: string, side: 'bottom' | 'right') =>
    page.locator(selector).first().evaluate((el, side) => {
      const style = getComputedStyle(el)
      return [style.backgroundColor, style.color, style.fontWeight, style.getPropertyValue(`border-${side}-color`), style.getPropertyValue(`border-${side}-width`)]
    }, side)

  test('each has its own values, and the corner belongs to the first row', async ({ page }) => {
    // Lines that are not shared with the next cell can be measured in every browser.
    await write(page, headings, `${looks} table { border-collapse: separate }`)
    const first = [red, 'rgb(1, 1, 1)', '300', 'rgb(2, 2, 2)', '5px']
    expect(await look(page, 'thead th:first-child', 'bottom')).toEqual(first)
    expect(await look(page, 'thead th:last-child', 'bottom')).toEqual(first)
    expect(await look(page, 'tbody th', 'right')).toEqual([blue, 'rgb(3, 3, 3)', '200', 'rgb(4, 4, 4)', '7px'])
    expect(await styles(page, 'td', 'background-color')).toEqual([none, none])
    expect(await styles(page, 'td', 'font-weight')).toEqual(['400', '400'])
  })

  test('an empty corner has the background and the line of the first row', async ({ page }) => {
    await write(page, headings.replace('<th scope="col">Name</th>', '<td></td>'), looks)
    expect(await styles(page, 'thead td', 'background-color')).toEqual([red])
    expect(await styles(page, 'thead td', 'border-bottom-color')).toEqual(['rgb(2, 2, 2)'])
  })

  test('a row of column headings needs no thead', async ({ page }) => {
    await write(page, '<table><tr><th scope="col">Name</th><th scope="col">Grade</th></tr><tr><td>Ada</td><td>5</td></tr></table>', looks)
    expect(await styles(page, 'th', 'background-color')).toEqual([red, red])
  })

  test('cells that are not headings get no heading style, also in the first row and column', async ({ page }) => {
    await write(page, `<table><thead>${row}</thead><tbody>${row}</tbody></table>`, looks)
    for (const [property, value] of [['background-color', none], ['font-weight', '400'], ['color', await real(page, 'var(--ubc-color-text)')]] as const)
      expect(new Set(await styles(page, 'td', property)), property).toEqual(new Set([value]))
    expect(new Set(await styles(page, 'td', 'border-bottom-color'))).toEqual(new Set([none]))
  })

  test('the default shows that both are headings: heavier words, and a line below the first row only', async ({ page }) => {
    await write(page, headings)
    const weight = async (selector: string) => Number((await styles(page, selector, 'font-weight'))[0])
    expect(await weight('thead th')).toBeGreaterThan(await weight('tbody th'))
    expect(await weight('tbody th')).toBeGreaterThanOrEqual(600)
    expect(await weight('td')).toBe(400)
    expect(await styles(page, 'thead th', 'border-bottom-color')).toEqual(Array(2).fill(await real(page, 'var(--ubc-color-text)')))
    expect(await styles(page, 'thead th', 'border-bottom-style')).toEqual(['solid', 'solid'])
    expect(await styles(page, 'tbody th', 'border-right-width')).toEqual(['0px', '0px'])
  })

  test('a link in a heading, and its focus ring, have the colour of the words there', async ({ page }) => {
    const linked = headings.replace('>Name<', '><a href="#">Name</a><').replace('>Ada<', '><a href="#">Ada</a><').replace('>5<', '><a href="#">5</a><')
    await write(page, linked, looks)
    await page.keyboard.press('Tab')
    const seen: string[][] = []
    for (const link of await page.locator('a').all())
      seen.push(await link.evaluate((el) => {
        el.focus()
        const { color, outlineColor, outlineStyle } = getComputedStyle(el)
        return [color, outlineColor, outlineStyle]
      }))
    expect(seen).toEqual([
      ['rgb(1, 1, 1)', 'rgb(1, 1, 1)', 'solid'],
      ['rgb(3, 3, 3)', 'rgb(3, 3, 3)', 'solid'],
      [await real(page, 'var(--ubc-color-action)'), await real(page, 'var(--ubc-color-focus)'), 'solid'],
    ])
  })
})

test.describe('where a stripe can do harm', () => {
  const wide = (html: string) => `<ubc-chart>${html}</ubc-chart>`

  test('a table in a chart has lines and no stripes, because a stripe looks like a full bar', async ({ page }) => {
    // The chart cannot read this table, so the table shows. It looks the same when the script does not load.
    for (const html of [wide(`<table>${row.repeat(4)}</table>`), `<ubc-stage>${wide(`<table>${row.repeat(4)}</table>`)}</ubc-stage>`]) {
      await write(page, html)
      await expect(page.locator('table')).toBeVisible()
      expect(await stripes(page)).toBe('----')
      expect((await styles(page, 'td', 'border-bottom-color'))[0]).toBe(await real(page, 'var(--ubc-color-line)'))
    }
  })

  for (const scheme of ['light', 'dark'])
    test(`on a ${scheme} stage there are stripes, and words do not touch their ends`, async ({ page }) => {
      await visit(page, stage, 1920, 1080)
      await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), scheme)
      await settle(page)
      expect(await stripes(page, 'tbody tr')).toBe('-#-#-#')
      const [stripe] = await styles(page, 'tbody tr:nth-child(2)', 'background-color')
      const [ground] = await styles(page, 'ubc-stage', 'background-color')
      expect(contrast(stripe!, ground!)).toBeGreaterThan(1.15) // faint, but there
      const inset = await page.locator('tbody th').first().evaluate((cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell)
        return range.getBoundingClientRect().left - cell.parentElement!.getBoundingClientRect().left
      })
      expect(inset).toBeGreaterThan(20)
      await expectFitted(page, scheme)
    })

  test('on a stage the first row keeps its line', async ({ page }) => {
    await visit(page, stage)
    for (const width of await styles(page, 'thead th', 'border-bottom-width')) expect(parseFloat(width)).toBeGreaterThanOrEqual(2)
  })

  test('the focus ring of a link in a cell is whole, also at the edge of a box that scrolls', async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await open(page, example)
      const gap = await page.locator('.table-scroll tbody a').first().evaluate((link) => {
        const box = link.closest('.table-scroll')!.getBoundingClientRect()
        const { left, top } = link.getBoundingClientRect()
        return Math.min(left - box.left, top - link.closest('tr')!.getBoundingClientRect().top)
      })
      expect(gap, `${width}`).toBeGreaterThanOrEqual(6) // 3 px of ring, 3 px away
    }
  })
})

test('in forced colours each row has a line, because the stripes are gone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await write(page, `<table>${row.repeat(3)}</table>`)
  const page_ = (await styles(page, 'body', 'background-color'))[0]!
  expect(contrast((await styles(page, 'td', 'border-bottom-color'))[0]!, page_)).toBeGreaterThan(3)
  expect((await styles(page, 'td', 'border-bottom-color'))[0]).not.toBe(none)
})

test('on paper there are lines, not stripes, and a heading never has light words', async ({ page }) => {
  await write(page, headings, `:root { --ubc-table-first-row-background: #002145; --ubc-table-first-row-text: #ffffff; --ubc-table-first-column-background: #002145; --ubc-table-first-column-text: #ffffff }`)
  await page.emulateMedia({ media: 'print' })
  expect(await stripes(page)).toBe('---')
  expect(await styles(page, 'th', 'background-color')).toEqual(Array(4).fill(none))
  expect(await styles(page, 'th', 'color')).toEqual(Array(4).fill(await real(page, 'var(--ubc-color-text)')))
  expect(await styles(page, 'tbody td', 'border-bottom-color')).toEqual(Array(2).fill(await real(page, 'var(--ubc-color-line)')))
  expect(await styles(page, 'thead th', 'border-bottom-color')).toEqual(Array(2).fill(await real(page, 'var(--ubc-color-text)')))
})

test.describe('the example pages', () => {
  for (const path of [example, stage])
    for (const colorScheme of ['light', 'dark'] as const)
      test(`${path}, ${colorScheme}: axe finds nothing, wide and at 320 px`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await open(page, path)
        if (path === stage) await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), colorScheme)
        for (const width of [1440, 320]) {
          await page.setViewportSize({ width, height: 900 })
          await settle(page)
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
        }
      })

  test('they are pages to copy: no style or script of their own, and nothing in the console', async ({ page }) => {
    for (const path of [example, stage]) {
      await open(page, path)
      const html = readFileSync(new URL(path, root), 'utf8')
      expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
      expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      await expect(page.getByRole('main')).toHaveCount(1)
    }
    expect(said).toEqual([])
  })

  test('they fit 320 px, also with the text spacing of WCAG 1.4.12', async ({ page }) => {
    for (const path of [example, stage]) {
      await page.setViewportSize({ width: 320, height: 640 })
      await open(page, path)
      await settle(page)
      expect((await pageScroll(page))[0], path).toBe(0)
      await adjust(page, spacing)
      await settle(page)
      expect((await pageScroll(page))[0], `${path}, more space`).toBe(0)
    }
  })

  test('tables.css sets named values only, each one is in the list, and no table changes another', async ({ page }) => {
    const list = documented(readFileSync(new URL('src/theme.css', root), 'utf8'))
    const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(rules.match(/[\w-]+(?=\s*:\s)/g)).toEqual(declared(sheet))
    for (const name of declared(sheet)) expect(list.has(name), name).toBe(true)
    await open(page, example)
    expect(await stripes(page, '.strong-headings tbody tr')).toBe('-#-#')
    expect(await stripes(page, '.line-beside tr, .quiet-lines tr')).toBe('--------')
    expect(await stripes(page, 'table:not([class]) tbody tr')).toMatch(/^(-#)+/)
  })

  test('direction B is there with named values alone: white, regular weight, thin lines, no inset', async ({ page }) => {
    await open(page, example)
    expect(await styles(page, '.quiet-lines tbody th', 'font-weight')).toEqual(['400', '400', '400'])
    expect(new Set(await styles(page, '.quiet-lines th, .quiet-lines td', 'border-bottom-width'))).toEqual(new Set(['1px']))
    expect((await styles(page, '.quiet-lines tbody td', 'border-bottom-color'))[0]).toBe(await real(page, 'var(--ubc-color-line)'))
    expect(new Set(await styles(page, '.quiet-lines tr > :first-child', 'padding-left'))).toEqual(new Set(['0px']))
    expect(new Set(await styles(page, '.quiet-lines tr > :last-child', 'padding-right'))).toEqual(new Set(['0px']))
  })
})

test.describe('check-theme', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the command chooses its own browser')

  const check = (css: string) => {
    const path = test.info().outputPath(`sheet-${Math.random().toString(36).slice(2)}.css`)
    writeFileSync(path, css)
    const { status, stdout } = spawnSync(process.execPath, ['scripts/check-theme.ts', path], { cwd: root, encoding: 'utf8' })
    return { code: status, out: stdout }
  }

  test('a bad stripe is named with each colour that is too close to it', () => {
    const { code, out } = check(':root { color-scheme: light; --ubc-table-stripe: #7a8a9a }')
    expect(code).toBe(1)
    for (const name of ['muted', 'action', 'good', 'warn', 'bad', 'control', 'focus'])
      expect(out, name).toMatch(new RegExp(`FAIL light: .* striped row: --ubc-color-${name} #\\w{6} on --ubc-table-stripe #7a8a9a`))
    expect(check(':root { color-scheme: light; --ubc-table-stripe: #335577 }').out).toContain('--ubc-color-text #002145 on --ubc-table-stripe #335577')
  })

  test('the words of each heading are checked on its background', () => {
    const first = check(':root { --ubc-table-first-row-background: #777777; --ubc-table-first-row-text: #888888 }')
    expect(first.code).toBe(1)
    expect(first.out).toMatch(/corner: --ubc-table-first-row-text #888888 on --ubc-table-first-row-background #777777/)
    const column = check(':root { --ubc-table-first-column-background: #777777; --ubc-table-first-column-text: #888888 }')
    expect(column.code).toBe(1)
    expect(column.out).toContain('--ubc-table-first-column-text #888888 on --ubc-table-first-column-background #777777')
  })

  test('the first column is checked with the stripe behind it, and the stripe is named', () => {
    const { code, out } = check(':root { color-scheme: light; --ubc-table-first-column-text: #6b7480; }')
    expect(code).toBe(1)
    expect(out).toMatch(/--ubc-table-first-column-text #6b7480 on --ubc-table-first-column-background over --ubc-table-stripe #/)
    expect(out).not.toMatch(/on --ubc-table-first-column-background #/) // it is fine on a row with no stripe
  })

  test('each look in tables.css passes', () => {
    const looks = [...sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\{[^}]*\}/g)].map(([values]) => `:root ${values}`)
    expect(looks).toHaveLength(3)
    for (const each of looks) expect(check(each), each).toEqual({ code: 0, out: 'Every pair passes in light and in dark.\n' })
  })
})
