import { expect, test, type Locator, type Page } from '@playwright/test'
import { extrasReady, open } from './open.ts'
import { adjust, axe, listen, settle, sideways, visit } from './pages.ts'

// ubc-notes with layout="between": an open note stands below the paragraph of its words, and several can be open.

const path = 'examples/notes/between.html'
const number = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Note ${n}, on: `) })
const item = (page: Page, id: string) => page.locator(`[data-note="${id}"]`)
const all = (page: Page, word = 'Open') => page.getByRole('button', { name: `${word} all notes`, exact: true })
/** The notes that show, with the first words of the part before them. */
const places = (page: Page) => page.locator('li[data-note]').evaluateAll((all) => all.filter((each) => each.checkVisibility()).map((each) => `${(each as HTMLElement).dataset.note}: ${each.parentElement!.previousElementSibling!.textContent!.trim().slice(0, 12)}`))
const top = (part: Locator) => part.evaluate((each) => Math.round(each.getBoundingClientRect().top))

test('each open note stands below the paragraph of its words, in the order of the text', async ({ page }) => {
  await visit(page, path)
  expect(await places(page)).toEqual([])
  for (const n of [4, 2, 1]) await number(page, n).click()
  await settle(page)
  expect(await places(page)).toEqual(['n1: Cities stay ', 'n2: Cities stay ', 'n4: After sunset'])
  await number(page, 1).click()
  await expect(item(page, 'n1')).toBeHidden()
  expect(await places(page)).toEqual(['n2: Cities stay ', 'n4: After sunset'])
})

test('"Open all notes" opens each one, and then closes each one, by keyboard', async ({ page }) => {
  const said = listen(page)
  await visit(page, path)
  await page.evaluate(() => { addEventListener('ubc-note-open', () => console.log('open')) })
  await expect(page.locator('ubc-notes').getByText('4 notes', { exact: true })).toBeVisible()
  const y = await top(all(page))
  await all(page).press('Enter')
  await expect(all(page, 'Close')).toBeFocused()
  expect(await places(page)).toHaveLength(4)
  expect(await top(all(page, 'Close'))).toBe(y)
  expect(await axe(page)).toEqual([])
  await page.keyboard.press('Enter')
  await expect(all(page)).toBeFocused()
  expect(await places(page)).toEqual([])
  expect(await top(all(page))).toBe(y)
  // One by one is the same as all.
  for (const n of [1, 2, 3, 4]) await number(page, n).click()
  await expect(all(page, 'Close')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(number(page, 4)).toBeFocused()
  await expect(all(page)).toBeVisible()
  expect(said).toEqual(Array(4).fill('open'))
})

for (const [width, height] of [[1280, 500], [390, 600]] as const)
  test(`what a person presses stays where it is on the screen, at ${width} px`, async ({ page }) => {
    await visit(page, path, width, height)
    // Room to scroll on both sides, as in a long essay.
    await adjust(page, 'ubc-notes { padding-block: 60rem }')
    await page.waitForTimeout(150) // `adjust` takes our own sheet away, and the element puts it back when it draws
    const stays = async (part: Locator, press: () => Promise<void>, after = part) => {
      const y = await top(part)
      await press()
      await page.waitForTimeout(150) // a browser can move the page a little later
      expect(Math.abs(await top(after) - y)).toBeLessThanOrEqual(1)
    }
    const toTop = (part: Locator) => part.evaluate((each) => { scrollBy(0, each.getBoundingClientRect().top - 60) })
    await toTop(all(page))
    await stays(all(page), () => all(page).click(), all(page, 'Close'))
    await stays(all(page, 'Close'), () => all(page, 'Close').click(), all(page))
    await number(page, 1).click()
    await expect(item(page, 'n1')).toBeVisible()
    await toTop(number(page, 4)) // note 1 is open, above the screen
    await stays(number(page, 4), () => number(page, 4).click())
    await stays(number(page, 4), () => page.keyboard.press('Escape'))
    await stays(number(page, 4), () => number(page, 4).click())
    await stays(number(page, 4), () => item(page, 'n4').getByRole('button', { name: 'Close' }).click())
  })

test('a note that a person opens near the bottom comes into sight, with its number, and "Open all notes" moves nothing', async ({ page }) => {
  await visit(page, path, 390, 640)
  await page.locator('ubc-notes').evaluate((notes) => { notes.before(Object.assign(document.createElement('p'), { textContent: 'Read this. '.repeat(150) })) })
  const toBottom = (part: Locator) => part.evaluate((each) => { scrollBy(0, each.getBoundingClientRect().bottom - innerHeight + 10) })
  const y = () => page.evaluate(() => Math.round(scrollY))
  await toBottom(all(page))
  const before = await y()
  await all(page).press('Enter')
  await page.waitForTimeout(150)
  expect(await y()).toBe(before)
  await all(page, 'Close').press('Enter')
  await expect(item(page, 'n1')).toBeHidden()
  await toBottom(number(page, 1))
  await number(page, 1).press('Enter')
  await expect(item(page, 'n1')).toBeFocused()
  await expect(item(page, 'n1')).toBeInViewport({ ratio: 1 })
  await expect(number(page, 1)).toBeInViewport({ ratio: 1 })
  // Only as much as is needed: the note is at the bottom of the window.
  expect(await item(page, 'n1').evaluate((each) => innerHeight - each.getBoundingClientRect().bottom)).toBeLessThan(20)
})

const write = async (page: Page, article: string, quotes: string[]) => {
  await open(page, 'examples/app/smallest.html')
  await page.evaluate(([article, notes]) => { document.body.innerHTML = `<main><h1>Essay</h1><ubc-notes layout="between"><article>${article}</article><ol>${notes}</ol></ubc-notes></main>` },
    [article, quotes.map((quote, i) => `<li data-note="n${i + 1}"><blockquote>${quote}</blockquote><p>Why?</p></li>`).join('')])
  await extrasReady(page)
  await settle(page)
}

test('with no notes it says so, and has no button', async ({ page }) => {
  await write(page, '<p>Snow melts in spring.</p>', [])
  await expect(page.getByText('No notes yet')).toBeVisible()
  await expect(all(page)).toHaveCount(0)
  // The words of this note are gone, so it is at the end. It is still a note.
  await page.evaluate(() => { document.querySelector('ubc-notes')!.notes = [{ id: 'a', quote: 'in autumn', text: 'When?' }] })
  await expect(page.getByText('1 note', { exact: true })).toBeVisible()
  await expect(all(page)).toHaveCount(0)
})

test('a note on words in a list, a quotation or a table stands where a list can be', async ({ page }) => {
  await write(page, `<ul><li>Snow is <em>very white</em> in winter.<ul><li><p>Dust is dark.</p></li></ul></li></ul>
    <blockquote><p>Ice reflects light.</p><p>Water does not.</p></blockquote>
    <table><tbody><tr><td><p>Asphalt</p></td><td>0.05</td></tr></tbody></table><p>The end.</p>`, ['very white', 'Dust is dark', 'reflects light', '0.05'])
  await all(page).click()
  await settle(page)
  const where = await page.locator('li[data-note]').evaluateAll((all) => all.map((each) => {
    const list = each.parentElement!
    return [list.parentElement!.localName, list.previousSibling!.textContent!.trim(), list.nextElementSibling?.localName]
  }))
  expect(where).toEqual([['li', 'in winter.', 'ul'], ['li', 'Dust is dark2.', undefined], ['blockquote', 'Ice reflects light3.', 'p'], ['article', 'Asphalt0.054', 'p']])
  expect(await axe(page)).toEqual([])
})

test('on paper all notes show below their paragraphs, and no button of ours', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  await page.emulateMedia({ media: 'print' })
  expect(await places(page)).toHaveLength(4)
  await expect(item(page, 'n4')).toContainText('This needs a source.')
  expect(await item(page, 'n4').evaluate((each) => getComputedStyle(each, '::before').content)).toContain('4')
  await expect(page.getByRole('button', { name: /all notes|Close/ })).toHaveCount(0)
})

test('at 200% text and 320 px all notes fit, and Escape gives the focus back', async ({ page }) => {
  await visit(page, path, 320, 640)
  await adjust(page, ':root { font-size: 200% }')
  await all(page).click()
  await settle(page)
  expect(await sideways(page)).toBe(0)
  await number(page, 3).press('Enter')
  await number(page, 3).press('Enter')
  await expect(item(page, 'n3')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(number(page, 3)).toBeFocused()
  await expect(number(page, 3)).toBeInViewport()
})

test('a note that a person writes now stands below the paragraph too', async ({ page }) => {
  await write(page, '<p>Snow melts in spring.</p><p>Then it rains.</p>', ['Snow'])
  const order = await page.evaluate(async () => {
    const { between } = await import('/src/notes/between.ts' as string) as typeof import('../src/notes/between.ts')
    const element = document.createElement('div')
    element.innerHTML = '<article><p>Snow melts.</p><p>Then it rains.</p></article><ol></ol><form></form>'
    document.body.append(element)
    const [text, list, item] = element.children as unknown as HTMLElement[]
    const range = document.createRange()
    range.selectNodeContents(text!.firstChild!.firstChild!)
    const nothing = () => {}
    const layout = between.start({ element, text: text!, list: list!, open: nothing, close: nothing, changed: nothing, say: nothing })
    layout.draw([{ id: '', number: undefined, item: item!, button: undefined, range, isOpen: true }])
    return [...text!.children].map((each) => each.localName)
  })
  expect(order).toEqual(['p', 'form', 'p'])
})
