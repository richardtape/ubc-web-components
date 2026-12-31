// The look "clock" on a page, and the look "sentence" on a page and on a stage.
import { globSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { TimerTime, UbcTimer } from '../src/types.ts'
import { contrast, spacing } from './look.ts'
import { adjust, axe, pass, settle, sideways, stopClock, visit, words } from './pages.ts'

const quiz = 'tests/timer/quiz.html'
const quizBody = readFileSync(new URL(`../${quiz}`, import.meta.url), 'utf8')
  .split('<body>')[1]!
  .split('</body>')[0]!
const second = 1000
const minute = 60 * second
const phone = [390, 844] as const
const laptop = [1280, 800] as const

const start = Date.parse('2027-01-14T19:00:00Z')
const at = (seconds: number) => new Date(start + seconds * second).toISOString()
/** A time that runs, with this many seconds left. */
const runs = (seconds: number, total = 1800, from = 0): TimerTime => ({
  now: at(from),
  ends: at(from + seconds),
  total,
})
const paused = (left: number, total = 1800): TimerTime => ({ now: at(0), left, total })

const timer = (page: Page) => page.locator('ubc-timer')
const figures = (page: Page) => timer(page).getByRole('timer')
const shown = (page: Page) => timer(page).locator('.words')
const hide = (page: Page) => timer(page).getByRole('button', { name: /the time$/ })
const more = (page: Page) => page.getByRole('button', { name: 'Get 10' })
const set = (page: Page, time: TimerTime) =>
  timer(page).evaluate((el: UbcTimer, time) => {
    el.time = time
  }, time)
const styleOf = (page: Page, part: string, name: string) =>
  timer(page)
    .locator(part)
    .evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), name)
const box = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    })
const strip = 'ubc-timer .strip'
const scroll = async (page: Page, top: number) => {
  await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top)
  await pass(page, 100)
  await pass(page, 100)
}

/** Opens the quiz with a stopped clock, this look and this time. */
async function openQuiz(
  page: Page,
  look: string,
  time = runs(1458),
  [width, height]: readonly [number, number] = phone,
) {
  await stopClock(page)
  await visit(page, quiz, width, height)
  await timer(page).evaluate((el, look) => el.setAttribute('look', look), look)
  await set(page, time)
  await pass(page, 200)
  await pass(page, 100)
}

/** Opens this HTML with a core that runs, and holds back the script of the timer until `arrive`. */
async function openLate(page: Page, html: string, [width, height]: readonly [number, number]) {
  await visit(page, 'tests/timer/index.html', width, height)
  let arrive = () => {}
  const held = new Promise<void>((done) => {
    arrive = done
  })
  await page.route('**/ui/timer.js', async (route) => {
    await held
    await route.fulfill({ path: 'dist/timer.js', contentType: 'text/javascript' })
  })
  await page.evaluate((html) => {
    document.body.innerHTML = html
  }, html)
  await settle(page)
  return async () => {
    arrive()
    await page.evaluate(() => customElements.whenDefined('ubc-timer').then(() => {}))
    await settle(page)
    await settle(page)
  }
}

/** The parts of the timer that a person sees do not cover each other, and none is cut. */
async function expectApart(page: Page, what: string) {
  expect(await sideways(page), what).toBe(0)
  const { width } = page.viewportSize()!
  expect(
    (await words(page)).filter(({ left, right }) => left < 0 || right > width),
    `${what}: cut`,
  ).toEqual([])
  const over = await timer(page).evaluate((el) => {
    // A paragraph in a sentence has a box for each of its lines. In some fonts it is higher than the line, with no letter there.
    // So only the height of the letters counts.
    const letters = (each: Element, { left, right, top, bottom }: DOMRect) => {
      const { display, fontSize } = getComputedStyle(each)
      const spare = display === 'inline' ? Math.max(0, bottom - top - parseFloat(fontSize)) / 2 : 0
      return { left, right, top: top + spare, bottom: bottom - spare }
    }
    const all = [
      ...el.shadowRoot!.querySelectorAll('.lead, .figures, .words, button'),
      ...el.querySelectorAll('p, button'),
    ]
      .filter((each) => each.checkVisibility({ visibilityProperty: true }) && each.textContent)
      .flatMap((each) => [...each.getClientRects()].map((box) => ({ each, box: letters(each, box) })))
    return all.flatMap(({ each: a, box: one }) =>
      all
        .filter(
          ({ each: b, box: two }) =>
            a !== b &&
            one.left < two.right - 1 &&
            two.left < one.right - 1 &&
            one.top < two.bottom - 2 &&
            two.top < one.bottom - 2,
        )
        .map(({ each: b }) => `${a.textContent} / ${b.textContent}`),
    )
  })
  expect(over, `${what}: one part covers another`).toEqual([])
}

const moments: [string, TimerTime, boolean?][] = [
  ['running', runs(1458)],
  ['last minute', runs(59)],
  ['up', runs(0)],
  ['paused', paused(1458)],
  ['hidden', runs(1458), true],
]

/** The checks that are the same for each look on a page. */
function checkLook(look: string) {
  for (const colorScheme of ['light', 'dark'] as const)
    test(`axe finds nothing, and the words have contrast, ${colorScheme}`, async ({ page }) => {
      test.setTimeout(90_000)
      await page.emulateMedia({ colorScheme })
      for (const [name, time, isHidden] of moments)
        for (const width of [1280, 320]) {
          // axe waits with the clock of the page, so this clock runs. No moment here changes in the next seconds.
          await visit(page, quiz, width, 844)
          await timer(page).evaluate((el, look) => {
            el.setAttribute('look', look)
            const p = document.createElement('p')
            p.innerHTML = '<a href="#rules">The rules</a> <button class="quiet danger">End now</button>'
            el.append(p)
          }, look)
          await set(page, time)
          await settle(page)
          if (isHidden && width === 1280) await hide(page).click()
          await settle(page)
          for (const top of [0, 700]) {
            await page.evaluate((top) => scrollTo(0, top), top)
            await settle(page)
            await settle(page)
            expect(await axe(page), `${name}, ${width}, ${top}`).toEqual([])
          }
          expect(
            contrast(await styleOf(page, '.words', 'color'), await styleOf(page, '.strip', 'background-color')),
            name,
          ).toBeGreaterThanOrEqual(4.5)
        }
    })

  test('at 320 px nothing is cut or covered, with 200% text and with the text spacing of WCAG 1.4.12', async ({
    page,
  }) => {
    for (const [name, time] of [...moments, ['an hour', runs(3849, 7200)]] as const)
      for (const css of [':root { font-size: 200% }', spacing]) {
        await openQuiz(page, look, time, [320, 640])
        await page.evaluate((css) => {
          for (const root of [document, document.querySelector('ubc-timer')!.shadowRoot]) {
            const sheet = new CSSStyleSheet()
            sheet.replaceSync(css)
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
          }
        }, css)
        await pass(page, 100)
        await expectApart(page, `${name}, ${css.slice(0, 30)}`)
      }
  })

  test('from 60 minutes to one second the figures stay in their part', async ({ page }) => {
    for (const size of [phone, laptop, [320, 640]] as const) {
      await openQuiz(page, look, runs(4000, 7200), size)
      for (const [i, left] of [3849, 3600, 3599, 1458, 600, 599, 61, 60, 59, 10, 1].entries()) {
        await set(page, { ...runs(left, 7200, i + 1), round: i }) // the clock of the server goes on
        await pass(page, 100)
        expect(
          await figures(page).evaluate((el) =>
            el.textContent.split(':').reduce((all, part) => all * 60 + Number(part), 0),
          ),
          'this time shows',
        ).toBe(left)
        await expectApart(page, `${left} s, ${size[0]}`)
        const [part, all] = [await box(page, 'ubc-timer .figures'), await box(page, 'ubc-timer .in')]
        expect(part.left >= all.left && part.right <= all.right, `${left} s`).toBe(true)
      }
    }
  })

  test('nothing moves with an animation, and each change sends one ubc-refit', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openQuiz(page, look, runs(130))
    await page.evaluate(() => {
      Object.assign(window, { refits: 0 })
      document.addEventListener('ubc-refit', () => {
        ;(window as unknown as { refits: number }).refits++
      })
    })
    const refits = () => page.evaluate(() => (window as unknown as { refits: number }).refits)
    await pass(page, 60 * second)
    expect(await refits()).toBe(0)
    for (const [count, time] of [
      [1, runs(50)],
      [2, paused(50)],
      [3, runs(0)],
    ] as const) {
      await set(page, time)
      await pass(page, 200)
      expect(await refits()).toBe(count)
      expect(
        await page.evaluate(
          () =>
            [...document.getAnimations(), ...document.querySelector('ubc-timer')!.shadowRoot.getAnimations()].length,
        ),
      ).toBe(0)
    }
  })

  test('a tick does no layout work', async ({ page }) => {
    await openQuiz(page, look, runs(1458))
    for (const top of [0, 700]) {
      await scroll(page, top)
      await page.evaluate(() => {
        const read = Element.prototype.getBoundingClientRect
        Object.assign(window, { reads: 0 })
        Element.prototype.getBoundingClientRect = function () {
          ;(window as unknown as { reads: number }).reads++
          return read.call(this)
        }
      })
      await pass(page, 20 * second)
      expect(await page.evaluate(() => (window as unknown as { reads: number }).reads)).toBe(0)
    }
  })

  const [before, after] = quizBody.split(/<ubc-timer[\s\S]*<\/ubc-timer>/) as [string, string]
  const inside = quizBody
    .slice(quizBody.indexOf('<ubc-timer'), quizBody.indexOf('</ubc-timer>') + 12)
    .replace('<ubc-timer', `<ubc-timer look="${look}"`)
  const places = {
    'first in ubc-app': before + inside + after,
    'below a heading': `<ubc-app name="Quiz"><h1>Week 3</h1>${inside}<p id="next">Questions</p></ubc-app>`,
    'first in a form': `<ubc-app name="Quiz"><form><button hidden></button>${inside}<h1>Week 3</h1></form></ubc-app>`,
    'first in the body': `${inside}<main><h1>Week 3</h1></main>`,
    'with only words': `<main>${inside.replace(/<form[\s\S]*<\/form>/, '')}<h1>Week 3</h1></main>`,
    'beside an aside': `<ubc-app name="Quiz">${inside}<h1>Week 3</h1><p slot="aside">Help</p></ubc-app>`,
  }
  const three =
    'Your time ends at 11:24 am, and this quiz has one limit for all of its questions. Send your answers before that, or ask for more time with the button below.'
  const all: [string, string, string?][] = [
    ...Object.entries(places),
    ['with three lines', places['first in ubc-app'].replace('Your time ends at 11:24 am.', three)],
    ['with margins of the app', places['below a heading'], 'p, form { margin: 1em 0 }'],
    [
      'with the buttons of a presenter',
      `<ubc-app name="Poll"><h1>Week 3</h1>${inside.replace(/<form[\s\S]*<\/form>/, '<form method="post"><button>Pause</button> <button class="quiet">Add a minute</button> <button class="quiet">End now</button></form>')}<p id="next">Questions</p></ubc-app>`,
    ],
  ]
  for (const [name, html, css = ''] of all)
    test(`the page does not jump when the script arrives: ${name}`, async ({ page }) => {
      for (const size of name.includes('presenter') ? [[320, 844] as const, phone, laptop] : [phone, laptop]) {
        const arrive = await openLate(page, html, size)
        await adjust(page, css)
        await settle(page)
        const next = () =>
          page
            .locator('h1, #next')
            .last()
            .evaluate((el) => el.getBoundingClientRect().top)
        const was = await next()
        await arrive()
        await expect(figures(page)).toBeVisible()
        // In a narrow box of the clock "Hide the time" goes to its own line, and theme.css cannot know that.
        const most = name === 'beside an aside' && look === 'clock' && size === phone ? 49 : 1
        expect(Math.abs((await next()) - was), `${size[0]} px`).toBeLessThanOrEqual(most)
        await page.unroute('**/ui/timer.js')
      }
    })
}

test.describe('the clock', () => {
  for (const size of [phone, laptop])
    test(`is large at the top, on the colour of the header, from edge to edge, ${size[0]}`, async ({ page }) => {
      await openQuiz(page, 'clock', runs(1458), size)
      expect(parseFloat(await styleOf(page, '.figures', 'font-size'))).toBeGreaterThan(90)
      const [all, figure, word] = [
        await box(page, strip),
        await box(page, 'ubc-timer .figures'),
        await box(page, 'ubc-timer .words'),
      ]
      expect([all.left, all.right]).toEqual([0, await page.evaluate(() => document.documentElement.clientWidth)])
      const header = await page.evaluate(() => {
        const el = document.querySelector('ubc-app')!.shadowRoot.querySelector('header')!
        return { bottom: el.getBoundingClientRect().bottom, color: getComputedStyle(el).backgroundColor }
      })
      expect(all.top).toBe(header.bottom)
      expect(await styleOf(page, '.strip', 'background-color')).toBe(header.color)
      expect(word.top).toBeGreaterThanOrEqual(figure.bottom)
      expect(figure.left).toBeCloseTo((await box(page, 'h1')).left, 0)
      // The parts of the app are in it, in the order of the keyboard.
      const [ends, get, hides] = [
        await box(page, 'ubc-timer > p'),
        await box(page, '[data-ubc-more]'),
        (await hide(page).boundingBox())!,
      ]
      expect(ends.top).toBeGreaterThan(word.bottom)
      expect(get.top).toBeGreaterThan(ends.bottom)
      expect(hides.x).toBeGreaterThan(get.right)
      expect(hides.y + hides.height).toBeLessThan(all.bottom)
      await expect(timer(page).locator('.line')).toBeHidden()
    })

  test('has its own box beside an aside, with space around its words', async ({ page }) => {
    await openQuiz(page, 'clock', runs(1458), laptop)
    await page.evaluate(() => {
      const aside = document.createElement('p')
      aside.slot = 'aside'
      aside.textContent = 'Ask for help at the front.'
      document.querySelector('ubc-app')!.append(aside)
    })
    await pass(page, 200)
    for (const top of [0, 700]) {
      await scroll(page, top)
      const [all, title] = [await box(page, strip), await box(page, 'h1')]
      expect(all.left).toBe(title.left)
      expect((await box(page, 'ubc-timer .figures')).left - all.left).toBeCloseTo(24, 0)
      expect(all.right).toBeLessThan(
        await page.getByText('Ask for help').evaluate((el) => el.getBoundingClientRect().left),
      )
    }
  })

  for (const [moment, time] of [
    ['calm', runs(1458)],
    ['last minute', runs(59)],
  ] as const)
    for (const size of [phone, laptop])
      test(`is a thin strip when the page scrolls past it, and nothing jumps: ${moment}, ${size[0]}`, async ({
        page,
      }) => {
        await openQuiz(page, 'clock', time, size)
        const { height } = await box(page, strip)
        const place = async () => (await box(page, '#answers')).top + (await page.evaluate(() => scrollY))
        const [form, whole] = [await place(), await page.evaluate(() => document.documentElement.scrollHeight)]
        const isThin = []
        const tops = [60, height - 60, height + 60, 700, height + 60, 60, 0, 700, 20]
        for (const top of tops) {
          await scroll(page, top)
          expect(
            Math.abs((await page.evaluate(() => scrollY)) - top),
            'a browser scrolls by whole pixels',
          ).toBeLessThanOrEqual(1)
          expect(await place(), `${top}`).toBeCloseTo(form, 0)
          expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(whole)
          const now = await box(page, strip)
          isThin.push(now.height < height - 60 && now.top === 0)
          expect(await sideways(page)).toBe(0)
        }
        expect(isThin).toEqual([false, false, true, true, true, false, false, true, false])
        await scroll(page, 700)
        await expect(more(page).and(page.locator(':visible'))).toHaveCount(1)
        const [bar, button] = [await box(page, strip), await box(page, '[data-ubc-more]')]
        expect(button.top > bar.top && button.bottom < bar.bottom).toBe(moment === 'last minute')
        await expect(figures(page)).toBeInViewport()
        await expect(hide(page)).toBeInViewport()
      })

  test('the strip is there after one step from the top to the end of the page', async ({ page }) => {
    await openQuiz(page, 'clock', runs(1458), phone)
    await scroll(page, 100_000)
    expect((await box(page, strip)).top).toBe(0)
    await scroll(page, 0)
    expect((await box(page, strip)).height).toBeGreaterThan(250)
  })

  test('hides the time in the strip, and the page stays where it was', async ({ page }) => {
    await openQuiz(page, 'clock', runs(1458), phone)
    await scroll(page, 600)
    const top = async () => (await box(page, 'textarea')).top
    const before = await top()
    await hide(page).focus()
    for (const words of ['Time hidden', 'left']) {
      await page.keyboard.press('Enter')
      await pass(page, 200)
      await expect(shown(page)).toHaveText(words)
      await expect(hide(page)).toBeFocused()
      expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1)
      expect((await box(page, strip)).top).toBe(0)
    }
  })

  test('the focus goes back from the questions to the button for more time, and it is in sight', async ({
    page,
    browserName,
  }) => {
    await openQuiz(page, 'clock', runs(1458), phone)
    await page.locator('input[value="water"]').focus()
    await scroll(page, 500)
    expect((await box(page, strip)).height).toBeLessThan(100)
    const key = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab'
    for (const part of [hide(page), more(page)]) {
      await page.keyboard.press(key)
      await pass(page, 200)
      if (part === more(page)) await expect(part).toBeFocused()
    }
    const focused = page.locator('*:focus').last()
    await expect(focused).toBeInViewport({ ratio: 1 })
  })

  for (const [state, time] of [
    ['calm', runs(1458)],
    ['the last minute', runs(59)],
    ['the end', runs(0)],
  ] as const)
    for (const size of [phone, laptop, [390, 400]] as const)
      test(`nothing that gets the focus is under it: ${state}, ${size.join(' × ')}`, async ({ page, browserName }) => {
        await openQuiz(page, 'clock', time, size)
        await expectFocusInSight(page, browserName)
      })

  for (const size of [phone, laptop])
    for (const [moment, left] of [
      ['the last minute', 61],
      ['the end', 1],
    ] as const)
      test(`it does not grow over the focus: ${moment}, ${size.join(' × ')}`, async ({ page }) => {
        await expectFocusKept(page, 'clock', left, size)
      })

  test('large figures are thin, bold in the last minute, and quieter when paused, and only the words change place', async ({
    page,
  }) => {
    await openQuiz(page, 'clock', runs(1458))
    const weight = async () => Number(await styleOf(page, '.figures', 'font-weight'))
    const [calm, place] = [await weight(), await box(page, 'ubc-timer .words')]
    await set(page, runs(59))
    await pass(page, 100)
    expect(await weight()).toBeGreaterThan(calm + 200)
    await expect(shown(page)).toHaveText('Last minute')
    expect((await box(page, 'ubc-timer .words')).top).toBe(place.top)
    await set(page, paused(1458))
    await pass(page, 100)
    expect(await weight()).toBe(calm)
    expect(Number(await styleOf(page, '.figures', 'opacity'))).toBeLessThan(1)
    await set(page, runs(0))
    await pass(page, 100)
    expect(parseFloat(await styleOf(page, '.words', 'font-size'))).toBe(48)
    await expect(page.getByText('Send your answers now.')).toBeVisible()
  })

  for (const width of [320, 390, 1280])
    test(`has one height for all figures and all moments, ${width}`, async ({ page }) => {
      await openQuiz(page, 'clock', runs(3700, 7200), [width, 844])
      const next = async () => (await box(page, 'h1')).top
      const before = await next()
      for (const [i, time] of [
        runs(3599, 7200, -100),
        runs(599, 7200, -200),
        { ...paused(599, 7200), now: at(-190) },
        runs(59, 7200, -180),
      ].entries()) {
        await set(page, time)
        await pass(page, 200)
        expect(await next(), `${i}`).toBeCloseTo(before, 0)
      }
    })

  test('another look in the strip, and back, starts large', async ({ page }) => {
    await openQuiz(page, 'clock')
    await scroll(page, 700)
    for (const look of ['line', 'clock']) {
      await timer(page).evaluate((el, look) => el.setAttribute('look', look), look)
      await scroll(page, look === 'line' ? 700 : 0)
    }
    expect((await box(page, strip)).height).toBeGreaterThan(200)
    expect(await sideways(page)).toBe(0)
  })

  test('the open menu of ubc-app lies over it, large and thin', async ({ page }) => {
    await openQuiz(page, 'clock')
    await page.locator('ubc-app').evaluate((el) => el.setAttribute('layout', 'side'))
    await pass(page, 100)
    await page.getByRole('button', { name: 'Menu' }).click()
    for (const top of [0, 380]) {
      await scroll(page, top)
      const link = page.getByRole('link', { name: 'Marks' })
      const isOnTop = await link.evaluate((el) => {
        const { left, top, height } = el.getBoundingClientRect()
        return top + height / 2 < 0 || document.elementFromPoint(left + 5, top + height / 2) === el
      })
      expect(isOnTop).toBe(true)
    }
  })

  test('stays large, and scrolls away, in a low window', async ({ page }) => {
    await openQuiz(page, 'clock', runs(1458), [390, 400])
    await scroll(page, 700)
    expect((await box(page, strip)).bottom).toBeLessThan(0)
  })

  test('on paper it has the colours of the page', async ({ page }) => {
    await openQuiz(page, 'clock')
    await page.emulateMedia({ media: 'print' })
    expect(await styleOf(page, '.figures', 'color')).toBe(
      await page.locator('h1').evaluate((el) => getComputedStyle(el).color),
    )
    expect(await styleOf(page, '.strip', 'position')).not.toBe('sticky')
  })

  test('in forced colours its edge shows', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari has no forced colours')
    await page.emulateMedia({ forcedColors: 'active' })
    await openQuiz(page, 'clock')
    await scroll(page, 700)
    expect(
      contrast(await styleOf(page, '.strip', 'border-bottom-color'), await styleOf(page, '.strip', 'background-color')),
    ).toBeGreaterThan(3)
  })

  test('its named values change it', async ({ page }) => {
    await openQuiz(page, 'clock', runs(59))
    await adjust(
      page,
      ':root { --ubc-timer-size: 10px; --ubc-timer-weight: 700; --ubc-timer-background: rgb(250, 240, 1); --ubc-timer-text: rgb(1, 2, 3) }',
    )
    expect(await styleOf(page, '.figures', 'font-size')).toBe('48px')
    expect(await styleOf(page, '.figures', 'font-weight')).toBe('750')
    expect(await styleOf(page, '.strip', 'background-color')).toBe('rgb(250, 240, 1)')
    for (const part of ['.words', '.row button']) expect(await styleOf(page, part, 'color')).toBe('rgb(1, 2, 3)')
    const button = await more(page).evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])
    expect(button).toEqual(['rgb(1, 2, 3)', 'rgb(250, 240, 1)'])
  })

  checkLook('clock')
})

/** The sentence as a person reads it. */
const sentence = (page: Page) =>
  timer(page).evaluate((el) => {
    const ours = [...el.shadowRoot!.querySelectorAll('.lead, .figures, .words')]
    return [...el.querySelectorAll(':scope > p'), ...ours]
      .filter((each) => each.checkVisibility({ visibilityProperty: true }) && each.textContent)
      .map((each) => each.textContent.trim())
      .join(' ')
  })
const sentences: [string, TimerTime, string][] = [
  ['running', runs(252, 300), 'Talk until 11:05 am. 4:12 left.'],
  ['more time', runs(302, 360, 10), '1 minute added. 5:02 left.'],
  ['paused', { ...paused(302, 360), now: at(20) }, 'Paused, with 5:02 left.'],
  ['last minute', runs(48, 360, 30), 'Last minute. 0:48 left.'],
  ['up', runs(0, 360, 40), 'Time is up.'],
]

test.describe('the sentence on a page', () => {
  const three =
    'Your time ends at 11:24 am, and this quiz has one limit for all of its questions. Send your answers before that, or ask for more time with the button below.'

  test('says the time in the words of each moment', async ({ page }) => {
    await openQuiz(page, 'sentence', runs(252, 300))
    await page
      .locator('ubc-timer > p')
      .first()
      .evaluate((el) => {
        el.textContent = 'Talk until 11:05 am.'
      })
    await page.locator('ubc-timer > [slot="up"]').evaluate((el) => el.remove())
    for (const [name, time, words] of sentences) {
      await set(page, time)
      await pass(page, 200)
      expect(await sentence(page), name).toBe(words)
      if (name === 'more time') await pass(page, 4 * second)
    }
    await set(page, runs(1458, 1800, 50))
    await pass(page, 200)
    await hide(page).click()
    await pass(page, 100)
    expect(await sentence(page)).toBe('Talk until 11:05 am. Time hidden.')
    await expect(hide(page)).toHaveText('Show the time')
  })

  test('is one line of words, then the buttons, in the order of the keyboard', async ({ page }) => {
    await openQuiz(page, 'sentence')
    await page
      .locator('ubc-timer > p')
      .first()
      .evaluate((el) => {
        el.textContent = 'You have until 11:05 am.'
      })
    await pass(page, 100)
    const [ends, figure, get, hides] = [
      await box(page, 'ubc-timer > p'),
      await box(page, 'ubc-timer .figures'),
      await box(page, '[data-ubc-more]'),
      (await hide(page).boundingBox())!,
    ]
    expect(figure.left).toBeGreaterThanOrEqual(ends.right)
    expect(figure.bottom).toBeCloseTo(ends.bottom, 0)
    expect(get.top).toBeGreaterThan(ends.bottom)
    expect(hides.x).toBeGreaterThan(get.right)
    expect(await styleOf(page, '.figures', 'font-size')).toBe('22px')
    expect(ends.left).toBe((await box(page, 'h1')).left)
    await expect(timer(page).locator('.line')).toBeHidden()
  })

  for (const size of [phone, laptop])
    test(`stays at the top in the last minute and at the end, and not before, ${size[0]}`, async ({ page }) => {
      await openQuiz(page, 'sentence', runs(62), size)
      const words = await box(page, 'ubc-timer .figures')
      await scroll(page, 700)
      expect((await box(page, strip)).bottom).toBeLessThan(0)
      await scroll(page, 0)
      await pass(page, 3 * second)
      expect((await box(page, 'ubc-timer .figures')).top).toBeGreaterThanOrEqual(words.top - 1)
      for (const said of ['left.', 'Time is up.']) {
        await expect(shown(page)).toHaveText(said)
        await scroll(page, 700)
        const bar = await box(page, strip)
        expect([bar.left, bar.right]).toEqual([0, await page.evaluate(() => document.documentElement.clientWidth)])
        const top = (await box(page, 'ubc-timer .words')).top
        expect(top > 0 && top < 20, `${said} is at ${top}`).toBe(true)
        expect(await sideways(page)).toBe(0)
        for (const part of [more(page), shown(page)]) await expect(part).toBeInViewport({ ratio: 1 })
        expect(
          parseFloat(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)),
        ).toBeGreaterThan(bar.bottom)
        await pass(page, minute)
      }
    })

  test('after more time it stays while a person is on a button in it, and goes when the focus goes', async ({
    page,
  }) => {
    await openQuiz(page, 'sentence', runs(50))
    await scroll(page, 700)
    await more(page).evaluate((el) => el.focus({ preventScroll: true }))
    await set(page, runs(650))
    await pass(page, 5 * second)
    for (let i = 0; i < 3; i++) await pass(page, 100) // nothing is still to be drawn
    await expect(more(page)).toBeFocused()
    await expect(more(page)).toBeInViewport({ ratio: 1 })
    await page.locator('textarea').evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }))
    await pass(page, 100)
    expect((await box(page, strip)).bottom).toBeLessThan(0)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)).toBe('auto')
  })

  for (const [name, text] of [
    ['the paragraph of the quiz', 'Your time ends at 11:24 am.'],
    ['three lines', three],
  ] as const)
    for (const width of [320, 390, 1280])
      test(`the last minute, a pause and more time move nothing below it: ${name}, ${width}`, async ({ page }) => {
        await openQuiz(page, 'sentence', runs(252, 300), [width, 844])
        await page
          .locator('ubc-timer > p')
          .first()
          .evaluate((el, text) => {
            el.textContent = text
          }, text)
        await pass(page, 100)
        for (const top of [0, 700]) {
          await scroll(page, top)
          await set(page, runs(252, 300, top))
          await pass(page, 5 * second)
          const place = async () => [(await box(page, '#answers')).top, (await box(page, 'textarea')).top]
          const before = await place()
          // The page scrolls by whole pixels, and a line can be 25.5 px high. So a part of a pixel is nothing.
          const isStill = async (what: string) => {
            for (const [i, top] of (await place()).entries()) expect(Math.abs(top - before[i]!), what).toBeLessThan(1)
          }
          for (const time of [
            { ...paused(252, 300), now: at(top + 10) },
            runs(252, 300, top + 20),
            runs(312, 360, top + 20),
            runs(48, 360, top + 40),
          ]) {
            await set(page, time)
            await pass(page, 200)
            await isStill(JSON.stringify(time))
          }
          await pass(page, 5 * second)
          await isStill('at the end')
        }
      })

  test('its words are on a line of their own when the paragraph does not end with a mark', async ({ page }) => {
    await openQuiz(page, 'sentence', runs(1458), laptop)
    for (const [text, isApart] of [
      ['Your time ends at 11:24', true],
      ['Until 11:24 am.', false],
      ['Ready?', false],
      ['The end:', false],
      ['“Until 11:24 am.”', false],
      ['Wait…', false],
    ] as const) {
      await page
        .locator('ubc-timer > p')
        .first()
        .evaluate((el, text) => {
          el.textContent = text
        }, text)
      await pass(page, second)
      const [words, ours] = [await box(page, 'ubc-timer > p'), await box(page, 'ubc-timer .figures')]
      expect(ours.top >= words.bottom - 5, text).toBe(isApart)
    }
  })

  test('an app that writes its paragraph again, or takes the attribute slot away, keeps the sentence', async ({
    page,
  }) => {
    await openQuiz(page, 'sentence', runs(252, 300))
    const first = page.locator('ubc-timer > p').first()
    const changes = {
      again: () => {
        document.querySelector('ubc-timer > p')!.outerHTML = '<p>Until 11:24 am.</p>'
      },
      'without slot': () => {
        document.querySelector('ubc-timer > p')!.removeAttribute('slot')
      },
      'with a link': () => {
        document.querySelector('ubc-timer > p')!.innerHTML = 'Until 11:24 am. <a href="#rules">The rules</a>'
      },
      'as words again': () => {
        document.querySelector('ubc-timer > p')!.textContent = 'Until 11:24 am.'
      },
    }
    for (const [name, change] of Object.entries(changes)) {
      await page.evaluate(change)
      await pass(page, second)
      if (name === 'with a link') await expect(first).not.toHaveAttribute('slot')
      else {
        await expect(first).toHaveAttribute('slot', 'words')
        expect(await sentence(page), name).toMatch(/^Until 11:24 am\. 4:\d\d left\.$/)
      }
    }
    await set(page, { ...paused(252, 300), now: at(100) })
    await pass(page, 200)
    await expect(first).toBeHidden()
    await first.evaluate((el) => el.removeAttribute('slot')) // no tick comes now
    await pass(page, 200)
    await expect(first).toBeHidden()
  })

  test('a link that comes into the paragraph while it is paused can be seen and used', async ({ page }) => {
    await openQuiz(page, 'sentence', paused(252, 300))
    const words = page.locator('ubc-timer > p').first()
    await expect(words).toBeHidden()
    await words.evaluate((el) => {
      const link = Object.assign(document.createElement('a'), { href: '#rules', textContent: 'The rules' })
      el.append(' ', link)
    })
    await pass(page, 200) // no tick comes now
    const link = page.getByRole('link', { name: 'The rules' })
    await expect(link).toBeVisible()
    await link.focus()
    await expect(link).toBeFocused()
  })

  test('a hidden paragraph and a list do not change the sentence', async ({ page }) => {
    await openQuiz(page, 'sentence', runs(1458), laptop)
    const words = page.locator('ubc-timer > p').first()
    await words.evaluate((el) => el.insertAdjacentHTML('afterend', '<p hidden>No end mark</p>'))
    await pass(page, second)
    expect((await box(page, 'ubc-timer .figures')).bottom).toBeCloseTo((await box(page, 'ubc-timer > p')).bottom, 0)
    await expect(page.getByText('No end mark')).toBeHidden()
    await words.evaluate((el) => el.insertAdjacentHTML('beforebegin', '<ul><li>One.</li><li>Two.</li></ul>'))
    await pass(page, second)
    expect(await page.locator('ubc-timer > ul').evaluate((el) => getComputedStyle(el).display)).toBe('block')
  })

  for (const size of [phone, laptop])
    test(`the end does not move the page for a person who reads below it, ${size[0]}`, async ({ page }) => {
      // The browser keeps the page in its place only between two real frames, so this clock runs.
      await visit(page, quiz, ...size)
      await timer(page).evaluate((el) => el.setAttribute('look', 'sentence'))
      await set(page, runs(30))
      await settle(page)
      await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }))
      for (let i = 0; i < 3; i++) await settle(page)
      const top = async () => (await box(page, 'textarea')).top
      const before = await top()
      await set(page, runs(0, 1800, 40))
      await expect(shown(page)).toHaveText('Time is up.')
      for (let i = 0; i < 4; i++) await settle(page)
      expect(Math.abs((await top()) - before), 'Safari scrolls by whole pixels').toBeLessThanOrEqual(1)
    })

  test('a screen reader finds the words of the app, then the time, then the buttons', async ({ page }) => {
    await openQuiz(page, 'sentence')
    const snapshot = await timer(page).ariaSnapshot()
    const places = [
      'Your time ends at 11:24 am.',
      '24 minutes 18 seconds left',
      'Get 10 more minutes',
      'Hide the time',
    ].map((words) => snapshot.indexOf(words))
    expect(
      places.every((place) => place >= 0),
      snapshot,
    ).toBe(true)
    expect(places, snapshot).toEqual([...places].sort((a, b) => a - b))
  })

  test('does not bring back a part that a person scrolled away from', async ({ page }) => {
    await openQuiz(page, 'sentence', runs(62))
    await page.locator('input[value="water"]').evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }))
    await scroll(page, 900)
    await pass(page, 3 * second)
    await settle(page)
    expect((await box(page, strip)).bottom).toBeGreaterThan(50)
    expect(await page.evaluate(() => scrollY)).toBe(900)
  })

  for (const [state, time] of [
    ['calm', runs(1458)],
    ['the last minute', runs(59)],
    ['the end', runs(0)],
  ] as const)
    for (const size of [phone, laptop, [390, 400]] as const)
      test(`nothing that gets the focus is under it: ${state}, ${size.join(' × ')}`, async ({ page, browserName }) => {
        await openQuiz(page, 'sentence', time, size)
        await expectFocusInSight(page, browserName)
      })

  for (const size of [phone, laptop])
    for (const [moment, left] of [
      ['the last minute', 61],
      ['the end', 1],
    ] as const)
      test(`it does not come over the focus: ${moment}, ${size.join(' × ')}`, async ({ page }) => {
        await expectFocusKept(page, 'sentence', left, size)
      })

  test('the open menu of ubc-app lies over it', async ({ page }) => {
    await openQuiz(page, 'sentence', runs(59))
    expect(Number(await styleOf(page, '.strip', 'z-index'))).toBeLessThan(10)
  })

  checkLook('sentence')
})

const projectors = [
  [1024, 768],
  [1280, 720],
  [1920, 1080],
] as const
const long =
  'When the ocean becomes warmer, it holds less carbon dioxide. What does that mean for the air above it, and for how fast the planet becomes warmer?'
const sentenceStage = 'examples/timer/sentence.html'

/** Opens the stage with a stopped clock. `content` is "list", or "chart" for eight bars. */
async function openStage(
  page: Page,
  content: string,
  time: TimerTime,
  [width, height]: readonly [number, number],
  attributes: Record<string, string> = {},
) {
  await stopClock(page)
  await visit(page, sentenceStage, width, height)
  await page.evaluate(
    ([content, long, attributes]) => {
      const stage = document.querySelector('ubc-stage')!
      for (const [name, value] of Object.entries(attributes))
        stage.querySelector('ubc-timer')!.setAttribute(name, value)
      if (content === 'chart') {
        stage.querySelector('h1')!.textContent = long
        const chart = document.createElement('ubc-chart')
        chart.innerHTML = `<table>${['Water vapour', 'Carbon dioxide', 'Methane', 'Ozone', 'Nitrous oxide', 'Argon', 'Oxygen', 'Nitrogen'].map((name, i) => `<tr><th scope="row">${name}</th><td>${i + 2}</td></tr>`).join('')}</table>`
        stage.querySelector('ol')!.replaceWith(chart)
      }
    },
    [content, long, attributes] as const,
  )
  await set(page, time)
  await pass(page, 200)
  await pass(page, 200)
}

/** All of the stage is in the window, its parts do not cover each other, and its words are 24 px or more.
 * The box of a letter is higher than its line, so two lines of one sentence can touch by a part of that. */
async function expectFits(page: Page, what: string) {
  const { width, height } = page.viewportSize()!
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]),
    `${what}: the page scrolls`,
  ).toEqual([0, 0])
  await expect(page.locator('ubc-stage .more:visible'), `${what}: a part scrolls`).toHaveCount(0)
  const all = await words(page)
  expect(
    all.filter((each) => each.size < (/the time$/.test(each.text) ? 20 : 24)),
    `${what}: small`,
  ).toEqual([])
  expect(
    all.filter((each) => each.left < 0 || each.top < 0 || each.right > width + 0.5 || each.bottom > height + 0.5),
    `${what}: off the screen`,
  ).toEqual([])
  const over = all.flatMap((a) =>
    all
      .filter(
        (b) =>
          a !== b &&
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          // Of the letters, and not of their box: some fonts have a box that is higher than the line.
          (a.size + b.size) / 2 - Math.abs(a.top + a.bottom - b.top - b.bottom) / 2 > 0,
      )
      .map((b) => `${a.text} / ${b.text}`),
  )
  expect(over, `${what}: one covers another`).toEqual([])
}
const stageParts = async (page: Page) =>
  page.locator('ubc-stage').evaluate((stage) =>
    [...stage.querySelectorAll(':scope > :not(ubc-timer)')].map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return [el.localName, ...[x, y, width, height].map(Math.round)]
    }),
  )

test.describe('the sentence on a stage', () => {
  for (const size of projectors)
    for (const content of ['list', 'chart'])
      test(`fits in each moment, ${content}, ${size.join(' × ')}`, async ({ page }) => {
        await openStage(page, content, runs(252, 300), size)
        for (const finish of ['quiet', 'large'])
          for (const [name, time, said] of sentences) {
            await timer(page).evaluate((el, finish) => el.setAttribute('finish', finish), finish)
            const later = (when: string) =>
              new Date(Date.parse(when) + (finish === 'large' ? 1000 * second : 0)).toISOString() // an older `now` does not count
            await set(page, {
              ...time,
              now: later(time.now),
              ...('ends' in time && { ends: later(time.ends) }),
            })
            await pass(page, 200)
            await expectFits(page, `${name}, ${finish}`)
            expect((await sentence(page)).endsWith(said), `${name}, ${finish}`).toBe(true)
            const [title, words] = [await box(page, 'h1'), await box(page, 'ubc-timer .words')]
            if (name === 'up' && finish === 'large') expect(title.top).toBeGreaterThanOrEqual(words.bottom - 1)
            else expect(words.top).toBeGreaterThanOrEqual(title.bottom - 1)
            await pass(page, 4 * second)
          }
      })

  test('from 60 minutes to one second it fits', async ({ page }) => {
    await openStage(page, 'chart', runs(4000, 7200), projectors[0])
    for (const [i, left] of [3849, 3600, 3599, 600, 599, 61, 60, 59, 10, 1].entries()) {
      await set(page, { ...runs(left, 7200, i + 1), round: i })
      await pass(page, 100)
      await expect(figures(page)).toBeVisible()
      await expectFits(page, `${left} s`)
    }
  })

  test('60 ticks fit the stage no more than once, and the last minute moves nothing', async ({ page }) => {
    await openStage(page, 'list', runs(65, 300), [1280, 720])
    await page.evaluate(() => {
      Object.assign(window, { refits: 0 })
      document.addEventListener('ubc-refit', () => {
        ;(window as unknown as { refits: number }).refits++
      })
    })
    const refits = () => page.evaluate(() => (window as unknown as { refits: number }).refits)
    const [parts, button] = [await stageParts(page), (await hide(page).boundingBox())!]
    await pass(page, 5 * second)
    expect(await refits()).toBe(1)
    expect(await stageParts(page)).toEqual(parts)
    expect(await hide(page).boundingBox()).toEqual(button)
    await pass(page, 55 * second)
    expect(await refits()).toBe(1)
  })

  test('what is in side has the same box before and after a large end', async ({ page }) => {
    await openStage(page, 'list', runs(252, 300), [1280, 720])
    await page
      .locator('ubc-stage')
      .evaluate((el) => el.insertAdjacentHTML('beforeend', '<div slot="side"><p>poll.example.ca</p><p>KMPT</p></div>'))
    await pass(page, 200)
    const side = await box(page, '[slot="side"]')
    await expectFits(page, 'running')
    await set(page, runs(0, 300))
    await pass(page, 200)
    await expectFits(page, 'up')
    expect(await box(page, '[slot="side"]')).toEqual(side)
  })

  test('alone it fills the screen, before and after the end', async ({ page }) => {
    for (const size of projectors) {
      await openStage(page, 'list', runs(252, 300), size)
      await page.evaluate(() => {
        for (const el of document.querySelectorAll('ubc-stage > :not(ubc-timer)')) el.remove()
      })
      await pass(page, 200)
      for (const time of [runs(252, 300), runs(3849, 7200), paused(252, 300), runs(48, 300), runs(0, 300)]) {
        await set(page, time)
        await pass(page, 200)
        await expectFits(page, 'alone')
        expect(parseFloat(await styleOf(page, '.words', 'font-size'))).toBeGreaterThan(size[0] * 0.08)
      }
    }
  })

  for (const size of [...projectors, phone])
    test(`nothing moves when the script arrives, ${size.join(' × ')}`, async ({ page }) => {
      const html = readFileSync(new URL(`../${sentenceStage}`, import.meta.url), 'utf8')
        .split('<body>')[1]!
        .split('</body>')[0]!
      const arrive = await openLate(page, html, size)
      const before = await stageParts(page)
      await arrive()
      await expect(figures(page)).toBeVisible()
      // In a small window the stage is an ordinary page, and its sizes are not whole pixels.
      const after = await stageParts(page)
      const moved = after.flatMap((part, i) =>
        part.slice(1).map((each, j) => Math.abs(Number(each) - Number(before[i]![j + 1]))),
      )
      expect(Math.max(...moved)).toBeLessThanOrEqual(size === phone ? 1 : 0)
    })

  for (const [width, height, name] of [
    [390, 844, 'a phone'],
    [320, 180, 'a zoom of 400%'],
  ] as const)
    test(`on ${name} it is an ordinary page`, async ({ page }) => {
      for (const [moment, time] of sentences) {
        await openStage(page, 'chart', time, [width, height])
        await expectApart(page, moment)
        const [title, words] = [await box(page, 'h1'), await box(page, 'ubc-timer .words')]
        expect(words.bottom).toBeLessThan(title.top)
        expect((await box(page, strip)).top).toBe(0)
      }
    })

  for (const scheme of ['light', 'dark'])
    test(`axe finds nothing, and the words have contrast, ${scheme}, also on a band`, async ({ page }) => {
      for (const band of ['', ':root { --ubc-stage-title-background: #002145; --ubc-stage-title-text: #ffffff }'])
        for (const size of [[1280, 720], phone] as const)
          for (const [name, time] of sentences) {
            await visit(page, sentenceStage, ...size)
            await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), scheme)
            await adjust(page, band)
            await set(page, time)
            await settle(page)
            await settle(page)
            expect(await axe(page), name).toEqual([])
            if (!band) continue
            // axe does not see the band, because it is a shadow.
            const isBeside = size[0] > 1000
            expect(
              contrast(
                await styleOf(page, '.words', 'color'),
                isBeside ? 'rgb(0, 33, 69)' : await styleOf(page, '.strip', 'background-color'),
              ),
              `${name}, ${size[0]}`,
            ).toBeGreaterThan(4.5)
          }
    })

  test('in forced colours it is readable', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari has no forced colours')
    await page.emulateMedia({ forcedColors: 'active' })
    await openStage(page, 'list', runs(48, 300), [1280, 720])
    const back = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    for (const part of ['.words', '.row button'])
      expect(
        contrast(await styleOf(page, part, 'color'), back.startsWith('rgba(0, 0, 0, 0') ? 'rgb(255, 255, 255)' : back),
      ).toBeGreaterThan(4.5)
  })
})

test.describe('no button of the app moves at a change', () => {
  const presenter = `<p>The class sees this clock on the projector.</p>
    <form method="post"><button name="do" value="pause">Pause</button><button class="quiet" name="do" value="add">Add a minute</button><button class="quiet" name="do" value="end">End now</button></form>`
  const student = '<p>Your time ends at 11:24 am.</p><button class="quiet" data-ubc-more>Get 10 more minutes</button>'
  for (const look of ['line', 'clock', 'sentence'])
    for (const [name, html] of [
      ['the presenter', presenter],
      ['a student', student],
    ] as const)
      for (const width of [320, 390, 1280])
        test(`${look}, ${name}, ${width}`, async ({ page }) => {
          await openQuiz(page, look, runs(252, 300), [width, 844])
          await timer(page).evaluate((el, html) => {
            el.innerHTML = html
          }, html)
          await pass(page, 200)
          const boxes = () =>
            page.locator('ubc-timer button:not([type="button"])').evaluateAll((all) =>
              all
                .filter((each) => each.getRootNode() === document)
                .map((each) => {
                  const { x, y, width, height } = each.getBoundingClientRect()
                  return [each.textContent, ...[x, y, width, height].map(Math.round)]
                }),
            )
          const before = await boxes()
          expect(before).toHaveLength(name === 'a student' ? 1 : 3)
          const changes: [string, TimerTime][] = [
            ['pause', { ...paused(252, 300), now: at(10) }],
            ['go on', runs(252, 300, 20)],
            ['added', runs(312, 360, 20)],
            ['last minute', runs(48, 360, 40)],
          ]
          for (const [change, time] of changes) {
            // In the last minute the look "line" takes the button for more time into its strip.
            if (look === 'line' && name === 'a student' && change === 'last minute') continue
            await set(page, time)
            await pass(page, 200)
            expect(await boxes(), change).toEqual(before)
          }
          await pass(page, 5 * second)
          if (look !== 'line' || name !== 'a student') expect(await boxes(), 'after the news').toEqual(before)
        })
})

test.describe('in a small window the words stay, and the buttons only when there is room', () => {
  const forms = {
    'one button': '<button class="quiet" data-ubc-more>Get 10 more minutes</button>',
    'the presenter':
      '<form method="post"><button data-ubc-more>Pause</button><button class="quiet">Add a minute</button><button class="quiet">End now</button></form>',
  }
  const openSmall = async (page: Page, look: string, form: string, size: readonly [number, number]) => {
    await openQuiz(page, look, runs(62), size)
    await timer(page).evaluate((el, form) => {
      el.innerHTML = `<p>Your time ends at 11:24 am.</p>${form}<p slot="up" hidden>Send your answers now. Everything you wrote is still here.</p>`
    }, form)
    await pass(page, 200)
  }
  for (const look of ['line', 'clock', 'sentence'])
    for (const [name, form] of Object.entries(forms))
      for (const size of [[320, 640], phone] as const) {
        test(`${look}, ${name}, ${size.join(' × ')}`, async ({ page }) => {
          await openSmall(page, look, form, size)
          await pass(page, 3 * second)
          for (const said of ['Last minute', 'Time is up']) {
            await scroll(page, 900)
            const bar = await box(page, strip)
            expect(bar.top, said).toBeLessThanOrEqual(0) // empty lines of a sentence are above the window
            expect(bar.bottom, said).toBeGreaterThan(40)
            expect(bar.bottom, said).toBeLessThanOrEqual(size[1] / 4)
            await expect(timer(page).locator('.lead, .words').filter({ hasText: said })).toBeInViewport({ ratio: 1 })
            await expectApart(page, said)
            await pass(page, minute)
          }
        })

        test(`the focus stays in sight at the end: ${look}, ${name}, ${size.join(' × ')}`, async ({ page }) => {
          await openSmall(page, look, form, size)
          await pass(page, 3 * second)
          await scroll(page, 900)
          const button = page.locator('ubc-timer [data-ubc-more]')
          await button.evaluate((el) => el.focus())
          await pass(page, 200)
          await pass(page, minute)
          await expect(button).toBeFocused()
          await expect(button).toBeInViewport({ ratio: 1 })
          expect(
            await button.evaluate((el) => {
              const { left, top, width, height } = el.getBoundingClientRect()
              return [0.1, 0.9].every((part) => document.elementFromPoint(left + width / 2, top + height * part) === el)
            }),
            'nothing is over it',
          ).toBe(true)
        })
      }

  for (const [name, size, left] of [
    ['the last minute', [320, 568], 50],
    ['the end', [320, 640], 0],
  ] as const)
    test(`a person on a button of the large clock can scroll past it: ${name}, ${size.join(' × ')}`, async ({
      page,
    }) => {
      await openSmall(page, 'clock', forms['one button'], size)
      await set(page, runs(left, 1800, 100))
      await pass(page, 200)
      const button = page.locator('ubc-timer [data-ubc-more]')
      await button.focus()
      await scroll(page, 700)
      for (let i = 0; i < 5; i++) {
        await pass(page, 200)
        expect(Math.abs((await page.evaluate(() => scrollY)) - 700), `drawing ${i}`).toBeLessThanOrEqual(1)
      }
      await expect(button).toBeFocused()
    })

  test('nothing stays when the words alone are too high', async ({ page }) => {
    await openSmall(page, 'sentence', forms['one button'], [320, 640])
    await page
      .locator('ubc-timer > p')
      .first()
      .evaluate((el) => {
        el.textContent = 'Your time ends at 11:24 am. '.repeat(6)
      })
    await page
      .locator('ubc-timer > p')
      .last()
      .evaluate((el) => {
        el.textContent = 'Send your answers now. '.repeat(12)
      })
    await pass(page, 3 * second)
    await scroll(page, 900)
    await expect(timer(page).locator('.lead')).toBeInViewport({ ratio: 1 }) // the last minute has few words
    await pass(page, minute)
    expect((await box(page, strip)).bottom).toBeLessThan(0)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)).toBe('auto')
  })
})

test.describe('while a person scrolls, with the clocks of the browser', () => {
  /**
   * The wheel turns by 17 px at a time, and each frame notes where the questions are in the window, and how far the wheel turned.
   * A slow computer leaves frames out, and then one frame moves by many steps: 204 px on GitHub. That is no jump. A jump is a page
   * that moves further than the wheel.
   */
  async function turn(page: Page, down: boolean, steps: number, until: () => Promise<boolean> = async () => true) {
    await page.evaluate(() => {
      const seen: { top: number; turned: number }[] = []
      let turned = 0
      Object.assign(window, { seen, isLooking: true })
      const note = ({ deltaY }: WheelEvent) => (turned += Math.abs(deltaY))
      addEventListener('wheel', note, { passive: true })
      const part = document.querySelector('#answers')!
      const look = () => {
        seen.push({ top: part.getBoundingClientRect().top, turned })
        if ((window as unknown as { isLooking: boolean }).isLooking) requestAnimationFrame(look)
        else removeEventListener('wheel', note)
      }
      look()
    })
    for (let i = 0; i < steps || !(await until()); i++) {
      if (i > 400) throw new Error('The moment did not come')
      await page.mouse.wheel(0, down ? 17 : -17)
      await page.waitForTimeout(12)
    }
    await page.waitForTimeout(300)
    const seen = await page.evaluate(() => {
      Object.assign(window, { isLooking: false })
      return (window as unknown as { seen: { top: number; turned: number }[] }).seen
    })
    const ways = seen.map(({ top }) => (top - seen[0]!.top) * (down ? -1 : 1))
    const moves = ways.slice(1).map((way, i) => way - ways[i]!)
    expect(Math.min(...moves), 'no frame goes back').toBeGreaterThanOrEqual(-1)
    // WebKit does not tell the page of the first step, so the page can be a step or two ahead.
    expect(Math.max(...ways.map((way, i) => way - seen[i]!.turned)), 'no frame jumps').toBeLessThan(3 * 17)
    return Math.abs(ways.at(-1)!)
  }

  for (const size of [phone, laptop])
    test(`past the large clock and back, ${size[0]}`, async ({ page }) => {
      await visit(page, quiz, ...size)
      await timer(page).evaluate((el) => el.setAttribute('look', 'clock'))
      await set(page, runs(1458))
      await settle(page)
      await page.mouse.move(200, 500)
      const isThin = async () => (await box(page, strip)).height < 150
      for (let i = 0; i < 2; i++) {
        const way = await turn(page, true, 32)
        expect(Math.abs(way - 32 * 17)).toBeLessThanOrEqual(2)
        expect(await isThin()).toBe(true)
        expect(Math.abs((await turn(page, false, 32)) - way)).toBeLessThanOrEqual(2)
        expect(await isThin()).toBe(false)
      }
    })

  for (const look of ['clock', 'line', 'sentence'])
    test(`the last minute comes while the page scrolls: ${look}`, async ({ page }) => {
      await visit(page, quiz, ...phone)
      await timer(page).evaluate((el, look) => el.setAttribute('look', look), look)
      await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }))
      await page.mouse.move(200, 500)
      await set(page, runs(61.2))
      await settle(page)
      // Up and down in short ways, until it came.
      const isLast = () => timer(page).evaluate((el) => el.matches(':state(last)'))
      for (let i = 0; !(await isLast()); i++) await turn(page, i % 2 === 0, 6)
      await turn(page, true, 6)
    })
})

const themes = globSync('examples/themes/*.css', { cwd: new URL('../', import.meta.url).pathname })
  .filter((path) => !path.endsWith('index.css'))
  .sort()
test.describe('in each example theme', () => {
  // One test for each page, look and window: each runs axe up to eight times, and they run side by side.
  for (const path of themes)
    for (const colorScheme of ['light', 'dark'] as const)
      for (const [file, look] of [
        [quiz, 'clock'],
        [quiz, 'sentence'],
        [sentenceStage, 'sentence'],
      ] as const) {
        const isStage = file === sentenceStage
        for (const size of [isStage ? ([1280, 720] as const) : laptop, phone])
          test(`${path}, ${colorScheme}: ${file}, ${look}, ${size[0]}`, async ({ page }) => {
            test.setTimeout(90_000) // Firefox gets slower with each run of axe, and one part took 26 s on a busy computer
            const css = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
            await page.emulateMedia({ colorScheme })
            await visit(page, file, ...size)
            await adjust(page, css)
            await page.evaluate(
              (scheme) => document.querySelector('ubc-stage')?.setAttribute('scheme', scheme),
              colorScheme,
            )
            await timer(page).evaluate((el, look) => el.setAttribute('look', look), look)
            for (const [name, time] of moments.slice(0, 4)) {
              const what = `${file}, ${look}, ${name}, ${size[0]}`
              await set(page, time)
              for (const top of isStage ? [0] : [0, 700]) {
                await page.evaluate((top) => scrollTo(0, top), top)
                await settle(page)
                await settle(page)
                expect(await axe(page), what).toEqual([])
                expect(await sideways(page), what).toBe(0)
              }
              if (!isStage)
                expect(
                  contrast(await styleOf(page, '.words', 'color'), await styleOf(page, '.strip', 'background-color')),
                  what,
                ).toBeGreaterThanOrEqual(4.5)
            }
          })
      }
})

/** Goes through the page with the keyboard, forward and back. Nothing with the focus is under what stays at the top. */
async function expectFocusInSight(page: Page, browserName: string) {
  const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  const names = new Set<string>()
  for (const press of [key, `Shift+${key}`])
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press(press)
      await pass(page, 20)
      await settle(page)
      const at = await page.evaluate(() => {
        let el = document.activeElement!
        const bar = document.querySelector('ubc-timer')!.shadowRoot.querySelector('.strip')!
        const slot = bar.querySelector('slot:not([name])')
        const isIn = el.localName === 'ubc-timer' || Boolean(slot && el.closest('ubc-timer'))
        while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
        const part = el.matches('ubc-choice input') ? el.closest('label')! : el
        const [{ top, bottom }, over] = [part.getBoundingClientRect(), bar.getBoundingClientRect()]
        return {
          name: el === document.body ? '' : `${el.localName} ${el.textContent.trim()}${el.getAttribute('value') ?? ''}`,
          isIn,
          top,
          bottom,
          over: [over.top, over.bottom] as const,
          window: innerHeight,
        }
      })
      if (!at.name) continue
      names.add(at.name)
      // With its ring, which is 6 px.
      // The ring of the skip link goes past the low header of a phone, also on a page with no timer.
      const ring = at.name.includes('Skip to the content') ? 0 : 6
      if (!at.isIn)
        expect(
          at.top - ring < at.over[1] && at.bottom + ring > at.over[0],
          `${press}: ${at.name}, ${at.top} to ${at.bottom}, under ${at.over}`,
        ).toBe(false)
      expect(at.bottom, `${press}: ${at.name}`).toBeGreaterThan(0)
      expect(at.top, `${press}: ${at.name}`).toBeLessThan(at.window)
    }
  expect(names.size).toBeGreaterThan(10)
}

/** A field just below the top of what a person sees stays in sight when the timer at the top changes. */
async function expectFocusKept(page: Page, look: string, left: number, [width, height]: readonly [number, number]) {
  // The browser keeps the page in its place only between two real frames, so this clock runs.
  await visit(page, quiz, width, height)
  await timer(page).evaluate((el, look) => el.setAttribute('look', look), look)
  await set(page, runs(left > 60 ? 900 : 30))
  await adjust(page, '#answers { padding-block-end: 100vh }') // room to scroll
  await settle(page)
  const over = () =>
    page.evaluate(() =>
      Math.max(
        0,
        document.querySelector('ubc-timer')!.shadowRoot.querySelector('.strip')!.getBoundingClientRect().bottom,
      ),
    )
  const field = page.locator('input[value="more"]')
  const gap = async () => (await field.evaluate((el) => el.getBoundingClientRect().top)) - (await over())
  await field.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }))
  for (let i = 0; i < 3; i++) {
    await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), (await gap()) - 30)
    await settle(page)
    await settle(page)
  }
  expect(Math.abs((await gap()) - 30), 'Safari scrolls by whole pixels').toBeLessThan(2)
  await set(page, runs(left, 1800, 9))
  await expect
    .poll(() => timer(page).evaluate((el, state) => el.matches(`:state(${state})`), left > 60 ? 'last' : 'up'))
    .toBe(true)
  for (let i = 0; i < 4; i++) await settle(page)
  expect(await gap()).toBeGreaterThanOrEqual(28)
  expect(await gap()).toBeLessThan(200)
}
