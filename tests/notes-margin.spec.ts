import { expect, test, type Page } from '@playwright/test'
import { adjust, listen, settle, sideways, visit } from './pages.ts'

const path = 'examples/notes/margin.html'
const number = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Note ${n}, on: `) })
const item = (page: Page, n: number) => page.locator(`[data-note="n${n}"]`)
const text = (page: Page) => page.locator('ubc-notes > article')
type Box = { x: number; y: number; width: number; height: number }
const bottom = ({ y, height }: Box) => y + height

/** The notes stand beside the text, in the element, and no two cover each other. It gives their boxes. */
const expectApart = async (page: Page) => {
  const boxes = await page.locator('[data-note]').evaluateAll((all) => all.map((each) => each.getBoundingClientRect().toJSON() as Box))
  const [words, all] = [(await text(page).boundingBox())!, (await page.locator('ubc-notes').boundingBox())!]
  for (const box of boxes) {
    expect(box.height).toBeGreaterThan(40)
    expect(box.x).toBeGreaterThanOrEqual(words.x + words.width)
    expect(box.x + box.width).toBeLessThanOrEqual(all.x + all.width + 1)
    expect(box.y).toBeGreaterThan(all.y - 12)
    expect(bottom(box)).toBeLessThanOrEqual(bottom(all) + 1)
  }
  const sorted = boxes.toSorted((a, b) => a.y - b.y)
  for (const [i, box] of sorted.slice(1).entries()) expect(box.y).toBeGreaterThanOrEqual(bottom(sorted[i]!))
}
/** How far the circle of a note is from its number in the text. */
const away = async (page: Page, n: number) => {
  const padding = await item(page, n).evaluate((each) => parseFloat(getComputedStyle(each).paddingTop))
  return Math.abs((await item(page, n).boundingBox())!.y + padding - (await number(page, n).boundingBox())!.y)
}

test('all notes stand beside the text in the order of their numbers, and opening one moves none before it', async ({ page }) => {
  const said = listen(page)
  await visit(page, path, 1280, 900)
  await expectApart(page)
  expect(await away(page, 1)).toBeLessThan(2)
  const places = () => page.locator('[data-note]').evaluateAll((all) => all.map((each) => each.getBoundingClientRect().top))
  const before = await places()
  expect(before).toEqual(before.toSorted((a, b) => a - b))
  for (const n of [3, 2, 4, 1]) {
    await number(page, n).click()
    await settle(page)
    await expect(item(page, n)).toBeFocused()
    const now = await places()
    // The Close button makes the open note higher, so only the ones after it can go down.
    expect(now.slice(0, n)).toEqual(before.slice(0, n))
    expect(now).toEqual(now.toSorted((a, b) => a - b))
    await expectApart(page)
  }
  await page.keyboard.press('Escape')
  await expect(number(page, 1)).toBeFocused()
  await expectApart(page)
  expect(said).toEqual([])
})

test('a note that is out of sight comes into sight', async ({ page }) => {
  await visit(page, path, 1280, 300)
  // The number stands at the lower edge of the window.
  await number(page, 4).evaluate((each) => scrollBy(0, each.getBoundingClientRect().bottom - innerHeight + 4))
  await number(page, 4).press('Enter')
  await settle(page)
  await expect(item(page, 4)).toBeInViewport({ ratio: 0.99 })
})

test('a note that grows gets its room', async ({ page }) => {
  await visit(page, path, 1280)
  await item(page, 1).evaluate((each) => { const more = document.createElement('p'); more.textContent = 'More words. '.repeat(60); each.append(more) })
  await settle(page)
  await expectApart(page)
  await item(page, 2).evaluate((each) => { (each.lastElementChild as HTMLElement).style.paddingBottom = '200px' }) // the element sees no change of its HTML here
  await settle(page)
  await settle(page)
  await expectApart(page)
})

test('words that are gone stand below the text, and not below the notes', async ({ page }) => {
  await visit(page, path, 1280)
  const now = (await text(page).boundingBox())!
  await page.evaluate(() => { const lost = document.createElement('li'); lost.dataset.note = 'x'; lost.innerHTML = '<blockquote>No such words</blockquote><p>Lost</p>'; document.querySelector('ubc-notes > ol')!.append(lost) })
  await settle(page)
  const gone = (await page.locator('ubc-notes > section').boundingBox())!
  expect(gone.x).toBe(now.x)
  expect(gone.y - bottom(now)).toBeLessThan(60)
})

test('a note that a person writes stands at its words', async ({ page }) => {
  await visit(page, 'examples/notes/one.html', 1280)
  const far = await page.evaluate(async () => {
    const from = '/src/notes/margin.ts'
    const { margin } = await import(from) as typeof import('../src/notes/margin.ts')
    const element = document.querySelector('ubc-notes')!
    // The styles of this layout, and none of the script of the element.
    const [text, list, form] = [element.querySelector('article')!, element.querySelector('ol')!, document.createElement('form')]
    element.replaceWith(Object.assign(document.createElement('ubc-notes-test')))
    const host = document.createElement('div')
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(margin.styles.replaceAll('ubc-notes[', 'div['))
    document.adoptedStyleSheets.push(sheet)
    host.dataset.ubcLayout = 'margin'
    host.style.position = 'relative'
    form.textContent = 'Your note'
    host.append(text, list, form)
    document.querySelector('ubc-notes-test')!.replaceWith(host)
    const range = document.createRange()
    range.selectNodeContents(text.lastElementChild!)
    margin.start({ element: host, text, list, open() {}, close() {}, changed() {}, say() {} })
      .draw([{ id: '', number: undefined, button: undefined, item: form, range, isOpen: true }])
    return [form.getBoundingClientRect().top - range.getBoundingClientRect().top, form.getBoundingClientRect().left - text.getBoundingClientRect().right]
  })
  expect(Math.abs(far[0]!)).toBeLessThan(16)
  expect(far[1]).toBeGreaterThan(0)
})

test('on paper all notes show below the text, with their numbers', async ({ page }) => {
  for (const width of [1280, 390]) {
    await visit(page, path, width)
    await number(page, 3).click()
    await settle(page)
    await page.emulateMedia({ media: 'print' })
    const below = bottom((await text(page).boundingBox())!)
    const boxes: Box[] = []
    for (const n of [1, 2, 3, 4]) {
      boxes.push((await item(page, n).boundingBox())!)
      expect(await item(page, n).evaluate((each) => getComputedStyle(each, '::before').content)).toBe(`"${n}"`)
      await expect(item(page, n).getByRole('button')).toBeHidden()
    }
    const sorted = boxes.sort((a, b) => a.y - b.y)
    for (const [i, box] of sorted.entries()) expect(box.y).toBeGreaterThanOrEqual((i ? bottom(sorted[i - 1]!) : below) - 1)
    await page.emulateMedia({ media: 'screen' })
  }
})

/** The words of the open note are in the window and above the panel, and only that note shows. */
const expectPanel = async (page: Page, n: number) => {
  await expect(item(page, n)).toBeFocused()
  await expect(page.locator('[data-note]:visible')).toHaveCount(1)
  const [top, bottom, panel] = await page.evaluate(() => {
    const all = [...CSS.highlights.get('ubc-note-lit')!].map((range) => (range as Range).getBoundingClientRect()).filter(({ width }) => width)
    return [Math.min(...all.map(({ top }) => top)), Math.max(...all.map(({ bottom }) => bottom)), document.querySelector('.ubc-notes-panel > div')!.getBoundingClientRect().top]
  })
  expect(top!).toBeGreaterThanOrEqual(0)
  expect(bottom!).toBeLessThanOrEqual(panel!)
  await expect(item(page, n)).toBeInViewport({ ratio: 0.99 })
}

test('on a phone the open note stands in a panel at the bottom, and its words stay in sight', async ({ page }) => {
  const said = listen(page)
  await visit(page, path, 390, 600)
  await expect(page.locator('[data-note]:visible')).toHaveCount(0)
  for (const n of [2, 1, 3, 4]) {
    await number(page, n).press('Enter')
    await settle(page)
    await expectPanel(page, n)
  }
  await page.keyboard.press('Escape')
  await settle(page)
  // A screen reader and the Tab key follow this order.
  expect(await page.locator('[data-note]').evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.note))).toEqual(['n1', 'n2', 'n3', 'n4'])
  await expect(number(page, 4)).toBeFocused()
  await expect(page.locator('[data-note]:visible')).toHaveCount(0)
  await number(page, 4).click()
  await item(page, 4).getByRole('button', { name: 'Close' }).click()
  await expect(number(page, 4)).toBeFocused()
  expect(said).toEqual([])
})

test('the width of the element decides, and the open note stays open when it changes', async ({ page }) => {
  await visit(page, path, 1280, 700)
  await number(page, 4).click()
  await settle(page)
  await expectApart(page)
  await adjust(page, 'ubc-notes { max-inline-size: 30rem }')
  await settle(page)
  await settle(page)
  await expectPanel(page, 4)
  await adjust(page, '')
  await settle(page)
  await settle(page)
  await expectApart(page)
})

test('with 200% text a note can be read and closed at 1280 and at 320 px', async ({ page, browserName }) => {
  for (const width of [1280, 320]) {
    await visit(page, path, width, 640)
    await adjust(page, ':root { font-size: 200% }')
    await settle(page)
    await number(page, 3).press('Enter')
    await settle(page)
    await expect(item(page, 3)).toBeFocused()
    await expect(item(page, 3)).toBeInViewport()
    expect(await sideways(page)).toBe(0)
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    await expect(item(page, 3).getByRole('button', { name: 'Close' })).toBeFocused()
    await expect(item(page, 3).getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 0.99 })
    await page.keyboard.press('Escape')
    await expect(number(page, 3)).toBeFocused()
  }
})
