// One card that turns: how a person turns it and moves, and that nobody finds the answer before the turn.
import { expect, test, type Page } from '@playwright/test'
import { checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const path = 'examples/flashcards/smallest.html'
checkExamples([path])

const deck = (page: Page) => page.locator('ubc-flashcards')
const side = (page: Page, name: 'Question' | 'Answer') => deck(page).getByRole('group', { name, exact: true })
const button = (page: Page, name: string) => deck(page).getByRole('button', { name, exact: true })
const place = (page: Page, words: string) => expect(deck(page).getByText(words, { exact: true })).toBeVisible()

/** Adds a sheet after those of the page, as an app does. */
const addStyles = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets.push(sheet)
  }, css)

const cardOf = (id: string, question: string, answer?: string) =>
  `<li data-card="${id}"><div>${question}</div>${answer === undefined ? '' : `<details><summary>Show the answer</summary><div>${answer}</div></details>`}</li>`
const three = ['a', 'b', 'c'].map((id) => cardOf(id, `<p>Question ${id}</p>`, `<p>Secret ${id}</p>`)).join('')

/** Opens a page with these cards in place of those of the example. */
async function start(page: Page, cards = three, width = 1200, height = 900) {
  await visit(page, path, width, height)
  await deck(page).evaluate((old, html) => {
    const fresh = document.createElement('ubc-flashcards')
    fresh.innerHTML = `<ol>${html}</ol>`
    old.replaceWith(fresh)
  }, cards)
  await settle(page)
}

/** What a screen reader gets. */
const read = (page: Page) => deck(page).ariaSnapshot()

test('the answer is closed before the script, and opens without it', async ({ page }) => {
  await visit(page, path, 390, 844, false)
  const answer = page.getByText('Water moves through a membrane')
  await expect(answer).toBeHidden()
  await page.getByText('Show the answer').first().click()
  await expect(answer).toBeVisible()
  expect(await tooSmall(page)).toEqual([])
})

const ways: [string, (page: Page) => Promise<void>][] = [
  [
    'the button',
    (page) =>
      deck(page)
        .getByRole('button', { name: /^Show the / })
        .click(),
  ],
  // The middle of the card, wherever its words are.
  [
    'a press on the card',
    async (page) => {
      const box = (await page.locator('[data-ubc-now]').boundingBox())!
      await page.mouse.click(box.x + box.width / 2, box.y + 20)
    },
  ],
  [
    'Space',
    async (page) => {
      await page.locator('[data-ubc-now] > :not([inert])').focus()
      await page.keyboard.press('Space')
    },
  ],
]
for (const [way, turn] of ways)
  test(`a person turns a card by ${way}, and back`, async ({ page }) => {
    await start(page)
    expect(await read(page)).toContain('Question a')
    expect(await read(page)).not.toContain('Secret')
    await turn(page)
    await expect(side(page, 'Answer')).toBeFocused()
    expect(await read(page)).toContain('Secret a')
    expect(await read(page)).not.toContain('Question a')
    await still(page)
    await turn(page)
    await expect(side(page, 'Question')).toBeFocused()
    expect(await read(page)).toContain('Question a')
    expect(await read(page)).not.toContain('Secret')
  })

/** The turn is at its end. */
const still = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.getAnimations().length), { message: 'it turns' }).toBe(0)

test('the page opens on the first question, and the element takes no focus', async ({ page }) => {
  await visit(page, path)
  await expect(side(page, 'Question')).toHaveCount(1)
  await place(page, 'Card 1 of 3')
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
})

test('each answer is out of reach at the moment that it opens, also in a card that comes later', async ({ page }) => {
  await page.addInitScript(() => {
    const found: string[] = []
    Object.assign(window, { found, opened: 0 })
    new MutationObserver((records) => {
      for (const { target } of records) {
        const answer = target as HTMLDetailsElement
        if (!answer.open) continue
        ;(window as unknown as { opened: number }).opened++
        const { backfaceVisibility, visibility } = getComputedStyle(answer)
        if (!answer.inert) found.push('not inert')
        if (backfaceVisibility !== 'hidden' && visibility !== 'hidden') found.push('in sight')
      }
    }).observe(document, { attributes: true, attributeFilter: ['open'], subtree: true })
  })
  const seen = () =>
    page.evaluate(() => {
      const { found, opened } = window as unknown as { found: string[]; opened: number }
      return { found, opened }
    })
  await visit(page, path)
  expect(await seen()).toEqual({ found: [], opened: 3 })
  await deck(page).evaluate(
    (element, html) => {
      // In a frame, so the next drawing of the browser comes before the next frame of the element.
      return new Promise<void>((done) =>
        requestAnimationFrame(() => {
          element.querySelector('ol')!.insertAdjacentHTML('beforeend', html)
          done()
        }),
      )
    },
    cardOf('late', '<p>Question late</p>', '<p>Secret late</p>'),
  )
  expect(await seen()).toEqual({ found: [], opened: 4 })
  expect(await read(page)).not.toContain('Secret late')
  await place(page, 'Card 1 of 4')
})

test('the tree that Chromium gives to a screen reader has no answer before the turn', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium gives this tree to a test')
  await start(page)
  const client = await page.context().newCDPSession(page)
  const tree = async () => JSON.stringify(await client.send('Accessibility.getFullAXTree'))
  expect(await tree()).toContain('Question a')
  expect(await tree()).not.toContain('Secret')
  await button(page, 'Show the answer').click()
  await settle(page)
  expect(await tree()).toContain('Secret a')
  expect(await tree()).not.toContain('Question a')
  await button(page, 'Next').click()
  await settle(page)
  expect(await tree()).toContain('Question b')
  expect(await tree()).not.toContain('Secret')
})

test('Tab never reaches the side that nobody sees', async ({ page }) => {
  const link = (words: string) => `<p><a href="#x">${words}</a></p>`
  await start(
    page,
    cardOf('a', link('In the question'), link('In the answer')) + cardOf('b', link('Later'), link('Last')),
  )
  const reached = async () => {
    const all: string[] = []
    for (let press = 0; press < 10; press++) {
      await page.keyboard.press('Tab')
      all.push(await page.evaluate(() => document.activeElement?.textContent.trim() ?? ''))
    }
    return all
  }
  // Safari goes to a link by Tab only with a setting of the Mac, so this looks for what must not come.
  for (const words of await reached()) expect(['In the answer', 'Later', 'Last']).not.toContain(words)
  await button(page, 'Show the answer').click()
  for (const words of await reached()) expect(['In the question', 'Later', 'Last']).not.toContain(words)
})

test('a press on a link or a field, or the end of a selection, does not turn the card', async ({ page }) => {
  await start(
    page,
    cardOf(
      'a',
      '<p>These are words to select in a card</p><p><a href="#x">A link</a></p><label>A label <input></label><p><button type="button">A button</button></p>',
      '<p>Secret</p>',
    ),
  )
  await page.getByRole('link', { name: 'A link' }).click()
  await page.getByRole('textbox').click()
  await page.getByText('A label').click()
  await page.getByRole('button', { name: 'A button' }).click()
  await expect(side(page, 'Question')).toBeVisible()
  const words = (await page.getByText('These are words').boundingBox())!
  await page.mouse.move(words.x + words.width / 2 - 60, words.y + words.height / 2)
  await page.mouse.down()
  await page.mouse.move(words.x + words.width / 2 + 60, words.y + words.height / 2, { steps: 5 })
  await page.mouse.up()
  expect(await page.evaluate(() => String(getSelection()).length)).toBeGreaterThan(3)
  await expect(side(page, 'Question')).toHaveCount(1)
  // A press beside the words takes the selection away, and turns the card.
  const card = (await side(page, 'Question').boundingBox())!
  await page.mouse.click(card.x + 8, card.y + card.height / 2)
  await expect(side(page, 'Answer')).toBeFocused()
})

test('Previous and Next move, and a new card shows its question', async ({ page }) => {
  await start(page)
  await expect(button(page, 'Previous')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'Previous').click({ force: true })
  await place(page, 'Card 1 of 3')
  await button(page, 'Show the answer').click()
  await button(page, 'Next').click()
  await place(page, 'Card 2 of 3')
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Question')).toHaveText('Question b')
  await expect(button(page, 'Previous')).not.toHaveAttribute('aria-disabled')
  await button(page, 'Previous').click()
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Question')).toHaveText('Question a')
  expect(await read(page)).not.toContain('Secret')
})

test('the arrows on a side move, also in a page from right to left, and never in a field', async ({ page }) => {
  await start(page, cardOf('a', '<p>One</p><input aria-label="Notes">', '<p>Secret</p>') + three)
  await side(page, 'Question').focus()
  await page.keyboard.press('ArrowRight')
  await expect(side(page, 'Question')).toHaveText('Question a')
  await expect(side(page, 'Question')).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowLeft') // from an answer too
  await place(page, 'Card 1 of 4')
  await page.getByRole('textbox', { name: 'Notes' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await place(page, 'Card 1 of 4')
  await expect(side(page, 'Question')).toHaveCount(1)
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl'
  })
  await side(page, 'Question').focus()
  await page.keyboard.press('ArrowLeft')
  await place(page, 'Card 2 of 4')
  await page.keyboard.press('ArrowRight')
  await place(page, 'Card 1 of 4')
  await page.keyboard.press('Alt+ArrowLeft') // it is Back in a browser
  await place(page, 'Card 1 of 4')
})

test('Next on the last card says so one time, and stops until the person moves', async ({ page }) => {
  await start(page)
  await deck(page).evaluate((element) => {
    const said: string[] = []
    Object.assign(window, { said })
    new MutationObserver(() => said.push(element.shadowRoot!.querySelector('[role=status]')!.textContent)).observe(
      element.shadowRoot!.querySelector('[role=status]')!,
      { childList: true, characterData: true, subtree: true },
    )
  })
  const status = deck(page).getByRole('status')
  await button(page, 'Next').click()
  await button(page, 'Next').click()
  await place(page, 'Card 3 of 3')
  await expect(button(page, 'Next')).not.toHaveAttribute('aria-disabled')
  await expect(status).toHaveText('')
  await button(page, 'Next').focus() // by keyboard, because Safari gives no focus to a button that a mouse presses
  await page.keyboard.press('Enter')
  await expect(status).toHaveText('That was the last card.')
  await expect(button(page, 'Next')).toHaveAttribute('aria-disabled', 'true')
  await expect(button(page, 'Next')).toBeFocused()
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual(['That was the last card.'])
  await button(page, 'Previous').click()
  await expect(status).toHaveText('')
  await expect(button(page, 'Next')).not.toHaveAttribute('aria-disabled')
})

test('the app hears a turn, a move and the end, and nothing before a person does something', async ({ page }) => {
  await visit(page, path)
  await page.evaluate(
    (cards) => {
      const heard: unknown[] = []
      Object.assign(window, { heard })
      for (const name of ['ubc-flip', 'ubc-card', 'ubc-end'])
        document.addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail]))
      document.querySelector('ubc-flashcards ol')!.innerHTML = cards
    },
    cardOf('a', '<p>A</p>', '<p>1</p>') + cardOf('b', '<p>B</p>').replace('<li', '<li data-choice="know"'),
  )
  await settle(page)
  const heard = () => page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)
  expect(await heard()).toEqual([])
  await button(page, 'Show the answer').click()
  await button(page, 'Show the question').click()
  await button(page, 'Next').click()
  await button(page, 'Next').click()
  expect(await heard()).toEqual([
    ['ubc-flip', { id: 'a', side: 'back' }],
    ['ubc-flip', { id: 'a', side: 'front' }],
    ['ubc-card', { id: 'b' }],
    ['ubc-end', { choices: [{ id: 'b', value: 'know' }] }],
  ])
})

/** Presses the button that turns, in the page, and stops the turn in its middle. It gives how far the card is: 1 is the question, -1 the answer. */
const halfTurn = (page: Page) =>
  deck(page).evaluate((element) => {
    element.shadowRoot!.querySelector<HTMLButtonElement>('.turn')!.click()
    for (const turn of document.getAnimations()) {
      turn.pause()
      turn.currentTime = 150
    }
    return new DOMMatrix(getComputedStyle(element.querySelector('[data-ubc-now]')!).transform).m11
  })

test('a second press in the middle of a turn turns it back from there', async ({ page }) => {
  await start(page)
  const middle = await halfTurn(page)
  expect(Math.abs(middle)).toBeLessThan(0.98)
  const { count, from } = await deck(page).evaluate((element) => {
    element.shadowRoot!.querySelector<HTMLButtonElement>('.turn')!.click()
    const turns = (document.getAnimations() as CSSTransition[]).filter(
      (each) => each.transitionProperty === 'transform',
    )
    for (const turn of turns) {
      turn.pause()
      turn.currentTime = 0
    }
    const card = element.querySelector('[data-ubc-now]')!
    const from = new DOMMatrix(getComputedStyle(card).transform).m11
    for (const turn of turns) turn.play()
    return { count: turns.length, from }
  })
  expect(count).toBe(1)
  expect(Math.abs(from - middle)).toBeLessThan(0.02)
  await expect(side(page, 'Question')).toBeFocused()
  expect(await read(page)).not.toContain('Secret')
  await still(page)
})

test('a card with one side has no button to turn, and Space and a press do nothing', async ({ page }) => {
  await start(page, cardOf('a', '<p>Only this</p>') + cardOf('b', '<p>Two</p>', '<p>Secret</p>'))
  await expect(button(page, 'Show the answer')).toHaveCount(0)
  await page.getByText('Only this').click()
  await side(page, 'Question').focus()
  await page.keyboard.press('Space')
  await expect(side(page, 'Question')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(button(page, 'Show the answer')).toBeVisible()
})

for (const width of [1200, 390])
  test(`the buttons stay in their place at ${width} px`, async ({ page }) => {
    await visit(page, path, width)
    const tops = () =>
      deck(page).evaluate((element) =>
        [...element.shadowRoot!.querySelectorAll('button')].map((each) => each.getBoundingClientRect().top + scrollY),
      )
    const first = await tops()
    expect(first).toHaveLength(3)
    for (let at = 0; at < 3; at++) {
      for (const name of ['Show the answer', 'Show the question']) {
        for (const [index, top] of (await tops()).entries()) expect(Math.abs(top - first[index]!)).toBeLessThan(1)
        await button(page, name).click()
        await still(page)
      }
      await button(page, 'Next').click()
    }
  })

test('on a very high card, a person sees the question when it comes, and the start of the answer after the turn', async ({
  page,
}) => {
  const lines = Array.from({ length: 30 }, (_, at) => `<p>Line ${at + 1} of a long answer</p>`).join('')
  await start(page, three + cardOf('tall', '<p>Tell all</p>', lines), 320, 640)
  for (let at = 0; at < 3; at++) await button(page, 'Next').click()
  await expect(page.getByText('Tell all')).toBeInViewport({ ratio: 1 })
  await button(page, 'Show the answer').click() // it scrolls to the button first, far below
  await expect(page.getByText('Line 1 of a long answer')).toBeInViewport({ ratio: 1 })
  // Turned back, it is the same.
  await still(page)
  await button(page, 'Show the question').click()
  await expect(page.getByText('Tell all')).toBeInViewport({ ratio: 1 })
  // In a card of the usual height, the words are in the middle.
  await start(page)
  const off = await page.getByText('Question a').evaluate((words) => {
    const [a, b] = [words.getBoundingClientRect(), words.closest('li')!.getBoundingClientRect()]
    return Math.abs(a.top + a.bottom - b.top - b.bottom) / 2
  })
  expect(off).toBeLessThan(2)
})

test('a card much taller than the others is not cut, at 320 px with text of 200%', async ({ page }) => {
  const lines = Array.from({ length: 60 }, (_, at) => `<p>Line ${at + 1} of a long answer</p>`).join('')
  await start(page, three + cardOf('tall', '<p>Tell all</p>', lines), 320, 640)
  await addStyles(page, ':root { font-size: 200% }')
  await settle(page)
  const height = () => page.locator('ubc-flashcards > ol').evaluate((list) => list.getBoundingClientRect().height)
  const usual = await height()
  expect(await sideways(page)).toBe(0)
  for (let at = 0; at < 3; at++) await button(page, 'Next').click()
  expect(await height()).toBeGreaterThan(usual + 1000)
  await expect(page.getByText('Tell all')).toBeInViewport()
  await button(page, 'Show the answer').click()
  await still(page)
  expect(await sideways(page)).toBe(0)
  const last = page.getByText('Line 60 of a long answer')
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport({ ratio: 1 })
  const cut = await last.evaluate((line) => {
    const side = line.closest('details')!.getBoundingClientRect()
    return line.getBoundingClientRect().bottom - side.bottom
  })
  expect(cut).toBeLessThan(0)
  for (const name of ['Show the question', 'Previous', 'Next']) {
    await button(page, name).scrollIntoViewIfNeeded()
    await expect(button(page, name)).toBeInViewport({ ratio: 1 })
  }
  // The place gets small again, and the person sees the card that comes.
  await last.scrollIntoViewIfNeeded()
  await side(page, 'Answer').focus()
  await last.scrollIntoViewIfNeeded()
  await page.keyboard.press('ArrowLeft')
  await expect(side(page, 'Question')).toBeFocused()
  await expect(page.getByText('Question c')).toBeInViewport()
  expect(Math.abs((await height()) - usual)).toBeLessThan(1)
})

test('with less motion set, a card changes sides at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  const moving = await deck(page).evaluate((element) => {
    element.shadowRoot!.querySelector<HTMLButtonElement>('.turn')!.click()
    return element.getAnimations({ subtree: true }).length
  })
  expect(moving).toBe(0)
  await expect(side(page, 'Answer')).toBeFocused()
})

test('during a turn only transform and opacity change, and nothing is written', async ({ page }) => {
  await start(page)
  const { names, writes } = await deck(page).evaluate(async (element) => {
    element.shadowRoot!.querySelector<HTMLButtonElement>('.turn')!.click()
    const turns = document.getAnimations()
    const names = turns.flatMap((turn) =>
      (turn.effect as KeyframeEffect)
        .getKeyframes()
        .flatMap((frame) => Object.keys(frame))
        .filter((name) => !['offset', 'computedOffset', 'easing', 'composite'].includes(name)),
    )
    let writes = 0
    const observer = new MutationObserver((records) => {
      writes += records.length
    })
    const all = { attributes: true, childList: true, characterData: true, subtree: true }
    observer.observe(element, all)
    observer.observe(element.shadowRoot!, all)
    await Promise.all(turns.map((turn) => turn.finished))
    return { names: [...new Set(names)], writes }
  })
  expect(names.length).toBeGreaterThan(0)
  expect(names.filter((name) => !['transform', 'opacity'].includes(name))).toEqual([])
  expect(writes).toBe(0)
})

test('in forced colours each side has an edge, and each control is 44 px high', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, path, 390, 844)
  const edges = await deck(page).evaluate((element) =>
    [...element.querySelectorAll('li > div, li > details')].map((each) => {
      const { borderTopStyle, borderTopWidth } = getComputedStyle(each)
      return borderTopStyle === 'solid' && parseFloat(borderTopWidth) >= 1
    }),
  )
  expect(edges).toEqual(Array(6).fill(true))
  expect(await tooSmall(page)).toEqual([])
})

test('a card with no name, or with the name of another one, warns and still shows', async ({ page }) => {
  await visit(page, path)
  const said = listen(page)
  await page.locator('ubc-flashcards > ol').evaluate(
    (list, html) => {
      list.innerHTML = html
    },
    cardOf('a', '<p>One</p>', '<p>1</p>') +
      cardOf('a', '<p>Two</p>', '<p>2</p>') +
      cardOf('c', '<p>Three</p>', '<p>3</p>').replace(' data-card="c"', ''),
  )
  await settle(page)
  expect(said.filter((each) => each.includes('two cards with data-card="a"'))).toHaveLength(1)
  expect(said.filter((each) => each.includes('no data-card'))).toHaveLength(1)
  for (const words of ['One', 'Two', 'Three']) {
    await expect(side(page, 'Question')).toHaveText(words)
    await button(page, 'Next').click()
  }
})

test('a question in more than one part warns, and says what to write', async ({ page }) => {
  await visit(page, path)
  const said = listen(page)
  await page.locator('ubc-flashcards > ol').evaluate((list) => {
    list.innerHTML = '<li data-card="a"><p>One</p><p>More</p></li><li data-card="b">Only words</li>'
  })
  await settle(page)
  expect(said.filter((each) => each.includes('Put the question in one <div>'))).toHaveLength(1)
})

test('when the app takes away the card that has the focus, the next question gets it', async ({ page }) => {
  await start(page)
  await button(page, 'Show the answer').click()
  await page.locator('[data-card="a"]').evaluate((card) => card.remove())
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Question')).toHaveText('Question b')
  await place(page, 'Card 1 of 2')
  expect(await read(page)).not.toContain('Secret')
  // The focus is somewhere else, so it stays there.
  await page.evaluate(() => {
    const field = document.createElement('input')
    document.querySelector('ubc-flashcards')!.after(field)
    field.focus()
    document.querySelector('[data-card="b"]')!.remove()
  })
  await place(page, 'Card 1 of 1')
  expect(await page.evaluate(() => document.activeElement!.localName)).toBe('input')
})

test('a turned card that gets the words of another card shows its question', async ({ page }) => {
  await start(page)
  await button(page, 'Show the answer').click()
  await page.locator('[data-card="a"]').evaluate((card) => {
    card.dataset.card = 'other'
    card.querySelector('details p')!.textContent = 'Secret other'
  })
  await expect(side(page, 'Question')).toHaveCount(1)
  expect(await read(page)).not.toContain('Secret other')
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('a card that leaves the deck is ordinary HTML again', async ({ page }) => {
  await start(page)
  const html = await page.locator('[data-card="a"]').evaluate((card) => {
    const place = document.createElement('ul')
    document.querySelector('ubc-flashcards')!.after(place)
    place.append(card)
    return new Promise<string>((done) => setTimeout(() => done(card.outerHTML)))
  })
  expect(html).toBe(cardOf('a', '<p>Question a</p>', '<p>Secret a</p>'))
})

test('on paper each question has its answer below it, with no buttons, also without the script', async ({ page }) => {
  for (const script of [true, false]) {
    await visit(page, path, 800, 900, script)
    await page.emulateMedia({ media: 'print' })
    for (const id of ['osmosis', 'supply', 'meiosis']) {
      const card = page.locator(`[data-card="${id}"]`)
      const question = card.locator('> div > p')
      const answer = card.locator('details > div')
      await expect(question).toBeVisible()
      await expect(answer).toBeVisible()
      expect((await answer.boundingBox())!.y).toBeGreaterThan((await question.boundingBox())!.y)
      expect((await answer.boundingBox())!.height).toBeGreaterThan(10)
    }
    await expect(deck(page).getByRole('button')).toHaveCount(0)
    await page.emulateMedia({ media: 'screen' })
  }
})

// ---- What an eye sees. A snapshot of the names cannot know this. ----

const loud =
  'ubc-flashcards details, ubc-flashcards details * { background: #ff00ff !important; color: #ff00ff !important }'
const slow = '* { transition: all 0.4s }' // an app that lets each thing move

/** How many points of the element have the loud colour of the answer. */
async function loudPoints(page: Page): Promise<number> {
  const box = (await deck(page).boundingBox())!
  const clip = { x: box.x, y: box.y, width: Math.round(box.width), height: Math.round(box.height) }
  const shot = (await page.screenshot({ clip, animations: 'allow' })).toString('base64')
  return page.evaluate(async (text) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (each) => each.charCodeAt(0))]))
    const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
    canvas.drawImage(picture, 0, 0)
    const { data } = canvas.getImageData(0, 0, picture.width, picture.height)
    let count = 0
    for (let at = 0; at < data.length; at += 4)
      if (data[at]! > 200 && data[at + 1]! < 90 && data[at + 2]! > 200) count++
    return count
  }, shot)
}

/** Presses these buttons in one task, and stops each animation where it begins. So the picture is that of the first moment. */
const press = (page: Page, ...names: ('.turn' | '.next' | '.previous')[]) =>
  deck(page).evaluate((element, all) => {
    for (const name of all) element.shadowRoot!.querySelector<HTMLButtonElement>(name)!.click()
    for (const each of document.getAnimations()) each.pause()
  }, names)

test('nobody sees the answer before the turn, after Next, or after Previous to a card in the middle of its turn', async ({
  page,
}) => {
  await start(page)
  await addStyles(page, loud + slow)
  await still(page)
  expect(await loudPoints(page), 'before the turn').toBe(0)

  await button(page, 'Show the answer').click()
  await still(page)
  expect(await loudPoints(page), 'the test can see an answer').toBeGreaterThan(10_000)
  await press(page, '.next')
  expect(await loudPoints(page), 'after Next').toBe(0)
  await press(page, '.previous')
  expect(await loudPoints(page), 'after Previous').toBe(0)

  // In the middle of a turn, with a frame between the presses, and with none.
  await halfTurn(page)
  await press(page, '.next')
  expect(await loudPoints(page), 'after Next in a turn').toBe(0)
  await press(page, '.previous')
  expect(await loudPoints(page), 'back to a card in its turn').toBe(0)
  await halfTurn(page)
  await press(page, '.next', '.previous')
  expect(await loudPoints(page), 'there and back at once').toBe(0)
  await expect(side(page, 'Question')).toHaveText('Question a')
})
