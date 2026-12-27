// The looks `clock` and `line` of ubc-timer on a ubc-stage.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { UbcTimer } from '../src/types.ts'
import { contrast, pageScroll } from './look.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, listen, pass, settle, stopClock, visit, words } from './pages.ts'

const second = 1000
const start = Date.parse('2027-01-14T19:00:00Z')
const at = (seconds: number) => new Date(start + seconds * second).toISOString()

const looks = ['clock', 'line'] as const
type Look = (typeof looks)[number]
const projectors = [
  [1024, 768],
  [1280, 720],
  [1920, 1080],
] as const
/** The seconds that are left, and the other attributes. */
const moments = {
  running: [252, ''],
  'an hour': [3849, ''],
  added: [252, ''],
  last: [48, ''],
  paused: [252, ''],
  hidden: [252, ''],
  large: [0, ''],
  quiet: [0, 'finish="quiet"'],
} as const
type Moment = keyof typeof moments

const until = '<p>Talk until 11:05 am.</p>'
const controls = '<form><button>Pause</button><button class="quiet">Add a minute</button></form>'
const sentence =
  '<p>Talk with the two people beside you until 11:05 am, then choose one of you to tell the class what you found.</p>'
const atEnd = '<p slot="up" hidden>Go back to your own seat, and open your notes from the last class.</p>'
const join =
  '<div slot="side" class="join"><p>Join at <strong>poll.example.ca</strong></p><p>Code <strong class="join-code">KMPT</strong></p></div>'
/** A question that is short, with a list. */
const pairs = `<h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
  <ol><li>What happens to the gas in a warm bottle of soda?</li><li>What does that mean for the air above a warmer ocean?</li><li>Does this make the warming larger or smaller?</li></ol>
  <p slot="aside">Join at <strong>poll.example.ca</strong></p><p slot="aside">Code <code>KMPT</code></p>`

const settings = (left: number, total: number) => `now="${at(0)}" ends="${at(left)}" total="${total}"`
const timerTag = (look: Look, moment: Moment = 'running', inside = until) => {
  const [left, more] = moments[moment]
  const time =
    moment === 'paused' ? `now="${at(0)}" left="${left}" total="300"` : settings(left, left > 300 ? 5400 : 300)
  return `<ubc-timer slot="timer" look="${look}" ${time} ${more}>${inside}</ubc-timer>`
}

const timer = (page: Page) => page.locator('ubc-timer')
const hide = (page: Page) => timer(page).getByRole('button', { name: /the time$/ })
type Box = { x: number; y: number; width: number; height: number }
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!
const boxes = async (page: Page, ...selectors: string[]) =>
  Object.fromEntries(await Promise.all(selectors.map(async (each) => [each, await box(page, each)] as const)))
const look = (page: Page, part: string, property: string) =>
  timer(page)
    .locator(part)
    .first()
    .evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property)
const cover = (a: Box, b: Box) =>
  a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1

type Options = { width?: number; height?: number; inside?: string; dark?: boolean; stopped?: boolean; alone?: boolean }
/** Opens a stage. `inside` is what it holds instead of the long question and the eight bars of the example. */
async function put(
  page: Page,
  html: string,
  { width = 1280, height = 720, inside, dark = false, stopped = true, alone = false }: Options = {},
) {
  if (stopped) await stopClock(page)
  await visit(page, 'examples/stage/dark.html', width, height)
  await page.locator('ubc-stage').evaluate(
    (stage, { html, inside, dark, alone }) => {
      stage.setAttribute('scheme', dark ? 'dark' : 'light')
      if (alone) stage.innerHTML = html
      else if (inside !== undefined) stage.innerHTML = inside + html
      else stage.insertAdjacentHTML('beforeend', html)
    },
    { html, inside, dark, alone },
  )
  await extrasReady(page)
  if (stopped) await pass(page, 40)
  await settle(page)
  await settle(page)
}

/** Opens a stage at this moment of the timer. */
async function putMoment(
  page: Page,
  each: Look,
  moment: Moment,
  options: Options & { below?: string; words?: string } = {},
) {
  await put(page, timerTag(each, moment, options.words) + (options.below ?? ''), options)
  if (moment === 'hidden') await hide(page).click()
  if (moment === 'added')
    await timer(page).evaluate(
      (el: UbcTimer, time) => {
        el.time = time
      },
      { now: at(0), ends: at(312), total: 360 },
    )
  if (options.stopped ?? true) await pass(page, 40)
  await settle(page)
}

/** The clock of the server goes on to the moment with this much time left. An answer from an earlier moment does not count, so go down.
 * The end is at `end`: put the timer with the same end, or it says "1 minute added". */
const goTo = async (page: Page, left: number, end: number, total = end) => {
  await timer(page).evaluate(
    (el: UbcTimer, time) => {
      el.time = time
    },
    { now: at(end - left), ends: at(end), total },
  )
  await pass(page, 40)
}

/** The page does not scroll, all the words are in the window and large enough, and no part is on another one. */
async function expectClear(page: Page, what: string) {
  expect(await pageScroll(page), `${what}: the page scrolls`).toEqual([0, 0])
  const { width, height } = page.viewportSize()!
  const inTimer = await timer(page).evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect()
    const pen = new OffscreenCanvas(1, 1).getContext('2d')!
    const read = (each: Element) => {
      const range = document.createRange()
      range.selectNodeContents(each)
      const { x, y: top, width, height: high } = range.getBoundingClientRect()
      // This box is higher than the letters, and by how much depends on the font. So the browser measures the letters.
      // `font` itself is empty when a part of it has no short form, such as the figures of one width.
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(each)
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`
      const { fontBoundingBoxAscent, actualBoundingBoxAscent, actualBoundingBoxDescent } = pen.measureText(
        each.textContent,
      )
      const lines = Math.max(1, new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size)
      const [y, bottom] = [
        top + fontBoundingBoxAscent - actualBoundingBoxAscent,
        lines > 1 ? top + high : top + fontBoundingBoxAscent + actualBoundingBoxDescent,
      ]
      const height = bottom - y
      return {
        name: each.textContent,
        size: parseFloat(fontSize),
        measured: parseFloat(pen.font.match(/[\d.]+(?=px)/)![0]),
        isButton: each.localName === 'button' && !each.closest('ubc-timer'),
        x,
        y,
        width,
        height,
      }
    }
    const all = [
      ...el.shadowRoot!.querySelectorAll('.figures, .words, .row button'),
      ...el.querySelectorAll('p, button'),
    ]
      .filter((each) => each.checkVisibility({ visibilityProperty: true }))
      .map(read)
    return { part: { x: left, y: top, width, height }, all }
  })
  const { part, all } = inTimer
  expect(all.length, what).toBeGreaterThan(0)
  for (const each of all) {
    expect(Math.abs(each.measured / each.size - 1), `${what}: ${each.name}: the font of the measure`).toBeLessThan(0.01) // Firefox rounds a large size by a pixel or two
    expect(each.size, `${what}: ${each.name}`).toBeGreaterThanOrEqual(each.isButton ? 20 : 24)
    expect(
      each.x >= part.x &&
        each.y >= part.y - 1 &&
        each.x + each.width <= part.x + part.width &&
        each.y + each.height <= part.y + part.height + 1,
      `${what}: ${each.name} is in the part of the timer`,
    ).toBe(true)
    for (const other of all)
      if (other !== each) expect(cover(each, other), `${what}: ${each.name} / ${other.name}`).toBe(false)
  }
  const others = await page.locator('ubc-stage').evaluate((stage) =>
    [...stage.shadowRoot!.querySelectorAll('.scroller')]
      .filter((each) => each.checkVisibility())
      .map((each) => {
        const { x, y, width, height } = each.getBoundingClientRect()
        return { x, y, width, height }
      })
      .filter(({ width, height }) => width && height),
  )
  for (const each of others) expect(cover(part, each), `${what}: the timer covers a part of the stage`).toBe(false)
  const button = (await hide(page).count()) ? (await hide(page).textContent())! : ''
  const outside = await page
    .locator('ubc-stage .scroller')
    .evaluateAll((all) => all.some((each) => each.scrollHeight > each.clientHeight + 1))
  const seen = (await words(page)).filter(({ text }) => text !== button)
  expect(
    seen.filter(({ size }) => size < 24),
    `${what}: under 24 px`,
  ).toEqual([])
  // Answers that are more than the window holds scroll alone, and the stage says so.
  if (!outside)
    expect(
      seen.filter(
        ({ left, right, top, bottom }) =>
          left < 0 || top + 0.2 * (bottom - top) < 0 || right > width || bottom - 0.03 * (bottom - top) > height,
      ),
      `${what}: off the screen`,
    ).toEqual([])
}

let said: string[]
test.beforeEach(({ page }) => {
  said = listen(page)
})
test.afterEach(() => {
  expect(said).toEqual([])
})

for (const each of looks)
  test.describe(`the look ${each}`, () => {
    for (const [width, height] of projectors)
      for (const [name, inside] of [
        ['a long question and eight bars', undefined],
        ['a short question and a list', pairs],
      ] as const)
        test(`fits at each moment, ${width} x ${height}, with ${name}`, async ({ page }) => {
          for (const moment of Object.keys(moments) as Moment[]) {
            await putMoment(page, each, moment, { width, height, ...(inside && { inside }) })
            await expectClear(page, moment)
            if (inside) await expect(page.locator('ubc-stage .more:visible'), moment).toHaveCount(0)
            if (moment === 'hidden') await hide(page).click() // the choice is kept for this visit
          }
        })

    test('the figures stay in their part, from 60 minutes to the last second, and an hour too', async ({ page }) => {
      for (const [width, height] of projectors)
        for (const below of ['', join]) {
          await put(page, timerTag(each).replace(at(252), at(36000)) + below, { width, height })
          for (const left of [36000, 3849, 3600, 3599, 1448, 600, 599, 248, 61, 60, 48, 10, 1]) {
            await goTo(page, left, 36000, Math.max(3600, left))
            await expectClear(page, `${width}, ${left} s${below && ', with a side'}`)
          }
        }
    })

    test('60 ticks fit the stage no more than once, also over the half of the time, and with words for the end', async ({
      page,
    }) => {
      await put(
        page,
        timerTag(each, 'running', `${until}<p slot="up" hidden>Back to your seats.</p>`).replace(at(252), at(175)),
      )
      await page.locator('ubc-stage').evaluate((stage) => {
        const count = { fits: 0 }
        Object.assign(window, { count })
        const original = stage.getAttribute.bind(stage)
        stage.getAttribute = (name: string) => {
          if (name === 'scheme') count.fits++
          return original(name)
        } // each fit reads the scheme
      })
      for (let i = 0; i < 60; i++) await pass(page, second)
      expect(
        await page.evaluate(() => (window as unknown as { count: { fits: number } }).count.fits),
      ).toBeLessThanOrEqual(1)
    })

    test('a change of state sends one ubc-refit', async ({ page }) => {
      await put(page, timerTag(each, 'last').replace(at(48), at(62)))
      await page.evaluate(() => {
        Object.assign(window, { refits: 0 })
        document.addEventListener('ubc-refit', () => {
          ;(window as unknown as { refits: number }).refits++
        })
      })
      const refits = () => page.evaluate(() => (window as unknown as { refits: number }).refits)
      await pass(page, 3 * second)
      expect(await timer(page).evaluate((el) => el.matches(':state(last)'))).toBe(true)
      expect(await refits(), 'the last minute').toBe(1)
      await pass(page, 10 * second)
      expect(await refits()).toBe(1)
      await pass(page, 50 * second)
      expect(await timer(page).evaluate((el) => el.matches(':state(large)'))).toBe(true)
      expect(await refits(), 'the end').toBe(2)
    })

    test('the last minute makes the figures bolder and moves nothing else', async ({ page }) => {
      for (const [width, height] of projectors)
        for (const below of ['', join]) {
          await put(page, (timerTag(each) + below).replace(at(252), at(62)), { width, height })
          const others = ['h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer', '.row button', ...(below ? ['.join'] : [])]
          const [before, figures, weight] = [
            await boxes(page, ...others),
            await box(page, '.figures'),
            Number(await look(page, '.figures', 'font-weight')),
          ]
          await pass(page, 5 * second)
          await expect(timer(page).locator('.words')).toHaveText('Last minute')
          expect(Number(await look(page, '.figures', 'font-weight'))).toBeGreaterThanOrEqual(weight + 100)
          expect(await boxes(page, ...others), `${width}`).toEqual(before)
          const now = await box(page, '.figures')
          for (const side of ['x', 'y', 'height'] as const)
            expect(now[side], `${width}: ${side}`).toBeCloseTo(figures[side], 1)
        }
    })

    test('what is beside the question keeps its box at a large end', async ({ page }) => {
      for (const [width, height] of projectors) {
        await put(page, timerTag(each, 'last') + join, { width, height })
        const before = await boxes(page, '.join', '.join-code')
        await pass(page, 50 * second)
        expect(await timer(page).evaluate((el) => el.matches(':state(large)'))).toBe(true)
        if (each === 'clock') expect(await boxes(page, '.join', '.join-code')).toEqual(before)
        await expectClear(page, 'the end with a side')
      }
    })

    test('a quiet end moves nothing', async ({ page }) => {
      await put(page, timerTag(each, 'last').replace('total', 'finish="quiet" total'))
      const before = await boxes(page, 'h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer')
      await pass(page, 50 * second)
      await expect(timer(page).locator('.words')).toHaveText('Time is up')
      expect(await boxes(page, 'h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer')).toEqual(before)
    })

    test('alone, it uses the whole window, in the same way with a line at the bottom or a side', async ({ page }) => {
      for (const [width, height] of projectors)
        for (const [below, moment] of [
          ['', 'running'],
          ['', 'an hour'],
          ['', 'large'],
          ['', 'quiet'],
          ['<p slot="aside">We start again at 11:10 am.</p>', 'running'],
          [join, 'running'],
        ] as const) {
          await putMoment(page, each, moment, { width, height, below, alone: true })
          const what = `${width}, ${moment}, ${below.slice(0, 20)}`
          await expectClear(page, what)
          const shown = await box(
            page,
            moment === 'large' || moment === 'quiet' ? 'ubc-timer .words' : 'ubc-timer .figures',
          )
          const part = await box(page, 'ubc-timer')
          if (!below) expect(part, what).toEqual({ x: 0, y: 0, width, height })
          if (moment === 'running')
            expect(parseFloat(await look(page, '.figures', 'font-size')), what).toBeGreaterThan(
              Math.min(0.25 * width, 0.45 * height),
            )
          expect(shown.x, what).toBeGreaterThan(0.05 * width)
        }
    })

    test('its script comes late, and no part of the stage moves', async ({ page }) => {
      for (const [width, height] of [...projectors, [390, 844]] as const)
        for (const [name, tag, below] of [
          ['with a long sentence', timerTag(each, 'running', sentence), ''],
          ['with a side', timerTag(each), join],
          ['with nothing inside', timerTag(each, 'running', ''), ''],
          ['paused', timerTag(each, 'paused'), ''],
          ['with a form', timerTag(each, 'running', '<form><button class="quiet">Pause</button></form>'), ''],
        ] as const) {
          await page.unrouteAll({ behavior: 'wait' })
          await visit(page, 'examples/stage/dark.html', width, height)
          let arrive = () => {}
          const held = new Promise<void>((done) => {
            arrive = done
          })
          await page.route('**/ui/timer.js', async (route) => {
            await held
            await route.fulfill({ path: 'dist/timer.js', contentType: 'text/javascript' })
          })
          await page
            .locator('ubc-stage')
            .evaluate((stage, html) => stage.insertAdjacentHTML('beforeend', html), tag + below)
          await settle(page)
          await settle(page)
          const parts = ['h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer', ...(below ? ['.join', '.join-code'] : [])]
          const before = await boxes(page, ...parts)
          expect(await timer(page).evaluate((el) => el.matches(':defined'))).toBe(false)
          arrive()
          await extrasReady(page)
          await settle(page)
          await settle(page)
          expect(await timer(page).evaluate((el) => el.matches(`:state(${el.getAttribute('look')})`))).toBe(true)
          const after = await boxes(page, ...parts)
          for (const part of parts)
            for (const side of ['x', 'y', 'width', 'height'] as const)
              expect(
                Math.abs(after[part]![side] - before[part]![side]),
                `${width}, ${name}: ${part} ${side}`,
              ).toBeLessThanOrEqual(1)
        }
    })

    test('on a phone and at a zoom of 400% it is a part of an ordinary page', async ({ page }) => {
      for (const [width, height] of [
        [390, 844],
        [320, 180],
      ] as const)
        for (const moment of Object.keys(moments) as Moment[]) {
          await putMoment(page, each, moment, {
            width,
            height,
            inside: pairs,
            below: join,
            words: `${until}<p slot="up" hidden>Go back to your own seat, and open your notes from the last class.</p>`,
          })
          const what = `${width}, ${moment}`
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
            what,
          ).toBeLessThanOrEqual(0)
          const [part, question] = [await box(page, 'ubc-timer'), await box(page, 'h1')]
          expect(part.width, what).toBe(width)
          expect(question.y, what).toBeGreaterThanOrEqual(part.y + part.height)
          const letters = ({ text, top, bottom }: { text: string; top: number; bottom: number }) => [
            top + 0.2 * (bottom - top),
            bottom - (/\d$/.test(text) ? 0.18 : 0.03) * (bottom - top),
          ]
          const inside = (await words(page)).filter(({ text }) =>
            /left|minute|Paused|the time|Time|Talk|Go back|^\d+:/.test(text),
          )
          expect(inside.length, what).toBeGreaterThan(0)
          for (const each of inside) {
            expect(
              each.left >= 0 && each.right <= width && each.bottom <= part.y + part.height + 1,
              `${what}: ${each.text}`,
            ).toBe(true)
            for (const other of inside)
              if (other !== each)
                expect(
                  each.left < other.right - 1 &&
                    other.left < each.right - 1 &&
                    letters(each)[0]! < letters(other)[1]! &&
                    letters(other)[0]! < letters(each)[1]!,
                  `${what}: ${each.text} / ${other.text}`,
                ).toBe(false)
          }
          if (moment === 'hidden') await hide(page).click()
        }
    })

    for (const dark of [false, true])
      test(`axe finds nothing, and each moment has contrast, ${dark ? 'dark' : 'light'}`, async ({ page }) => {
        for (const alone of [false, true])
          for (const moment of Object.keys(moments) as Moment[]) {
            await putMoment(page, each, moment, { dark, alone, stopped: false })
            const what = `${moment}${alone ? ', alone' : ''}`
            expect(await axe(page), what).toEqual([])
            // Colours that are partly clear are mixed here with what is behind them.
            const colours = await timer(page).evaluate((el) => {
              const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
              const mixed = (...layers: string[]) => {
                for (const layer of layers) {
                  canvas.fillStyle = layer
                  canvas.fillRect(0, 0, 1, 1)
                }
                return `rgb(${[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ')})`
              }
              const back = getComputedStyle(el).backgroundColor
              const seen = (part: string) =>
                [...el.shadowRoot!.querySelectorAll(part)].filter((each) => each.checkVisibility())
              const line = seen('.line')[0]
              return {
                back,
                words: seen('.figures, .words, .row button').map((each) => mixed(back, getComputedStyle(each).color)),
                line:
                  line && getComputedStyle(line).display !== 'none'
                    ? mixed(back, getComputedStyle(line).borderBlockStartColor)
                    : undefined,
              }
            })
            for (const colour of colours.words) expect(contrast(colour, colours.back), what).toBeGreaterThanOrEqual(4.5)
            if (each === 'line' && colours.line)
              expect(contrast(colours.line, colours.back), what).toBeGreaterThanOrEqual(3)
            if (moment === 'hidden') await hide(page).click()
          }
      })

    test('in forced colours it has an edge or a line, and all its words', async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'Safari has no forced colours')
      await page.emulateMedia({ forcedColors: 'active' })
      for (const moment of ['running', 'paused', 'large'] as const) {
        await putMoment(page, each, moment)
        await expectClear(page, moment)
        if (each === 'clock' || moment === 'large')
          expect(await timer(page).evaluate((el) => getComputedStyle(el).outlineStyle), moment).toBe('solid')
        else expect(parseFloat(await look(page, '.line', 'border-top-width')), moment).toBeGreaterThan(1)
      }
    })

    test('nothing slides, for a person who asked for less movement or for anyone', async ({ page }) => {
      for (const reducedMotion of ['reduce', 'no-preference'] as const) {
        await page.emulateMedia({ reducedMotion })
        await put(page, timerTag(each, 'last').replace(at(48), at(2)))
        await pass(page, 3 * second)
        expect(await timer(page).evaluate((el) => el.matches(':state(large)'))).toBe(true)
        expect(
          await page.evaluate(
            () =>
              [...document.getAnimations(), ...document.querySelector('ubc-timer')!.shadowRoot.getAnimations()].length,
          ),
        ).toBe(0)
      }
    })
  })

test.describe('the look clock, its own', () => {
  test('is a navy part, with the figures as large as a third of the window lets, and Hide the time at the bottom', async ({
    page,
  }) => {
    await put(page, timerTag('clock'))
    const [part, figures, button] = [
      await box(page, 'ubc-timer'),
      await box(page, '.figures'),
      await box(page, '.row button'),
    ]
    expect(part.x / 1280).toBeCloseTo(0.67, 2)
    expect([part.y, part.height]).toEqual([0, 720])
    expect(
      contrast(await timer(page).evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)'),
    ).toBeGreaterThan(12)
    expect(parseFloat(await look(page, '.figures', 'font-size')) / 12.8).toBeCloseTo(12, 0)
    expect(Math.abs(figures.y + figures.height / 2 - 360)).toBeLessThan(60)
    expect(button.y + button.height).toBeGreaterThan(680)
  })

  test('the figures get smaller with more of them, and with something below them', async ({ page }) => {
    const sizes = []
    for (const [left, below] of [
      [252, ''],
      [1448, ''],
      [3849, ''],
      [252, join],
    ] as const) {
      await put(page, `${timerTag('clock')}${below}`.replace(at(252), at(left)))
      sizes.push(parseFloat(await look(page, '.figures', 'font-size')))
    }
    expect(sizes[1]).toBeLessThan(sizes[0]!)
    expect(sizes[2]).toBeLessThan(sizes[1]!)
    expect(sizes[3]).toBeLessThan(sizes[0]!)
  })

  test('at a large end its part grows, and the words fill its width', async ({ page }) => {
    await put(page, timerTag('clock', 'large'))
    const part = await box(page, 'ubc-timer')
    expect(part.width / 1280).toBeCloseTo(0.64, 2)
    const wide = await timer(page)
      .locator('.words')
      .evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect().width
      })
    expect(wide / part.width).toBeGreaterThan(0.75)
  })
})

/** The words, the figures and Hide the time: x, y, width and height. */
const timerParts = (page: Page) =>
  timer(page).evaluate((el) =>
    Object.fromEntries(
      ['.figures', '.words', '.row button'].map((part) => {
        const range = document.createRange()
        range.selectNodeContents(el.shadowRoot!.querySelector(part)!)
        const { x, y, right, bottom } = range.getBoundingClientRect()
        return [part, { x, y, right, bottom }]
      }),
    ),
  ) as Promise<Record<string, { x: number; y: number; right: number; bottom: number }>>
test.describe('much from the app', () => {
  for (const each of looks)
    for (const [width, height] of projectors)
      test(`${each}, ${width} x ${height}: a paragraph with controls, or a long sentence, covers nothing`, async ({
        page,
      }) => {
        for (const inside of [until + controls, sentence, until + controls + atEnd])
          for (const below of ['', join])
            for (const moment of ['running', 'an hour', 'last', 'paused', 'large', 'quiet'] as const) {
              await put(page, timerTag(each, moment, inside) + below, { width, height, inside: pairs })
              await expectClear(page, `${moment}, ${inside.slice(0, 60)}${below && ', with a side'}`)
            }
      })

  test('the last minute and a pause move nothing around it, with a paragraph and controls', async ({ page }) => {
    for (const each of looks)
      for (const [width, height] of projectors)
        for (const inside of [until + controls, sentence]) {
          await put(page, timerTag(each, 'running', inside).replace(at(252), at(300)), { width, height })
          const others = ['h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer', '.row button']
          await goTo(page, 70, 300)
          const before = await boxes(page, ...others)
          await goTo(page, 50, 300)
          await expect(timer(page).locator('.words')).toHaveText('Last minute')
          await expect(page.getByText(/^Talk/)).toBeHidden()
          expect(await boxes(page, ...others), `${each}, ${width}, last minute`).toEqual(before)
          await timer(page).evaluate((el: UbcTimer, now) => {
            el.time = { now, left: 70, total: 300 }
          }, at(260))
          await pass(page, 40)
          await expect(timer(page).locator('.words')).toHaveText('Paused')
          expect(await boxes(page, ...others), `${each}, ${width}, paused`).toEqual(before)
        }
  })
})

test.describe('no button of the app moves', () => {
  /** The button of the app, and what is around the timer. */
  const places = (page: Page) =>
    boxes(
      page,
      'ubc-timer form button',
      'ubc-timer form button.quiet',
      'h1',
      'ubc-chart',
      'p[slot="aside"]',
      'ubc-timer',
    )
  for (const each of looks)
    for (const [width, height] of projectors)
      test(`${each}, ${width}: at a change of state, at half of the time, with long news, and at a quiet end`, async ({
        page,
      }) => {
        for (const inside of [
          until + controls,
          controls + '<p slot="up" hidden>Back to your seats.</p>',
          until + controls + '<p slot="up" hidden>Back to your seats.</p>',
        ])
          for (const below of each === 'clock' ? ['', join] : ['']) {
            await put(page, (timerTag(each, 'quiet', inside) + below).replace(`ends="${at(0)}"`, `ends="${at(300)}"`), {
              width,
              height,
            })
            const before = await places(page)
            const expectStill = async (what: string) =>
              expect(await places(page), `${width}, ${inside.length}, ${below.length}: ${what}`).toEqual(before)
            await goTo(page, 160, 300)
            await expectStill('more than half')
            await goTo(page, 140, 300)
            await expectStill('less than half')
            await hide(page).click()
            await pass(page, 40)
            await expectStill('hidden')
            await hide(page).click()
            await hide(page).evaluate((el) => (el as HTMLElement).blur())
            await goTo(page, 50, 300)
            await expectStill('the last minute')
            await timer(page).evaluate(
              (el: UbcTimer, [now, ends]) => {
                el.time = { now: now!, ends: ends!, total: 450 }
              },
              [at(255), at(450)],
            )
            await pass(page, 40)
            await expect(timer(page).locator('.words')).toHaveText('2 minutes 30 seconds added')
            await expectStill('long news')
            await expectClear(page, `${each}, ${width}, long news`)
            await timer(page).evaluate((el: UbcTimer, now) => {
              el.time = { now, left: 180, total: 450 }
            }, at(270))
            await pass(page, 40)
            await expectStill('paused')
            await goTo(page, 0, 450)
            await expect(timer(page).locator('.words')).toHaveText('Time is up')
            await expectStill('a quiet end')
            await expectClear(page, `${each}, ${width}, a quiet end`)
          }
      })

  test('two buttons are on one line in the strip, and Hide the time is not over them', async ({ page }) => {
    for (const each of looks)
      for (const [width, height] of projectors) {
        await put(page, timerTag(each, 'running', until + controls), { width, height })
        const all = await page.locator('ubc-timer form button').evaluateAll((all) =>
          all.map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect()
            return { x, y, width, height }
          }),
        )
        const target = await box(page, '.row button')
        if (each === 'line') expect(all[0]!.y, `${width}`).toBe(all[1]!.y)
        for (const button of all)
          expect(button.y + button.height <= target.y || button.x + button.width <= target.x, `${each}, ${width}`).toBe(
            true,
          )
      }
  })
})

test('a quiet end with words for the end moves nothing around the timer, and covers nothing', async ({ page }) => {
  for (const each of looks)
    for (const [width, height] of projectors)
      for (const inside of [until + atEnd, atEnd, until + controls + atEnd, controls + atEnd]) {
        await put(page, timerTag(each, 'quiet', inside).replace(`ends="${at(0)}"`, `ends="${at(300)}"`), {
          width,
          height,
        })
        const around = ['h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer']
        const before = await boxes(page, ...around)
        await goTo(page, 0, 300)
        const what = `${each}, ${width}, ${inside.slice(0, 40)}`
        await expect(page.getByText('Go back to your own seat')).toBeVisible()
        expect(await boxes(page, ...around), what).toEqual(before)
        await expectClear(page, what)
      }
})

for (const [width, height] of projectors)
  test(`long news covers nothing in the line, and moves nothing around it, ${width}`, async ({ page }) => {
    for (const inside of [until, sentence, until + controls])
      for (const left of [290, 160, 140, 80, 20]) {
        await put(page, timerTag('line', 'running', inside).replace(at(252), at(300)), { width, height, inside: pairs })
        await goTo(page, left, 300)
        const before = await boxes(page, 'h1', 'ol', 'ubc-timer')
        await timer(page).evaluate(
          (el: UbcTimer, [now, ends]) => {
            el.time = { now: now!, ends: ends!, total: 450 }
          },
          [at(301 - left), at(450)],
        )
        await pass(page, 40)
        await expect(timer(page).locator('.words')).toHaveText('2 minutes 30 seconds added')
        const what = `${width}, ${left} s, ${inside.slice(0, 30)}`
        await expectClear(page, what)
        expect(await boxes(page, 'h1', 'ol', 'ubc-timer'), what).toEqual(before)
      }
  })

test('the tail of a large "p" touches nothing', async ({ page }) => {
  for (const each of looks)
    for (const [width, height] of projectors) {
      await put(page, timerTag(each, 'large', atEnd), { width, height })
      const bottom = await timer(page)
        .locator('.words')
        .evaluate((el) => {
          const pen = new OffscreenCanvas(1, 1).getContext('2d')!
          const { fontWeight, fontSize, fontFamily } = getComputedStyle(el)
          pen.font = `${fontWeight} ${fontSize} ${fontFamily}`
          const range = document.createRange()
          range.selectNodeContents(el)
          const { fontBoundingBoxAscent, actualBoundingBoxDescent } = pen.measureText(el.textContent)
          return range.getBoundingClientRect().top + fontBoundingBoxAscent + actualBoundingBoxDescent
        })
      expect((await box(page, 'ubc-timer [slot="up"]')).y, `${each}, ${width}`).toBeGreaterThan(bottom + 4)
    }
})

test('the words of the clock stay where they are when a figure goes away', async ({ page }) => {
  for (const [width, height] of [...projectors, [390, 844]] as const)
    for (const below of ['', join]) {
      await put(page, timerTag('clock').replace(at(252), at(40000)) + below, { width, height })
      for (const [before, after] of [
        [36000, 35999],
        [3600, 3599],
        [600, 599],
      ] as const) {
        await goTo(page, before, 40000)
        const words = (await timerParts(page))['.words']
        await goTo(page, after, 40000)
        expect((await timerParts(page))['.words'], `${width}, ${before} s`).toEqual(words)
      }
    }
})

test.describe('the figures of the line', () => {
  test('keep their place in the last minute, for any total', async ({ page }) => {
    for (const [width, height] of projectors)
      for (const total of [65, 75, 90, 120, 180, 240, 600]) {
        await put(page, timerTag('line').replace(at(252), at(total)).replace('total="300"', `total="${total}"`), {
          width,
          height,
        })
        // 60.5 s is 1:01, and 60 s is the last minute. The line itself gets shorter by less than 1% of the window.
        await goTo(page, 60.5, total)
        const before = await timerParts(page)
        await goTo(page, 60, total)
        const after = await timerParts(page)
        await expect(timer(page).locator('.words')).toHaveText('Last minute')
        // Bolder figures are wider: they grow to the left from their end, or to the right at the edge of the page.
        const wider =
          after['.figures']!.right - after['.figures']!.x - before['.figures']!.right + before['.figures']!.x
        const moved = Math.min(
          ...(['x', 'right'] as const).map((side) => Math.abs(after['.figures']![side] - before['.figures']![side])),
        )
        expect(moved, `${width}, ${total} s`).toBeLessThanOrEqual((0.5 / total) * width + 1)
        expect(wider, `${width}, ${total} s`).toBeLessThan(0.03 * width)
      }
  })

  test('take their room before a long sentence of the app, which wraps', async ({ page }) => {
    for (const [width, height] of projectors)
      for (const [left, total] of [
        [300, 300],
        [252, 300],
        [160, 300],
        [140, 300],
        [3849, 5400],
        [35000, 36000],
      ] as const) {
        await put(page, timerTag('line', 'running', sentence).replace(at(252), at(total)), {
          width,
          height,
          inside: pairs,
        })
        await goTo(page, left, total)
        await expectClear(page, `${width}, ${left} of ${total} s`)
      }
  })
})

const themes = ['back-row', 'department', 'lab-bench', 'language-class', 'quiet-page']
for (const each of looks)
  for (const [width, height] of projectors)
    test(`${each}, ${width} x ${height}: Time is up fits on one line in each theme and in a very wide font, and is large in all of them`, async ({
      page,
    }) => {
      for (const [name, css] of [
        ...themes.map((name) => [
          name,
          readFileSync(new URL(`../examples/themes/${name}.css`, import.meta.url), 'utf8'),
        ]),
        ['wide', ':root { --ubc-font: "Arial Black", "Verdana", sans-serif }'],
      ] as [string, string][])
        for (const moment of ['running', 'last', 'large', 'quiet'] as const) {
          await put(
            page,
            timerTag(each)
              .replace(at(252), at(300))
              .replace(' >', moment === 'quiet' ? ' finish="quiet">' : ' >'),
            { width, height, inside: pairs },
          )
          await adjust(page, css)
          await settle(page)
          await goTo(page, moment === 'running' ? 252 : moment === 'last' ? 48 : 0, 300)
          await settle(page)
          await expectClear(page, `${each}, ${width}, ${name}, ${moment}`)
          if (moment === 'running' || moment === 'last') continue
          const lines = await timer(page)
            .locator('.words')
            .evaluate((el) => {
              const range = document.createRange()
              range.selectNodeContents(el)
              return {
                count: range.getClientRects().length,
                share: range.getBoundingClientRect().width / document.querySelector('ubc-timer')!.clientWidth,
              }
            })
          expect(lines.count, `${each}, ${name}, ${moment}`).toBe(1)
          if (moment === 'large' && each === 'clock') expect(lines.share, name).toBeGreaterThan(0.8)
        }
    })

test('the focus ring of a button of the app can be seen in each part', async ({ page }) => {
  for (const dark of [false, true])
    for (const each of looks)
      for (const moment of ['running', 'last', 'paused', 'large', 'quiet'] as const)
        for (const button of [
          '<button>Pause</button>',
          '<button class="quiet">Pause</button>',
          '<button data-ubc-more>More</button>',
        ]) {
          await put(page, timerTag(each, moment, `<form>${button}</form>`), { dark })
          await page.locator('ubc-timer button').first().focus()
          const [ring, back] = (await page
            .locator('ubc-timer button')
            .first()
            .evaluate((el) => {
              const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
              return [
                getComputedStyle(el).outlineColor,
                getComputedStyle(el.closest('ubc-timer')!).backgroundColor,
              ].map((colour) => {
                canvas.fillStyle = colour
                canvas.fillRect(0, 0, 1, 1)
                return `rgb(${[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ')})`
              })
            })) as [string, string]
          expect(
            contrast(ring, back),
            `${each}, ${moment}, ${dark ? 'dark' : 'light'}, ${button}`,
          ).toBeGreaterThanOrEqual(3)
        }
})

test('a timer with no time yet has its place, and nothing moves when the time comes', async ({ page }) => {
  for (const each of looks)
    for (const [width, height] of [...projectors, [390, 844]] as const) {
      await put(page, `<ubc-timer slot="timer" look="${each}">${until}</ubc-timer>`, { width, height })
      const before = await boxes(page, 'h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer')
      expect(
        await timer(page).evaluate((el) => ['clock', 'line'].filter((look) => el.matches(`:state(${look})`))),
      ).toEqual([each])
      await goTo(page, 252, 300)
      expect(await boxes(page, 'h1', 'ubc-chart', 'p[slot="aside"]', 'ubc-timer'), `${each}, ${width}`).toEqual(before)
    }
  expect(said.splice(0).every((each) => each.includes('has no time'))).toBe(true)
})

test('a line takes the colours and the weight of the page. The sizes of a page change nothing on a stage, and a clock keeps its own colours', async ({
  page,
}) => {
  const values =
    ':root { --ubc-timer-size: 20px; --ubc-timer-line-size: 1px; --ubc-timer-weight: 400; --ubc-timer-background: rgb(1, 2, 3); --ubc-timer-text: rgb(250, 251, 252); --ubc-timer-line: rgb(9, 200, 9) }'
  const read = () =>
    timer(page).evaluate((el) => {
      const [figures, words, line] = ['.figures', '.words', '.line'].map((each) =>
        getComputedStyle(el.shadowRoot!.querySelector(each)!),
      )
      return {
        sizes: [figures!.fontSize, line!.display !== 'none' && line!.blockSize],
        colours: [getComputedStyle(el).backgroundColor, words!.color, line!.borderTopColor],
        weight: figures!.fontWeight,
      }
    })
  for (const each of looks) {
    await put(page, timerTag(each))
    const before = await read()
    await adjust(page, values)
    await settle(page)
    const after = await read()
    expect(after.sizes, each).toEqual(before.sizes)
    if (each === 'line')
      expect([...after.colours, after.weight]).toEqual(['rgb(1, 2, 3)', 'rgb(250, 251, 252)', 'rgb(9, 200, 9)', '400'])
    else expect([...after.colours.slice(0, 2), after.weight]).toEqual([...before.colours.slice(0, 2), before.weight])
  }
})

test.describe('the look line, its own', () => {
  const ends = async (page: Page) => {
    const [line, time, button] = [
      await box(page, 'ubc-timer .line'),
      await box(page, 'ubc-timer .time'),
      await box(page, '.row button'),
    ]
    return { line: line.x + line.width, left: time.x, right: time.x + time.width, button }
  }

  test('the line is at the very top, and the figures are at its end and never off the screen or under Hide the time', async ({
    page,
  }) => {
    for (const [width, height] of projectors) {
      await put(page, timerTag('line').replace(at(252), at(300)), { width, height })
      expect(await box(page, 'ubc-timer .line')).toMatchObject({ x: 0, y: 0 })
      const margin = 0.04 * width
      for (let left = 300; left > 0; left -= 20) {
        await goTo(page, left, 300)
        const { line, button } = await ends(page)
        const parts = await timerParts(page)
        const [from, right] = [parts['.figures']!.x, parts['.words']!.right]
        const what = `${width}, ${left} s`
        expect(line, what).toBeCloseTo((left / 300) * width, 0)
        expect(from, what).toBeGreaterThanOrEqual(margin - 1)
        expect(right, what).toBeLessThanOrEqual(width - margin + 1)
        // "left" ends where the line ends, or as near as the edges and the room for "Last minute" let it.
        const { '.words': words, '.figures': figures } = parts
        const lineEnd = Math.min(line, 0.822 * width)
        if (figures!.x > margin + 2 && left > 60)
          expect(Math.abs(words!.right - lineEnd), what).toBeLessThanOrEqual(0.02 * width)
        expect(button.x + button.width <= from || button.x >= right, what).toBe(true)
      }
    }
  })

  test('without total there is no line, and hidden time does not say where it is', async ({ page }) => {
    await put(page, timerTag('line').replace('total="300"', ''))
    await expect(timer(page).locator('.line')).toBeHidden()
    expect((await box(page, '.figures')).x).toBeCloseTo(51, 0)
    const places = []
    for (const left of [280, 40]) {
      await put(page, timerTag('line').replace(at(252), at(left)).replace(until, ''))
      if (left === 280) await hide(page).click()
      await pass(page, 40)
      places.push(await timerParts(page))
    }
    expect(places[0]!['.words']!.x).toBe(places[1]!['.words']!.x)
    expect(places[0]!['.row button']).toEqual(places[1]!['.row button'])
  })

  test('it is thicker in the last minute, and hollow when paused', async ({ page }) => {
    const height = async (moment: Moment) => {
      await putMoment(page, 'line', moment)
      return (await box(page, 'ubc-timer .line')).height
    }
    const running = await height('running')
    expect(running / 7.2).toBeCloseTo(3.2, 0)
    expect(await height('paused')).toBe(running)
    expect(parseFloat(await look(page, '.line', 'border-top-width'))).toBeLessThan(running / 4)
    expect(await height('last')).toBeGreaterThan(1.3 * running)
  })

  test('at a large end it is a band of the action colour over half of the window, with words as large as fit', async ({
    page,
  }) => {
    await put(page, timerTag('line', 'large'))
    expect(await box(page, 'ubc-timer')).toEqual({ x: 0, y: 0, width: 1280, height: 360 })
    const action = await page.locator('ubc-stage').evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'))
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('i { color: var(--ubc-color-action) }')
      document.adoptedStyleSheets = [sheet]
      const { color } = getComputedStyle(probe)
      probe.remove()
      return color
    })
    expect(await timer(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(action)
    expect(parseFloat(await look(page, '.words', 'font-size'))).toBeGreaterThan(0.15 * 1280)
  })

  test('alone, the whole window is the line', async ({ page }) => {
    await put(page, timerTag('line'), { alone: true })
    const line = await box(page, 'ubc-timer .line')
    expect([line.x, line.y, line.height]).toEqual([0, 0, 720])
    expect(line.width / 1280).toBeCloseTo(0.84, 1)
    // The question comes: it is a line at the top again.
    await page.locator('ubc-stage').evaluate((el) => el.insertAdjacentHTML('afterbegin', '<h1 slot="title">Why?</h1>'))
    await pass(page, 40)
    await pass(page, 40)
    expect((await box(page, 'ubc-timer .line')).height).toBeLessThan(40)
  })
})
