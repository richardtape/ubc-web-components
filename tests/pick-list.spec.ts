import { expect, test, type Page } from '@playwright/test'
import { adjust, checkExamples, settle, sideways, tooSmall, visit } from './pages.ts'

// The layout `list` of ubc-pick: the list is always in the page, beside what is chosen, or below it in a narrow place.

const example = 'examples/pick/list.html'
checkExamples([example])

const search = (page: Page) => page.getByRole('searchbox')
const region = (page: Page) => page.getByRole('region', { name: 'List of courses' })
const box = (page: Page, name: string) => page.locator('ubc-pick').getByRole('checkbox', { name })
const remove = (page: Page, name: string) => page.getByRole('button', { name: `Remove ${name}` })
const chosen = (page: Page) => page.getByRole('list', { name: 'Chosen' })
const topOf = (page: Page, name: string) => box(page, name).evaluate((each) => each.getBoundingClientRect().top)
/** Safari goes to a box or a button only with Option. */
const tab = (page: Page, browserName: string) => page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
const place = async (part: ReturnType<typeof search>) => (await part.boundingBox())!

test('beside the list when the element is wide, above it when it is narrow, and the Tab key goes the same way', async ({ page, browserName }) => {
  await visit(page, example)
  await expect(page.locator('ubc-pick')).toContainText('Chosen: 2')
  let [find, mine] = [await place(search(page)), await place(chosen(page))]
  expect(mine.x).toBeGreaterThan(find.x + find.width)
  await search(page).focus()
  await tab(page, browserName)
  await expect(region(page)).toBeFocused()
  await tab(page, browserName)
  await expect(box(page, 'BIOL 112')).toBeFocused()

  // The window is as wide as before. Only the column of the element is narrow. The person keeps the focus.
  for (const part of [box(page, 'BIOL 112'), remove(page, 'MATH 100')]) {
    await adjust(page, '')
    await settle(page)
    await part.focus()
    await adjust(page, 'ubc-pick { max-inline-size: 24rem }')
    await settle(page)
    await expect(part).toBeFocused()
  }
  ;[find, mine] = [await place(search(page)), await place(chosen(page))]
  expect(mine.y + mine.height).toBeLessThan(find.y)
  await tab(page, browserName)
  await expect(search(page)).toBeFocused()
})

for (const [what, width, height] of [['phone', 390, 844], ['laptop', 1440, 900]] as const)
  test(`on a ${what}, the page does not jump under the finger`, async ({ page }) => {
    await visit(page, example, width, height)
    const press = async (name: string) => {
      const before = await topOf(page, name)
      await box(page, name).click()
      await settle(page)
      expect(Math.abs(await topOf(page, name) - before), name).toBeLessThanOrEqual(1)
    }
    // At the top of the page there is no room to scroll back.
    await search(page).fill('biol')
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await press('BIOL 121')
    await search(page).fill('')
    // In the middle of the page.
    await box(page, 'CPSC 110').scrollIntoViewIfNeeded()
    for (const name of ['CPSC 110', 'CPSC 121', 'CPSC 110']) await press(name)
    await expect(page.locator('ubc-pick')).toContainText('Chosen: 2')

    // The next Remove comes to the place of the one that is gone.
    await remove(page, 'MATH 100').scrollIntoViewIfNeeded()
    const before = await place(remove(page, 'MATH 100'))
    await remove(page, 'MATH 100').click()
    await settle(page)
    expect(Math.abs((await place(remove(page, 'CPSC 121'))).y - before.y)).toBeLessThanOrEqual(1)

    // An error above the list goes away with the tick.
    await remove(page, 'CPSC 121').click()
    await page.getByRole('button', { name: 'Save your courses' }).click()
    await expect(page.locator('.ubc-error')).toBeVisible()
    await settle(page)
    await press('BIOL 112')
    await expect(page.locator('.ubc-error')).toHaveCount(0)
  })

test('on a phone, in the middle of the page, the next Remove comes under the finger', async ({ page }) => {
  await visit(page, example, 390, 600)
  for (const name of ['BIOL 112', 'BIOL 200', 'BIOL 230']) await box(page, name).click()
  await page.evaluate(() => scrollTo({ top: 160, behavior: 'instant' })) // there is room to scroll back, more than one row
  const before = await place(remove(page, 'MATH 100'))
  await remove(page, 'MATH 100').click()
  await settle(page)
  expect(Math.abs((await place(remove(page, 'BIOL 112'))).y - before.y)).toBeLessThanOrEqual(1)
})

test('on a phone, the room that a tick leaves at the top of the page goes when the person types', async ({ page }) => {
  await visit(page, example, 390, 844)
  const gap = async () => {
    const list = await place(chosen(page))
    return (await place(search(page))).y - list.y - list.height
  }
  const before = await gap()
  await box(page, 'BIOL 121').click()
  await settle(page)
  expect(await gap()).toBeGreaterThan(before + 40)
  await search(page).fill('b')
  expect(Math.abs(await gap() - before)).toBeLessThanOrEqual(1)
})

test('the list scrolls in its own place by keyboard, and a box with the focus is in sight there', async ({ page, browserName }) => {
  await visit(page, example, 390, 844)
  const scrolled = () => region(page).evaluate((each) => each.scrollTop)
  await region(page).focus()
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('PageDown')
  await expect.poll(scrolled).toBeGreaterThan(100)
  expect(await page.evaluate(() => scrollY)).toBe(before)
  for (let i = 0; i < 23; i++) await tab(page, browserName)
  await expect(box(page, 'WRDS 150')).toBeFocused()
  const [list, last] = [await place(region(page)), await place(box(page, 'WRDS 150'))]
  expect(last.y).toBeGreaterThan(list.y)
  expect(last.y + last.height).toBeLessThan(list.y + list.height)
  expect(last.y + last.height).toBeLessThan(844)
  // What another search finds shows from its start.
  await search(page).fill('a')
  await expect.poll(scrolled).toBe(0)
})

test('Remove moves the focus to the next one, and Enter in the search does not send the form', async ({ page }) => {
  await visit(page, example, 390, 844)
  await page.evaluate(() => document.querySelector('form')!.addEventListener('submit', (event) => { event.preventDefault(); document.title = 'sent' }))
  await box(page, 'STAT 200').check()
  await remove(page, 'MATH 100').focus()
  await page.keyboard.press('Enter')
  await expect(remove(page, 'STAT 200')).toBeFocused()
  await expect(remove(page, 'STAT 200')).toBeInViewport({ ratio: 1 })
  for (const left of [1, 0]) {
    await page.keyboard.press('Enter')
    await expect(page.locator('ubc-pick')).toContainText(`Chosen: ${left}`)
  }
  await expect(search(page)).toBeFocused()
  await search(page).fill('stat')
  await page.keyboard.press('Enter')
  await box(page, 'STAT 200').check()
  await search(page).press('Enter')
  await expect(page).not.toHaveTitle('sent')
  await page.getByRole('button', { name: 'Save your courses' }).click()
  await expect(page).toHaveTitle('sent')
})

test('200% text at 320 px: the search, a box and Remove are in reach', async ({ page }) => {
  await visit(page, example, 320, 640)
  await adjust(page, ':root { font-size: 200% }')
  await settle(page)
  expect(await sideways(page)).toBe(0)
  expect(await tooSmall(page)).toEqual([])
  // The page can still scroll with a finger beside the list, above it or below it.
  expect((await place(region(page))).height).toBeLessThan(640 * 0.7)
  for (const part of [search(page), box(page, 'CHEM 233'), remove(page, 'BIOL 121')]) {
    await part.focus()
    await expect(part).toBeInViewport({ ratio: 1 })
  }
  expect(await region(page).evaluate((each) => each.scrollWidth - each.clientWidth)).toBe(0)
})
