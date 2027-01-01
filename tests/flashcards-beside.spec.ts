// The layout `beside`: the question stays, and the answer has a place of its own. Nobody finds the answer there too early.
import { expect, test, type Page } from '@playwright/test'
import {
  addStyles,
  button,
  cardOf,
  deck,
  loud,
  loudPoints,
  place,
  read,
  side,
  slow,
  slowly,
  start,
  still,
  three,
} from './flashcards-deck.ts'
import { checkExamples, settle, sideways } from './pages.ts'

checkExamples(['examples/flashcards/beside.html'])

const think = 'Think first. Then show the answer.'

const setLayout = (page: Page, layout: string) =>
  deck(page).evaluate((element, value) => element.setAttribute('layout', value), layout)

/** A page with these cards, in the layout `beside`. */
async function open(page: Page, cards = three, width = 1200, height = 900, after = '') {
  await start(page, cards, width, height, after)
  await setLayout(page, 'beside')
  await settle(page)
  await expect(deck(page)).toHaveAttribute('data-ubc-layout', 'beside')
}

/** Where the two sides of the card are, and how they stand. */
const places = (page: Page) =>
  page.locator('[data-ubc-now]').evaluate((card) => {
    const [question, answer] = [...card.children].map((each) => {
      const { left, top, width, height } = each.getBoundingClientRect()
      return { left, top: top + scrollY, width, height, transform: getComputedStyle(each).transform }
    })
    return { question: question!, answer: answer!, transform: getComputedStyle(card).transform }
  })

test('the question stays when the answer comes, and nothing moves or turns', async ({ page }) => {
  await open(page)
  const before = await places(page)
  expect(await read(page)).toContain('Question a')
  expect(await read(page)).toContain(think)
  expect(await read(page)).not.toContain('Secret')
  await button(page, 'Show the answer').click()
  await expect(side(page, 'Answer')).toBeFocused()
  expect(await read(page)).toContain('Question a')
  expect(await read(page)).toContain('Secret a')
  expect(await read(page)).not.toContain(think)
  expect(await places(page)).toEqual(before)
  expect([before.transform, before.question.transform, before.answer.transform]).toEqual(['none', 'none', 'none'])
  await button(page, 'Hide the answer').press('Enter') // a click so soon would be the second one of a double click
  await expect(side(page, 'Question')).toBeFocused()
  expect(await read(page)).toContain(think)
  expect(await read(page)).not.toContain('Secret')
})

test('the tree that Chromium gives to a screen reader has our words, and no answer before the press', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium gives this tree to a test')
  await open(page)
  const client = await page.context().newCDPSession(page)
  const tree = async () => JSON.stringify(await client.send('Accessibility.getFullAXTree'))
  expect(await tree()).toContain(think)
  expect(await tree()).not.toContain('Secret')
  await button(page, 'Show the answer').click()
  await settle(page)
  expect(await tree()).toContain('Question a')
  expect(await tree()).toContain('Secret a')
  expect(await tree()).not.toContain(think)
})

test('a press on the place of the answer shows it. Then a press on the card does nothing, and Space hides it', async ({
  page,
}) => {
  await open(page)
  const { answer } = await places(page)
  const press = () => page.mouse.click(answer.left + answer.width / 2, answer.top + answer.height - 20)
  await press()
  await expect(side(page, 'Answer')).toBeFocused()
  await press()
  await page.getByText('Question a').click()
  await expect(side(page, 'Answer')).toHaveCount(1)
  await side(page, 'Answer').focus()
  await page.keyboard.press('Space')
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Answer')).toHaveCount(0)
})

test('the sides are beside each other from 44em, and else the answer is below', async ({ page }) => {
  await open(page)
  const wide = await places(page)
  expect(wide.answer.top).toBe(wide.question.top)
  expect(wide.answer.left).toBeGreaterThan(wide.question.left + wide.question.width)
  for (const width of [800, 320]) {
    // The deck decides, and not the window: at 800 px it stands in a narrow part of the page.
    if (width === 800) await addStyles(page, 'ubc-flashcards { max-inline-size: 43em !important }')
    await page.setViewportSize({ width, height: 700 })
    await settle(page)
    const { question, answer } = await places(page)
    expect(answer.top).toBeGreaterThanOrEqual(question.top + question.height)
    expect(answer.left).toBe(question.left)
    expect(await sideways(page)).toBe(0)
  }
})

test('nobody sees an answer before the press, on a new card, or on a card that comes back', async ({ page }) => {
  await open(page)
  await addStyles(page, loud + slow)
  await still(page)
  expect(await loudPoints(page), 'before the press').toBe(0)
  await button(page, 'Show the answer').click()
  await still(page)
  expect(await loudPoints(page), 'the test can see an answer').toBeGreaterThan(10_000)
  /** Presses a button, and stops each animation where it begins. */
  const press = (name: string) =>
    deck(page).evaluate((element, part) => {
      element.shadowRoot!.querySelector<HTMLButtonElement>(part)!.click()
      for (const each of document.getAnimations()) each.pause()
    }, name)
  for (const name of ['.next', '.previous', '.turn', '.back']) {
    await press(name)
    if (name !== '.turn') expect(await loudPoints(page), `after ${name}`).toBe(0)
  }
})

test('on a phone a person sees the start of the answer, and the page moves only when it must', async ({ page }) => {
  const lines = Array.from({ length: 40 }, (_, at) => `<p>Line ${at + 1}</p>`).join('')
  await open(page, cardOf('a', '<p>Tell all</p>', lines) + cardOf('b', lines, '<p>A short answer</p>'), 390, 700)
  const first = page.getByText('Line 1', { exact: true })
  await button(page, 'Show the answer').click() // far below the start of the answer
  await expect(first.nth(0)).toBeInViewport({ ratio: 1 })
  await button(page, 'Hide the answer').press('Enter')
  await expect(page.getByText('Tell all')).toBeInViewport({ ratio: 1 })
  // The start is in sight now, so nothing moves.
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('Space')
  await expect(side(page, 'Answer')).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(before)
  // The answer is below a very long question. The page goes down, and only as far as it must.
  await page.keyboard.press('ArrowRight')
  await expect(side(page, 'Question')).toBeFocused()
  await page.keyboard.press('Space')
  const answer = page.getByText('A short answer')
  await expect(answer).toBeInViewport({ ratio: 1 })
  expect((await answer.boundingBox())!.y).toBeGreaterThan(350)
})

test('on a phone a person sees the top of an answer that begins with a very long table', async ({ page }) => {
  const rows = Array.from({ length: 30 }, (_, at) => `<tr><th scope="row">Row ${at + 1}</th><td>Words</td></tr>`).join(
    '',
  )
  await open(page, cardOf('a', '<p>Tell all</p>', `<table><tbody>${rows}</tbody></table>`), 390, 750)
  await button(page, 'Show the answer').click() // below the table, so its top is above the screen
  await expect(side(page, 'Answer')).toBeFocused()
  await expect(page.getByText('Row 1', { exact: true })).toBeInViewport({ ratio: 1 })
})

test('a double click on a button counts one time, and a key never waits', async ({ page }) => {
  await open(page)
  await deck(page).evaluate((element) => {
    const sides: string[] = []
    Object.assign(window, { sides })
    element.addEventListener('ubc-flip', (event) => sides.push((event as CustomEvent<{ side: string }>).detail.side))
  })
  const sides = () => page.evaluate(() => (window as unknown as { sides: string[] }).sides)
  // "Hide the answer" comes in the same place, so the second click is on that button.
  const box = (await button(page, 'Show the answer').boundingBox())!
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, slowly)
  await expect(side(page, 'Answer')).toHaveCount(1)
  expect(await sides()).toEqual(['back'])
  await side(page, 'Answer').focus() // the second click left it on the button
  await page.keyboard.press('Space')
  await button(page, 'Show the answer').press('Enter')
  await button(page, 'Hide the answer').press('Enter')
  expect(await sides()).toEqual(['back', 'front', 'back', 'front'])
})

test('a card with one side has the place alone', async ({ page }) => {
  await open(page, cardOf('a', '<p>Only this</p>') + cardOf('b', '<p>Two</p>', '<p>Secret</p>'))
  const { card, question } = await page.locator('[data-ubc-now]').evaluate((item) => ({
    card: item.getBoundingClientRect().toJSON() as DOMRect,
    question: item.children[0]!.getBoundingClientRect().toJSON() as DOMRect,
  }))
  expect(question).toEqual(card)
  expect(await read(page)).not.toContain(think)
  await expect(button(page, 'Show the answer')).toHaveCount(0)
})

test('the app changes the layout at any time, and the card, its side and its choices stay', async ({ page }) => {
  const choices = '<div data-choices><button type="button" value="know">Know it</button></div>'
  await open(page, three, 1200, 900, choices)
  await button(page, 'Show the answer').click()
  await button(page, 'Know it').press('Enter') // a click so soon would be the second one of a double click
  await place(page, 'Card 2 of 3')
  await setLayout(page, 'turn')
  await expect(deck(page)).toHaveAttribute('data-ubc-layout', 'turn')
  expect(await read(page)).not.toContain(think)
  await button(page, 'Show the answer').press('Enter') // as above
  /** Changes the layout, and says what moves in the first frame after that. */
  const change = async (layout: string) => {
    await setLayout(page, layout)
    await expect(deck(page)).toHaveAttribute('data-ubc-layout', layout)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    await place(page, 'Card 2 of 3')
    await expect(side(page, 'Answer')).toBeFocused()
    await expect(button(page, 'Know it')).toBeVisible()
  }
  await still(page)
  await change('beside')
  await expect(side(page, 'Question')).toHaveText('Question b')
  await change('turn')
  await expect(side(page, 'Question')).toHaveCount(0)
  // The focus is on the question, which goes out of reach.
  await change('beside')
  await side(page, 'Question').focus()
  await change('turn')
  const kept = await deck(page).evaluate((element) => {
    let sent: unknown
    element.addEventListener('ubc-end', (event) => (sent = (event as CustomEvent).detail))
    const next = element.shadowRoot!.querySelector<HTMLButtonElement>('.next')!
    next.click()
    next.click()
    return sent
  })
  expect(kept).toEqual({ choices: [{ id: 'a', value: 'know' }] })
})

test('the app can write its own words for the place of the answer', async ({ page }) => {
  await open(page)
  await deck(page).evaluate((element) =>
    Object.assign(element, { words: { think: 'Réfléchissez d’abord.', hide: 'Cacher la réponse' } }),
  )
  await expect.poll(() => read(page)).toContain('Réfléchissez d’abord.')
  await button(page, 'Show the answer').click()
  await expect(button(page, 'Cacher la réponse')).toBeVisible()
})

test('a card that leaves the deck is ordinary HTML again', async ({ page }) => {
  await open(page)
  const html = await page.locator('[data-card="a"]').evaluate((card) => {
    const list = document.createElement('ul')
    document.querySelector('ubc-flashcards')!.after(list)
    list.append(card)
    return new Promise<string>((done) => setTimeout(() => done(card.outerHTML)))
  })
  expect(html).toBe(cardOf('a', '<p>Question a</p>', '<p>Secret a</p>'))
})
