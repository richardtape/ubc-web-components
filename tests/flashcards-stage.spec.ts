// ubc-flashcards on a projector page: the card that shows fits, with large words, and the stage hears when it needs other room.
import { expect, test, type Page } from '@playwright/test'
import { checkExamples, settle, visit, words } from './pages.ts'

const path = 'examples/flashcards/projector.html'
checkExamples([path])

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

/** Nothing scrolls, nothing is outside the window, and each word is large enough for the room. */
async function expectFitted(page: Page, about: string) {
  await settle(page)
  await expect(page.locator('ubc-stage .more:visible'), about).toHaveCount(0)
  const { height, width } = page.viewportSize()!
  const box = (await page.locator('ubc-flashcards').boundingBox())!
  expect(box.y + box.height, about).toBeLessThanOrEqual(height + 1)
  for (const { text, size, left, right, top, bottom } of await words(page)) {
    expect(size, `${about}: ${text}`).toBeGreaterThanOrEqual(24)
    expect(left >= 0 && right <= width && top >= 0 && bottom <= height, `${about}: ${text} is in the window`).toBe(true)
  }
}

test('at 1280 × 720 each side of each card fits, with words of 24 px or more', async ({ page }) => {
  await visit(page, path, 1280, 720)
  for (const card of ['osmosis', 'supply', 'meiosis']) {
    await expect(page.locator(`[data-card="${card}"]`)).toHaveAttribute('data-ubc-now')
    await expectFitted(page, `${card}, question`)
    await press(page, 'Show the answer')
    await expectFitted(page, `${card}, answer`)
    await press(page, 'Next')
  }
})

test('in the layout beside, each card fits at 1280 × 720, and nothing moves when the answer comes', async ({
  page,
}) => {
  await visit(page, path, 1280, 720)
  await page.locator('ubc-flashcards').evaluate((deck) => deck.setAttribute('layout', 'beside'))
  await settle(page)
  /** Where the two sides are, and how large the words are. */
  const places = () =>
    page.locator('[data-ubc-now]').evaluate((card) =>
      [...card.children].map((each) => {
        const { x, y, width, height } = each.getBoundingClientRect()
        return { x, y, width, height, size: getComputedStyle(each).fontSize }
      }),
    )
  for (const card of ['osmosis', 'supply', 'meiosis']) {
    await expect(page.locator(`[data-card="${card}"]`)).toHaveAttribute('data-ubc-now')
    await expectFitted(page, `${card}, question`)
    const before = await places()
    expect(before[1]!.y, `${card}: the sides are beside each other`).toBe(before[0]!.y)
    await press(page, 'Show the answer')
    await expectFitted(page, `${card}, answer`)
    expect(await places(), card).toEqual(before)
    await press(page, 'Next')
  }
})

test('a long card later in the deck does not make the words of a short one small', async ({ page }) => {
  await visit(page, path, 1280, 720)
  const size = () =>
    page
      .locator('[data-ubc-now] > div')
      .evaluate((side) => parseFloat(getComputedStyle(side.querySelector('p')!).fontSize))
  const alone = await size()
  await page.locator('[data-card="meiosis"] details > div').evaluate((answer) => {
    for (let line = 1; line < 8; line++)
      answer.append(Object.assign(document.createElement('p'), { textContent: `Line ${line}` }))
  })
  await settle(page)
  expect(await size()).toBe(alone)
  await press(page, 'Next')
  await press(page, 'Next')
  await settle(page)
  expect(await size()).toBeLessThan(alone)
  await press(page, 'Previous')
  await press(page, 'Previous')
  await settle(page)
  expect(await size()).toBe(alone)
})

test('another card, another layout, and a picture that comes late, send ubc-refit, and the card fits', async ({
  page,
}) => {
  await visit(page, path, 1280, 720)
  await page.evaluate(() => {
    Object.assign(window, { refits: 0 })
    document.addEventListener('ubc-refit', () => {
      ;(window as unknown as { refits: number }).refits++
    })
  })
  const refits = () => page.evaluate(() => (window as unknown as { refits: number }).refits)
  await press(page, 'Next')
  await settle(page)
  expect(await refits()).toBe(1)
  // Another layout needs other room. The same one, written again, does not.
  for (const layout of ['beside', 'beside', 'turn']) {
    await page.locator('ubc-flashcards').evaluate((deck, name) => deck.setAttribute('layout', name), layout)
    await settle(page)
  }
  expect(await refits()).toBe(3)
  // What the app says of a card, and our own look at the cards, need no other room.
  await page.locator('[data-card="osmosis"]').evaluate((card) => card.setAttribute('data-choice', 'know'))
  await settle(page)
  expect(await refits()).toBe(3)
  let send = () => {}
  const late = new Promise<void>((done) => {
    send = done
  })
  await page.route('**/late.svg', async (route) => {
    await late
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300"/></svg>',
    })
  })
  // An author can forget the size of a picture.
  await page.locator('[data-card="supply"] img').evaluate((old) => {
    old.replaceWith(Object.assign(document.createElement('img'), { src: 'late.svg', alt: 'Two lines' }))
  })
  await settle(page)
  const before = await refits()
  send()
  await expect.poll(refits).toBe(before + 1)
  await expectFitted(page, 'with the late picture')
})

test('in the layout piles, the end fits at 1280 × 720', async ({ page }) => {
  await visit(page, path, 1280, 720)
  await page.locator('ubc-flashcards').evaluate((deck) => {
    const box = document.createElement('div')
    box.dataset.choices = ''
    for (const [value, name] of [
      ['again', 'Review again'],
      ['know', 'Know it'],
    ] as const)
      box.append(Object.assign(document.createElement('button'), { type: 'button', value, textContent: name }))
    deck.append(box)
    deck.setAttribute('layout', 'piles')
  })
  for (const pile of [/^Review again/, /^Know it/, /^Know it/]) {
    await page.getByRole('button', { name: 'Show the answer' }).press('Enter')
    await page.getByRole('button', { name: pile }).press('Enter')
  }
  await expect(page.getByRole('heading', { name: 'You have been through all the cards' })).toBeFocused()
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  await expectFitted(page, 'the end')
})
