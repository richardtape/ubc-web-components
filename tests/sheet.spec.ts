import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'
import { listen } from './pages.ts'

const css = 'article.box { color: rgb(1, 2, 3); font-weight: 900 }'

/** A blank page of an app, with one part that an extra wants to style. */
const start = async (page: Page) => {
  await open(page, 'examples/app/smallest.html')
  await page.evaluate(() => {
    document.body.innerHTML = '<main><article class="box mine">Words</article></main>'
  })
}
const colour = (page: Page) => page.locator('.box').evaluate((el) => getComputedStyle(el).color)

test('it adds the sheet after the sheets of the page, and keeps those', async ({ page }) => {
  await start(page)
  const now = await page.evaluate(async (css) => {
    const { addSheet } = (await import('/src/sheet.ts' as string)) as typeof import('../src/sheet.ts')
    const own = new CSSStyleSheet()
    own.replaceSync('p { color: red }')
    document.adoptedStyleSheets = [own]
    const list = document.adoptedStyleSheets
    addSheet(document.querySelector('.box')!, css)
    return {
      count: document.adoptedStyleSheets.length,
      first: document.adoptedStyleSheets[0] === own,
      same: list === document.adoptedStyleSheets,
    }
  }, css)
  expect(now).toEqual({ count: 2, first: true, same: true })
  expect(await colour(page)).toBe('rgb(1, 2, 3)')
})

test('it adds one sheet for each root, also from two copies of the helper', async ({ page }) => {
  await start(page)
  const counts = await page.evaluate(async (css) => {
    const one = (await import('/src/sheet.ts' as string)) as typeof import('../src/sheet.ts')
    const two = (await import('/src/sheet.ts?copy=2' as string)) as typeof import('../src/sheet.ts')
    const box = document.querySelector('.box')!
    const counts: number[] = []
    const count = () => counts.push(document.adoptedStyleSheets.length)
    one.addSheet(box, css)
    count()
    one.addSheet(document.querySelector('main')!, css)
    count()
    two.addSheet(box, css)
    count()
    two.addSheet(box, 'p { color: red }')
    count() // another sheet
    document.adoptedStyleSheets = [] // the app writes a list of its own
    one.addSheet(box, css)
    count()
    one.addSheet(document.createElement('p'), css)
    count() // it is in no page yet
    return counts
  }, css)
  expect(counts).toEqual([1, 1, 1, 2, 1, 1])
})

test('an element that moves to a shadow root or to a frame has its look there', async ({ page }) => {
  await start(page)
  const looks = await page.evaluate(async (css) => {
    const { addSheet } = (await import('/src/sheet.ts' as string)) as typeof import('../src/sheet.ts')
    const box = document.querySelector('.box')!
    const colour = () => box.ownerDocument.defaultView!.getComputedStyle(box).color
    addSheet(box, css)
    const host = document.body.appendChild(document.createElement('div'))
    host.attachShadow({ mode: 'open' }).append(box)
    addSheet(box, css)
    const shadow = colour()
    const frame = document.body.appendChild(document.createElement('iframe'))
    frame.contentDocument!.body.append(host) // the whole shadow root moves
    addSheet(box, css)
    const moved = colour()
    frame.contentDocument!.body.append(box)
    addSheet(box, css)
    return { shadow, moved, frame: colour(), sheets: frame.contentDocument!.adoptedStyleSheets.length }
  }, css)
  expect(looks).toEqual({ shadow: 'rgb(1, 2, 3)', moved: 'rgb(1, 2, 3)', frame: 'rgb(1, 2, 3)', sheets: 1 })
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`one class of an app wins, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await start(page)
    const look = await page.evaluate(async (css) => {
      const { addSheet } = (await import('/src/sheet.ts' as string)) as typeof import('../src/sheet.ts')
      const app = new CSSStyleSheet()
      app.replaceSync('.mine { color: light-dark(rgb(9, 9, 9), rgb(8, 8, 8)) }')
      document.adoptedStyleSheets = [app]
      addSheet(document.querySelector('.box')!, css)
      const { color, fontWeight } = getComputedStyle(document.querySelector('.box')!)
      return { color, fontWeight }
    }, css)
    expect(look).toEqual({ color: colorScheme === 'light' ? 'rgb(9, 9, 9)' : 'rgb(8, 8, 8)', fontWeight: '900' })
  })

test('it works under the strict policy, with no inline style', async ({ page }) => {
  const said = listen(page)
  await start(page)
  await page.evaluate(async (css) => {
    const { addSheet } = (await import('/src/sheet.ts' as string)) as typeof import('../src/sheet.ts')
    addSheet(document.querySelector('.box')!, css)
  }, css)
  expect(await colour(page)).toBe('rgb(1, 2, 3)')
  expect(await page.locator('style, [style]').count()).toBe(0)
  expect(said).toEqual([])
})
