// The choices of a person in ubc-flashcards, and what the app hears, decides and changes.
import { expect, test, type Page } from '@playwright/test'
import { button, cardOf, deck, path, place, read, side, slowly, start, still, three } from './flashcards-deck.ts'
import { checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const spaced = 'examples/flashcards/spaced.html'
checkExamples(['examples/flashcards/choices.html', spaced])

const boxOf = (...names: string[]) =>
  `<div data-choices>${names.map((name) => `<button type="button" value="${name.split(' ')[0]!.toLowerCase()}">${name}</button>`).join('')}</div>`
const two = boxOf('Review again', 'Know it')

type Heard = [name: string, detail: unknown][]
type Element = HTMLElement & { current?: unknown; words?: unknown }

/** Opens a page with these cards and choices, and writes down what the app hears. */
async function begin(page: Page, cards = three, box = two, width = 1200, height = 900) {
  await start(page, cards, width, height, box)
  await page.evaluate(() => {
    const heard: unknown[] = []
    Object.assign(window, { heard })
    for (const name of ['ubc-flip', 'ubc-card', 'ubc-choose', 'ubc-end'])
      addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail]))
  })
}
const heard = (page: Page, ...names: string[]) =>
  page.evaluate(
    (only) =>
      (window as unknown as { heard: Heard }).heard.filter(([name]) => only.length === 0 || only.includes(name)),
    names,
  )
/** Turns the card, and waits until a press of the mouse on a choice counts. */
async function open(page: Page) {
  await button(page, 'Show the answer').click()
  await page.waitForTimeout(400)
}
const chose = (id: string, value: string) => ['ubc-choose', { id, value }]
/** The app writes the property `current`. */
const setCurrent = (page: Page, id: string) =>
  deck(page).evaluate((element: Element, value) => {
    element.current = value
  }, id)
const current = (page: Page) => deck(page).evaluate((element: Element) => element.current)

test('before the turn nobody can press a choice, and Tab does not reach one. After it, Tab goes on to the choices', async ({
  page,
  browserName,
}) => {
  await begin(page)
  await expect(button(page, 'Know it')).toHaveCount(0)
  await expect(page.getByText('Know it')).toBeHidden()
  await side(page, 'Question').focus()
  const reached = async (presses: number) => {
    const all: string[] = []
    for (let press = 0; press < presses; press++) {
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari goes to a button only so
      all.push(await page.evaluate(() => document.activeElement!.textContent.trim()))
    }
    return all
  }
  expect((await reached(6)).filter((words) => ['Review again', 'Know it'].includes(words))).toEqual([])
  await side(page, 'Question').focus()
  await page.keyboard.press('Space')
  await expect(button(page, 'Show the question')).toBeVisible()
  expect((await reached(3)).slice(1)).toEqual(['Review again', 'Know it'])
  await page.keyboard.press('Enter')
  await place(page, 'Card 2 of 3')
  await expect(page.getByText('Know it')).toBeHidden()
  await expect(side(page, 'Question')).toBeFocused()
})

test('a choice tells the app one time, and the next card comes', async ({ page }) => {
  await begin(page)
  await open(page)
  await button(page, 'Know it').click()
  expect(await heard(page)).toEqual([
    ['ubc-flip', { id: 'a', side: 'back' }],
    ['ubc-choose', { id: 'a', value: 'know' }],
    ['ubc-card', { id: 'b' }],
  ])
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Question')).toHaveText('Question b')
  expect(await read(page)).not.toContain('Secret')
})

test('a double click on "Show the answer" chooses nothing', async ({ page }) => {
  await begin(page)
  // A place where the first choice comes, inside "Show the answer".
  const answer = (await button(page, 'Show the answer').boundingBox())!
  const choice = (await page.getByText('Review again').boundingBox())!
  const point = [Math.max(answer.x, choice.x) + 8, answer.y + answer.height / 2] as const
  expect(point[0]).toBeLessThan(answer.x + answer.width)
  await page.mouse.dblclick(...point, slowly)
  await expect(side(page, 'Answer')).toBeVisible()
  await page.waitForTimeout(400)
  expect(await heard(page, 'ubc-choose')).toEqual([])
  await page.mouse.click(...point)
  expect(await heard(page, 'ubc-choose')).toEqual([chose('a', 'review')])
})

test('a double click on "Show the answer" leaves the answer, though "Show the question" takes its place', async ({
  page,
}) => {
  await begin(page, three, '')
  await button(page, 'Show the answer').dblclick(slowly)
  await expect(side(page, 'Answer')).toBeVisible()
  expect(await heard(page)).toEqual([['ubc-flip', { id: 'a', side: 'back' }]])
  await page.waitForTimeout(400)
  await button(page, 'Show the question').dblclick(slowly)
  await expect(side(page, 'Question')).toBeVisible()
  expect(await heard(page, 'ubc-flip')).toHaveLength(2)
})

test('a double click on a choice chooses one time, and does not open the next answer', async ({ page }) => {
  await begin(page, three, boxOf('Know it'))
  await open(page)
  const at = (await button(page, 'Know it').boundingBox())!
  // Where "Show the answer" comes too.
  await page.mouse.dblclick(at.x + 10, at.y + at.height / 2, slowly)
  await expect(side(page, 'Question')).toHaveText('Question b')
  expect(await heard(page, 'ubc-choose')).toHaveLength(1)
  // Also when the app holds the card.
  await deck(page).evaluate((element) => element.addEventListener('ubc-choose', (event) => event.preventDefault()))
  await page.waitForTimeout(400)
  await open(page)
  await button(page, 'Know it').dblclick(slowly)
  expect(await heard(page, 'ubc-choose')).toHaveLength(2)
  await expect(side(page, 'Answer')).toContainText('Secret b')
})

test('with preventDefault() nothing moves and nothing counts, and then the app chooses the card', async ({ page }) => {
  await begin(page)
  await deck(page).evaluate((element) =>
    element.addEventListener('ubc-choose', (event) => event.preventDefault(), { once: true }),
  )
  await open(page)
  await button(page, 'Know it').click()
  await settle(page)
  await place(page, 'Card 1 of 3')
  await expect(side(page, 'Answer')).toBeVisible()
  // As an app does while its server works. A button that is disabled loses the focus.
  await page.locator('[data-choices] button').evaluateAll((all) => {
    for (const each of all as HTMLButtonElement[]) each.disabled = true
  })
  await settle(page)
  await setCurrent(page, 'c')
  await expect(side(page, 'Question')).toHaveText('Question c')
  await expect(side(page, 'Question')).toBeFocused()
  expect(await current(page)).toBe('c')
  expect(await heard(page, 'ubc-card')).toEqual([])
  await button(page, 'Next').click()
  expect(await heard(page, 'ubc-end')).toEqual([['ubc-end', { choices: [] }]])
})

/** The app disables its choices while its server works, and enables them when the answer is there. */
const setDisabled = async (page: Page, isDisabled: boolean) => {
  await page.locator('[data-choices] button').evaluateAll((all, value) => {
    for (const each of all as HTMLButtonElement[]) each.disabled = value
  }, isDisabled)
  await settle(page)
}

test('an app that enables its choices before it sets `current` brings the focus to the new question', async ({
  page,
}) => {
  await begin(page)
  await deck(page).evaluate((element) => element.addEventListener('ubc-choose', (event) => event.preventDefault()))
  const save = async () => {
    await setDisabled(page, true)
    await setDisabled(page, false)
  }
  await open(page)
  await button(page, 'Know it').focus()
  await page.keyboard.press('Enter')
  await save()
  await setCurrent(page, 'c')
  await expect(side(page, 'Question')).toHaveText('Question c')
  await expect(side(page, 'Question')).toBeFocused()
  // A person who pressed elsewhere meanwhile is not in the cards any more.
  await open(page)
  await button(page, 'Know it').focus()
  await page.keyboard.press('Enter')
  await save()
  await page.getByRole('heading', { level: 1 }).click()
  await setCurrent(page, 'b')
  await expect(side(page, 'Question')).toHaveText('Question b')
  await expect(side(page, 'Question')).not.toBeFocused()
})

for (const when of ['in the listener', 'later'])
  test(`an app that answers a choice with the same card shows its question again, ${when}`, async ({ page }) => {
    await begin(page)
    await deck(page).evaluate((element: Element, isLater) => {
      element.addEventListener('ubc-choose', (event) => {
        if (isLater) event.preventDefault()
        else element.current = 'a'
      })
    }, when === 'later')
    await open(page)
    await button(page, 'Review again').click()
    if (when === 'later') {
      await expect(side(page, 'Answer')).toBeVisible()
      await setCurrent(page, 'a')
    }
    expect(await page.evaluate(() => document.getAnimations().length), 'it does not turn').toBe(0)
    await expect(side(page, 'Question')).toHaveText('Question a')
    await expect(side(page, 'Question')).toBeFocused()
    expect(await read(page)).not.toContain('Secret')
    expect((await heard(page)).map(([name]) => name)).toEqual(['ubc-flip', 'ubc-choose'])
    // The choice has its answer, so the next time is no answer to it.
    await page.waitForTimeout(400) // else it is a double click on the choice
    await open(page)
    await setCurrent(page, 'a')
    await expect(side(page, 'Answer')).toBeVisible()
  })

test('`current` takes no focus from another part of the page, warns about an unknown card, and leaves the one that shows', async ({
  page,
}) => {
  await begin(page)
  const said = listen(page)
  await page.evaluate(() => {
    const field = document.createElement('input')
    document.querySelector('ubc-flashcards')!.after(field)
    field.focus()
  })
  await setCurrent(page, 'c')
  await place(page, 'Card 3 of 3')
  expect(await page.evaluate(() => document.activeElement!.localName)).toBe('input')
  await setCurrent(page, 'nobody')
  await settle(page)
  await place(page, 'Card 3 of 3')
  expect(said.filter((each) => each.includes('current="nobody"'))).toHaveLength(1)
  await button(page, 'Show the answer').click()
  await setCurrent(page, 'c')
  await settle(page)
  await expect(side(page, 'Answer')).toContainText('Secret c')
  expect(await deck(page).getAttribute('current')).toBeNull()
})

test('`current` is there from the start, in the HTML or in a script that comes before the cards', async ({ page }) => {
  const said = listen(page)
  await visit(page, path)
  await deck(page).evaluate((old, html) => {
    const inHtml = document.createElement('div')
    inHtml.innerHTML = `<ubc-flashcards current="b"><ol>${html}</ol></ubc-flashcards>`
    const early = document.createElement('ubc-flashcards') as Element
    early.current = 'c'
    early.append(document.createElement('ol'))
    old.replaceWith(inHtml, early)
  }, three)
  await settle(page)
  await settle(page)
  await expect(side(page, 'Question')).toHaveText(['Question b'])
  await deck(page)
    .nth(1)
    .locator('ol')
    .evaluate((list, html) => {
      list.innerHTML = html
    }, three)
  await expect(side(page, 'Question')).toHaveText(['Question b', 'Question c'])
  expect(said).toEqual([])
})

test('an app that sets `current` while it hears a choice has the last word, and its own data-choice too', async ({
  page,
}) => {
  await begin(page)
  await deck(page).evaluate((element: Element) =>
    element.addEventListener(
      'ubc-choose',
      () => {
        element.querySelector('li')!.dataset.choice = 'again'
        element.current = 'c'
      },
      { once: true },
    ),
  )
  await open(page)
  await button(page, 'Know it').click()
  await expect(side(page, 'Question')).toHaveText('Question c')
  await expect(side(page, 'Question')).toBeFocused()
  expect(await heard(page, 'ubc-card')).toEqual([])
  await button(page, 'Next').click()
  expect(await heard(page, 'ubc-end')).toEqual([['ubc-end', { choices: [{ id: 'a', value: 'again' }] }]])
})

test('an app that takes the card away while it hears a choice gets the next card, and hears of it', async ({
  page,
}) => {
  await begin(page)
  await deck(page).evaluate((element) =>
    element.addEventListener('ubc-choose', () => element.querySelector('li')!.remove()),
  )
  await open(page)
  await button(page, 'Know it').click()
  await place(page, 'Card 1 of 2')
  await expect(side(page, 'Question')).toHaveText('Question b')
  await expect(side(page, 'Question')).toBeFocused()
  expect(await heard(page, 'ubc-card')).toEqual([['ubc-card', { id: 'b' }]])
  // The last one goes too, and then no card is left.
  await page.locator('[data-card="c"]').evaluate((card) => card.remove())
  await page.waitForTimeout(400)
  await open(page)
  await button(page, 'Know it').click()
  expect(await heard(page, 'ubc-card', 'ubc-end')).toEqual([
    ['ubc-card', { id: 'b' }],
    ['ubc-end', { choices: [] }],
  ])
})

test('an app that wants a card that comes later, while it hears a choice, is told to call preventDefault()', async ({
  page,
}) => {
  await begin(page)
  const said = listen(page)
  await deck(page).evaluate((element: Element) =>
    element.addEventListener('ubc-choose', () => {
      element.current = 'new'
    }),
  )
  await open(page)
  await button(page, 'Know it').click()
  await expect(side(page, 'Question')).toHaveText('Question b')
  await settle(page)
  expect(said.filter((each) => each.includes('current="new"') && each.includes('preventDefault()'))).toHaveLength(1)
  expect(said).toHaveLength(1)
})

test('a choice on the last card ends the deck, also when it ended before, and the focus stays', async ({ page }) => {
  await begin(page)
  await button(page, 'Next').click()
  for (const value of ['Know it', 'Review again']) {
    await open(page)
    await button(page, value).focus()
    await page.keyboard.press('Enter')
  }
  const choices = [
    { id: 'b', value: 'know' },
    { id: 'c', value: 'review' },
  ]
  expect(await heard(page, 'ubc-end')).toEqual([['ubc-end', { choices }]])
  await expect(deck(page).getByRole('status')).toHaveText('That was the last card.')
  await expect(button(page, 'Review again')).toBeFocused()
  // The person chooses again there. The words stay as they are, so a screen reader does not say them again.
  await deck(page).evaluate((element) => {
    const said: unknown[] = []
    Object.assign(window, { said })
    new MutationObserver((records) => said.push(...records)).observe(
      element.shadowRoot!.querySelector('[role=status]')!,
      { childList: true, characterData: true, subtree: true },
    )
  })
  await button(page, 'Know it').focus()
  await page.keyboard.press('Enter')
  await settle(page)
  expect((await heard(page, 'ubc-end')).at(-1)).toEqual([
    'ubc-end',
    { choices: choices.map(({ id }) => ({ id, value: 'know' })) },
  ])
  expect(await page.evaluate(() => (window as unknown as { said: unknown[] }).said.length)).toBe(0)
  await expect(button(page, 'Know it')).toBeFocused()
})

test('a key that a person holds down chooses one time', async ({ page }) => {
  await begin(page)
  await deck(page).evaluate((element) => element.addEventListener('ubc-choose', (event) => event.preventDefault()))
  await open(page)
  await button(page, 'Know it').focus()
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter') // the browser repeats it
  await page.keyboard.up('Enter')
  expect(await heard(page, 'ubc-choose')).toHaveLength(1)
})

test('an app that draws its list again keeps the card, its side, the focus and the choices', async ({ page }) => {
  await begin(page)
  await open(page)
  await button(page, 'Know it').click()
  await page.waitForTimeout(400)
  await button(page, 'Show the answer').click()
  await deck(page).evaluate((element, html) => {
    element.querySelector('ol')!.innerHTML = html
  }, three)
  await expect(side(page, 'Answer')).toContainText('Secret b')
  await expect(side(page, 'Answer')).toBeFocused()
  await place(page, 'Card 2 of 3')
  // All of it, while the focus is on a choice.
  await button(page, 'Know it').focus()
  await deck(page).evaluate((element, html) => {
    element.innerHTML = html
  }, `<ol>${three}</ol>${two}`)
  await expect(side(page, 'Answer')).toBeFocused()
  await button(page, 'Know it').focus()
  await page.keyboard.press('Enter')
  await button(page, 'Next').click()
  expect((await heard(page, 'ubc-end')).at(-1)).toEqual([
    'ubc-end',
    {
      choices: [
        { id: 'a', value: 'know' },
        { id: 'b', value: 'know' },
      ],
    },
  ])
})

test('the last one to write a choice wins, and the app can take it away', async ({ page }) => {
  const ends = async () => {
    await setCurrent(page, 'b')
    await setCurrent(page, 'c')
    await button(page, 'Next').click()
    return ((await heard(page, 'ubc-end')).at(-1)![1] as { choices: unknown }).choices
  }
  await begin(page, three.replace('data-card="a"', 'data-card="a" data-choice="review"'))
  expect(await ends()).toEqual([{ id: 'a', value: 'review' }])
  await setCurrent(page, 'a')
  await open(page)
  await button(page, 'Know it').click()
  expect(await ends()).toEqual([{ id: 'a', value: 'know' }])
  // The same old value in a new list is no news. A server that says it again is.
  await deck(page).evaluate((element) => {
    const list = element.querySelector('ol')!
    list.replaceChildren(...[...list.children].map((each) => each.cloneNode(true)))
  })
  expect(await ends()).toEqual([{ id: 'a', value: 'know' }])
  await page.locator('[data-card="a"]').evaluate((card) => card.setAttribute('data-choice', 'review'))
  expect(await ends()).toEqual([{ id: 'a', value: 'review' }])
  await page.locator('[data-card="a"]').evaluate((card) => card.removeAttribute('data-choice'))
  expect(await ends()).toEqual([])
})

test('cards that come, go and change places leave the card that shows', async ({ page }) => {
  await begin(page)
  await button(page, 'Next').click()
  await button(page, 'Show the answer').click()
  await deck(page).evaluate(
    (element, html) => {
      const list = element.querySelector('ol')!
      list.insertAdjacentHTML('afterbegin', html)
      list.append(list.querySelector('[data-card="b"]')!)
    },
    cardOf('new', '<p>New</p>', '<p>Secret new</p>'),
  )
  await place(page, 'Card 4 of 4')
  await expect(side(page, 'Answer')).toContainText('Secret b')
  await page.locator('[data-card="b"]').evaluate((card) => card.remove())
  await place(page, 'Card 3 of 3')
  await expect(side(page, 'Question')).toHaveText('Question c')
})

test('two decks on one page have their own cards and choices, and a deck that comes back hears each press one time', async ({
  page,
}) => {
  await begin(page)
  await deck(page).evaluate((first, html) => {
    const second = document.createElement('ubc-flashcards')
    second.innerHTML = html
    first.after(second)
    first.remove()
    second.after(first)
  }, `<ol>${three}</ol>${two}`)
  await settle(page)
  const [second, first] = [deck(page).nth(0), deck(page).nth(1)]
  await first.getByRole('button', { name: 'Show the answer' }).click()
  await expect(second.getByRole('button', { name: 'Know it' })).toHaveCount(0)
  await page.waitForTimeout(400)
  await first.getByRole('button', { name: 'Know it' }).click()
  await expect(first.getByText('Card 2 of 3')).toBeVisible()
  await expect(second.getByText('Card 1 of 3')).toBeVisible()
  expect(await heard(page)).toHaveLength(3)
  for (let press = 0; press < 3; press++) await second.getByRole('button', { name: 'Next' }).click()
  expect(await heard(page, 'ubc-end')).toEqual([['ubc-end', { choices: [] }]])
})

test('`words` replaces our words by name, and an unknown name warns', async ({ page }) => {
  await begin(page)
  const said = listen(page)
  await deck(page).evaluate((element: Element) => {
    element.words = {
      answer: 'Voir la réponse',
      card: 'Carte {number} sur {count}',
      front: 'Question à lire',
      nope: 'x',
    }
  })
  await place(page, 'Carte 1 sur 3')
  await expect(deck(page).getByRole('group', { name: 'Question à lire' })).toHaveText('Question a')
  await expect(button(page, 'Next')).toBeVisible()
  expect(said.filter((each) => each.includes('"nope"'))).toHaveLength(1)
  await button(page, 'Voir la réponse').click()
  await expect(side(page, 'Answer')).toBeFocused()
})

test('an unknown layout, and piles with no choices, warn and act as turn. The app can change it at any time', async ({
  page,
}) => {
  await begin(page)
  const said = listen(page)
  await open(page)
  await button(page, 'Know it').click()
  await page.waitForTimeout(400)
  await button(page, 'Show the answer').click()
  const change = async (layout: string) => {
    await deck(page).evaluate((element, value) => element.setAttribute('layout', value), layout)
    await settle(page)
    await expect(deck(page)).toHaveAttribute('data-ubc-layout', 'turn')
    await place(page, 'Card 2 of 3')
    await expect(side(page, 'Answer')).toContainText('Secret b')
  }
  await change('pile')
  expect(said.filter((each) => each.includes('layout="pile"'))).toHaveLength(1)
  await page.locator('[data-choices]').evaluate((box) => box.replaceChildren())
  await change('piles')
  expect(said.filter((each) => each.includes('needs a <div data-choices>'))).toHaveLength(1)
  await button(page, 'Next').click()
  await button(page, 'Next').click()
  expect(await heard(page, 'ubc-end')).toEqual([['ubc-end', { choices: [{ id: 'a', value: 'know' }] }]])
})

test('a card with one side shows its choices at once', async ({ page }) => {
  await begin(page, cardOf('a', '<p>Only this</p>') + three.replace('data-card="a"', 'data-card="d"'))
  await expect(button(page, 'Show the question')).toHaveCount(0)
  await button(page, 'Know it').click()
  expect(await heard(page, 'ubc-choose')).toEqual([chose('a', 'know')])
  await place(page, 'Card 2 of 4')
  await expect(page.getByText('Know it')).toBeHidden()
})

test('words with HTML in them stay words', async ({ page }) => {
  const dialogs: string[] = []
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message())
    void dialog.dismiss()
  })
  const hostile = '<img src=x onerror=alert(1)>'
  const escaped = hostile.replace('<', '&lt;').replace('>', '&gt;')
  await begin(
    page,
    cardOf('a', `<p>${escaped}</p>`, `<p>${escaped}</p>`),
    `<div data-choices><button type="button" value="x">${escaped}</button></div>`,
  )
  await deck(page).evaluate((element: Element, text) => {
    element.words = { question: text, next: text }
  }, hostile)
  await open(page)
  await expect(side(page, 'Answer')).toContainText(hostile)
  await expect(button(page, hostile)).toHaveCount(3)
  expect(
    await deck(page).evaluate((element) => element.querySelector('img') ?? element.shadowRoot!.querySelector('img')),
  ).toBeNull()
  expect(dialogs).toEqual([])
})

test('with four choices on a phone nothing moves at the turn, and each one is 44 px high', async ({ page }) => {
  await begin(page, three, boxOf('Again', 'Hard', 'Good', 'Easy'), 390, 844)
  const height = () => deck(page).evaluate((element) => element.getBoundingClientRect().height)
  const top = async () => (await button(page, 'Next').boundingBox())!.y
  const before = [await height(), await top()]
  await button(page, 'Show the answer').click()
  await still(page)
  const rows = await page
    .locator('[data-choices] button')
    .evaluateAll((all) => new Set(all.map((each) => each.getBoundingClientRect().top)).size)
  expect(rows).toBeGreaterThan(1)
  expect([await height(), await top()]).toEqual(before)
  expect(await tooSmall(page)).toEqual([])
  expect(await sideways(page)).toBe(0)
  await deck(page).evaluate((element) => {
    element.shadowRoot!.querySelector<HTMLElement>('.end')!.scrollIntoView({ block: 'end' })
  })
  for (const name of ['Again', 'Hard', 'Good', 'Easy']) await expect(button(page, name)).toBeInViewport({ ratio: 1 })
})

test('the example of spaced review waits for its server, brings a card back after "Again", and ends', async ({
  page,
}) => {
  await visit(page, spaced, 390, 844)
  const status = page.locator('#said')
  const answer = async (words: RegExp, choice: string) => {
    await expect(side(page, 'Question')).toHaveText(words)
    await button(page, 'Show the answer').press('Enter')
    await button(page, choice).press('Enter')
    await expect(status).toHaveText('Saving…')
  }
  await answer(/very large/, 'Again')
  await expect(side(page, 'Answer')).toContainText('The mean.')
  await expect(button(page, 'Good')).toBeDisabled()
  await expect(side(page, 'Question')).toHaveText(/standard deviation/)
  await expect(side(page, 'Question')).toBeFocused()
  await expect(status).toHaveText('Left today: 4')
  await answer(/standard deviation/, 'Good')
  await answer(/Ice cream/, 'Easy')
  await answer(/very large/, 'Good') // it is back, before the last card
  await answer(/p = 0.03/, 'Again')
  await answer(/p = 0.03/, 'Good') // the only one that is left
  await expect(page.getByRole('heading', { name: 'You are done for today' })).toBeFocused()
  await expect(deck(page)).toHaveCount(0)
})

for (const layout of ['turn', 'piles', 'beside', 'strip'])
  test(`an app that writes its own list of sheets never shows the answer, in ${layout}`, async ({ page }) => {
    await begin(page)
    await deck(page).evaluate((element, name) => element.setAttribute('layout', name), layout)
    await settle(page)
    const look = () =>
      page.evaluate(() => {
        const [front, back] = document.querySelector('ubc-flashcards li')!.children
        return [front!, back!].map((part) => getComputedStyle(part).opacity)
      })
    expect(await look()).toEqual(['1', '0.001'])
    // As an app that changes its theme. The next frame is the first one that a person sees.
    const seen = await page.evaluate(async () => {
      document.adoptedStyleSheets = [new CSSStyleSheet()]
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      return getComputedStyle(document.querySelector('ubc-flashcards details')!).opacity
    })
    expect(seen).toBe('0.001')
    expect(await look()).toEqual(['1', '0.001'])
  })
