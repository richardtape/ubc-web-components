import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { extrasReady, open } from './open.ts'
import { axe, settle, sideways, tooSmall } from './pages.ts'

// The look "pieces" of ubc-question: pieces in a tray, and places that they go to. It draws an order, a match and a blank to choose.
type Texts = readonly string[]
type Marks = Record<string, [mark: string, answer?: string]>
type Item = {
  kind: 'order' | 'match' | 'blank'
  ask: string
  lines?: Texts
  names?: Texts
  partners?: Texts
  drawings?: Texts
  text?: string
  from?: Texts[]
  shared?: boolean
}
const formula = (inside: string) => `<math>${inside}</math>`
const graph = (path: string, label: string) =>
  `<svg viewBox="-50 -50 100 100" role="img" aria-label="${label}" width="96" height="96"><path d="${path}" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>`

/** The eight questions of the quiz that this look draws. In the page, a server shuffled the lines and the partners. */
const quiz = {
  water: {
    kind: 'order',
    ask: 'Water leaves the sea and comes back to it. Put the steps in order.',
    lines: ['Condensation', 'Runoff', 'Evaporation', 'Precipitation'],
  },
  canada: {
    kind: 'order',
    ask: 'Put these events in order.',
    lines: [
      'The federal government forces Japanese Canadians to leave their homes on the coast of British Columbia',
      'The Constitution Act recognizes and affirms existing Aboriginal and treaty rights',
      'British Columbia joins Confederation, with the promise of a railway to the rest of Canada',
      'First Nations people with status can vote in federal elections and keep that status',
      'The Chinese Immigration Act stops almost all immigration from China',
    ],
  },
  growth: {
    kind: 'order',
    ask: 'Which of these grows slowest?',
    names: ['n squared', 'log n', '2 to the n', 'n', 'n log n'],
    lines: [
      formula('<msup><mi>n</mi><mn>2</mn></msup>'),
      formula('<mi>log</mi><mi>n</mi>'),
      formula('<msup><mn>2</mn><mi>n</mi></msup>'),
      formula('<mi>n</mi>'),
      formula('<mi>n</mi><mi>log</mi><mi>n</mi>'),
    ],
  },
  cell: {
    kind: 'match',
    ask: 'Match each part of a cell to its main job.',
    lines: ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion'],
    partners: [
      'Stores the DNA',
      'Releases energy from sugar',
      'Breaks down waste',
      'Builds proteins',
      'Captures light',
    ],
  },
  graphs: {
    kind: 'match',
    ask: 'Match each graph to its function.',
    names: ['Graph A', 'Graph B', 'Graph C', 'Graph D'],
    partners: ['y = x squared', 'y = sin x', 'y = 1 over x', 'y = e to the x'],
    lines: [
      graph('M-44 2L-2 50M2 -50L44 -2', 'Two curves'),
      graph('M-44 0L0 -10L16 -49', 'It rises'),
      graph('M-22 -48L0 0L22 -48', 'Down and up'),
      graph('M-44 -9L-16 10L16 -10L44 9', 'A wave'),
    ],
    drawings: [
      formula('<mi>y</mi><mo>=</mo><msup><mi>x</mi><mn>2</mn></msup>'),
      formula('<mi>y</mi><mo>=</mo><mi>sin</mi><mi>x</mi>'),
      formula('<mi>y</mi><mo>=</mo><mfrac><mn>1</mn><mi>x</mi></mfrac>'),
      formula('<mi>y</mi><mo>=</mo><msup><mi>e</mi><mi>x</mi></msup>'),
    ],
  },
  ethics: {
    kind: 'match',
    ask: 'Which theory fits each statement best?',
    shared: true,
    lines: [
      'Act only on a rule that you could want everyone to follow.',
      'The right act is the one that brings the most happiness to the most people.',
      'It is wrong to lie, even when a lie would help more people than the truth.',
      'Ask what a person of good character would do here.',
    ],
    partners: ['Virtue ethics', 'Kantian ethics', 'Utilitarianism'],
  },
  price: {
    kind: 'blank',
    ask: 'Complete the sentence.',
    text: 'When the price of coffee rises and nothing else changes, people usually buy {0} coffee, and the demand for tea, a substitute, usually {1}.',
    from: [
      ['the same amount of', 'less', 'more'],
      ['falls', 'stays the same', 'rises'],
    ],
  },
  pvalue: {
    kind: 'blank',
    ask: 'Complete the report.',
    text: 'We compared the sleep of 40 students before and after the exams. The test gave a p-value of 0.03, so at the 5% level we {0} the null hypothesis. This p-value is the probability of a difference at least this large when the null hypothesis is {1}. It {2} the probability that the null hypothesis is true.',
    from: [
      ['accept', 'reject', 'do not reject'],
      ['false', 'true'],
      ['is', 'is not'],
    ],
  },
} satisfies Record<string, Item>
type Id = keyof typeof quiz
const ids = Object.keys(quiz) as Id[]

/** The HTML of a server. `values` and `marks` have the number of a field, from 1. */
function html(
  id: Id,
  {
    values = {},
    marks = {},
    shut = false,
    whole = '',
    stage = false,
    why = false,
  }: {
    values?: Record<string, string>
    marks?: Marks
    shut?: boolean
    whole?: string
    stage?: boolean
    why?: boolean
  } = {},
): string {
  const { kind, ask, lines = [], names, partners = [], drawings, text = '', from = [], shared }: Item = quiz[id]
  const field = (i: number, list: Texts, more = '') => {
    const name = `${id}${i + 1}`,
      [mark, answer] = marks[i + 1] ?? []
    return (
      `<select id="${name}" name="${name}" ${more}><option value="">Choose</option>${list.map((words, n) => `<option value="${n + 1}" ${values[i + 1] === `${n + 1}` ? 'selected' : ''}>${words}</option>`).join('')}</select>` +
      (mark ? ` <small data-mark="${mark}">${mark === 'right' ? 'Right.' : 'Not right.'}</small>` : '') +
      (answer ? ` <small data-answer="${answer}">The answer is ${answer}.</small>` : '')
    )
  }
  const body =
    kind === 'blank'
      ? `<p>${text.replace(/\{(\d)\}/g, (_, i: string) => field(+i, from[+i]!, `aria-label="Blank ${+i + 1} of ${from.length}"`))}</p>`
      : `<${kind === 'order' ? 'ol' : 'ul'}>${lines.map((words, i) => `<li ${names ? `data-name="${names[i]}"` : ''}><label for="${id}${i + 1}">${words}</label> ${field(i, kind === 'order' ? lines.map((_, n) => `${n + 1}`) : partners)}</li>`).join('')}</${kind === 'order' ? 'ol' : 'ul'}>` +
        (drawings
          ? `<ul data-partners>${drawings.map((each, i) => `<li data-value="${i + 1}">${each}</li>`).join('')}</ul>`
          : '')
  return `<ubc-question kind="${kind}" layout="pieces" required ${shared ? 'shared' : ''}><fieldset ${shut ? 'disabled' : ''}>${stage ? '' : `<legend><h2>${ask}</h2></legend>`}${whole}${body}${why ? '<div data-explains="question"><p>This is why.</p></div>' : ''}</fieldset></ubc-question>`
}

/** Puts questions in a page, as an app does. */
async function put(page: Page, inside: string, width = 1280, height = 900) {
  await page.setViewportSize({ width, height })
  await open(page, 'examples/app/smallest.html')
  await page.evaluate((inside) => {
    document.body.innerHTML = `<main><h1>Quiz</h1><form>${inside}<button>Send</button> <button type="reset">Start again</button></form></main>`
    Object.assign(window, { sent: 0 })
    document.addEventListener('submit', (event) => {
      event.preventDefault()
      ;(window as unknown as { sent: number }).sent++
    })
  }, inside)
  await extrasReady(page)
  await settle(page)
}
const pieces = (page: Page) => page.locator('.ubc-tray button')
const piece = (page: Page, name: string) => page.locator('.ubc-tray').getByRole('button', { name, exact: true })
const places = (page: Page) => page.locator('button.ubc-place')
const place = (page: Page, n: number) => places(page).nth(n - 1)
/** What stands in the places, as a person sees it. A blank has hidden words that keep its width. */
const shown = (page: Page) => page.locator('.ubc-place > span:not(.ubc-hear)').allTextContents()
const posts = (page: Page) => page.evaluate(() => [...new FormData(document.querySelector('form')!).values()].join())
const heightOf = (part: Locator) => part.evaluate((el) => el.getBoundingClientRect().height)
const press = async (page: Page, ...names: string[]) => {
  for (const name of names) await piece(page, name).click()
}
/** The name of a place. A browser can put a space between its parts. */
const named = async (each: Locator, words: string) =>
  expect(each).toHaveAccessibleName(new RegExp(`^${words.replace(/[.]/g, '\\.').replace(/ /g, ' *')}$`))
const voice = (page: Page) => page.locator('ubc-question').first().getByRole('status')
const drag = async (page: Page, from: Locator, to: Locator) => {
  await from.hover()
  await page.mouse.down()
  await to.hover({ force: true })
  await expect(page.locator('.ubc-moving')).toHaveCount(1)
  await page.mouse.up()
  await expect(page.locator('.ubc-moving, .ubc-over')).toHaveCount(0)
}
/** Nothing covers the lower part of it, such as the tray. */
const isUncovered = (part: Locator) =>
  part.evaluate((el) => {
    const { left, bottom } = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(left + 20, bottom - 8))
  })
/** An order of many short lines, so that its tray is higher than a part of a phone. */
const long = (count: number) => {
  const all = Array.from({ length: count }, (_, i) => `${i + 1}`)
  return `<ubc-question kind="order" layout="pieces"><fieldset><legend>Put the steps in order.</legend><ol>${all.map((n) => `<li><label for="s${n}">Do step number ${n} of it</label> <select id="s${n}" name="s${n}"><option value="">Place</option>${all.map((place) => `<option>${place}</option>`).join('')}</select></li>`).join('')}</ol></fieldset></ubc-question>`
}
const inOrder = ['Evaporation', 'Condensation', 'Precipitation', 'Runoff']

test('a press sends a piece to the next empty place, and the tray keeps its height', async ({ page }) => {
  for (const width of [1280, 390]) {
    await put(page, html('water'), width)
    const tray = page.locator('.ubc-pieces'),
      before = await heightOf(tray),
      all = await heightOf(page.locator('ubc-question'))
    await named(place(page, 1), 'Place 1 of 4: Goes here next')
    await press(page, 'Condensation')
    await named(place(page, 1), 'Place 1 of 4: Condensation Press to take it back.')
    await expect(piece(page, 'Condensation')).toBeDisabled()
    expect(
      await piece(page, 'Condensation').evaluate((el) => getComputedStyle(el).borderTopColor),
      'a hole, also under the mouse',
    ).toBe('rgba(0, 0, 0, 0)')
    await expect(page.locator('.ubc-tray p')).toHaveText('Press one for place 2')
    expect(await heightOf(tray)).toBe(before)
    await press(page, 'Runoff', 'Evaporation', 'Precipitation')
    expect(await shown(page)).toEqual(['Condensation', 'Runoff', 'Evaporation', 'Precipitation'])
    expect(await posts(page)).toBe('1,2,3,4')
    expect(await heightOf(tray)).toBe(before)
    expect(Math.abs((await heightOf(page.locator('ubc-question'))) - all)).toBeLessThan(2)
    await page.getByRole('button', { name: 'Send' }).click()
    expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(1)
  }
  await put(page, html('price'))
  const widths = () => places(page).evaluateAll((all) => all.map((each) => (each as HTMLElement).offsetWidth)),
    empty = await widths()
  await press(page, 'rises', 'less')
  expect(await widths(), 'the sentence does not move').toEqual(empty)
  expect(await posts(page), 'each blank has its own pieces').toBe('2,3')
})

test('a press on a filled place takes its piece back, and on an empty one chooses it', async ({ page }) => {
  await put(page, html('water', { values: { 3: '1', 1: '2' } }))
  await place(page, 1).click()
  expect(await posts(page)).toBe('2,,,')
  await expect(place(page, 1)).toBeFocused()
  await expect(place(page, 1)).toContainText('Goes here next')
  await expect(piece(page, 'Evaporation')).toBeEnabled()
  await place(page, 4).click()
  await expect(place(page, 4)).toContainText('Goes here next')
  await named(place(page, 1), 'Place 1 of 4: empty')
  await expect(piece(page, 'Runoff'), 'the first piece that fits').toBeFocused()
  await press(page, 'Runoff')
  expect(await posts(page)).toBe('2,4,,')
  await expect(place(page, 1), 'after the last place comes the first empty one').toContainText('Goes here next')
})

test('with all places full, a left-over piece replaces the place that a person chooses', async ({ page }) => {
  await put(page, html('cell', { values: { 1: '4', 2: '1', 3: '5', 4: '2' } }))
  await expect(page.locator('.ubc-tray p')).toHaveText('All places are full. Press one to take it back.')
  await press(page, 'Breaks down waste')
  await expect(piece(page, 'Breaks down waste')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.ubc-tray p')).toHaveText('Now press a place for “Breaks down waste”.')
  await expect(voice(page)).toHaveText('Now press a place for Breaks down waste')
  await named(place(page, 2), 'Nucleus: Stores the DNA Press to put Breaks down waste here.')
  await page.keyboard.press('Escape')
  await expect(piece(page, 'Breaks down waste')).not.toHaveAttribute('aria-pressed')
  expect(await posts(page)).toBe('4,1,5,2')
  await page.waitForTimeout(350) // not a double tap
  await press(page, 'Breaks down waste')
  await place(page, 2).click()
  expect(await posts(page)).toBe('4,3,5,2')
  await expect(place(page, 2)).toBeFocused()
  await expect(piece(page, 'Stores the DNA')).toBeEnabled()
})

test('a shared partner stays in the tray', async ({ page }) => {
  await put(page, html('ethics'))
  await press(page, 'Kantian ethics', 'Utilitarianism')
  await press(page, 'Kantian ethics', 'Virtue ethics')
  expect(await posts(page)).toBe('2,3,2,1')
  expect(await pieces(page).evaluateAll((all) => all.map((each) => (each as HTMLButtonElement).disabled))).toEqual([
    false,
    false,
    false,
  ])
  // The same partner again, in the place that has it.
  await page.waitForTimeout(350) // not a double tap
  await press(page, 'Virtue ethics')
  await place(page, 4).click()
  await expect(piece(page, 'Virtue ethics')).not.toHaveAttribute('aria-pressed')
  expect(await posts(page)).toBe('2,3,2,1')
})

test('arrow keys on a filled place of an order move the piece, and the focus follows', async ({ page }) => {
  await put(page, html('water', { values: { 1: '1', 2: '2', 3: '3' } }))
  await place(page, 1).focus()
  await page.keyboard.press('ArrowUp')
  expect(await posts(page), 'nothing is above the first').toBe('1,2,3,')
  await page.keyboard.press('ArrowDown')
  expect(await posts(page)).toBe('2,1,3,')
  await expect(place(page, 2)).toBeFocused()
  await expect(voice(page)).toHaveText('Condensation, now 2 of 4')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  expect(await posts(page), 'into the empty place').toBe('4,1,2,')
  await expect(place(page, 4)).toBeFocused()
  await expect(place(page, 3)).toContainText('Goes here next')
})

test('on a phone the tray is in sight while places are empty', async ({ page }) => {
  await put(page, html('growth') + html('cell'), 390, 700)
  const tray = page.locator('.ubc-tray').last(),
    work = page.locator('.ubc-work').last()
  await work.evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - 330))
  await expect(work).toHaveClass(/ubc-stays/)
  const inSight = () =>
    tray.evaluate((el) => {
      const { top, bottom } = el.getBoundingClientRect()
      return top >= 0 && bottom <= innerHeight + 1
    })
  expect(
    await work.evaluate((el) => el.getBoundingClientRect().bottom > innerHeight),
    'its own place is below the window',
  ).toBe(true)
  expect(await inSight()).toBe(true)
  await press(page, 'Builds proteins', 'Stores the DNA')
  expect(await inSight()).toBe(true)
  // With a keyboard, the tray never covers the place that has the focus.
  for (const n of [1, 2, 3, 4]) {
    const cell = place(page, quiz.growth.lines.length + n)
    await cell.focus()
    await expect.poll(() => isUncovered(cell)).toBe(true)
  }
  // While its places are only in the lower half, the tray would cover them.
  await page.evaluate(() => scrollTo(0, 0))
  await expect(work).not.toHaveClass(/ubc-stays/)
})

test('a finger scrolls over the tray and moves nothing', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 640 } }),
    page = await context.newPage()
  await put(page, html('cell'), 390, 640)
  const touch = (type: string, y: number) =>
    piece(page, 'Stores the DNA').dispatchEvent(type, {
      pointerType: 'touch',
      isPrimary: true,
      bubbles: true,
      clientX: 60,
      clientY: y,
      button: 0,
    })
  await touch('pointerdown', 500)
  for (const y of [470, 300, 200]) await touch('pointermove', y)
  await expect(page.locator('.ubc-moving')).toHaveCount(0)
  await touch('pointercancel', 200)
  expect(await posts(page)).toBe(',,,')
  expect(
    await piece(page, 'Stores the DNA').evaluate((el) => getComputedStyle(el).touchAction),
    'the browser scrolls',
  ).toBe('manipulation')
  await piece(page, 'Stores the DNA').tap()
  expect(await posts(page)).toBe('1,,,')
  await context.close()
})

test('a mouse can drag a piece to a place, to another place and out', async ({ page }) => {
  await put(page, html('water'))
  await drag(page, piece(page, 'Runoff'), place(page, 3))
  expect(await posts(page)).toBe(',3,,')
  await drag(page, piece(page, 'Condensation'), place(page, 1))
  await drag(page, place(page, 1), place(page, 3))
  expect(await posts(page), 'the two change places').toBe('3,1,,')
  await drag(page, place(page, 1), page.locator('.ubc-tray p'))
  expect(await posts(page)).toBe('3,,,')
  // A short drag that ends on the piece, and a drag to nowhere, are not a press.
  await piece(page, 'Evaporation').hover()
  await page.mouse.down()
  await page.mouse.move(
    ...(await piece(page, 'Evaporation').evaluate((el): [number, number] => {
      const { x, y } = el.getBoundingClientRect()
      return [x + 40, y + 20]
    })),
    { steps: 4 },
  )
  await page.mouse.up()
  expect(await posts(page)).toBe('3,,,')
  await piece(page, 'Evaporation').hover()
  await page.mouse.down()
  await page.mouse.move(20, 20)
  await page.mouse.up()
  expect(await posts(page)).toBe('3,,,')
  await put(page, html('cell', { values: { 1: '1', 2: '2' } }))
  await drag(page, place(page, 1), place(page, 2))
  expect(await posts(page), 'the two change places in a match too').toBe('2,1,,')
})

test('a piece that is a formula or a picture has the name of data-name', async ({ page }) => {
  await put(page, html('growth') + html('graphs'))
  for (const name of [...quiz.growth.names, ...quiz.graphs.partners]) await expect(piece(page, name)).toBeVisible()
  await expect(page.locator('.ubc-tray math')).toHaveCount(9)
  await press(page, 'log n', 'y = 1 over x')
  await named(places(page).first(), 'Place 1 of 5: log n Press to take it back.')
  await expect(places(page).first().locator('math')).toBeVisible()
  await named(places(page).nth(5), 'Graph A: y = 1 over x Press to take it back.')
  await expect(page.locator('.ubc-line').filter({ hasText: 'Graph A' }).locator('svg')).toBeVisible()
  await expect(page.locator('[data-partners]')).toBeHidden()
})

test('a keyboard alone answers each kind, and the focus is always in sight', async ({ page }) => {
  for (const [id, values] of [
    ['water', '1,2,3,4'],
    ['canada', '1,2,3,4,5'],
    ['cell', '1,2,3,4'],
    ['price', '1,1'],
  ] as const) {
    await put(page, html(id), 390, 640)
    await pieces(page)
      .first()
      .evaluate((el) => {
        el.focus()
        el.scrollIntoView({ block: 'nearest' })
      })
    for (const _ of values.split(',')) {
      await expect(page.locator(':focus')).toBeInViewport({ ratio: 0.9 })
      await page.keyboard.press('Enter')
    }
    expect(await posts(page), id).toBe(values)
    await expect(page.locator('button.ubc-place:focus')).toBeInViewport({ ratio: 0.9 })
  }
  await put(page, html('water'))
  await pieces(page).first().focus()
  await page.keyboard.press('ArrowUp')
  await expect(pieces(page).last(), 'the arrows go round').toBeFocused()
  await page.keyboard.down('Enter')
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter') // it stays down
  await page.keyboard.up('Enter')
  expect(await posts(page)).toBe(',,,1')
})

test('a screen reader hears "Condensation, now 2 of 4", once', async ({ page }) => {
  await put(page, html('water'))
  await voice(page).evaluate((el) => {
    const heard: string[] = []
    Object.assign(window, { heard })
    new MutationObserver(() => {
      if (el.textContent) heard.push(el.textContent)
    }).observe(el, { childList: true, characterData: true, subtree: true })
  })
  await press(page, 'Evaporation')
  await page.waitForTimeout(250)
  await press(page, 'Condensation')
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([
    'Evaporation, now 1 of 4',
    'Condensation, now 2 of 4',
  ])
  await put(page, html('cell') + html('price'))
  await press(page, 'Builds proteins')
  await expect(voice(page)).toHaveText('Builds proteins, now with Ribosome')
  await press(page, 'less')
  await expect(page.locator('ubc-question').nth(1).getByRole('status')).toHaveText('less, now in Blank 1 of 2')
})

test('a question in another language keeps it, and the arrows follow its direction', async ({ page }) => {
  await put(
    page,
    html('price').replace('<p>', '<p lang="ar" dir="rtl">') + `<div dir="rtl" lang="ar">${html('water')}</div>`,
  )
  await press(page, 'less')
  const spoken = (part: Locator) =>
    part.evaluate((el) => {
      const found: string[] = []
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      while (walker.nextNode())
        found.push(
          `${walker.currentNode.parentElement!.closest('[lang]')!.getAttribute('lang')}: ${walker.currentNode.textContent}`,
        )
      return found
    })
  expect((await spoken(place(page, 1))).slice(0, 4)).toEqual([
    'ar: Blank 1 of 2',
    'en: : ',
    'ar: less',
    'en: Press to take it back.',
  ])
  expect(await spoken(piece(page, 'rises'))).toEqual(['ar: rises'])
  await piece(page, 'Condensation').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(piece(page, 'Runoff')).toBeFocused()
  await press(page, 'Runoff')
  await expect(page.locator('.ubc-tray p')).toHaveText('Press one for place 2')
})

test('an answer that comes back with no event shows, and new HTML in the middle keeps the focus', async ({ page }) => {
  await put(page, html('cell') + html('water'))
  await page.evaluate(() => {
    for (const [name, value] of [
      ['cell1', '4'],
      ['water2', '3'],
    ])
      document.querySelector<HTMLSelectElement>(`[name="${name}"]`)!.value = value!
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })
  await settle(page)
  expect(await shown(page)).toEqual(['Builds proteins', 'Goes here next', '', '', 'Goes here next', '', 'Runoff', ''])
  await piece(page, 'Captures light').focus()
  await page
    .locator('ubc-question')
    .first()
    .evaluate(
      (el, inside) => {
        const box = document.createElement('div')
        box.innerHTML = inside
        el.replaceChildren(...box.firstElementChild!.childNodes)
      },
      html('cell', { values: { 1: '4' } }),
    )
  await settle(page)
  await expect(page.locator('ubc-question').first().locator('.ubc-face')).toHaveCount(1)
  await expect(page.locator('ubc-question').first().locator(':focus')).toHaveCount(1)
  await press(page, 'Captures light')
  expect(await posts(page)).toBe('4,5,,,,3,,')
})

test('a double tap gives one answer', async ({ page }) => {
  await put(page, html('ethics'))
  await piece(page, 'Kantian ethics').dblclick()
  expect(await posts(page)).toBe('2,,,')
  // On a phone the next long piece comes under the finger.
  await put(page, html('canada'), 390)
  await pieces(page)
    .first()
    .dblclick({ position: { x: 100, y: 20 } })
  expect(await posts(page)).toBe('1,,,,')
  // Two pieces, one after the other, are two answers, also when a person is fast.
  await put(page, html('ethics'), 390)
  await press(page, 'Kantian ethics', 'Virtue ethics')
  await page.waitForTimeout(350)
  await press(page, 'Virtue ethics')
  expect(await posts(page)).toBe('2,1,1,')
})

test('a control that stands for a field has its name', async ({ page }) => {
  const names = () =>
    page
      .locator('.ubc-face button')
      .evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.field ?? '').join())
  await put(page, html('water', { values: { 3: '1' } }))
  expect(await names(), 'a place of an order stands for the line that is in it').toBe('water3,,,,,,,')
  await press(page, 'Runoff')
  expect(await names()).toBe('water3,water2,,,,,,')
  await place(page, 1).click()
  expect(await names()).toBe(',water2,,,,,,')
  await put(page, html('price'))
  expect(await names()).toBe('price1,price2,,,,,,')
})

test('an order with a gap or a double place shows what the form sends', async ({ page }) => {
  await put(page, html('water', { values: { 1: '1', 2: '3', 3: '3' } }))
  expect(await shown(page)).toEqual(['Condensation', 'Goes here next', 'Runoff', ''])
  await expect(pieces(page).nth(2)).toHaveText('Evaporation Also place 3')
  await expect(pieces(page).nth(2)).toBeEnabled()
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('.ubc-error')).toHaveText('Put all 4 lines in order. 1 is left.')
  await pieces(page).nth(2).click()
  expect(await posts(page)).toBe('1,3,2,')
  await expect(pieces(page).nth(2)).toHaveText('Evaporation')
})

test('a field that the page disabled keeps its answer', async ({ page }) => {
  await put(
    page,
    html('water', { values: { 3: '2' } }).replace('name="water3"', 'name="water3" disabled') +
      html('cell', { values: { 1: '4' } })
        .replace('name="cell1"', 'name="cell1" disabled')
        .replace('name="cell2"', 'name="cell2" disabled'),
  )
  const value = (name: string) => page.locator(`[name="${name}"]`).inputValue()
  await expect(place(page, 2)).toBeDisabled()
  await press(page, 'Condensation')
  await place(page, 1).press('ArrowDown')
  expect([await value('water1'), await value('water3')]).toEqual(['1', '2'])
  await expect(place(page, 3)).toContainText('Goes here next')
  await expect(place(page, 6), 'an empty one that nobody can fill').toBeDisabled()
  await expect(place(page, 7)).toContainText('Goes here next')
  await press(page, 'Captures light')
  expect([await value('cell1'), await value('cell2'), await value('cell3')]).toEqual(['4', '', '5'])
})

test('every state is as in the drawing', async ({ page }) => {
  // Half, then an error.
  await put(page, html('water', { values: { 3: '1', 1: '2' } }))
  expect(await shown(page)).toEqual(['Evaporation', 'Condensation', 'Goes here next', ''])
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('.ubc-error')).toHaveText('Put all 4 lines in order. 2 are left.')
  expect(await shown(page)).toEqual(['Evaporation', 'Condensation', 'Empty', 'Empty'])
  await expect(place(page, 3)).toBeFocused()
  await expect(place(page, 3)).toHaveAccessibleDescription('Put all 4 lines in order. 2 are left.')
  await expect(place(page, 1)).toHaveAccessibleDescription('')
  await press(page, 'Runoff', 'Precipitation')
  await expect(page.locator('.ubc-error')).toHaveCount(0)
  await expect(page.locator('.ubc-bad')).toHaveCount(0)
  await page.getByRole('button', { name: 'Start again' }).click()
  await expect(place(page, 3), 'as the server sent it').toContainText('Goes here next')

  // Sent: only the answer.
  const some = { 1: '1', 2: '4', 3: '5', 4: '2' }
  await put(page, html('cell', { values: some, shut: true }))
  expect(await shown(page)).toEqual([
    'Stores the DNA',
    'Builds proteins',
    'Captures light',
    'Releases energy from sugar',
  ])
  await expect(page.locator('.ubc-face :is(button, small, .ubc-tray)')).toHaveCount(0)

  // Marked, with the right answer and without it.
  const rows = () =>
    page
      .locator('.ubc-places > li')
      .evaluateAll((all) =>
        all.map((each) =>
          [...each.querySelectorAll('.ubc-place')].map((part) =>
            [...part.children].map((words) => words.textContent).join(': '),
          ),
        ),
      )
  await put(
    page,
    html('cell', {
      values: some,
      shut: true,
      marks: { 1: ['wrong', '4'], 2: ['wrong', '1'], 3: ['right'], 4: ['right'] },
    }),
  )
  expect(await rows()).toEqual([
    ['Stores the DNA: Not right.', 'Builds proteins: Right answer'],
    ['Builds proteins: Not right.', 'Stores the DNA: Right answer'],
    ['Captures light: Right.'],
    ['Releases energy from sugar: Right.'],
  ])
  await expect(page.getByText('Right answer').first()).toHaveAttribute('lang', 'en')
  await put(
    page,
    html('cell', { values: some, shut: true, marks: { 1: ['wrong'], 2: ['wrong'], 3: ['right'], 4: ['right'] } }),
  )
  expect(await rows()).toEqual([
    ['Stores the DNA: Not right.'],
    ['Builds proteins: Not right.'],
    ['Captures light: Right.'],
    ['Releases energy from sugar: Right.'],
  ])
  await put(
    page,
    html('water', {
      values: { 3: '1', 1: '2', 2: '3', 4: '4' },
      shut: true,
      marks: { 3: ['right'], 1: ['right'], 2: ['wrong', '4'], 4: ['wrong', '3'] },
    }),
  )
  expect(await rows()).toEqual([
    ['Evaporation: Right.'],
    ['Condensation: Right.'],
    ['Runoff: Not right.', 'Precipitation: Right answer'],
    ['Precipitation: Not right.', 'Runoff: Right answer'],
  ])
  await put(page, html('price', { values: { 1: '3', 2: '3' }, shut: true, marks: { 1: ['wrong', '2'], 2: ['right'] } }))
  await expect(page.locator('.ubc-sentence')).toHaveText(
    /buy moreNot right\. lessRight answer coffee, .* usually risesRight\.\.$/,
  )

  // A script can put the answer in later.
  for (const [value, words] of [
    ['1', 'the same amount of'],
    ['2', 'less'],
  ] as const) {
    await page.locator('ubc-question').evaluate((el, value) => {
      el.querySelector('select')!.value = value
      dispatchEvent(new PageTransitionEvent('pageshow'))
    }, value)
    await expect.poll(async () => (await shown(page))[0]).toBe(words)
    await expect(page.locator('.ubc-sentence .ubc-place').first().locator('> span')).toHaveCount(1)
    await expect(page.locator('.ubc-sentence')).toHaveCount(1)
    await expect(page.locator('.ubc-sentence .ubc-full')).toHaveCount(2)
  }

  // Closed with no answer: people can still read the pieces.
  await put(page, html('water', { shut: true }))
  expect(await shown(page)).toEqual(['No answer', 'No answer', 'No answer', 'No answer'])
  await expect(page.locator('.ubc-tray span.ubc-piece')).toHaveText(quiz.water.lines)
  // Two lines in one place, as a form with no script can send: nothing is lost.
  await put(page, html('water', { values: { 1: '1', 2: '1', 3: '2' }, shut: true }))
  for (const line of quiz.water.lines) await expect(page.locator('.ubc-face').getByText(line)).toBeVisible()
})

test('an app can write its own answer words, and a place shows them', async ({ page }) => {
  await put(page, html('cell', { values: { 1: '1' }, shut: true, marks: { 1: ['wrong', 'none of these'] } }))
  await expect(page.locator('.ubc-face')).toContainText('The answer is none of these.')
})

test('320 px, 200% text, wide spacing, forced colours, dark: nothing is cut, 44 px', async ({ page }) => {
  test.slow()
  const marks: Marks = { 1: ['wrong', '2'], 2: ['wrong', '1'] }
  const all =
    ids.map((id) => html(id, { values: { 1: '3' } })).join('') +
    html('cell', { values: { 1: '1', 2: '2', 3: '3', 4: '4' }, marks, shut: true }) +
    html('canada', { values: { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }, marks, shut: true })
  const add = (css: string) =>
    page.evaluate((css) => {
      // the list has the sheet of the look too
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      document.adoptedStyleSheets.push(sheet)
    }, css)
  const cut = () =>
    page.locator('.ubc-piece, .ubc-place, .ubc-line, .ubc-tray p:not(.ubc-next)').evaluateAll((parts) => {
      const heard = [...document.querySelectorAll<HTMLElement>('.ubc-hear')] // only a screen reader has these words
      for (const each of heard) each.style.display = 'none'
      const found = parts
        .filter((part) => {
          const { left, right, top, bottom } = part.getBoundingClientRect(),
            range = document.createRange()
          range.selectNodeContents(part)
          const words = range.getBoundingClientRect()
          return (
            left < 0 ||
            right > innerWidth ||
            part.scrollWidth > part.clientWidth + 1 ||
            (words.height && (words.top < top - 1 || words.bottom > bottom + 1))
          )
        })
        .map((part) => part.outerHTML.slice(0, 200))
      for (const each of heard) each.style.display = ''
      return found
    })
  const check = async (what: string) => {
    await settle(page)
    expect(await sideways(page), what).toBe(0)
    expect(await cut(), what).toEqual([])
    expect(await tooSmall(page), what).toEqual([])
  }
  for (const css of [
    '',
    ':root { font-size: 200% }',
    '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
  ])
    for (const width of [320, 1280]) {
      await put(page, all, width)
      if (css) await add(css)
      await check(`${width} ${css}`)
    }
  for (const media of [{ colorScheme: 'dark' }, { colorScheme: 'light' }, { forcedColors: 'active' }] as const) {
    await page.emulateMedia(media)
    await put(page, all, 390)
    await check(JSON.stringify(media))
    if (!('forcedColors' in media)) expect(await axe(page)).toEqual([])
  }
})

test('on a stage the questions fit in 1280 x 720 or scroll inside', async ({ page }) => {
  test.slow()
  for (const id of ids)
    for (const shut of [false, true]) {
      await put(page, '', 1280, 720)
      await page.evaluate(
        ([ask, inside]) => {
          document.body.innerHTML = `<ubc-stage><h1 slot="title">${ask}</h1><p slot="title">A hint.</p>${inside}</ubc-stage>`
        },
        [
          quiz[id].ask,
          html(id, {
            stage: true,
            shut,
            why: shut,
            values: shut ? { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' } : {},
            marks: shut ? { 1: ['wrong', '2'], 2: ['wrong', '1'] } : {},
          }),
        ],
      )
      await extrasReady(page)
      await settle(page)
      await settle(page)
      expect(await sideways(page), id).toBe(0)
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
        'the stage allows 1 px, for rounding',
      ).toBeLessThanOrEqual(1)
      expect(
        await page.locator('ubc-question').evaluate((el) => getComputedStyle(el).margin),
        'the stage gives the space',
      ).toBe('0px')
      for (const part of [page.locator('.ubc-place').last(), page.locator('.ubc-place, .ubc-piece').last()]) {
        await part.scrollIntoViewIfNeeded()
        await expect(part, id).toBeInViewport({ ratio: 1 })
      }
      expect(
        await page
          .locator('.ubc-face, [data-explains]')
          .evaluateAll((all) => Math.min(...all.map((el) => parseFloat(getComputedStyle(el).fontSize)))),
        id,
      ).toBeGreaterThanOrEqual(24)
    }
})

test('the page above does not move when the script comes', async ({ page }) => {
  const held: (() => void)[] = []
  const path = 'examples/question/pieces.html',
    text = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  expect(text).toContain('layout="pieces"')
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, path)
    await page.route('**/ui/question.js', async (route) => {
      await new Promise<void>((go) => held.push(go))
      await route.fallback()
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => held.length).toBe(1)
    await settle(page)
    const tops = () =>
      page
        .locator('h1, form > p, ubc-question, form > button')
        .evaluateAll((all) => all.map((each) => each.getBoundingClientRect().top + scrollY))
    const legends = () =>
      page
        .locator('legend')
        .evaluateAll((all) =>
          all.map(
            (each) =>
              each.getBoundingClientRect().top -
              each.closest('ubc-question')!.getBoundingClientRect().top +
              each.getBoundingClientRect().height,
          ),
        )
    const [top, legend] = [await tops(), await legends()]
    held.pop()!()
    await expect(page.locator('.ubc-face')).toHaveCount(4)
    await settle(page)
    const now = await tops()
    expect(now.slice(0, 2)).toEqual(top.slice(0, 2))
    for (const [i, bottom] of (await legends()).entries())
      expect(bottom, 'the question and its top stay').toBeCloseTo(legend[i]!, 1)
    await page.unroute('**/ui/question.js')
  }
  // The look is wider than the form before it, and a long question must break at the same words.
  await put(
    page,
    html('water').replace(
      'Put the steps',
      'Think of the whole way from the sea to the clouds and the land. Put the steps',
    ),
  )
  expect(await page.locator('legend').evaluate((el) => (el as HTMLElement).offsetWidth)).toBeLessThanOrEqual(704)
  expect(await page.locator('.ubc-face').evaluate((el) => (el as HTMLElement).offsetWidth)).toBeGreaterThan(704)
})

/** The last question of the page, with the top of its work at this height in the window. */
const bringTo = async (page: Page, top: number) => {
  await page
    .locator('.ubc-work')
    .last()
    .evaluate((el, top) => scrollBy(0, el.getBoundingClientRect().top - top), top)
  await expect(page.locator('.ubc-work').last()).toHaveClass(/ubc-stays/)
}
/** After the slide of a piece. While it moves, it can be in sight for a moment. */
const moved = (page: Page) => page.waitForFunction(() => document.getAnimations().length === 0)

test('the focus stays in sight, and the page does not move with no need', async ({ page }) => {
  await put(page, html('canada', { values: { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' } }), 844, 390)
  await place(page, 1).focus()
  for (const n of [2, 3, 4, 5]) {
    await page.keyboard.press('ArrowDown')
    await moved(page)
    await expect(place(page, n)).toBeFocused()
    await expect(place(page, n)).toBeInViewport({ ratio: 0.95 })
  }
  // Two keys, one soon after the other: the second move starts before the first one ends.
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key)
  await moved(page)
  await expect(place(page, 1)).toBeInViewport({ ratio: 0.95 })
  // The last piece goes to a place that a person sees.
  await put(page, html('growth') + html('cell', { values: { 1: '4', 2: '1', 3: '5' } }), 390, 664)
  await bringTo(page, 100)
  const [last, before] = [places(page).last(), await page.evaluate(() => scrollY)]
  expect(await isUncovered(last)).toBe(true)
  await press(page, 'Releases energy from sugar')
  await moved(page)
  expect(await page.evaluate(() => scrollY)).toBe(before)
  // After a press with the mouse, the arrows still keep the focus in sight.
  await put(page, html('canada'), 390, 500)
  await pieces(page).first().click()
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowDown')
    await moved(page)
    await expect(page.locator('.ubc-tray :focus')).toBeInViewport({ ratio: 0.95 })
  }
})

test('the tray never covers the place that is next', async ({ page }) => {
  await put(page, html('growth') + html('cell'), 390, 664)
  await bringTo(page, 310)
  const cell = page.locator('ubc-question').last().locator('button.ubc-place')
  expect(await isUncovered(cell.nth(3)), 'before').toBe(false)
  for (const [i, name] of ['Builds proteins', 'Stores the DNA', 'Captures light'].entries()) {
    await press(page, name)
    await moved(page)
    await expect(cell.nth(i + 1)).toContainText('Goes here next')
    expect(await isUncovered(cell.nth(i + 1)), `place ${i + 2}`).toBe(true)
    await expect(page.locator('.ubc-work').last(), 'the tray stays under the finger').toHaveClass(/ubc-stays/)
  }
})

test('when the places are out of sight, the words by the tray say where a piece went', async ({ page }) => {
  for (const [width, height] of [
    [390, 664],
    [844, 390],
  ] as const) {
    await put(page, long(12), width, height)
    const words = page.locator('.ubc-went')
    await pieces(page)
      .nth(9)
      .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const before = await page.evaluate(() => scrollY)
    // Not click(): in WebKit it scrolls the page again before it presses.
    const { x, y } = (await pieces(page).nth(9).boundingBox())!
    await page.mouse.click(x + 30, y + 20)
    await expect(place(page, 1)).toContainText('Do step number 10 of it')
    await expect(place(page, 1)).not.toBeInViewport()
    await expect(words).toHaveText('“Do step number 10 of it” is in place 1. Press one for place 2')
    await expect(words).toBeInViewport({ ratio: 0.95 })
    expect(await page.evaluate(() => scrollY), 'the page stays under the finger').toBe(before)
  }
  // With a keyboard, those words never cover the piece that has the focus.
  await put(page, long(12), 390, 664)
  await pieces(page).first().focus()
  for (let i = 0; i < 11; i++) {
    await page.keyboard.press('Enter')
    await moved(page)
    expect(await isUncovered(page.locator('.ubc-tray :focus')), `after ${i + 1}`).toBe(true)
  }
  // A blank has these words only then.
  await put(page, html('price') + html('canada'), 390, 330)
  await expect(page.locator('.ubc-went').first()).toBeHidden()
  await piece(page, 'stays the same').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await piece(page, 'stays the same').click()
  await expect(page.locator('.ubc-went').first()).toHaveText('“stays the same” is in “Blank 2 of 2”.')
  await expect(page.locator('.ubc-went').first()).toBeInViewport({ ratio: 0.95 })
})

test('a tray that becomes low enough stays in sight', async ({ page }) => {
  await put(page, html('canada'), 390, 800)
  const work = page.locator('.ubc-work')
  await work.evaluate((el) => el.scrollIntoView())
  await expect(work).not.toHaveClass(/ubc-stays/)
  for (let i = 0; i < 3; i++) await pieces(page).locator('visible=true').and(page.locator(':enabled')).first().click()
  await expect(work).toHaveClass(/ubc-stays/)
})

test('a marked match with no answer has the right pieces beside the places, and no tray', async ({ page }) => {
  await put(page, html('cell', { shut: true, marks: { 1: ['wrong', '4'], 2: ['wrong', '1'] } }))
  await expect(page.locator('.ubc-tray')).toHaveCount(0)
  const row = page.locator('.ubc-places > li').first(),
    box = (n: number) =>
      row
        .locator('> *')
        .nth(n)
        .evaluate((el) => {
          const { left, top } = el.getBoundingClientRect()
          return { left, top }
        })
  const [line, given, right] = [await box(0), await box(1), await box(2)]
  expect(right.left).toBeGreaterThan(given.left)
  expect(given.left).toBeGreaterThan(line.left)
  expect(right.top).toBeCloseTo(given.top, 0)
  // An order with marks and no answer keeps each mark.
  await put(page, html('water', { shut: true, marks: { 1: ['wrong'], 2: ['wrong'], 3: ['wrong'], 4: ['wrong'] } }))
  await expect(page.locator('.ubc-face [data-mark="wrong"]')).toHaveCount(4)
})

test('a drag between places changes places, and a drop where a piece cannot go does nothing', async ({ page }) => {
  await put(page, html('ethics', { values: { 1: '2', 2: '3' } }))
  await drag(page, place(page, 1), place(page, 2))
  expect(await posts(page), 'shared partners change places too').toBe('3,2,,')
  await put(page, html('price'))
  await drag(page, piece(page, 'less'), place(page, 2))
  expect(await posts(page), 'each blank has its own pieces').toBe(',')
  await put(page, html('water', { values: { 1: '2' } }).replace('name="water1"', 'name="water1" disabled'))
  await drag(page, piece(page, 'Runoff'), place(page, 2))
  expect(await page.locator('[name="water2"]').inputValue(), 'a place that the page keeps').toBe('')
  // Over its own place, a piece goes nowhere.
  await put(page, html('water', { values: { 1: '1' } }))
  const { x, y } = (await place(page, 1).boundingBox())!
  await page.mouse.move(x + 30, y + 20)
  await page.mouse.down()
  await page.mouse.move(x + 60, y + 22, { steps: 3 })
  await expect(page.locator('.ubc-moving')).toHaveCount(1)
  await expect(page.locator('.ubc-over')).toHaveCount(0)
  await page.mouse.up()
  expect(await posts(page)).toBe('1,,,')
})

test('a drag that the browser stops, or that ends outside the window, leaves nothing behind', async ({ page }) => {
  await put(page, html('water'))
  const start = async () => {
    await piece(page, 'Runoff').hover()
    await page.mouse.down()
    await place(page, 1).hover({ force: true })
    await expect(page.locator('.ubc-over')).toHaveCount(1)
  }
  await start()
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'mouse' })))
  await expect(page.locator('.ubc-moving, .ubc-over')).toHaveCount(0)
  await page.mouse.up()
  expect(await posts(page)).toBe(',,,')
  await start()
  // The window did not hear the end. The next move has no button.
  await page.evaluate(() =>
    dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 40, clientY: 40 })),
  )
  await expect(page.locator('.ubc-moving, .ubc-over')).toHaveCount(0)
  await page.mouse.up()
  expect(await posts(page)).toBe(',,,')
})

test('a piece with a picture of a file can be dragged', async ({ page }) => {
  await put(
    page,
    html('graphs').replace(
      /<li data-value="1">.*?<\/li>/,
      '<li data-value="1"><img src="/examples/look/shots/a-phone.png" alt="" width="60" height="40"></li>',
    ),
  )
  await drag(page, page.locator('.ubc-tray img'), place(page, 2))
  expect(await posts(page)).toBe(',1,,')
})

test('a key with Alt, Ctrl or Meta belongs to the browser', async ({ page }) => {
  await put(page, html('water', { values: { 1: '1' } }))
  await place(page, 1).focus()
  const stopped = await place(page, 1).evaluate((el) =>
    ['altKey', 'ctrlKey', 'metaKey'].map(
      (key) =>
        !el.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', [key]: true, bubbles: true, cancelable: true }),
        ),
    ),
  )
  expect(stopped).toEqual([false, false, false])
  expect(await posts(page)).toBe('1,,,')
})

test('the face has the language and the direction of the list, and a mark has the language around it', async ({
  page,
}) => {
  await put(
    page,
    html('cell', { values: { 1: '1' }, marks: { 1: ['wrong', 'none'] }, shut: true })
      .replace('<ul>', '<ul dir="rtl" lang="ar">')
      .replace('<li ', '<li lang="fr" '),
  )
  await expect(page.locator('.ubc-face')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('.ubc-face')).toHaveAttribute('lang', 'ar')
  for (const note of ['[data-mark]', '[data-answer]'])
    expect(
      await page.locator(`.ubc-face ${note}`).evaluate((el) => el.closest('[lang]')!.getAttribute('lang')),
      note,
    ).toBe('fr')
  await put(page, html('water').replace('<ol>', '<ol dir="rtl" lang="ar">'))
  await piece(page, 'Condensation').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(piece(page, 'Runoff')).toBeFocused()
})

test('new HTML brings the focus back to the same place', async ({ page }) => {
  const inside = html('cell', { values: { 1: '4', 2: '1' } })
  await put(page, inside)
  await place(page, 2).focus()
  await page.locator('ubc-question').evaluate((el, inside) => {
    const box = document.createElement('div')
    box.innerHTML = inside
    el.replaceChildren(...box.firstElementChild!.childNodes)
  }, inside)
  await settle(page)
  await expect(place(page, 2)).toBeFocused()
})
