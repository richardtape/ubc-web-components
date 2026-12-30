// The side of a stage: the slots `side` and `timer`.
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, expectFitted, pageScroll, settle, useOneFont, visit as visitPage, words } from './look.ts'
import { axe, checkExamples, listen } from './pages.ts'

const [light, dark, side] = ['light', 'dark', 'side'].map((name) => `examples/stage/${name}.html`) as [
  string,
  string,
  string,
]
const projectors = [
  [1024, 768],
  [1920, 1080],
] as const
const join = `<div slot="side" class="join"><svg viewBox="0 0 10 10" width="160" height="160"><path d="M0 0h10v10H0z"/></svg>
  <p>Join at <strong class="join-address">poll.example.ca</strong></p><p>Code <strong class="join-code">KMPT</strong></p></div>`
const timer = (look = '') =>
  `<ubc-timer slot="timer" ${look && `look="${look}"`}><button class="quiet">Pause</button></ubc-timer>`

/** The real timer never arrives here: these tests are about the stage, with a stand-in or before any timer. */
async function visit(page: Page, path: string, width?: number, height?: number, script?: boolean) {
  await visitPage(page, path, width, height, script)
  await page.route('**/ui/timer.js', () => {})
}

let said: string[]
test.beforeEach(({ page }) => {
  said = listen(page)
})
test.afterEach(({}, { title }) => {
  if (!title.startsWith('without the script')) expect(said).toEqual([]) // that one blocks the script, and each browser says so in its own words
})

/** A stand-in for ubc-timer, until it is there. It has the states and the event of the real one, and fills the part that it gets. Its
 * lines are high, because the letters of some fonts have a higher box than the line, and the first line is at the top of the window. */
const defineTimer = (page: Page) =>
  page.evaluate(() => {
    customElements.define(
      'ubc-timer',
      class extends HTMLElement {
        static observedAttributes = ['look']
        states = this.attachInternals().states
        figures = document.createElement('p')
        constructor() {
          super()
          const root = this.attachShadow({ mode: 'open' })
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(`:host { display: block; background: light-dark(#002145, #0c3059); color: #fff; font-size: 24px } p { margin: 0; font-size: 40px; line-height: 1.6; font-variant-numeric: tabular-nums }
          button { margin: 0 }
          :host(:state(sentence)) { display: flex; align-items: center; gap: 1rem; background: none; color: inherit }
          :host(:state(sentence)) p { font-size: 24px }
          :host(:state(line):state(large)) { block-size: 100vh }`)
          root.adoptedStyleSheets = [sheet]
          this.figures.textContent = '4:12'
          root.append(this.figures, document.createElement('slot'))
        }
        attributeChangedCallback() {
          for (const look of ['clock', 'line', 'sentence'])
            this.states[look === (this.getAttribute('look') ?? 'clock') ? 'add' : 'delete'](look)
        }
        connectedCallback() {
          this.attributeChangedCallback()
        }
        large(on: boolean) {
          this.states[on ? 'add' : 'delete']('large')
          this.dispatchEvent(new CustomEvent('ubc-refit', { bubbles: true }))
        }
      },
    )
  })

/** Puts this in the stage, after what is there. */
const add = async (page: Page, html: string) => {
  await page.locator('ubc-stage').evaluate((el, html) => el.insertAdjacentHTML('beforeend', html), html)
  await settle(page)
  await settle(page)
}
const large = async (page: Page, on = true) => {
  await page.locator('ubc-timer').evaluate((el, on) => (el as unknown as { large(on: boolean): void }).large(on), on)
  await settle(page)
}
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!
const inside = (selector: string) => `ubc-stage ${selector}`
const isFull = (page: Page) => page.locator('ubc-stage').evaluate((el) => el.matches(':state(side-full)'))

/** No part of the stage is on another one, and all of them are in the window. */
const expectApart = async (page: Page, what: string) => {
  const boxes = await page.locator('ubc-stage').evaluate((stage) => {
    const parts = [...stage.shadowRoot!.querySelectorAll('.scroller, .more')].map(
      (el) => [el.parentElement!.className + ' ' + el.className, el] as const,
    )
    return [...parts, ['timer', stage.querySelector('ubc-timer')] as const].flatMap(([name, el]) => {
      const { left, right, top, bottom, width, height } = el?.getBoundingClientRect() ?? new DOMRect()
      return width && height ? [{ name, left, right, top, bottom }] : []
    })
  })
  const { width, height } = page.viewportSize()!
  expect(
    boxes.filter(
      (each) => each.left < -0.5 || each.top < -0.5 || each.right > width + 0.5 || each.bottom > height + 0.5,
    ),
    `${what}: off the screen`,
  ).toEqual([])
  const over = boxes.flatMap((a) =>
    boxes
      .filter(
        (b) => a !== b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1,
      )
      .map((b) => `${a.name} / ${b.name}`),
  )
  expect(over, `${what}: one part covers another`).toEqual([])
}

checkExamples([side])

/** Where the title, the content and the aside were before the stage had a side: x, y, width, height. Version 0.1.0 gives these
 * numbers with the font of `useOneFont`. */
const before = [
  [
    'light',
    1024,
    768,
    [
      [41, 35, 942, 180],
      [41, 241, 942, 445],
      [41, 686, 942, 82],
    ],
  ],
  [
    'light',
    1920,
    1080,
    [
      [77, 49, 1766, 280],
      [77, 367, 1766, 591],
      [77, 957, 1766, 123],
    ],
  ],
  [
    'light',
    390,
    844,
    [
      [20, 24, 350, 221],
      [20, 269, 350, 272],
      [20, 729, 350, 115],
    ],
  ],
  [
    'dark',
    1024,
    768,
    [
      [41, 35, 942, 182],
      [41, 243, 942, 443],
      [41, 686, 942, 82],
    ],
  ],
  [
    'dark',
    1920,
    1080,
    [
      [77, 49, 1766, 190],
      [77, 276, 1766, 681],
      [77, 957, 1766, 123],
    ],
  ],
  [
    'dark',
    390,
    844,
    [
      [20, 24, 350, 400],
      [20, 448, 350, 684],
      [20, 1132, 350, 115],
    ],
  ],
  [
    'beside',
    1024,
    768,
    [
      [41, 35, 405, 652],
      [497, 35, 486, 652],
      [41, 686, 942, 82],
    ],
  ],
  [
    'beside',
    1920,
    1080,
    [
      [77, 49, 759, 909],
      [932, 49, 911, 909],
      [77, 957, 1766, 123],
    ],
  ],
  [
    'beside',
    390,
    844,
    [
      [20, 24, 350, 221],
      [20, 269, 350, 272],
      [20, 729, 350, 115],
    ],
  ],
] as const

test('with nothing in the two slots, each part is where it was in 0.1.0', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the letters of each browser have their own width')
  for (const [path, width, height, wanted] of before) {
    await visit(page, `examples/stage/${path}.html`, width, height)
    await useOneFont(page)
    const boxes = await page.locator('ubc-stage').evaluate((el) =>
      ['title', 'content', 'aside'].map((name) => {
        const { x, y, width, height } = el.shadowRoot!.querySelector(`.${name}`)!.getBoundingClientRect()
        return [x, y, width, height].map(Math.round)
      }),
    )
    expect(boxes, `${path}, ${width}`).toEqual(wanted)
    await expect(page.locator(inside('.side'))).toBeHidden()
  }
})

test('the stage changes no named value of the page, with the two slots empty and with both in use', async ({
  page,
}) => {
  const names = ['--all', '--rest', '--page', '--side', '--timer', '--large', '--clock', '--wide', '--ubc-side-width']
  await visit(page, light, 1440, 900)
  await defineTimer(page)
  await adjust(
    page,
    `:root { ${names.map((name) => `${name}: 123px`).join('; ')} } h1 { max-inline-size: var(--side) }`,
  )
  const read = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el, names) => names.map((name) => getComputedStyle(el).getPropertyValue(name)), names)
  for (const html of ['', timer() + join]) {
    await add(page, html)
    for (const selector of ['h1', 'ubc-chart', 'p[slot="aside"]', ...(html ? ['ubc-timer', '.join'] : [])])
      expect(await read(selector), selector).toEqual(names.map(() => '123px'))
    expect((await box(page, 'h1')).width).toBeCloseTo(123)
  }
})

for (const [width, height] of projectors)
  for (const path of [light, dark])
    test(`${path} at ${width} x ${height}: the side, a timer in each look, and both fit`, async ({ page }) => {
      for (const [html, share] of [
        [join, 0.23],
        ...['clock', 'line', 'sentence'].flatMap(
          (look) =>
            [
              [timer(look), look === 'clock' ? 0.33 : 0],
              [timer(look) + join, look === 'clock' ? 0.33 : 0.23],
            ] as const,
        ),
      ] as const) {
        const what = html.replace(/\s+/g, ' ').slice(0, 45) + (html.includes('join') ? ' and join' : '')
        await visit(page, path, width, height)
        await defineTimer(page)
        await add(page, html)
        // A long question, eight bars and a line at the top are more than this window holds. Then the answers scroll alone.
        const isTooMuch = path === dark && width === 1024 && html.includes('line')
        if (!isTooMuch) await expectFitted(page, what)
        await expect(page.locator(inside('.more:visible')), what).toHaveCount(isTooMuch ? 1 : 0)
        expect(await pageScroll(page), what).toEqual([0, 0])
        expect(
          (await words(page)).filter(({ size }) => size < 24),
          what,
        ).toEqual([])
        await expectApart(page, what)
        const column = page.locator(inside('.side'))
        if (!share) await expect(column, what).toBeHidden()
        else {
          const { x, y, width: wide, height: high } = (await column.boundingBox())!
          expect(wide / width, what).toBeCloseTo(share, 2)
          expect(x + wide, what).toBeCloseTo(width, 0)
          expect(y + high, what).toBeCloseTo(height, 0)
          if (!html.includes('line')) expect(y, what).toBe(0)
        }
        expect(await isFull(page), what).toBe(false)
      }
    })

test('the values change the width and the background of the column, with a clock too', async ({ page }) => {
  await visit(page, side, 1000, 700)
  await defineTimer(page)
  const colour = () => page.locator(inside('.side')).evaluate((el) => getComputedStyle(el).backgroundColor)
  const surface = await colour()
  expect(surface).not.toBe(await page.locator('ubc-stage').evaluate((el) => getComputedStyle(el).backgroundColor))
  await adjust(page, ':root { --ubc-stage-side-width: 40%; --ubc-stage-side-background: rgb(1, 2, 3) }')
  await settle(page)
  expect(await colour()).toBe('rgb(1, 2, 3)')
  expect(await box(page, inside('.side'))).toEqual({ x: 600, y: 0, width: 400, height: 700 })
  await add(page, timer())
  expect(await box(page, inside('.side'))).toEqual({ x: 600, y: 0, width: 400, height: 700 })
  expect(await box(page, 'ubc-timer')).toEqual({ x: 600, y: 0, width: 400, height: 350 })
})

test('with a side and no line at the bottom, there is space below the answers, and a timer alone still reaches the edge', async ({
  page,
}) => {
  await visit(page, side, 1024, 768)
  const chart = await box(page, 'ubc-chart')
  expect(768 - chart.y - chart.height).toBeGreaterThan(20)
  await defineTimer(page)
  await page.locator('ubc-stage').evaluate((el) => el.replaceChildren())
  await add(page, timer() + join)
  expect((await box(page, 'ubc-timer')).height).toBe(768)
})

test('the space below the answers goes on top of the padding of the page', async ({ page }) => {
  await visit(page, side, 1000, 1000)
  const below = () =>
    page.locator(inside('.body')).evaluate((el) => Math.round(innerHeight - el.getBoundingClientRect().bottom))
  expect(await below()).toBe(30)
  await adjust(page, ':root { --ubc-stage-padding: 4vh 4vw 5vh }')
  await settle(page)
  expect(await below()).toBe(80)
  await page.setViewportSize({ width: 390, height: 844 })
  await settle(page)
  const [body, column] = [await box(page, inside('.body')), await box(page, inside('.side'))]
  expect(column.y - body.y - body.height).toBe(24)
})

test('the clock keeps its half when what is below it scrolls', async ({ page }) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  await add(page, `${timer()}<div slot="side">${'<p>Bring your notes to the next class.</p>'.repeat(30)}</div>`)
  await expect(page.locator(inside('.side .more'))).toBeVisible()
  expect((await box(page, 'ubc-timer')).height).toBe(384)
  await expectApart(page, 'a clock above words that scroll')
})

test('nothing goes into the space at the edges of the column before the words get smaller and side-full comes', async ({
  page,
}) => {
  await visit(page, light, 1440, 900)
  await add(page, '<div slot="side" class="block"></div>')
  for (const [css, wanted] of [
    ['block-size: 100cqh', false],
    ['block-size: calc(100cqh + 8px)', true],
    ['inline-size: 100cqw; block-size: 9px', false],
    ['inline-size: calc(100cqw + 8px); block-size: 9px', true],
  ] as const) {
    await adjust(page, `.block { ${css} }`)
    await page.locator('ubc-stage').evaluate((el) => {
      el.dispatchEvent(new CustomEvent('ubc-refit'))
    })
    expect(await isFull(page), css).toBe(wanted)
  }
  for (let count = 1; count < 16; count++) {
    await page.locator('.block').evaluate((el, count) => {
      el.innerHTML = '<p>Bring your notes to the next class.</p>'.repeat(count)
    }, count)
    await adjust(page, '')
    await settle(page)
    if (await isFull(page)) return expect(count).toBeGreaterThan(8)
    const [last, column] = [await box(page, '.block p >> nth=-1'), await box(page, inside('.side'))]
    expect(last.y + last.height, `${count} lines`).toBeLessThanOrEqual(column.y + column.height - 27 + 1)
  }
  throw new Error('It was never full')
})

test('a clock reaches the edges of the column, and below it there is room for a picture and four lines of words', async ({
  page,
}) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  await add(page, timer())
  const column = await box(page, inside('.side'))
  expect(await box(page, 'ubc-timer')).toEqual(column)
  await add(page, `<div slot="side" class="room"></div>`)
  await adjust(page, '.room { block-size: 100cqh }')
  await settle(page)
  const [clock, room] = [await box(page, 'ubc-timer'), await box(page, '.room')]
  expect([clock.x, clock.y, clock.width]).toEqual([column.x, 0, column.width])
  expect(room.y).toBeGreaterThan(clock.y + clock.height)
  expect(room.height).toBeGreaterThanOrEqual(154 + 170)
  await expect(page.locator(inside('.more:visible'))).toHaveCount(0)
})

test('each look has its place, also before the timer is defined, and a change moves it after one ubc-refit', async ({
  page,
}) => {
  await visit(page, light, 1024, 768)
  await add(page, `<ubc-timer slot="timer" look="line"><p>Talk until 11:05.</p></ubc-timer>`)
  const [atTop, stage] = [await box(page, 'ubc-timer'), await box(page, 'ubc-stage')]
  expect([atTop.x, atTop.y, atTop.width, stage.height]).toEqual([0, 0, 1024, 768])
  await expectFitted(page, 'an undefined timer')
  expect((await words(page)).find(({ text }) => text === 'Talk until 11:05.')!.left).toBeGreaterThan(8)

  await defineTimer(page)
  const move = async (look: string) => {
    await page.locator('ubc-timer').evaluate((el, look) => {
      el.setAttribute('look', look)
      el.dispatchEvent(new CustomEvent('ubc-refit', { bubbles: true }))
    }, look)
    // The event is enough: this does not wait for a frame.
    return Promise.all(['ubc-timer', 'h1', 'ubc-chart'].map((each) => box(page, each)))
  }
  let [clock, question, answers] = await move('clock')
  expect(clock!.x).toBeGreaterThan(question!.x + question!.width)
  expect(clock!.height).toBe(768)
  ;[clock, question, answers] = await move('sentence')
  expect(clock!.y).toBeGreaterThanOrEqual(question!.y + question!.height)
  expect(clock!.y + clock!.height).toBeLessThan(answers!.y)
  expect(clock!.x).toBe(question!.x)
  await large(page)
  ;[clock, question] = [await box(page, 'ubc-timer'), await box(page, 'h1')]
  expect(clock.y + clock.height).toBeLessThanOrEqual(question.y)
  await expectApart(page, 'a large sentence')
  ;[clock, question] = await move('line')
  expect(clock!).toEqual({ x: 0, y: 0, width: 1024, height: 384 }) // it asks for more, and gets half
  expect(question!.y).toBeGreaterThan(384)
  await expectApart(page, 'a large line')
  ;[clock, question] = await move('clock')
  expect(clock!.width / 1024).toBeCloseTo(0.64, 2)
  expect(clock!.x + clock!.width).toBeCloseTo(1024, 0)
  expect(question!.x + question!.width).toBeLessThan(clock!.x)
  await expectApart(page, 'a large clock')
  await expectFitted(page, 'a large clock')
})

test('a large clock grows to the left, and what is below it keeps its size and its place', async ({ page }) => {
  for (const [width, height] of projectors) {
    await visit(page, light, width, height)
    await defineTimer(page)
    await add(page, timer() + join)
    const look = async () => ({
      clock: await box(page, 'ubc-timer'),
      picture: await box(page, '.join svg'),
      words: await box(page, '.join-code'),
      all: await box(page, '.join'),
    })
    const [before, size] = [await look(), await page.locator('.join').evaluate((el) => getComputedStyle(el).fontSize)]
    // At the end it has other words.
    await page.locator('ubc-timer').evaluate((el) => {
      el.shadowRoot!.querySelector('p')!.textContent = 'Time is up, and these are more words than before'
    })
    await large(page)
    const after = await look()
    expect(after).toEqual({ ...before, clock: { ...before.clock, x: after.clock.x, width: after.clock.width } })
    expect(after.clock.width / width).toBeCloseTo(0.64, 2)
    expect(after.clock.x + after.clock.width).toBeCloseTo(width, 0)
    expect(await page.locator('.join').evaluate((el) => getComputedStyle(el).fontSize)).toBe(size)
    await expectApart(page, 'a large clock with a join code')
    await expectFitted(page, 'a large clock with a join code')
    await large(page, false)
    expect(await look()).toEqual(before)
  }
})

test('a timer alone has the whole window, with a line at the bottom and with a side too', async ({ page }) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  await page.locator('ubc-stage').evaluate((el) => el.replaceChildren())
  for (const look of ['clock', 'line', 'sentence']) {
    await page.locator('ubc-stage').evaluate((el) => el.replaceChildren())
    await add(page, timer(look))
    expect(await box(page, 'ubc-timer'), look).toEqual({ x: 0, y: 0, width: 1024, height: 768 })
  }
  await add(page, '<p slot="aside">Join at <strong>poll.example.ca</strong></p>')
  let [clock, aside] = [await box(page, 'ubc-timer'), await box(page, 'p[slot="aside"]')]
  expect([clock.x, clock.y, clock.width]).toEqual([0, 0, 1024])
  expect(clock.y + clock.height).toBeLessThanOrEqual(aside.y)
  expect(aside.x).toBeGreaterThan(30)
  await add(page, join)
  clock = await box(page, 'ubc-timer')
  const column = await box(page, inside('.side'))
  expect(clock.x + clock.width).toBeCloseTo(column.x, 0)
  expect([column.y, column.height]).toEqual([0, 768])
  await expectApart(page, 'alone, with a side')
})

test('a clock that ticks does not fit the stage again, and a new place does so a few times and then stops', async ({
  page,
}) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  await add(page, timer() + join)
  const counts = await page.locator('ubc-stage').evaluate(async (stage) => {
    let count = 0
    const original = stage.getAttribute.bind(stage)
    stage.getAttribute = (name: string) => {
      if (name === 'scheme') count++
      return original(name)
    } // each fit reads the scheme
    const frames = async (many: number) => {
      for (let i = 0; i < many; i++) await new Promise((done) => requestAnimationFrame(done))
    }
    const clock = stage.querySelector('ubc-timer')!
    const figures = clock.shadowRoot.querySelector('p')!
    for (let i = 60; i > 0; i--) {
      figures.textContent = `4:${String(i - 1).padStart(2, '0')}`
      await frames(1)
    }
    const found = [count]
    for (const look of ['line', 'sentence', 'clock']) {
      count = 0
      clock.setAttribute('look', look)
      clock.dispatchEvent(new CustomEvent('ubc-refit', { bubbles: true }))
      await frames(10)
      found.push(count)
      count = 0
      await frames(20)
      found.push(count)
    }
    return found
  })
  // None for the ticks. Two for each move: the event, and the slotchange that the move sends. Then none.
  expect(counts).toEqual([0, 2, 0, 2, 0, 2, 0])
})

test('the focus stays on a button in the timer when the timer moves', async ({ page }) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  await add(page, timer())
  await page.locator('ubc-timer button').focus()
  const isFocused = () => page.evaluate(() => document.activeElement?.localName)
  for (const look of ['line', 'sentence', 'clock']) {
    await page.locator('ubc-timer').evaluate((el, look) => {
      el.setAttribute('look', look)
    }, look)
    await settle(page)
    expect(await isFocused(), look).toBe('button')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await settle(page)
  expect(await isFocused(), 'a small window').toBe('button')
})

test('the focus stays on a button inside the timer too', async ({ page }) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  await add(page, timer())
  await page.locator('ubc-timer').evaluate((el) => {
    const hide = Object.assign(document.createElement('button'), { textContent: 'Hide the time' })
    el.shadowRoot!.append(hide)
    hide.focus()
  })
  const focused = () => page.evaluate(() => document.activeElement?.shadowRoot?.activeElement?.textContent)
  expect(await focused()).toBe('Hide the time')
  for (const look of ['line', 'sentence', 'clock']) {
    await page.locator('ubc-timer').evaluate((el, look) => {
      el.setAttribute('look', look)
    }, look)
    await settle(page)
    expect(await focused(), look).toBe('Hide the time')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await settle(page)
  expect(await focused(), 'a small window').toBe('Hide the time')
})

test('a side that is too full gets smaller words, then scrolls alone and says what is left', async ({
  page,
  browserName,
}) => {
  await visit(page, light, 1440, 900)
  await add(page, '<div slot="side"><p>Late?</p></div>')
  const region = page.getByRole('region', { name: 'Beside the question' })
  const size = () => page.locator('[slot="side"]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const question = await box(page, 'h1')
  const largest = await size()
  expect(largest).toBeGreaterThan(24)
  await expect(page.locator(inside('[tabindex]'))).toHaveCount(0)

  const fill = async (count: number) => {
    await page.locator('[slot="side"]').evaluate((el, count) => {
      el.innerHTML = '<p>Bring your notes to the next class.</p>'.repeat(count)
    }, count)
    await settle(page)
  }
  let count = 1
  while ((await size()) === largest) await fill(++count)
  expect(await size()).toBeGreaterThanOrEqual(24)
  await expect(region).toHaveCount(0)
  await expectFitted(page, 'smaller words')

  await fill(30)
  expect(await size()).toBe(24)
  expect(await isFull(page)).toBe(true)
  await expect(region).toHaveAttribute('tabindex', '0')
  await expect(page.locator(inside('[tabindex]'))).toHaveCount(1)
  const more = page.locator(inside('.side .more'))
  await expect(more).toHaveText(/^The last \d\d% is below\. Scroll to see it\.$/)
  expect(await pageScroll(page)).toEqual([0, 0])
  await expectApart(page, 'a side that scrolls')
  expect(await box(page, 'h1'), 'the question does not change').toEqual(question)
  expect(await axe(page)).toEqual([])
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(region).toBeFocused()
  await page.keyboard.press('End')
  await expect(more).toHaveText('This is the end. There is more above.')
  expect((await words(page)).filter(({ size }) => size < 24)).toEqual([])
})

test('the state side-full lets a page hide a picture, and then the words fit and nothing scrolls', async ({ page }) => {
  await visit(page, light, 1024, 768)
  await defineTimer(page)
  // A block of the app's own. The class "join" hides its picture by itself.
  await add(
    page,
    timer() +
      join.replace('class="join"', 'class="late"').replace('width="160" height="160"', 'width="180" height="300"'),
  )
  await expect(page.locator(inside('.side .more'))).toBeVisible()
  await adjust(page, 'ubc-stage:state(side-full) svg { display: none }')
  await page.locator('.join-code').evaluate((el) => {
    el.textContent = 'KMPS'
  })
  await settle(page)
  const look = async () => [
    await isFull(page),
    await page.locator('.late svg').isVisible(),
    await page.locator(inside('.more:visible')).count(),
    await box(page, '.late'),
  ]
  const found = await look()
  expect(found.slice(0, 3)).toEqual([true, false, 0])
  await expectFitted(page, 'with no picture')
  for (const size of [
    [1920, 1080],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width: size[0], height: size[1] })
    await settle(page)
    if (size[0] === 1920) expect((await look()).slice(0, 3)).toEqual([false, true, 0])
  }
  expect(await look(), 'the same window gives the same result').toEqual(found)
  // Nothing goes on and off while nobody does anything.
  const changes = await page.locator('ubc-stage').evaluate(async (stage) => {
    let count = 0
    new MutationObserver((records) => {
      count += records.length
    }).observe(stage.shadowRoot!, { subtree: true, childList: true, attributes: true, characterData: true })
    await new Promise((done) => setTimeout(done, 400))
    return count
  })
  expect(changes).toBe(0)
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`in a small window it is an ordinary page, in the right order, ${colorScheme}`, async ({ page }) => {
    for (const look of ['clock', 'line', 'sentence']) {
      await visit(page, light, 390, 844)
      await defineTimer(page)
      await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), colorScheme)
      await add(page, timer(look) + join)
      const tops = await Promise.all(
        ['ubc-timer', 'h1', 'ubc-chart', '.join', 'p[slot="aside"] >> nth=0'].map((each) => box(page, each)),
      )
      for (let i = 1; i < tops.length; i++)
        expect(tops[i]!.y, `${look}, ${i}`).toBeGreaterThanOrEqual(tops[i - 1]!.y + tops[i - 1]!.height)
      expect((await pageScroll(page))[0]).toBe(0)
      expect((await words(page)).filter(({ left, right }) => left < 0 || right > 390)).toEqual([])
      expect(await axe(page), look).toEqual([])
    }
    await page.setViewportSize({ width: 1024, height: 768 })
    await settle(page)
    expect(await axe(page), 'on a projector').toEqual([])
  })

test('in forced colours the parts are readable', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, side, 1024, 768)
  await add(page, timer())
  const [text, back] = await page
    .locator('[slot="side"]')
    .evaluate((el) => [
      getComputedStyle(el).color,
      getComputedStyle(el.assignedSlot!.closest('.side')!).backgroundColor,
    ])
  expect(contrast(text, back)).toBeGreaterThanOrEqual(4.5)
  await expectApart(page, 'forced colours')
})
