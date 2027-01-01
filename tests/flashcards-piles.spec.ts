// The layout `piles` of ubc-flashcards: each choice is a pile that says its number, and at the end a person goes through one again.
import { expect, test, type Page } from '@playwright/test'
import { button, cardOf, deck, place, read, side, slowly, start, still } from './flashcards-deck.ts'
import { checkExamples, listen, settle, sideways, tooSmall } from './pages.ts'

checkExamples(['examples/flashcards/piles.html'])

type Element = HTMLElement & { current?: unknown }

const cards = (ids: string, sorted: Record<string, string> = {}) =>
  [...ids]
    .map((id) => {
      const html = cardOf(id, `<p>Question ${id}</p>`, `<p>Secret ${id}</p>`)
      return sorted[id] ? html.replace('<li', `<li data-choice="${sorted[id]}"`) : html
    })
    .join('')
const boxOf = (...names: string[]) =>
  `<div data-choices>${names.map((name) => `<button type="button" value="${name.split(' ')[0]!.toLowerCase()}">${name}</button>`).join('')}</div>`
const two = boxOf('Review again', 'Know it')

/** Opens a page with these cards in piles, and writes down what the app hears. */
async function begin(page: Page, all: string, width = 1200, height = 900, box = two) {
  await start(page, all, width, height, box)
  await deck(page).evaluate((element) => {
    element.setAttribute('layout', 'piles')
    const heard: unknown[] = []
    Object.assign(window, { heard })
    for (const name of ['ubc-flip', 'ubc-card', 'ubc-choose', 'ubc-round', 'ubc-end'])
      addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail]))
  })
  await settle(page)
}
const heard = (page: Page, ...names: string[]) =>
  page.evaluate(
    (only) => (window as unknown as { heard: [string, unknown][] }).heard.filter(([name]) => only.includes(name)),
    names,
  )
const question = (page: Page, id: string) => expect(side(page, 'Question')).toHaveText(`Question ${id}`)
const heading = (page: Page) => page.getByRole('heading', { name: 'You have been through all the cards' })
/** A person sorts the card that shows with the keyboard, which needs no wait. */
async function sort(page: Page, pile: RegExp) {
  await side(page, 'Question').focus()
  await page.keyboard.press('Space')
  await deck(page).getByRole('button', { name: pile }).focus()
  await page.keyboard.press('Enter')
}
const know = /^Know it/
const again = /^Review again/
/** The server or the app writes the choice of a card, or takes it away. */
const write = (page: Page, id: string, value?: string) =>
  page.locator(`[data-card="${id}"]`).evaluate((card, choice) => {
    if (choice) card.setAttribute('data-choice', choice)
    else card.removeAttribute('data-choice')
  }, value)

test('each pile always says its number. Before the turn nobody can press it, and Tab does not reach it', async ({
  page,
  browserName,
}) => {
  await begin(page, cards('abc', { b: 'know' }))
  await place(page, '2 left')
  const pile = button(page, 'Know it 1 card')
  await expect(pile).toBeVisible()
  await expect(pile).toBeDisabled()
  await expect(button(page, 'Review again 0 cards')).toBeDisabled()
  await pile.click({ force: true })
  expect(await heard(page, 'ubc-choose')).toEqual([])
  const reached: string[] = []
  await side(page, 'Question').focus()
  for (let press = 0; press < 6; press++) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    reached.push(await page.evaluate(() => document.activeElement!.textContent))
  }
  expect(reached.filter((words) => /^(Know|Review)/.test(words))).toEqual([])
  await button(page, 'Show the answer').click()
  await expect(pile).toBeEnabled()
  await expect(button(page, 'Show the question')).toBeVisible()
})

test('a choice puts the card in its pile, and the next card is there at once, also for the next press', async ({
  page,
}) => {
  await begin(page, cards('abc'))
  await sort(page, know)
  await expect(side(page, 'Question')).toBeFocused()
  await question(page, 'b')
  await place(page, '2 left')
  await expect(button(page, 'Know it 1 card')).toBeDisabled()
  expect(await heard(page, 'ubc-choose', 'ubc-card')).toEqual([
    ['ubc-choose', { id: 'a', value: 'know' }],
    ['ubc-card', { id: 'b' }],
  ])
  await page.keyboard.press('Space')
  await expect(side(page, 'Answer')).toContainText('Secret b')
  await expect(side(page, 'Answer')).toBeFocused()
})

/** Chooses with the mouse, and stops the flight in its middle. */
const halfFlight = (page: Page) =>
  deck(page).evaluate((element) => {
    element.querySelector<HTMLButtonElement>('[value=know]')!.click()
    const flights = document.getAnimations().filter((each) => !(each instanceof CSSTransition))
    for (const flight of flights) {
      flight.pause()
      flight.currentTime = 100
    }
    return flights.map((flight) => {
      const effect = flight.effect as KeyframeEffect
      const { inert, dataset } = effect.target as HTMLElement
      return {
        id: dataset.card,
        inert,
        names: [...new Set(effect.getKeyframes().flatMap((frame) => Object.keys(frame)))]
          .filter((name) => !['offset', 'computedOffset', 'easing', 'composite'].includes(name))
          .sort(),
        length: effect.getComputedTiming().duration,
      }
    })
  })

/** The colours of the places in a picture: how many points are nearly this colour. */
async function count(page: Page, [r, g, b]: [number, number, number]) {
  const picture = (await page.screenshot()).toString('base64')
  return page.evaluate(
    async ({ data, color }) => {
      const bytes = Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = new OffscreenCanvas(image.width, image.height)
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      const all = context.getImageData(0, 0, image.width, image.height).data
      let found = 0
      for (let at = 0; at < all.length; at += 4)
        if (color.every((each, index) => Math.abs(all[at + index]! - each) < 60)) found++
      return found
    },
    { data: picture, color: [r, g, b] },
  )
}

test('the card that flies shows its own answer, and no other answer is in sight', async ({ page }) => {
  // The first card has a green question and a red answer, and the next one a blue answer.
  const colored = cards('abc')
    .replace('<div><p>Question a', '<div class="green"><p>Question a')
    .replace('<div><p>Secret a', '<div class="red"><p>Secret a')
    .replace('<div><p>Secret b', '<div class="blue"><p>Secret b')
  await begin(page, colored)
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(
      '.green { background: rgb(0 255 0) !important } .red { background: rgb(255 0 0) } .blue { background: rgb(0 0 255) }',
    )
    document.adoptedStyleSheets.push(sheet)
  })
  expect(await count(page, [255, 0, 0])).toBe(0)
  await button(page, 'Show the answer').click()
  await still(page)
  expect(await count(page, [255, 0, 0])).toBeGreaterThan(1000)
  const flights = await halfFlight(page)
  expect(flights).toEqual([{ id: 'a', inert: true, names: ['opacity', 'transform'], length: 320 }])
  // It is a little clear by then, so the colour is not the same. Its question is gone.
  expect(await count(page, [255, 50, 50])).toBeGreaterThan(300)
  expect(await count(page, [0, 255, 0])).toBe(0)
  expect(await count(page, [0, 0, 255])).toBe(0)
  // A screen reader finds the next question, and nothing of the card that flies.
  expect(await read(page)).toContain('Question b')
  expect(await read(page)).not.toContain('Secret')
  await page.evaluate(() => {
    for (const flight of document.getAnimations()) flight.play()
  })
  await still(page)
  expect(await count(page, [255, 50, 50])).toBe(0)
})

test('a card that comes back in the middle of its flight shows its question', async ({ page }) => {
  await begin(page, cards('ab'))
  await button(page, 'Show the answer').click()
  await still(page)
  await halfFlight(page)
  await deck(page).evaluate((element: Element) => {
    element.current = 'a'
  })
  await question(page, 'a')
  await expect(page.locator('[data-ubc-flying]')).toHaveCount(0)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('an app that writes another card in the <li> that flies does not show its answer', async ({ page }) => {
  await begin(page, cards('ab'))
  await button(page, 'Show the answer').click()
  await still(page)
  await halfFlight(page)
  await page.locator('[data-card="a"]').evaluate((item) => {
    item.setAttribute('data-card', 'new')
    item.querySelector('details div')!.textContent = 'Secret new'
  })
  await expect(page.locator('[data-ubc-flying]')).toHaveCount(0)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('with less motion set there is no flight', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await begin(page, cards('ab'))
  await button(page, 'Show the answer').click()
  expect(await halfFlight(page)).toEqual([])
  await question(page, 'b')
})

test('a double click on a pile sorts one card, and turns no other', async ({ page }) => {
  await begin(page, cards('abc'))
  await button(page, 'Show the answer').click()
  await page.waitForTimeout(400)
  await deck(page).getByRole('button', { name: know }).dblclick(slowly)
  await question(page, 'b')
  await expect(button(page, 'Know it 1 card')).toBeVisible()
  expect(await heard(page, 'ubc-choose')).toHaveLength(1)
})

test('the app writes `data-choice` on the card that shows, and the next one comes. It takes it away, and the card is back', async ({
  page,
}) => {
  await begin(page, cards('abc', { b: 'know' }))
  await write(page, 'a', 'review')
  await question(page, 'c')
  await place(page, '1 left')
  await expect(button(page, 'Review again 1 card')).toBeVisible()
  await write(page, 'b')
  await place(page, '2 left')
  await expect(button(page, 'Know it 0 cards')).toBeVisible()
  await button(page, 'Previous').click()
  await question(page, 'b')
  expect(await heard(page, 'ubc-choose', 'ubc-end')).toEqual([])
})

test('with preventDefault() the card waits for the app, and then the next one comes with the focus', async ({
  page,
}) => {
  await begin(page, cards('ab'))
  await deck(page).evaluate((element) => element.addEventListener('ubc-choose', (event) => event.preventDefault()))
  await sort(page, know)
  await expect(button(page, 'Know it 0 cards')).toBeVisible()
  await expect(side(page, 'Answer')).toContainText('Secret a')
  await write(page, 'a', 'know')
  await question(page, 'b')
  await expect(side(page, 'Question')).toBeFocused()
  await expect(button(page, 'Know it 1 card')).toBeVisible()
})

test('Next goes past a card, stops at the last one that is left, and ends nothing', async ({ page }) => {
  await begin(page, cards('abc'))
  await button(page, 'Next').click()
  await button(page, 'Next').click()
  await question(page, 'c')
  await expect(button(page, 'Next')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'Next').click({ force: true })
  await question(page, 'c')
  expect(await heard(page, 'ubc-end')).toEqual([])
  await expect(page.getByText('That was the last card.')).toHaveCount(0)
  // After the last one, the first one that was passed comes.
  await sort(page, know)
  await question(page, 'a')
})

test('at the end a person goes through one pile again, or through all', async ({ page }) => {
  // The server knows two of them. In another round they have no choice, though the HTML still says it.
  const all = cards('abcd', { a: 'review', b: 'know' })
  await begin(page, all)
  await sort(page, again)
  await sort(page, know)
  await expect(heading(page)).toBeFocused()
  expect(await read(page)).not.toMatch(/Secret|Question [a-d]/)
  await expect(button(page, 'Know it 2 cards')).toBeDisabled()
  const end = (values: string) => ({
    choices: [...'abcd'].map((id, at) => ({ id, value: values[at] === 'k' ? 'know' : 'review' })),
  })
  expect(await heard(page, 'ubc-end')).toEqual([['ubc-end', end('rkrk')]])

  await button(page, 'Go through “Review again” once more (2)').click()
  expect(await heard(page, 'ubc-round')).toEqual([['ubc-round', { ids: ['a', 'c'] }]])
  await place(page, '2 left')
  await question(page, 'a')
  await expect(side(page, 'Question')).toBeFocused()
  await expect(heading(page)).toHaveCount(0)
  // The app draws its list again, with the same old choices.
  await deck(page).evaluate((element, html) => {
    element.querySelector('ol')!.innerHTML = html
  }, all)
  await place(page, '2 left')
  await sort(page, know)
  await sort(page, know)
  await expect(heading(page)).toBeFocused()
  expect((await heard(page, 'ubc-end')).at(-1)).toEqual(['ubc-end', end('kkkk')])
  await expect(deck(page).getByRole('button', { name: /^Go through “Review/ })).toHaveCount(0)

  await button(page, 'Start again with all').focus()
  await page.keyboard.press('Enter')
  await place(page, '4 left')
  await expect(side(page, 'Question')).toBeFocused()
  expect((await heard(page, 'ubc-round')).at(-1)).toEqual(['ubc-round', { ids: ['a', 'b', 'c', 'd'] }])
})

test('at the end the deck follows what the app writes, and the focus is not lost', async ({ page }) => {
  await begin(page, cards('ab', { a: 'know', b: 'know' }))
  await expect(heading(page)).toBeVisible()
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
  expect(await heard(page, 'ubc-end')).toEqual([])
  await expect(button(page, 'Go through “Know it” once more (2)')).toBeVisible()
  await write(page, 'b', 'review')
  await expect(button(page, 'Go through “Know it” once more (1)')).toBeVisible()
  const round = button(page, 'Go through “Review again” once more (1)')
  await round.focus()
  await write(page, 'a', 'review')
  await write(page, 'b', 'know')
  await expect(round).toBeFocused()
  await write(page, 'a', 'know') // the pile is empty, so its button goes
  await expect(heading(page)).toBeFocused()
  await write(page, 'b')
  await question(page, 'b')
  await expect(side(page, 'Question')).toBeFocused()
  await place(page, '1 left')
  await button(page, 'Next').focus()
  await write(page, 'b', 'know') // and Next goes out of sight
  await expect(heading(page)).toBeFocused()
})

test('the app sets `current` to a card in a pile, and it comes out of its pile', async ({ page }) => {
  await begin(page, cards('abc', { c: 'know' }))
  await deck(page).evaluate((element: Element) => {
    element.current = 'c'
  })
  await question(page, 'c')
  await expect(button(page, 'Know it 0 cards')).toBeVisible()
  await settle(page)
  await question(page, 'c')
})

test('the app changes `layout` at any time: the card, its side and the choices stay', async ({ page }) => {
  await begin(page, cards('abc'))
  await sort(page, know)
  await page.keyboard.press('Space')
  const change = async (layout: string) => {
    await deck(page).evaluate((element, value) => element.setAttribute('layout', value), layout)
    await settle(page)
    await expect(side(page, 'Answer')).toContainText('Secret b')
    await expect(side(page, 'Answer')).toBeFocused()
  }
  await change('turn')
  await place(page, 'Card 2 of 3')
  await expect(button(page, 'Know it')).toBeEnabled() // its number is gone
  expect(
    await page
      .locator('[data-choices] button')
      .first()
      .evaluate((each) => each.getAttributeNames()),
  ).toEqual(['type', 'value'])
  expect(await page.locator('[data-ubc-stack], [data-ubc-count]').count()).toBe(0)
  await change('piles')
  await place(page, '2 left')
  await expect(button(page, 'Know it 1 card')).toBeEnabled()
})

test('a button that the app disabled stays so after the turn', async ({ page }) => {
  await begin(page, cards('ab'))
  await page.locator('[value=know]').evaluate((each: HTMLButtonElement) => {
    each.disabled = true
  })
  await button(page, 'Show the answer').click()
  await expect(button(page, 'Review again 0 cards')).toBeEnabled()
  await expect(button(page, 'Know it 0 cards')).toBeDisabled()
})

test('at 320 px with text of 200% nothing is cut, and nothing moves at the turn, the choice or the end', async ({
  page,
}) => {
  await begin(page, cards('ab'), 320, 640, boxOf('Again', 'Hard', 'Good', 'Easy'))
  const box = page.locator('[data-choices]')
  const top = () => box.evaluate((each) => each.getBoundingClientRect().top + scrollY)
  const before = await top()
  await sort(page, /^Good/)
  expect(await top()).toBeCloseTo(before, 1)
  await sort(page, /^Good/)
  await still(page)
  await expect(heading(page)).toBeInViewport()
  expect(await top()).toBeCloseTo(before, 1)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await settle(page)
  expect(await sideways(page)).toBe(0)
  expect(await tooSmall(page)).toEqual([])
  for (const name of ['Go through “Good” once more (2)', 'Start again with all', 'Easy 0 cards']) {
    await button(page, name).scrollIntoViewIfNeeded()
    await expect(button(page, name)).toBeInViewport({ ratio: 1 })
  }
})

/** Two presses of a finger, 120 ms apart. Each one is a click of its own, and selects no words as a double click does. */
async function pressTwice(page: Page, name: string) {
  const box = (await button(page, name).boundingBox())!
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const
  await page.mouse.click(...at)
  await page.waitForTimeout(120)
  await page.mouse.click(...at)
}

test('a double press that starts another round does not show the answer of the first card', async ({ page }) => {
  await begin(page, cards('ab', { a: 'know', b: 'know' }))
  for (const name of ['Go through “Know it” once more (2)', 'Start again with all']) {
    await pressTwice(page, name)
    await place(page, '2 left')
    await question(page, 'a')
    await expect(side(page, 'Question')).toBeFocused()
    await sort(page, know)
    await sort(page, know)
    await expect(heading(page)).toBeFocused()
  }
  expect(await heard(page, 'ubc-round')).toHaveLength(2)
})

test('when the app answers later, a person on a phone sees the next question, and then the heading of the end', async ({
  page,
}) => {
  const long = Array.from({ length: 14 }, (_, at) => `Line ${at} of a long answer that explains it`).join('<br>')
  await begin(
    page,
    cards('ab').replace('Secret a', long).replace('Secret b', long),
    390,
    664,
    boxOf('Again', 'Hard', 'Good', 'Easy'),
  )
  await deck(page).evaluate((element) =>
    element.addEventListener('ubc-choose', (event) => {
      event.preventDefault()
      const { id, value } = (event as CustomEvent<{ id: string; value: string }>).detail
      setTimeout(() => element.querySelector(`[data-card="${id}"]`)!.setAttribute('data-choice', value), 100)
    }),
  )
  const listTop = () => page.locator('ubc-flashcards > ol').evaluate((list) => list.getBoundingClientRect().top)
  for (const next of [side(page, 'Question').getByText('Question b'), heading(page)]) {
    await side(page, 'Question').press('Space')
    await page.waitForTimeout(400) // or the click on a pile is a second click
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    expect(await listTop()).toBeLessThan(0)
    await deck(page).getByRole('button', { name: /^Easy/ }).click()
    await expect(next).toBeInViewport({ ratio: 1 })
    expect(await listTop()).toBeGreaterThanOrEqual(0)
  }
})

test('an app that answers a choice with the same card keeps it out of its pile, and shows its question', async ({
  page,
}) => {
  await begin(page, cards('abc'))
  await deck(page).evaluate((element: Element) =>
    element.addEventListener('ubc-choose', (event) => {
      element.current = (event as CustomEvent).detail.id
    }),
  )
  await sort(page, again)
  await question(page, 'a')
  await expect(side(page, 'Question')).toBeFocused()
  await place(page, '3 left')
  await expect(button(page, 'Review again 0 cards')).toBeVisible()
  expect(await heard(page, 'ubc-card', 'ubc-end')).toEqual([])
})

test('a card whose `data-choice` no button has is in no pile, and that warns one time', async ({ page }) => {
  const said = listen(page)
  await begin(page, cards('abc', { b: 'known' }))
  await place(page, '2 left')
  await write(page, 'c', 'know')
  await settle(page)
  expect(said.filter((each) => each.includes('data-choice="known"'))).toHaveLength(1)
})
