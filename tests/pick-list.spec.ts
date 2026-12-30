import { expect, test, type Page } from '@playwright/test'
import { checkExamples, settle, sideways, tooSmall, visit } from './pages.ts'

// The layout `list` of ubc-pick: the list is always in the page, beside what is chosen, or below it in a narrow place.

const example = 'examples/pick/list.html'
checkExamples([example])

const search = (page: Page) => page.getByRole('searchbox')
const region = (page: Page) => page.getByRole('region', { name: /^List of/ })
const box = (page: Page, name: string) => page.locator('ubc-pick').getByRole('checkbox', { name })
const remove = (page: Page, name: string) => page.getByRole('button', { name: `Remove ${name}` })
const chosen = (page: Page) => page.getByRole('list', { name: 'Chosen' })
const topOf = (page: Page, name: string) => box(page, name).evaluate((each) => each.getBoundingClientRect().top)
/** Safari goes to a box or a button only with Option. */
const tab = (page: Page, browserName: string) => page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
/** Changes a sheet of the app, and keeps the sheet that the element added. */
const adjust = (page: Page, css: string) =>
  page.evaluate((css) => {
    const now = window as unknown as { own?: CSSStyleSheet }
    if (!now.own) document.adoptedStyleSheets.push((now.own = new CSSStyleSheet()))
    now.own.replaceSync(css)
  }, css)
const place = async (part: ReturnType<typeof search>) => (await part.boundingBox())!

test('beside the list when the element is wide, above it when it is narrow, and the Tab key goes the same way', async ({
  page,
  browserName,
}) => {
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

for (const [what, width, height] of [
  ['phone', 390, 844],
  ['laptop', 1440, 900],
] as const)
  test(`on a ${what}, the page does not jump under the finger`, async ({ page }) => {
    await visit(page, example, width, height)
    const press = async (name: string) => {
      const before = await topOf(page, name)
      const high = (await place(region(page))).height
      await box(page, name).click()
      await settle(page)
      expect(Math.abs((await topOf(page, name)) - before), name).toBeLessThanOrEqual(1)
      expect((await place(region(page))).height, 'a tick does not change the box').toBeCloseTo(high, 0)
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
  expect(Math.abs((await gap()) - before)).toBeLessThanOrEqual(1)
})

test('the list scrolls in its own place by keyboard, and a box with the focus is in sight there', async ({
  page,
  browserName,
}) => {
  await visit(page, example, 390, 844)
  const scrolled = () => region(page).evaluate((each) => each.scrollTop)
  await region(page).focus()
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('PageDown')
  await expect.poll(scrolled).toBeGreaterThan(100)
  // The browser scrolls smoothly for a key, and the presses below are faster than a person.
  await expect
    .poll(async () => {
      const at = await scrolled()
      await page.waitForTimeout(100)
      return (await scrolled()) - at
    })
    .toBe(0)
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

test('the box ends in the middle of a line, so a person sees that there is more', async ({ page }) => {
  /** How far the lower edge is from the middle of the nearest box, or `whole` when all of the list is in sight. */
  const edge = () =>
    region(page).evaluate((each) => {
      if (each.scrollHeight <= each.clientHeight) return 'whole'
      const end = each.getBoundingClientRect().top + each.clientTop + each.clientHeight
      const middles = [...document.querySelectorAll('ubc-pick input')]
        .map((box) => box.getBoundingClientRect())
        .filter(({ height }) => height)
        .map(({ top, height }) => top + height / 2)
      return Math.round(Math.min(...middles.map((middle) => Math.abs(middle - end))))
    })
  // In smallest.html, a fixed height ended after the last line of the first week.
  for (const path of [example, 'examples/pick/smallest.html']) {
    await visit(page, path, 390, 844)
    await page.evaluate(() => document.querySelector('ubc-pick')!.setAttribute('layout', 'list'))
    await settle(page)
    expect(await edge()).toBe(0)
    await search(page).fill('e')
    await settle(page)
    expect(await edge()).toBe(0)
    await search(page).fill('')
    await adjust(page, ':root { font-size: 150% }')
    await settle(page)
    expect(await edge()).toBe(0)
  }
  // A list that fits is as high as its lines.
  await search(page).fill('mauna')
  await settle(page)
  expect(await edge()).toBe('whole')
  expect((await place(region(page))).height).toBeLessThan(240) // half of the most
})

test('Remove moves the focus to the next one, and Enter in the search does not send the form', async ({ page }) => {
  await visit(page, example, 390, 844)
  await page.evaluate(() =>
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault()
      document.title = 'sent'
    }),
  )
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

test('a button beside a long list of what is chosen goes to the search', async ({ page, browserName }) => {
  await visit(page, example, 390, 844)
  const go = page.getByRole('button', { name: 'Search 23 courses' })
  for (const name of ['BIOL 112', 'BIOL 200', 'BIOL 230']) await box(page, name).click()
  await expect(page.locator('ubc-pick')).toContainText('Chosen: 5')
  await expect(go).toBeHidden()
  // The sixth brings the button. The page does not jump, also where the button has a line of its own.
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await settle(page)
    await box(page, 'BIOL 234').scrollIntoViewIfNeeded()
    const before = await topOf(page, 'BIOL 234')
    await box(page, 'BIOL 234').click()
    await settle(page)
    expect(Math.abs((await topOf(page, 'BIOL 234')) - before)).toBeLessThanOrEqual(1)
    await expect(go).toBeVisible()
    // Remove takes the button away again, at the top of the page. The next Remove keeps its place too.
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    const first = await place(remove(page, 'BIOL 121'))
    if (width === 390) {
      await remove(page, 'BIOL 234').click()
      await expect(go).toBeHidden()
      await settle(page)
      expect(Math.abs((await place(remove(page, 'BIOL 121'))).y - first.y)).toBeLessThanOrEqual(1)
    }
  }
  expect(await sideways(page)).toBe(0)
  expect(await tooSmall(page)).toEqual([])

  await page.setViewportSize({ width: 320, height: 600 })
  await page.evaluate(() => {
    const header = document.createElement('div')
    header.className = 'fixed'
    document.body.append(header)
  })
  await adjust(page, '.fixed { position: fixed; inset: 0 0 auto; block-size: 70px; background: navy }')
  await region(page).evaluate((each) => each.scrollTo(0, 200))
  await go.focus()
  await tab(page, browserName)
  await expect(remove(page, 'BIOL 121')).toBeFocused()
  await go.focus()
  await page.keyboard.press('Enter')
  await expect(search(page)).toBeFocused()
  expect((await place(page.locator('ubc-pick').getByText('Search 23 courses').last())).y).toBeGreaterThanOrEqual(70)
  await expect(search(page)).toBeInViewport({ ratio: 1 })
  await expect(box(page, 'BIOL 112')).toBeInViewport({ ratio: 1 })

  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(go).toBeHidden()
})

test('a page that opens with many chosen has the button with its words, also when a server searches', async ({
  page,
}) => {
  await visit(page, example, 390, 844)
  const again = (isServer: boolean) =>
    page.evaluate((isServer) => {
      const old = document.querySelector('ubc-pick')!,
        copy = document.createElement('ubc-pick')
      for (const { name, value } of old.attributes) copy.setAttribute(name, value)
      copy.append(...old.querySelectorAll(':scope > fieldset'))
      copy.querySelectorAll('input').forEach((input, at) => {
        input.checked = at < 8
      })
      if (isServer)
        copy.insertAdjacentHTML(
          'afterbegin',
          '<div slot="find"><label>Search <input type="search" name="words"></label></div>',
        )
      old.replaceWith(copy)
    }, isServer)
  await again(false)
  await expect(page.getByRole('button', { name: 'Search 23 courses', exact: true })).toBeVisible()
  await again(true)
  await expect(page.getByRole('button', { name: 'Search courses', exact: true })).toBeVisible()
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
