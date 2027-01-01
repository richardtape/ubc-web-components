// The layout `strip` of ubc-flashcards: a row of cards that a person swipes. The card in the middle is the one that shows.
import { expect, test, type Page } from '@playwright/test'
import { addStyles, button, cardOf, deck, place, read, side, start, still } from './flashcards-deck.ts'
import { contrast, shown } from './look.ts'
import { checkExamples, settle, sideways, tooSmall } from './pages.ts'

checkExamples(['examples/flashcards/steps.html'])

const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const eight = names.map((id) => cardOf(id, `<p>Question ${id}</p>`, `<p>Secret ${id}</p>`)).join('')
const choices = '<div data-choices><button type="button" value="know">Know it</button></div>'

/** Opens a strip with these cards, and writes down each event. */
async function begin(page: Page, cards = eight, width = 1000, height = 900, after = '') {
  await start(page, cards, width, height, after)
  await deck(page).evaluate((element) => {
    const heard: unknown[] = []
    Object.assign(window, { heard })
    for (const name of ['ubc-card', 'ubc-flip', 'ubc-choose'])
      element.addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail.id]))
    element.setAttribute('layout', 'strip')
  })
  await settle(page)
}

const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)

/** The card in the middle of the row, by eye. There is one only when it is right in the middle. */
const middle = (page: Page) =>
  deck(page).evaluate((element) => {
    const list = element.querySelector('ol')!
    const { left, width } = list.getBoundingClientRect()
    const found = [...list.children].find((card) => {
      const box = card.getBoundingClientRect()
      return Math.abs(box.left + box.width / 2 - left - width / 2) < 1.5
    }) as HTMLElement | undefined
    return found?.dataset.card
  })
const comes = (page: Page, id: string) =>
  expect.poll(() => middle(page), { message: `${id} is in the middle` }).toBe(id)
/** Long enough for an event that must not come, and for the end of a double click. */
const wait = (page: Page) => page.waitForTimeout(500)

/** A person moves the row sideways with a trackpad. `by` is in cards, and to the right. */
async function swipe(page: Page, by: number) {
  const { x, y, across } = await deck(page).evaluate((element) => {
    const list = element.querySelector('ol')!
    const box = list.getBoundingClientRect()
    const [first, second] = [...list.children].map((card) => card.getBoundingClientRect().left)
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, across: Math.abs(second! - first!) }
  })
  await page.mouse.move(x, y)
  await page.mouse.wheel(across * by, 0)
}

/** The row came to rest after a swipe, at one card. It is not always the same one, because WebKit goes on a little further. The
 * card in the middle is the one that shows, and the app heard it once. It gives the id. */
async function rested(page: Page, before: unknown[] = []) {
  await expect.poll(async () => (await heard(page)).length).toBe(before.length + 1)
  await wait(page) // a second event would come late
  const id = (await middle(page))!
  expect(await heard(page)).toEqual([...before, ['ubc-card', id]])
  await place(page, `Card ${names.indexOf(id) + 1} of 8`)
  return id
}

test('a swipe makes the card in the middle the one that shows, with one event, and the focus stays', async ({
  page,
}) => {
  await begin(page)
  await button(page, 'Next').focus()
  await swipe(page, 2)
  const id = await rested(page)
  expect(id >= 'c').toBe(true)
  await expect(button(page, 'Next')).toBeFocused()
  expect(await read(page)).toContain(`Question ${id}`)
})

test('when the focus is in the card that leaves, a swipe gives it to the question that comes', async ({ page }) => {
  await begin(page)
  await button(page, 'Next').click()
  await comes(page, 'b')
  await expect(side(page, 'Question')).toBeFocused()
  await wait(page)
  await swipe(page, 1)
  const id = await rested(page, [['ubc-card', 'b']])
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Question')).toHaveText(`Question ${id}`)
})

test('Next brings the card to the middle with the focus on its question, and the page does not move', async ({
  page,
}) => {
  await begin(page, eight, 1000, 420) // a low window, so the page can scroll
  await page.evaluate(() => scrollTo(0, 40))
  const before = await page.evaluate(() => [scrollX, scrollY])
  await deck(page).evaluate((element) => element.shadowRoot!.querySelector<HTMLButtonElement>('.next')!.click())
  await expect(side(page, 'Question')).toBeFocused()
  await comes(page, 'b')
  await expect(side(page, 'Question')).toHaveText('Question b')
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual(before)
  // Three quick presses end at the right card, and no card on the way comes twice.
  for (let at = 0; at < 3; at++) await page.keyboard.press('ArrowRight')
  await comes(page, 'e')
  await wait(page)
  expect(await heard(page)).toEqual(['b', 'c', 'd', 'e'].map((id) => ['ubc-card', id]))
  await place(page, 'Card 5 of 8')
})

test('a person who swipes while a card comes to the middle wins', async ({ page }) => {
  await begin(page)
  await button(page, 'Next').click()
  // The fingers move on for longer than the card needs.
  for (let at = 0; at < 10; at++) {
    await swipe(page, 0.4)
    await page.waitForTimeout(60)
  }
  const last = async () => ((await heard(page)).at(-1) as string[])[1]!
  await expect.poll(async () => (await last()) > 'b').toBe(true)
  await wait(page)
  const id = await last()
  await comes(page, id)
  await place(page, `Card ${names.indexOf(id) + 1} of 8`)
})

test('a press on a card beside it brings that card, and does not turn it, also with a double click', async ({
  page,
}) => {
  await begin(page)
  const press = async (id: string, clickCount: number) => {
    const box = (await page.locator(`[data-card="${id}"]`).boundingBox())!
    await page.mouse.click(box.x + 40, box.y + box.height / 2, { clickCount, delay: 10 })
  }
  await press('b', 1)
  await comes(page, 'b')
  await expect(side(page, 'Question')).toBeFocused()
  await expect(side(page, 'Question')).toHaveText('Question b')
  await wait(page)
  await press('c', 2)
  await comes(page, 'c')
  expect(await page.evaluate(() => String(getSelection()))).toBe('')
  expect(await heard(page)).toEqual([
    ['ubc-card', 'b'],
    ['ubc-card', 'c'],
  ])
  expect(await read(page)).not.toContain('Secret')
  // The card in the middle turns by a press, as in each layout.
  await wait(page)
  await page.getByText('Question c').click()
  await expect(side(page, 'Answer')).toBeFocused()
})

test('a turned card stays turned while the person goes on and comes back, and after another layout', async ({
  page,
}) => {
  await begin(page, eight, 1000, 900, choices)
  await button(page, 'Show the answer').click()
  await button(page, 'Next').click()
  await expect(side(page, 'Question')).toHaveText('Question b')
  expect(await read(page)).not.toContain('Secret')
  await expect(button(page, 'Know it')).toHaveCount(0)
  await button(page, 'Previous').click()
  await wait(page)
  await comes(page, 'a')
  await expect(side(page, 'Answer')).toBeFocused()
  await expect(side(page, 'Answer')).toContainText('Secret a')
  await button(page, 'Know it').click()
  await comes(page, 'b')
  await wait(page)
  await button(page, 'Show the answer').click()
  await still(page)
  for (const layout of ['turn', 'strip']) {
    await deck(page).evaluate((element, name) => element.setAttribute('layout', name), layout)
    await settle(page)
    await place(page, 'Card 2 of 8')
    await expect(side(page, 'Answer')).toContainText('Secret b')
  }
  await comes(page, 'b')
})

test('Tab does not reach the cards beside it', async ({ page }) => {
  const link = (words: string) => `<p><a href="#x">${words}</a></p>`
  await begin(page, cardOf('a', link('Here')) + cardOf('b', link('Beside'), link('Behind')))
  for (let press = 0; press < 10; press++) {
    await page.keyboard.press('Tab')
    const words = await page.evaluate(() => document.activeElement?.textContent.trim() ?? '')
    expect(['Beside', 'Behind']).not.toContain(words)
  }
  // With no link in a card, a browser can stop at the row itself, which has no name.
  await begin(page)
  for (let press = 0; press < 6; press++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.localName)).not.toBe('ol')
  }
})

test('in a page from right to left, Next and the left arrow go to the left', async ({ page }) => {
  await begin(page)
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl'
  })
  await comes(page, 'a')
  const [a, b] = await page
    .locator('ubc-flashcards li')
    .evaluateAll((all) => all.map((card) => card.getBoundingClientRect().left))
  expect(b).toBeLessThan(a!)
  await button(page, 'Next').click()
  await comes(page, 'b')
  await expect(side(page, 'Question')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await comes(page, 'c')
  await wait(page)
  await swipe(page, -1)
  const id = await rested(
    page,
    ['b', 'c'].map((each) => ['ubc-card', each]),
  )
  expect(id > 'c').toBe(true)
})

test('on a phone the edge of the next card shows, and each card comes to the middle', async ({ page }) => {
  await begin(page, eight, 390, 844)
  const edge = await deck(page).evaluate((element) => {
    const row = element.querySelector('ol')!.getBoundingClientRect()
    return Math.min(row.right, innerWidth) - element.querySelectorAll('li')[1]!.getBoundingClientRect().left
  })
  expect(edge).toBeGreaterThan(12)
  expect(await sideways(page)).toBe(0)
  expect(await tooSmall(page)).toEqual([])
  for (const id of names.slice(1)) {
    await button(page, 'Next').click()
    await comes(page, id)
  }
})

test('the card stays in the middle when the app or the window changes, with no event', async ({ page }) => {
  await begin(page)
  await deck(page).evaluate((element) => element.setAttribute('current', 'd'))
  await place(page, 'Card 4 of 8')
  await comes(page, 'd')
  await page.locator('[data-card="a"]').evaluate((card) => card.remove())
  await place(page, 'Card 3 of 7')
  await comes(page, 'd')
  await page.locator('ubc-flashcards > ol').evaluate((list, html) => {
    list.insertAdjacentHTML('afterbegin', html)
  }, cardOf('x', '<p>X</p>') + cardOf('y', '<p>Y</p>'))
  await place(page, 'Card 5 of 9')
  await comes(page, 'd')
  await page.setViewportSize({ width: 844, height: 390 })
  await comes(page, 'd')
  await page.setViewportSize({ width: 390, height: 844 })
  await comes(page, 'd')
  // An app that draws its list again.
  await page.locator('ubc-flashcards > ol').evaluate((list, html) => {
    const fresh = document.createElement('ol')
    fresh.innerHTML = html
    list.replaceWith(fresh)
  }, eight)
  await place(page, 'Card 4 of 8')
  await comes(page, 'd')
  // An app that moves the deck.
  await deck(page).evaluate((element) => {
    const box = document.createElement('section')
    element.before(box)
    box.append(element)
  })
  await settle(page)
  await comes(page, 'd')
  await wait(page)
  expect(await heard(page)).toEqual([])
  // It hears a swipe still.
  await swipe(page, 1)
  expect((await rested(page)) > 'd').toBe(true)
})

test('the row stays still while a card turns', async ({ page }) => {
  await begin(page)
  await button(page, 'Next').click()
  await wait(page)
  await comes(page, 'b')
  const places = await deck(page).evaluate(async (element) => {
    const list = element.querySelector('ol')!
    // Firefox takes its time for the last pixel of the way to the middle.
    await new Promise<void>((done) => {
      let timer = setTimeout(done, 300)
      list.addEventListener('scroll', () => {
        clearTimeout(timer)
        timer = setTimeout(done, 300)
      })
    })
    const found = [list.scrollLeft]
    element.shadowRoot!.querySelector<HTMLButtonElement>('.turn')!.click()
    for (const end = performance.now() + 700; performance.now() < end; ) {
      await new Promise(requestAnimationFrame)
      found.push(list.scrollLeft)
    }
    return found
  })
  expect(Math.max(...places) - Math.min(...places)).toBeLessThan(1)
  // Then it stops at a card again.
  await swipe(page, 0.8)
  await rested(page, [
    ['ubc-card', 'b'],
    ['ubc-flip', 'b'],
  ])
})

/** A person swipes from a to b, and presses this button when b stands in the middle by eye. The browser did not say yet that the
 * row is at rest, so this fails when the press comes too late to test it. Firefox has no such moment: it says so in the frame in
 * which the row stops. There the press comes just after, and the end is the same. */
async function pressInGap(page: Page, name: string) {
  const row = (await page.locator('ubc-flashcards > ol').boundingBox())!
  await page.mouse.move(row.x + row.width / 2, row.y + row.height / 2)
  await deck(page).evaluate((element: Element & { current?: unknown }, words) => {
    const all = [...element.shadowRoot!.querySelectorAll('button'), ...element.querySelectorAll('button')]
    const button = all.find((each) => each.textContent === words)!
    const look = () => {
      const [list, card] = [element.querySelector('ol')!, element.querySelector('[data-card="b"]')!].map((part) =>
        part.getBoundingClientRect(),
      )
      if (Math.abs(card!.left + card!.width / 2 - list!.left - list!.width / 2) >= 2)
        return void requestAnimationFrame(look)
      Object.assign(window, { before: element.current })
      button.click()
    }
    look()
  }, name)
  await page.mouse.wheel(500, 0)
  const isFirefox = page.context().browser()?.browserType().name() === 'firefox'
  const before = () => page.evaluate(() => (window as unknown as { before?: string }).before)
  await expect.poll(before, { message: 'the press came before the row was at rest' }).toBe(isFirefox ? 'b' : 'a')
  await wait(page)
  await comes(page, 'b')
  await place(page, 'Card 2 of 8')
}

test('just after a swipe, a press on a button is for the card in the middle', async ({ page }) => {
  await begin(page, eight, 1000, 900, choices)
  await pressInGap(page, 'Show the answer')
  await expect(side(page, 'Answer')).toContainText('Secret b')
  await expect(side(page, 'Answer')).toBeFocused()
  expect(await heard(page)).toEqual([
    ['ubc-card', 'b'],
    ['ubc-flip', 'b'],
  ])
})

for (const name of ['Know it', 'Show the question'])
  test(`just after a swipe from a turned card, "${name}" does nothing to the next one`, async ({ page }) => {
    await begin(page, eight, 1000, 900, choices)
    await button(page, 'Show the answer').click()
    await wait(page)
    await pressInGap(page, name)
    await expect(side(page, 'Question')).toHaveText('Question b')
    expect(await read(page)).not.toContain('Secret')
    expect(await heard(page)).toEqual([
      ['ubc-flip', 'a'],
      ['ubc-card', 'b'],
    ])
  })

test('just after a swipe, "Show the answer" does not hide an answer that shows', async ({ page }) => {
  await begin(page, eight, 1000, 900, choices)
  await button(page, 'Next').click()
  await button(page, 'Show the answer').click()
  await button(page, 'Previous').click()
  await comes(page, 'a')
  await wait(page)
  await pressInGap(page, 'Show the answer')
  await expect(side(page, 'Answer')).toContainText('Secret b')
})

test('just after a swipe, the arrow goes on from the card in the middle', async ({ page }) => {
  await begin(page)
  await side(page, 'Question').focus()
  await deck(page).evaluate((element) => {
    const look = () => {
      const [list, card] = [element.querySelector('ol')!, element.querySelector('[data-card="b"]')!].map((part) =>
        part.getBoundingClientRect(),
      )
      if (Math.abs(card!.left + card!.width / 2 - list!.left - list!.width / 2) >= 2)
        return void requestAnimationFrame(look)
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true, cancelable: true }),
      )
    }
    look()
  })
  await swipe(page, 0.96)
  await place(page, 'Card 3 of 8')
  await comes(page, 'c')
  await expect(side(page, 'Question')).toBeFocused()
  expect(await heard(page)).toEqual(['b', 'c'].map((id) => ['ubc-card', id]))
})

test('the row does not stay stuck when the browser never says that it is at rest', async ({ page }) => {
  await page.addInitScript(() => addEventListener('scrollend', (event) => event.stopImmediatePropagation(), true))
  await begin(page)
  await swipe(page, 1)
  expect((await rested(page)) > 'a').toBe(true)
})

test('a swipe counts once in a browser that does not say when the row is at rest', async ({ page }) => {
  await page.addInitScript(() => {
    for (const { prototype } of [Element, HTMLElement]) Reflect.deleteProperty(prototype, 'onscrollend')
    addEventListener('scrollend', (event) => event.stopImmediatePropagation(), true)
  })
  await begin(page)
  expect(await deck(page).evaluate((element) => 'onscrollend' in element)).toBe(false)
  await swipe(page, 1)
  expect((await rested(page)) > 'a').toBe(true)
})

test('a finger swipes on a phone, and a tap turns the card', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test move a finger')
  const page = await (await browser.newContext({ hasTouch: true, isMobile: true })).newPage()
  await begin(page, eight, 390, 844)
  const client = await page.context().newCDPSession(page)
  const box = (await page.locator('[data-card="a"]').boundingBox())!
  const [x, y] = [box.x + box.width - 30, box.y + box.height / 2]
  await client.send('Input.synthesizeScrollGesture', { x, y, xDistance: -200, speed: 900, gestureSourceType: 'touch' })
  await place(page, 'Card 2 of 8')
  await comes(page, 'b')
  expect(await heard(page)).toEqual([['ubc-card', 'b']])
  // A finger that takes hold of the row while a card comes wins.
  await button(page, 'Next').tap()
  await client.send('Input.synthesizeScrollGesture', {
    x: 60,
    y,
    xDistance: 300,
    speed: 2000,
    gestureSourceType: 'touch',
  })
  await expect.poll(async () => (await heard(page)).length).toBe(3)
  await wait(page)
  await comes(page, ((await heard(page))[2] as string[])[1]!)
  await deck(page).evaluate((element) => element.setAttribute('current', 'b'))
  await comes(page, 'b')
  await page.getByText('Question b').tap()
  await expect(side(page, 'Answer')).toContainText('Secret b')
  await page.context().close()
})

test('with less motion set, the row jumps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await begin(page)
  await deck(page).evaluate((element) => element.shadowRoot!.querySelector<HTMLButtonElement>('.next')!.click())
  expect(await middle(page)).toBe('b')
})

test('a very high card makes the row grow only while it is in the middle', async ({ page }) => {
  const lines = Array.from({ length: 40 }, (_, at) => `<p>Line ${at + 1}</p>`).join('')
  await begin(page, cardOf('a', '<p>One</p>') + cardOf('tall', lines) + cardOf('c', '<p>Three</p>'), 390, 844)
  const height = () => page.locator('ubc-flashcards > ol').evaluate((list) => list.getBoundingClientRect().height)
  const usual = await height()
  expect(usual).toBeLessThan(720)
  await button(page, 'Next').click()
  await comes(page, 'tall')
  expect(await height()).toBeGreaterThan(usual + 800)
  const last = page.getByText('Line 40', { exact: true })
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('ArrowRight')
  await comes(page, 'c')
  expect(Math.abs((await height()) - usual)).toBeLessThan(1)
  await expect(page.getByText('Three')).toBeInViewport()
  // The same after a swipe, from far below, in a page that goes on.
  await addStyles(page, 'ubc-flashcards { margin-block-end: 3000px }')
  await page.keyboard.press('ArrowLeft')
  await comes(page, 'tall')
  await wait(page)
  await last.scrollIntoViewIfNeeded()
  const box = (await last.boundingBox())!
  await page.mouse.move(box.x + 5, box.y + 5)
  await page.mouse.wheel(300, 0)
  await place(page, 'Card 3 of 3')
  await expect(page.getByText('Three')).toBeInViewport()
})

test('an eye sees no answer before the turn, and beside the middle a turned card is not in mirror writing', async ({
  page,
}) => {
  // The answer is loud on its left half only. So in a mirror it is on the right.
  const half = (id: string) =>
    cardOf(
      id,
      `<p>Question ${id}</p>`,
      '<svg width="100%" height="180" role="img" aria-label="x"><rect width="50%" height="180" fill="#f0f"/></svg>',
    )
  await begin(page, half('a') + half('b') + half('c'))
  await addStyles(page, '* { transition: all 0.4s }') // an app that lets each thing move
  /** Where the loud colour is, also when it is paler: how many points, and their middle from the left of this card. */
  const loud = async (id: string) => {
    const shot = (await page.screenshot({ animations: 'allow' })).toString('base64')
    return page.evaluate(
      async ([text, name]) => {
        const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(text!), (each) => each.charCodeAt(0))]))
        const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
        canvas.drawImage(picture, 0, 0)
        const { data } = canvas.getImageData(0, 0, picture.width, picture.height)
        const box = document.querySelector(`[data-card="${name}"]`)!.getBoundingClientRect()
        let count = 0
        let sum = 0
        for (let at = 0; at < data.length; at += 4)
          if (data[at]! - data[at + 1]! > 60 && data[at + 2]! - data[at + 1]! > 60) {
            count++
            sum += (((at / 4) % picture.width) * innerWidth) / picture.width
          }
        return { count, from: count ? (sum / count - box.left) / box.width : 0 }
      },
      [shot, id],
    )
  }
  expect((await loud('a')).count, 'before the turn').toBe(0)
  await button(page, 'Next').click()
  await comes(page, 'b')
  await still(page)
  expect((await loud('b')).count, 'after Next').toBe(0)
  await button(page, 'Show the answer').click()
  await still(page)
  expect((await loud('b')).count, 'the test can see an answer').toBeGreaterThan(5000)
  await button(page, 'Previous').click()
  await comes(page, 'a')
  await still(page)
  const beside = await loud('b')
  expect(beside.count, 'its left part looks in').toBeGreaterThan(1000)
  expect(beside.from).toBeLessThan(0.5)
  await button(page, 'Next').click()
  await button(page, 'Next').click()
  await comes(page, 'c')
  await still(page)
  // Now its right part looks in, and nothing is loud there. In a mirror it would be.
  expect((await loud('b')).count, 'its right part').toBeLessThan(200)
})

test('an app that answers a choice with the same card shows its question again', async ({ page }) => {
  await begin(page, eight, 1000, 900, choices)
  await deck(page).evaluate((element) =>
    element.addEventListener('ubc-choose', (event) => {
      ;(element as HTMLElement & { current: string }).current = (event as CustomEvent).detail.id
    }),
  )
  await button(page, 'Show the answer').click()
  await wait(page)
  await button(page, 'Know it').click()
  await expect(side(page, 'Question')).toHaveText('Question a')
  await expect(side(page, 'Question')).toBeFocused()
  expect(await read(page)).not.toContain('Secret')
  await place(page, 'Card 1 of 8')
  expect(await heard(page)).toEqual([
    ['ubc-flip', 'a'],
    ['ubc-choose', 'a'],
  ])
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`the words of the paler cards have a contrast of 4.5 to 1, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await begin(page)
    await button(page, 'Next').click()
    await button(page, 'Show the answer').click()
    await button(page, 'Next').click()
    await comes(page, 'c')
    await still(page)
    const sides = await deck(page).evaluate((element) =>
      ['b', 'd'].map((id) => {
        const card = element.querySelector(`[data-card="${id}"]`)!
        const { opacity, color, backgroundColor } = getComputedStyle(
          card.querySelector('[data-ubc-face]:not([inert])')!,
        )
        const page = getComputedStyle(document.body).backgroundColor
        return { opacity: Number(opacity), color, side: backgroundColor, page }
      }),
    )
    for (const { opacity, color, side, page: behind } of sides) {
      expect(opacity, 'it is paler').toBeLessThan(1)
      const seen = (top: string) => {
        const under = shown(behind)
        return `rgb(${shown(top).map((part, at) => part * opacity + under[at]! * (1 - opacity))})`
      }
      expect(contrast(seen(color), seen(side))).toBeGreaterThanOrEqual(4.5)
    }
  })
