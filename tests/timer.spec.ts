import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { TimerTime, UbcTimer } from '../src/types.ts'
import { contrast, spacing } from './look.ts'
import {
  adjust,
  axe,
  background,
  listen,
  pass,
  settle,
  sideways,
  stopClock,
  visit as visitPage,
  words,
} from './pages.ts'

const blank = 'tests/timer/index.html'
const quiz = 'tests/timer/quiz.html'
const quizBody = readFileSync(new URL(`../${quiz}`, import.meta.url), 'utf8')
  .split('<body>')[1]!
  .split('</body>')[0]!
const second = 1000
const minute = 60 * second
/** A second changes, and then the timer draws in the next frame. */
const aSecond = 1020

const start = Date.parse('2027-01-14T19:00:00Z')
const at = (seconds: number) => new Date(start + seconds * second).toISOString()
/** A time that runs, with this many seconds left. */
const runs = (seconds: number, total?: number, from = 0): TimerTime => ({
  now: at(from),
  ends: at(from + seconds),
  ...(total && { total }),
})
const paused = (left: number, total?: number, from = 0): TimerTime => ({ now: at(from), left, ...(total && { total }) })

const more =
  '<form method="post" action="/quiz/3/more-time"><button class="quiet" data-ubc-more>Get 10 more minutes</button></form>'

/** Opens a page, and waits for the script of the timer. The core loads it when the page has a timer, so a page without one gets one for a moment. */
async function visit(page: Page, path: string, width?: number, height?: number, script = true) {
  await visitPage(page, path, width, height, script)
  if (!script) return
  await page.evaluate(async () => {
    const extra = document.querySelector('ubc-timer')
      ? undefined
      : document.body.appendChild(document.createElement('ubc-timer'))
    await customElements.whenDefined('ubc-timer')
    extra?.remove()
  })
  await settle(page)
}

/** Puts this HTML in a page whose core has run, and holds back the script of the timer until `arrive`. */
async function openLate(page: Page, html: string, width: number, height: number) {
  await visitPage(page, blank, width, height)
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
  }
}

const timer = (page: Page) => page.locator('ubc-timer')
const figures = (page: Page) => timer(page).getByRole('timer')
const shown = (page: Page) => timer(page).locator('.words')
const voice = (page: Page) => timer(page).getByRole('status')
const hide = (page: Page) => timer(page).getByRole('button', { name: /the time$/ })
const has = (page: Page, state: string) =>
  timer(page).evaluate((el: UbcTimer, state) => el.matches(`:state(${state})`), state)
const set = (page: Page, time: unknown) =>
  timer(page).evaluate((el: UbcTimer, time) => {
    el.time = time as TimerTime
  }, time)

type Heard = { asked: number; ended: number; said: string[] }
/** What the timer sent and said since the page opened. */
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard)

/** Opens a page with a stopped clock and one timer in it, and draws it once. */
async function put(page: Page, attributes: Record<string, unknown>, inside = more, where = 'main') {
  await stopClock(page)
  await visit(page, blank)
  await page.evaluate(
    ([attributes, inside, where]) => {
      const el = document.createElement('ubc-timer')
      for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value))
      el.innerHTML = inside
      const heard: Heard = { asked: 0, ended: 0, said: [] }
      Object.assign(window, { heard })
      document.addEventListener('ubc-time-ask', () => heard.asked++)
      document.addEventListener('ubc-time-up', () => heard.ended++)
      document.querySelector(where)!.prepend(el)
      const region = el.shadowRoot.querySelector('[role="status"]')
      if (region)
        new MutationObserver(() => {
          if (region.textContent) heard.said.push(region.textContent)
        }).observe(region, { childList: true })
    },
    [attributes, inside, where] as const,
  )
  await pass(page, 20)
}

/** The ordinary clock of the computer goes to another time, and the steady one does not. */
const moveOrdinaryClock = (page: Page, ms: number) =>
  page.evaluate((ms) => {
    const real = Date.now
    Date.now = () => real.call(Date) + ms
  }, ms)

test.describe('the figures', () => {
  test('the clock of the tests stops both clocks of the page', async ({ page }) => {
    await put(page, runs(300))
    const both = () => page.evaluate(() => [performance.now(), Date.now()])
    const before = await both()
    await settle(page)
    await settle(page)
    expect(await both()).toEqual(before)
    await pass(page, second)
    expect(await both()).toEqual(before.map((ms) => ms + second))
  })

  test('go down once a second, just after the second changes', async ({ page }) => {
    await put(page, runs(300))
    await expect(figures(page)).toHaveText('5:00')
    await pass(page, 960)
    await expect(figures(page)).toHaveText('5:00')
    await pass(page, 60)
    await expect(figures(page)).toHaveText('4:59')
    await pass(page, 58 * second)
    await expect(figures(page)).toHaveText('4:01')
  })

  test('have a role that is silent, and a name in words', async ({ page }) => {
    await put(page, runs(300))
    await pass(page, aSecond)
    await expect(figures(page)).toHaveAttribute('aria-live', 'off')
    await expect(figures(page)).toHaveAccessibleName('4 minutes 59 seconds left')
    await expect(shown(page)).toHaveText('left')
  })

  test('30 minutes left is 30 minutes when the computer is an hour fast, or an hour slow', async ({ page }) => {
    for (const wrong of [60 * minute, -60 * minute]) {
      await stopClock(page)
      await visit(page, blank)
      await moveOrdinaryClock(page, wrong)
      await page.evaluate((time) => {
        const el = document.createElement('ubc-timer')
        Object.assign(el, { exception: 'open', time })
        document.querySelector('main')!.prepend(el)
      }, runs(1800))
      await pass(page, 20)
      await expect(figures(page)).toHaveText('30:00')
    }
  })

  test('a tick changes the figures, their name and the line, and nothing else', async ({ page }) => {
    await put(page, runs(250, 300))
    await timer(page).evaluate((el: UbcTimer) => {
      const seen: string[] = []
      Object.assign(window, { seen })
      const note = (records: MutationRecord[]) => {
        for (const { target, type, attributeName } of records) {
          const part = target instanceof Element ? target : target.parentElement!
          seen.push(`${part.getAttribute('role') ?? part.className} ${type === 'attributes' ? attributeName : 'text'}`)
        }
      }
      const all = { subtree: true, childList: true, characterData: true, attributes: true }
      new MutationObserver(note).observe(el, all)
      new MutationObserver(note).observe(el.shadowRoot, all)
    })
    await pass(page, 20 * second + 20)
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
    expect([...new Set(seen)].sort()).toEqual(['line style', 'timer aria-label', 'timer text'])
    expect(seen.filter((each) => each === 'timer text')).toHaveLength(20)
  })

  test('60 ticks in a stage ask the stage for no room', async ({ page }) => {
    await put(page, runs(290, 300))
    await timer(page).evaluate((el: UbcTimer) => {
      const stage = document.createElement('ubc-stage')
      document.querySelector('main')!.replaceWith(stage)
      stage.append(el)
    })
    await pass(page, 20)
    await page.evaluate(() => {
      Object.assign(window, { refits: 0 })
      document.addEventListener('ubc-refit', () => {
        ;(window as unknown as { refits: number }).refits++
      })
    })
    const refits = () => page.evaluate(() => (window as unknown as { refits: number }).refits)
    await pass(page, minute)
    expect(await refits()).toBe(0)
    await set(page, paused(200, 300))
    await pass(page, 20)
    expect(await refits()).toBe(1)
  })
})

test.describe('the settings', () => {
  test('time that is set 20 times in a task draws once', async ({ page }) => {
    await put(page, runs(300))
    const draws = await timer(page).evaluate(async (el: UbcTimer, time) => {
      let draws = 0
      const proto = Object.getPrototypeOf(el)
      const render = proto.render
      proto.render = function () {
        draws++
        render.call(this)
      }
      for (let i = 0; i < 20; i++) el.time = time
      Object.assign(window, { draws: () => draws })
      return draws
    }, runs(200))
    expect(draws).toBe(0)
    await pass(page, 20)
    expect(await page.evaluate(() => (window as unknown as { draws(): number }).draws())).toBe(1)
    await expect(figures(page)).toHaveText('3:20')
  })

  test('time that is wrong warns, and keeps the last good time', async ({ page }) => {
    const said = listen(page)
    await put(page, runs(300))
    await set(page, { ends: at(100) })
    await pass(page, 20)
    await expect(figures(page)).toHaveText('5:00')
    expect(said).toEqual([expect.stringContaining('has ends and no now')])
    expect(await timer(page).evaluate((el: UbcTimer) => el.time)).toMatchObject(runs(300))
  })

  test('attributes that change later count, and all of them together', async ({ page }) => {
    await put(page, runs(300))
    await pass(page, 10 * second)
    await timer(page).evaluate(
      (el: UbcTimer, time) => {
        for (const [name, value] of Object.entries(time)) el.setAttribute(name, value as string)
      },
      runs(120, undefined, 50),
    )
    await pass(page, 20)
    await expect(figures(page)).toHaveText('2:00')
    await timer(page).evaluate((el: UbcTimer) => {
      el.removeAttribute('ends')
      el.setAttribute('left', '90')
    })
    await pass(page, 20)
    await expect(figures(page)).toHaveText('1:30')
    await expect(shown(page)).toHaveText('Paused')
  })

  test('an end that changes alone counts from the same now', async ({ page }) => {
    await put(page, runs(1500, 1800))
    await pass(page, 5 * minute)
    const setting = async (name: string, value: string) => {
      await timer(page).evaluate((el: UbcTimer, [name, value]) => el.setAttribute(name!, value!), [name, value])
      await pass(page, 200)
    }
    await setting('total', '2000')
    await expect(figures(page)).toHaveText('20:00')
    await expect(shown(page)).toHaveText('left')
    await setting('ends', at(1560))
    await expect(figures(page)).toHaveText('21:00')
    await expect(shown(page)).toHaveText('1 minute added')
    // After a sleep, and after the end.
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, 2 * second)
    await setting('total', '2100')
    await expect(figures(page)).toHaveText(/^10:5\d$/)
    await pass(page, 11 * minute)
    await expect(shown(page)).toHaveText('Time is up')
    await setting('total', '2200')
    await expect(shown(page)).toHaveText('Time is up')
    await setting('ends', at(1860))
    await expect(figures(page)).toHaveText(/^4:5\d$/)
  })

  test('a changed attribute, after `time` was set with a later now, gives no time back', async ({ page }) => {
    await put(page, runs(1500, 1800))
    await pass(page, 5 * minute)
    await set(page, { now: at(300), ends: at(1500), total: 1800 })
    await pass(page, minute)
    await timer(page).evaluate((el: UbcTimer) => {
      el.total = 2000
    })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('19:00')
    await expect(shown(page)).toHaveText('left')
    await timer(page).evaluate((el: UbcTimer, ends) => {
      el.ends = ends
    }, at(1560))
    await pass(page, 200)
    await expect(figures(page)).toHaveText('20:00')
    await expect(shown(page)).toHaveText('1 minute added')
    // An answer that was sent earlier and comes later.
    await set(page, { now: at(100), ends: at(1500) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText(/^(20:00|19:59)$/)
  })

  test('a pause with a now that has no zone warns, and the time goes on from the last good one', async ({ page }) => {
    const said = listen(page)
    await put(page, runs(1200))
    await set(page, { now: '2027-01-14T19:05:00', left: 1000 })
    await pass(page, 20)
    expect(said).toEqual([expect.stringContaining('has a wrong now')])
    await set(page, runs(1000, undefined, 60))
    await pass(page, 200)
    await expect(figures(page)).toHaveText('16:40')
  })

  test('a late answer does not undo a later one, and the time that the timer shows can be changed', async ({
    page,
  }) => {
    await put(page, runs(300))
    await set(page, paused(240, undefined, 60))
    await pass(page, 200)
    await set(page, runs(241, undefined, 59))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('Paused')
    await expect(figures(page)).toHaveText('4:00')
    // An equal now is no late answer.
    await set(page, runs(240, undefined, 60))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('left')
    // An attribute that changed: its now is older, and el.time shows it.
    await timer(page).evaluate((el: UbcTimer, ends) => {
      el.ends = ends
    }, at(400))
    await pass(page, 200)
    await timer(page).evaluate((el: UbcTimer, ends) => {
      el.time = { ...el.time!, ends }
    }, at(460))
    await pass(page, 200)
    await expect(figures(page)).toHaveText(/^6:(40|39)$/)
  })

  test('a new total and then a time without one, in the same task, keep the new total', async ({ page }) => {
    await put(page, runs(900, 1800))
    await timer(page).evaluate(
      (el: UbcTimer, time) => {
        el.total = 3600
        el.time = time
      },
      runs(900, undefined, 1),
    )
    await pass(page, 100)
    expect(
      await timer(page).evaluate((el) =>
        parseFloat((el.shadowRoot!.querySelector('.line') as HTMLElement).style.inlineSize),
      ),
    ).toBeCloseTo(25, 1)
  })

  test('only another total changes only the whole time', async ({ page }) => {
    await put(page, runs(1500, 1800))
    await set(page, { now: at(300), ends: at(2100), total: 1800 })
    await pass(page, minute)
    const share = () =>
      timer(page)
        .locator('.line')
        .evaluate((el) => parseFloat((el as HTMLElement).style.inlineSize))
    await timer(page).evaluate((el: UbcTimer) => {
      el.total = 3480
    })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('29:00')
    await expect(shown(page)).toHaveText('left')
    expect(await share()).toBeCloseTo(50, 0)
    await set(page, paused(870, undefined, 1230))
    await timer(page).evaluate((el: UbcTimer) => {
      el.total = 1740
    })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('14:30')
    await expect(shown(page)).toHaveText('Paused')
    expect(await share()).toBeCloseTo(50, 0)
  })

  test('wrong time before the first drawing keeps the good attributes', async ({ page }) => {
    await stopClock(page)
    await visit(page, blank)
    await page.evaluate((good) => {
      const el = document.createElement('ubc-timer')
      for (const [name, value] of Object.entries(good)) el.setAttribute(name, value as string)
      el.setAttribute('exception', 'open')
      document.querySelector('main')!.prepend(el)
      el.time = { ends: 'soon' } as unknown as TimerTime
    }, runs(300))
    await pass(page, 20)
    await expect(figures(page)).toHaveText('5:00')
  })

  test('time that is set before the script arrives is kept, and until then the parts of the app show', async ({
    page,
  }) => {
    const arrive = await openLate(page, quizBody, 1280, 800)
    const button = page.getByRole('button', { name: 'Get 10' })
    await page.evaluate(
      (time) => {
        document.querySelector('ubc-timer')!.time = time
      },
      paused(200, 400),
    )
    for (const part of [page.getByText('Your time ends at'), button]) await expect(part).toBeVisible()
    await expect(page.getByText('Send your answers now.')).toBeHidden()
    expect(await timer(page).evaluate((el) => el.shadowRoot)).toBe(null)
    await arrive()
    await expect(figures(page)).toHaveText('3:20')
    await expect(button).toBeVisible()
  })

  // First on the page, below a heading, in a form, in the body, with no line, and beside an aside.
  const inside = quizBody.slice(quizBody.indexOf('<ubc-timer'), quizBody.indexOf('</ubc-timer>') + 12)
  const places = {
    'first in ubc-app': quizBody,
    'below a heading': `<ubc-app name="Quiz"><h1>Week 3</h1>${inside}<p id="next">Questions</p></ubc-app>`,
    'first in a form': `<ubc-app name="Quiz"><form><button hidden></button>${inside}<h1>Week 3</h1></form></ubc-app>`,
    'first in the body': `${inside}<main><h1>Week 3</h1></main>`,
    'with no line': `<main>${inside.replace(' total="1800"', '')}<h1>Week 3</h1></main>`,
    'beside an aside': `<ubc-app name="Quiz">${inside}<h1>Week 3</h1><p slot="aside">Help</p></ubc-app>`,
  }
  for (const [name, html] of Object.entries(places))
    test(`the page does not jump when the script arrives: ${name}`, async ({ page }) => {
      for (const width of [390, 1280]) {
        const arrive = await openLate(page, html, width, 844)
        const next = () =>
          page
            .locator('h1, #next')
            .last()
            .evaluate((el) => el.getBoundingClientRect().top)
        const before = await next()
        await arrive()
        await expect(figures(page)).toBeVisible()
        expect(Math.abs((await next()) - before), `${width} px`).toBeLessThanOrEqual(1)
        await page.unroute('**/ui/timer.js')
      }
    })

  for (const look of ['line', 'clock', 'sentence'])
    test(`a person who scrolled before the script came stays there: ${look}`, async ({ page }) => {
      const arrive = await openLate(
        page,
        places['first in a form'].replace('<ubc-timer', `<h2>Rules</h2><ubc-timer look="${look}"`) +
          quizBody.slice(quizBody.indexOf('<h1>')),
        390,
        600,
      )
      await page.evaluate(() => scrollTo({ top: 420, behavior: 'instant' }))
      await settle(page)
      const place = () => page.locator('textarea').evaluate((el) => el.getBoundingClientRect().top)
      const before = await place()
      await arrive()
      await settle(page)
      expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1)
    })

  test('a later time without total keeps the total', async ({ page }) => {
    await put(page, runs(200, 400))
    await set(page, runs(100, undefined, 50))
    await pass(page, 20)
    expect(
      await timer(page)
        .locator('.line')
        .evaluate((el) => parseFloat((el as HTMLElement).style.inlineSize)),
    ).toBeCloseTo(25, 0)
  })

  test('a look or a finish that changes does not start the clock again', async ({ page }) => {
    await put(page, runs(300))
    await pass(page, 30 * second)
    await timer(page).evaluate((el: UbcTimer) => {
      el.setAttribute('look', 'sentence')
      el.setAttribute('finish', 'quiet')
    })
    await pass(page, 20)
    await expect(figures(page)).toHaveText('4:30')
  })

  test('time that a script sets before the element is ready wins over its attributes', async ({ page }) => {
    await stopClock(page)
    await visit(page, blank)
    await page.evaluate(
      ([old, time]) => {
        const el = document.createElement('ubc-timer')
        for (const [name, value] of Object.entries(old)) el.setAttribute(name, value as string)
        el.setAttribute('exception', 'open')
        el.time = time
        document.querySelector('main')!.prepend(el)
      },
      [runs(300), runs(200)] as const,
    )
    await pass(page, 20)
    await expect(figures(page)).toHaveText('3:20')
  })

  test('a pause keeps what is left, and nothing runs', async ({ page }) => {
    await put(page, runs(300))
    await pass(page, 48 * second)
    await set(page, paused(252))
    await pass(page, 20)
    await timer(page).evaluate((el: UbcTimer) => {
      const proto = Object.getPrototypeOf(el)
      const render = proto.render
      Object.assign(window, { draws: 0 })
      proto.render = function () {
        ;(window as unknown as { draws: number }).draws++
        render.call(this)
      }
    })
    await pass(page, 5 * minute)
    await expect(figures(page)).toHaveText('4:12')
    await expect(shown(page)).toHaveText('Paused')
    expect(await page.evaluate(() => (window as unknown as { draws: number }).draws)).toBe(0)
    await set(page, runs(252, undefined, 348))
    await pass(page, 2 * second + 20)
    await expect(figures(page)).toHaveText('4:10')
  })

  test('it stops when it is not in the page, and is right when it comes back', async ({ page }) => {
    await put(page, runs(300))
    await timer(page).evaluate((el: UbcTimer) => {
      Object.assign(window, { kept: el })
      el.remove()
    })
    await pass(page, 30 * second)
    await page.evaluate(() => document.querySelector('main')!.append((window as unknown as { kept: Element }).kept))
    await pass(page, 20)
    await expect(figures(page)).toHaveText('4:30')
  })

  /** Takes the timer out of the page for this long, and puts it back. */
  async function leaveFor(page: Page, ms: number) {
    await timer(page).evaluate((el: UbcTimer) => {
      Object.assign(window, { kept: el })
      el.remove()
    })
    await pass(page, ms)
    await page.evaluate(() => document.querySelector('main')!.append((window as unknown as { kept: Element }).kept))
    await pass(page, 200)
  }

  test('what it was about to say or showed for a moment does not come back with it', async ({ page }) => {
    await put(page, runs(300))
    await set(page, runs(360))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('1 minute added')
    await leaveFor(page, second)
    await expect(shown(page)).toHaveText('left')
    await set(page, paused(300, undefined, 60))
    await leaveFor(page, second)
    await expect(shown(page)).toHaveText('Paused')
    expect((await heard(page)).said).toEqual(['1 minute added.'])
  })

  test('back in the page it asks once, not once for each time that it came', async ({ page }) => {
    await put(page, runs(300))
    for (let i = 0; i < 3; i++) await leaveFor(page, second)
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await pass(page, 20)
    expect((await heard(page)).asked).toBe(1)
  })

  test('two timers on a page have their own time, words and voice', async ({ page }) => {
    await put(page, runs(300, 300))
    await timer(page).evaluate(
      (el: UbcTimer, time) => {
        const next = document.createElement('ubc-timer')
        Object.assign(next, { exception: 'open', time })
        el.after(next)
      },
      runs(100, 1800),
    )
    await pass(page, 20)
    const [one, two] = [timer(page).first(), timer(page).last()]
    const setOne = (time: TimerTime) =>
      one.evaluate((el: UbcTimer, time) => {
        el.time = time
      }, time)
    await expect(figures(page)).toHaveText(['5:00', '1:40'])

    await setOne(runs(360, 360))
    await pass(page, 200)
    await expect(shown(page)).toHaveText(['1 minute added', 'left'])
    await expect(voice(page)).toHaveText(['1 minute added.', ''])

    await setOne(paused(350, 360, 10))
    await pass(page, 41 * second)
    await expect(figures(page)).toHaveText(['5:50', '0:59'])
    await expect(shown(page)).toHaveText(['Paused', 'Last minute'])
    await expect(voice(page)).toHaveText(['', '1 minute left.'])
    expect(await two.evaluate((el: UbcTimer) => el.time)).toEqual(runs(100, 1800))

    await pass(page, minute)
    await expect(shown(page)).toHaveText(['Paused', 'Time is up'])
    await expect(voice(page)).toHaveText(['', 'Time is up.'])
    expect((await heard(page)).ended).toBe(1)
  })

  test('the states say what it is', async ({ page }) => {
    await put(page, { ...runs(300), look: 'sentence' })
    const states = async () => {
      const found = []
      for (const state of ['clock', 'line', 'sentence', 'last', 'paused', 'up', 'hid', 'large'])
        if (await has(page, state)) found.push(state)
      return found
    }
    expect(await states()).toEqual(['sentence'])
    await timer(page).evaluate((el: UbcTimer) => el.removeAttribute('look'))
    await pass(page, 245 * second)
    expect(await states()).toEqual(['line', 'last'])
    await hide(page).click()
    await pass(page, 20)
    expect(await states()).toEqual(['line', 'last', 'hid'])
    await set(page, paused(100))
    await pass(page, 20)
    expect(await states()).toEqual(['line', 'paused', 'hid'])
    await set(page, runs(0))
    await pass(page, 20)
    expect(await states()).toEqual(['line', 'up'])
    await timer(page).evaluate((el: UbcTimer) => {
      const stage = document.createElement('ubc-stage')
      document.querySelector('main')!.replaceWith(stage)
      stage.append(el)
    })
    await pass(page, 20)
    expect(await states()).toEqual(['clock', 'up', 'large'])
    await timer(page).evaluate((el: UbcTimer) => el.setAttribute('finish', 'quiet'))
    await pass(page, 20)
    expect(await states()).toEqual(['clock', 'up'])
  })
})

test.describe('it asks for the time', () => {
  test('when the page shows again', async ({ page }) => {
    await put(page, runs(300))
    expect((await heard(page)).asked).toBe(0)
    await background(page, true)
    await pass(page, 20 * second)
    expect((await heard(page)).asked).toBe(0)
    await background(page, false)
    await pass(page, 20)
    expect((await heard(page)).asked).toBe(1)
    await expect(figures(page)).toHaveText('4:40')
  })

  test('when it comes from the memory of the browser', async ({ page }) => {
    await put(page, runs(300))
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })))
    await pass(page, 20)
    expect((await heard(page)).asked).toBe(0)
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
    await pass(page, 20)
    expect((await heard(page)).asked).toBe(1)
  })

  test('the ordinary clock jumps 10 minutes ahead: 10 minutes fewer, and it asks once. Back: nothing changes', async ({
    page,
  }) => {
    await put(page, runs(1800))
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, 2 * second + 20)
    await expect(figures(page)).toHaveText('19:58')
    expect((await heard(page)).asked).toBe(1)
    await moveOrdinaryClock(page, -30 * minute)
    await pass(page, 2 * second)
    await expect(figures(page)).toHaveText('19:56')
    expect((await heard(page)).asked).toBe(1)
  })

  test('once for one waking, that all three ways report', async ({ page }) => {
    await put(page, runs(1800))
    await background(page, true)
    await moveOrdinaryClock(page, 10 * minute)
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
    await background(page, false)
    await pass(page, 2 * second)
    expect((await heard(page)).asked).toBe(1)
    await background(page, true)
    await pass(page, 2 * second)
    await background(page, false)
    await pass(page, 20)
    expect((await heard(page)).asked).toBe(2)
  })

  test('when the network is back', async ({ page }) => {
    await put(page, runs(300))
    for (const times of [1, 2]) {
      // also a moment after another question, which had no network
      await page.evaluate(() => dispatchEvent(new Event('online')))
      await pass(page, 20)
      expect((await heard(page)).asked).toBe(times)
    }
  })

  test('the answer can come at once, in the event', async ({ page }) => {
    await put(page, runs(1800))
    await page.evaluate(
      (time) =>
        document.addEventListener('ubc-time-ask', (event) => {
          ;(event.target as UbcTimer).time = time
        }),
      runs(90, undefined, 600),
    )
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, 1100)
    await expect(figures(page)).toHaveText(/^1:(30|29)$/)
  })
})

test.describe('time that has passed does not come back', () => {
  /** Opens a page whose first HTML has a timer with 24:18 left, and holds back the script of the timer until `arrive`. */
  async function openHeld(page: Page, path = quiz) {
    await stopClock(page)
    await visitPage(page, blank)
    let arrive = () => {}
    const held = new Promise<void>((done) => {
      arrive = done
    })
    await page.route('**/ui/timer.js', async (route) => {
      await held
      await route.fulfill({ path: 'dist/timer.js', contentType: 'text/javascript' })
    })
    // Safari counts the script that is held back as a part of the load.
    await page.goto(`http://ubc.test/${path}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => customElements.get('ubc-app'))
    await page.evaluate(() => {
      const heard: Heard = { asked: 0, ended: 0, said: [] }
      Object.assign(window, { heard })
      document.addEventListener('ubc-time-ask', () => heard.asked++)
    })
    return async () => {
      arrive()
      await page.evaluate(() => customElements.whenDefined('ubc-timer').then(() => {}))
      await pass(page, 20)
    }
  }

  test('the script comes 6 s after the page: 6 s fewer, and it asks', async ({ page }) => {
    const arrive = await openHeld(page)
    await pass(page, 6 * second)
    await arrive()
    await expect(figures(page)).toHaveText('24:12')
    expect((await heard(page)).asked).toBe(1)
  })

  test('the script comes at once: nothing less, and no question', async ({ page }) => {
    const arrive = await openHeld(page)
    await arrive()
    await expect(figures(page)).toHaveText('24:18')
    expect((await heard(page)).asked).toBe(0)
  })

  test('a script puts the timer in an old page: only the time since then counts', async ({ page }) => {
    const arrive = await openHeld(page, blank)
    await pass(page, 40 * minute)
    await page.evaluate((html) => {
      document.querySelector('main')!.innerHTML = html
    }, quizBody)
    await pass(page, 4 * second)
    await arrive()
    await expect(figures(page)).toHaveText('24:14')
    // The script is there now.
    await page.evaluate((html) => {
      document.querySelector('main')!.innerHTML = html
    }, quizBody)
    await pass(page, 20)
    await expect(figures(page)).toHaveText('24:18')
  })

  test('a script sets `time` before the script of the timer is there: the later clock counts', async ({ page }) => {
    const arrive = await openHeld(page)
    await pass(page, 2 * second)
    await page.evaluate(
      (time) => {
        document.querySelector('ubc-timer')!.time = time
      },
      { now: at(2), ends: at(600) },
    )
    await pass(page, 4 * second)
    await arrive()
    await expect(figures(page)).toHaveText('9:54')
  })

  test('a timer with no time gets one long after the page came', async ({ page }) => {
    await put(page, {}, '')
    await pass(page, 40 * minute)
    await set(page, runs(300))
    await pass(page, 20)
    await expect(figures(page)).toHaveText('5:00')
  })

  test('a timer that waited in the page with no time gets one later: nothing less', async ({ page }) => {
    const arrive = await openHeld(page, blank)
    await page.evaluate(() => {
      document.querySelector('main')!.innerHTML = '<ubc-timer exception="open"></ubc-timer>'
    })
    await arrive()
    await pass(page, 40 * minute)
    await set(page, runs(300))
    await pass(page, 20)
    await expect(figures(page)).toHaveText('5:00')
    expect((await heard(page)).asked).toBe(0)
  })

  test('a slow answer does not move the clock, and more time in it counts in full', async ({ page }) => {
    await put(page, runs(1800))
    await pass(page, 20 * second)
    await set(page, { now: at(10), ends: at(1800) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('29:40')
    await set(page, { now: at(12), ends: at(2400) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('39:40')
    await expect(shown(page)).toHaveText('10 minutes added')
  })

  test('a slow answer that says that a paused time goes on', async ({ page }) => {
    await put(page, paused(100))
    await pass(page, 20 * second)
    await set(page, { now: at(18), ends: at(118) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('1:38')
  })

  test('an answer whose now is ahead takes time off', async ({ page }) => {
    await put(page, runs(1800))
    await set(page, { now: at(7), ends: at(1800) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('29:53')
  })

  test('after a sleep, a slow answer gives nothing back', async ({ page }) => {
    await put(page, runs(1800))
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, 2 * second)
    expect((await heard(page)).asked).toBe(1)
    await pass(page, 8 * second)
    await set(page, { now: at(603), ends: at(1800) }) // written 1 s after the question
    await pass(page, 200)
    await expect(figures(page)).toHaveText('19:50')
  })

  test('somebody set the clock of the computer: the answer gives the time back, less the time that it took', async ({
    page,
  }) => {
    await put(page, runs(1800))
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, second + 20)
    await expect(figures(page)).toHaveText('19:59')
    await pass(page, 5 * second)
    await set(page, { now: at(2), ends: at(1800) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText(/^29:5[23]$/)
  })

  test('after a jump, an answer that comes much later makes it ask again, until little is a guess', async ({
    page,
  }) => {
    await put(page, runs(1800))
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, second + 20)
    await pass(page, 2 * minute)
    expect((await heard(page)).asked).toBe(1) // and nobody answered
    await set(page, { now: at(121), ends: at(1800) })
    await pass(page, 100)
    await expect(figures(page)).toHaveText(/^2[56]:\d\d$/)
    expect((await heard(page)).asked).toBe(2)
    await set(page, { now: at(121.1), ends: at(1800) })
    await pass(page, 100)
    await expect(figures(page)).toHaveText(/^27:5[789]$/)
    expect((await heard(page)).asked).toBe(2)
  })

  test('after a jump, a server that is away for longer than the jump leaves no time missing', async ({ page }) => {
    await put(page, runs(1800))
    await moveOrdinaryClock(page, 5 * minute)
    await pass(page, second + 20)
    await pass(page, 7 * minute)
    expect((await heard(page)).asked).toBe(1)
    await set(page, { now: at(421), ends: at(1800) })
    await pass(page, 100)
    expect((await heard(page)).asked).toBe(2)
    await set(page, { now: at(421.1), ends: at(1800) })
    await pass(page, 100)
    await expect(figures(page)).toHaveText(/^2(?:2:5[6-9]|3:00)$/)
    expect((await heard(page)).asked).toBe(2)
  })

  test('a slow network after a jump does not make it ask without end', async ({ page }) => {
    await put(page, runs(1800))
    await moveOrdinaryClock(page, 10 * minute)
    for (let i = 1; i <= 20; i++) {
      await pass(page, 4 * second)
      await set(page, { now: at(4 * i - 3), ends: at(1800) }) // 3 s for each answer
      await pass(page, 20)
    }
    expect((await heard(page)).asked).toBeLessThanOrEqual(3)
  })

  test('an answer from before a sleep, that comes as the computer wakes, gives nothing back', async ({ page }) => {
    await put(page, runs(1800))
    await pass(page, 2 * second)
    await moveOrdinaryClock(page, 10 * minute)
    await set(page, { now: at(1), ends: at(1800) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('19:58')
  })

  test('back from the memory of the browser, a slow answer gives nothing back', async ({ page }) => {
    await put(page, runs(1800))
    await pass(page, 5 * minute)
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
    await pass(page, 9 * second)
    await set(page, { now: at(300), ends: at(1800) })
    await pass(page, 200)
    await expect(figures(page)).toHaveText('24:51')
  })
})

test.describe('the end', () => {
  test('it says so once, and again when the time ends again', async ({ page }) => {
    await put(page, runs(2))
    await pass(page, 1900)
    await expect(figures(page)).toHaveText('0:01')
    expect((await heard(page)).ended).toBe(0)
    await pass(page, 5 * second)
    await expect(shown(page)).toHaveText('Time is up')
    await expect(figures(page)).toBeHidden()
    expect(await heard(page)).toMatchObject({ ended: 1, said: ['Time is up.'] })
    await set(page, runs(3, undefined, 10))
    await pass(page, 20)
    await expect(figures(page)).toHaveText('0:03')
    await pass(page, 4 * second)
    expect((await heard(page)).ended).toBe(2)
  })

  test('a page that opens after the end shows it, and does not say it', async ({ page }) => {
    await put(page, runs(-20))
    await pass(page, 5 * second)
    await expect(shown(page)).toHaveText('Time is up')
    expect(await heard(page)).toMatchObject({ ended: 0, said: [] })
  })

  test('hidden for 5 minutes past the end: Time is up, once, when it shows', async ({ page }) => {
    await put(page, runs(120))
    await background(page, true)
    await pass(page, 7 * minute)
    expect((await heard(page)).said).toEqual([])
    await background(page, false)
    await pass(page, 200)
    await expect(shown(page)).toHaveText('Time is up')
    expect(await heard(page)).toMatchObject({ ended: 1, said: ['Time is up.'] })
  })

  test('nothing is sent, and the forms and fields are as they were', async ({ page }) => {
    await stopClock(page)
    await visit(page, quiz)
    const asked: string[] = []
    page.on('request', (request) => asked.push(request.url()))
    const forms = () =>
      page.evaluate(() =>
        [...document.forms].map((form) => [
          form.outerHTML.replace(/ data-ubc-\w+=""/g, ''),
          [...new FormData(form)].join(),
          form.checkVisibility(),
        ]),
      )
    await pass(page, 20)
    const before = await forms()
    await pass(page, 25 * minute)
    await expect(shown(page)).toHaveText('Time is up')
    expect(await forms()).toEqual(before)
    expect(asked).toEqual([])
    await expect(page.getByRole('button', { name: 'Send answers' })).toBeEnabled()
  })

  test('a listener for ubc-time-up can give more time at once', async ({ page }) => {
    await put(page, runs(2))
    await page.evaluate(
      (time) =>
        document.addEventListener(
          'ubc-time-up',
          (event) => {
            ;(event.target as UbcTimer).time = time
          },
          { once: true },
        ),
      runs(60, undefined, 2),
    )
    await pass(page, 2100)
    await expect(figures(page)).toHaveText('1:00')
  })
})

test.describe('more time', () => {
  test('it says how much for 4 s, and to a screen reader', async ({ page }) => {
    await put(page, runs(300, 300))
    await pass(page, 10 * second)
    await set(page, { now: at(12), ends: at(360), total: 360 })
    await pass(page, 200)
    await expect(shown(page)).toHaveText('1 minute added')
    await expect(figures(page)).toHaveText('5:48')
    expect((await heard(page)).said).toEqual(['1 minute added.'])
    await pass(page, 3700)
    await expect(shown(page)).toHaveText('1 minute added')
    await pass(page, 200)
    await expect(shown(page)).toHaveText('left')
  })

  for (const [name, gain, said] of [
    ['10 minutes', 600, '10 minutes added'],
    ['30 seconds', 30, '30 seconds added'],
    ['a minute and a half', 90, '1 minute 30 seconds added'],
  ] as const)
    test(name, async ({ page }) => {
      await put(page, runs(200))
      await set(page, runs(200 + gain))
      await pass(page, 200)
      await expect(shown(page)).toHaveText(said)
    })

  test('after the end it does not say how much, because it cannot know: it says what is left', async ({ page }) => {
    await put(page, runs(2), '')
    await pass(page, 600 * second)
    // The new end is counted from now, or from the old end.
    for (const [now, ends, words] of [
      [600, 1200, '10 minutes left.'],
      [1230, 1800, '9 minutes 30 seconds left.'],
      [1900, 1930, '30 seconds left.'],
    ] as const) {
      await set(page, { now: at(now), ends: at(ends) })
      await pass(page, 200)
      await expect(shown(page)).toHaveText('left')
      expect((await heard(page)).said.at(-1)).toBe(words)
      await pass(page, (ends - now) * second)
      await expect(shown(page)).toHaveText('Time is up')
    }
  })

  test('a second press soon after shows for its own 4 s', async ({ page }) => {
    await put(page, runs(300))
    await set(page, runs(360))
    await pass(page, 3 * second)
    await set(page, runs(480))
    await pass(page, 2 * second)
    await expect(shown(page)).toHaveText('2 minutes added')
    await pass(page, 2100)
    await expect(shown(page)).toHaveText('left')
  })

  test('while it is paused', async ({ page }) => {
    await put(page, paused(100))
    await set(page, paused(160))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('1 minute added')
    await pass(page, 4 * second)
    await expect(shown(page)).toHaveText('Paused')
  })

  test('a correction, a pause, and going on are not more time', async ({ page }) => {
    await put(page, runs(300))
    await pass(page, 10 * second)
    // The end is the same, and this clock was 20 s behind or ahead.
    for (const from of [30, 5]) {
      await set(page, runs(300 - from, undefined, from))
      await pass(page, 200)
      await expect(shown(page)).toHaveText('left')
    }
    await set(page, { now: at(12), ends: at(304) })
    await pass(page, 200)
    await expect(shown(page)).toHaveText('left')
    await set(page, paused(299, undefined, 31))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('Paused')
    await pass(page, minute)
    await set(page, runs(299, undefined, 100))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('left')
    expect((await heard(page)).said).toEqual(['Paused.', 'The time goes on. 4 minutes 59 seconds left.'])
  })

  test('another round that is paused, or goes on after a pause, says so', async ({ page }) => {
    await put(page, { ...runs(300, 300) })
    await set(page, { ...runs(300, 300), round: 1 })
    await set(page, { now: at(1), left: 300, total: 300, round: 2 })
    await pass(page, second)
    expect((await heard(page)).said).toEqual(['Paused. 5 minutes left.'])
    await set(page, { ...runs(300, 300, 3), round: 3 })
    await pass(page, second)
    expect((await heard(page)).said.at(-1)).toBe('5 minutes left.')
  })

  test('another round is a new time: nothing was added, and the warnings start again', async ({ page }) => {
    await put(page, runs(300, 300))
    await set(page, { ...runs(300, 300), round: 1 }) // the first answer of the server
    await pass(page, 10 * second)
    expect((await heard(page)).said).toEqual([])
    await set(page, { ...runs(900, 900, 10), round: 2 })
    await pass(page, 200)
    await expect(shown(page)).toHaveText('left')
    await expect(figures(page)).toHaveText('15:00')
    expect((await heard(page)).said).toEqual(['15 minutes left.'])
    await set(page, { now: at(11), ends: at(970), total: 960, round: 2 })
    await pass(page, 200)
    await expect(shown(page)).toHaveText('1 minute added')
    // A shorter one, with no total: the old one does not count.
    await set(page, { ...runs(100, undefined, 20), round: 3 })
    await pass(page, 5 * second)
    await expect(shown(page)).toHaveText('left')
    await expect(timer(page).locator('.line')).toBeHidden()
    await pass(page, 40 * second)
    expect((await heard(page)).said.slice(2)).toEqual([
      '1 minute 40 seconds left.',
      '1 minute left. To get more time, press “Get 10 more minutes”.',
    ])
  })
})

test.describe('what a screen reader hears', () => {
  const all = async (page: Page, seconds: number, total?: number) => {
    await put(page, { ...runs(seconds, total), exception: 'open' }, '')
    for (let left = seconds; left > -10; left -= 30) await pass(page, 30 * second)
    return (await heard(page)).said
  }
  test('5 minutes, 1 minute and the end, and nothing else', async ({ page }) => {
    expect(await all(page, 400)).toEqual(['5 minutes left.', '1 minute left.', 'Time is up.'])
  })
  test('a limit of 5 minutes: 1 minute and the end', async ({ page }) => {
    expect(await all(page, 300)).toEqual(['1 minute left.', 'Time is up.'])
  })
  test('a limit of 60 s: 30 s and the end', async ({ page }) => {
    expect(await all(page, 60)).toEqual(['30 seconds left.', 'Time is up.'])
  })
  test('a limit of 30 s: 20 s and the end. A limit of 20 s: the end', async ({ page }) => {
    expect(await all(page, 30)).toEqual(['20 seconds left.', 'Time is up.'])
    expect(await all(page, 20)).toEqual(['Time is up.'])
  })
  test('a page that opens late does not say what is past', async ({ page }) => {
    expect(await all(page, 250, 1800)).toEqual(['1 minute left.', 'Time is up.'])
    expect(await all(page, 40, 1800)).toEqual(['Time is up.'])
  })

  test('a warning names the button for more time', async ({ page }) => {
    await put(page, runs(90))
    await pass(page, 31 * second)
    await expect(voice(page)).toHaveText('1 minute left. To get more time, press “Get 10 more minutes”.')
    await expect(voice(page)).toHaveAttribute('aria-live', 'polite')
  })

  test('after more time a warning comes again, and after a correction it does not', async ({ page }) => {
    await put(page, runs(90, 90), '')
    await pass(page, 31 * second)
    await set(page, { ...runs(62, 90, 28) })
    await pass(page, 3 * second)
    expect((await heard(page)).said).toEqual(['1 minute left.'])
    await set(page, { now: at(31), ends: at(690), total: 700 })
    await pass(page, 11 * minute)
    expect((await heard(page)).said).toEqual([
      '1 minute left.',
      '10 minutes added.',
      '5 minutes left.',
      '1 minute left.',
      'Time is up.',
    ])
  })

  test('a correction that jumps over a warning says what is left', async ({ page }) => {
    await put(page, runs(400), '')
    await set(page, runs(200, undefined, 200))
    await pass(page, 200)
    expect((await heard(page)).said).toEqual(['3 minutes 20 seconds left.'])
  })

  test('Paused, once, and not on a page that opens paused', async ({ page }) => {
    await put(page, paused(100))
    await pass(page, 5 * second)
    for (let i = 0; i < 3; i++) {
      // an app that asks each few seconds gets the same answer again
      await set(page, { now: at(5 + i), ends: at(105) })
      await pass(page, second)
    }
    expect((await heard(page)).said).toEqual(['The time goes on. 1 minute 40 seconds left.'])
    for (let i = 0; i < 3; i++) {
      await set(page, paused(95, undefined, 10))
      await pass(page, second)
    }
    expect((await heard(page)).said.slice(1)).toEqual(['Paused.'])
  })

  test('an answer just before a warning does not lose it', async ({ page }) => {
    await put(page, runs(61, 1800), '')
    // The browser is busy, so the drawing comes later than the answer.
    await page.evaluate(() => {
      const real = requestAnimationFrame
      const late: FrameRequestCallback[] = []
      window.requestAnimationFrame = (draw) => late.push(draw)
      Object.assign(window, {
        goOn: () => {
          window.requestAnimationFrame = real
          for (const draw of late) real(draw)
        },
      })
    })
    await pass(page, 1100)
    await set(page, { now: at(0.5), ends: at(61), total: 1800 })
    await page.evaluate(() => (window as unknown as { goOn(): void }).goOn())
    await pass(page, second)
    expect((await heard(page)).said).toEqual(['1 minute left.'])
  })

  test('not Paused, when the time runs again before it is said', async ({ page }) => {
    await put(page, runs(300))
    await background(page, true)
    await set(page, paused(290))
    await pass(page, 5 * second)
    await set(page, runs(290, undefined, 20))
    await pass(page, second)
    await background(page, false)
    await pass(page, 200)
    expect((await heard(page)).said).toEqual([])
  })
})

test.describe('Hide the time', () => {
  test('hides the figures and the line, and keeps the rest', async ({ page }) => {
    await put(page, runs(90, 90), `<p>Your time ends at 11:05 am.</p>${more}`)
    await hide(page).focus()
    await page.keyboard.press('Enter')
    await pass(page, 20)
    await expect(figures(page)).toBeHidden()
    await expect(timer(page).locator('.line')).toBeHidden()
    await expect(shown(page)).toHaveText('Time hidden')
    await expect(hide(page)).toHaveText('Show the time')
    await expect(hide(page)).toBeFocused()
    await expect(page.getByText('Your time ends at')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Get 10' })).toBeVisible()
    await pass(page, 31 * second)
    expect((await heard(page)).said).toEqual([expect.stringContaining('1 minute left.')])
    await expect(shown(page)).toHaveText('Last minute')
    await expect(page.getByText('Your time ends at')).toBeVisible()
    await page.keyboard.press('Enter')
    await pass(page, 20)
    await expect(figures(page)).toHaveText('0:59')
    await expect(hide(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await pass(page, minute)
    await expect(shown(page)).toHaveText('Time is up')
  })

  test('a pause shows, and the words with the old end do not', async ({ page }) => {
    for (const look of ['line', 'clock', 'sentence']) {
      await put(page, { ...runs(300, 300), look }, `<p>Your time ends at 11:05 am.</p>${more}`)
      if ((await hide(page).textContent()) === 'Hide the time') await hide(page).click()
      await set(page, paused(290, 300, 10))
      await pass(page, 200)
      await expect(shown(page), look).toHaveText(/^Paused, time hidden\.?$/)
      await expect(figures(page)).toBeHidden()
      await expect(page.getByText('Your time ends at')).toBeHidden()
      await set(page, { now: at(20), ends: at(310), total: 300 })
      await pass(page, 200)
      await expect(shown(page), look).toHaveText(/^Time hidden\.?$/)
      await expect(page.getByText('Your time ends at')).toBeVisible()
      await timer(page).evaluate((el) => el.remove())
    }
  })

  test('counts for each timer of this visit', async ({ page }) => {
    await put(page, runs(300))
    await timer(page).evaluate((el: UbcTimer) => el.after(el.cloneNode(true)))
    await pass(page, 20)
    await hide(page).first().click()
    await pass(page, 20)
    await expect(shown(page)).toHaveText(['Time hidden', 'Time hidden'])
    await put(page, runs(300))
    await expect(shown(page)).toHaveText('Time hidden')
    await hide(page).click()
    await put(page, runs(300))
    await expect(shown(page)).toHaveText('left')
  })

  test('works when the browser keeps nothing', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new DOMException('no', 'SecurityError')
        },
      }),
    )
    const said = listen(page)
    await put(page, runs(300))
    await hide(page).click()
    await pass(page, 20)
    await expect(shown(page)).toHaveText('Time hidden')
    expect(said).toEqual([])
  })
})

test.describe('the parts of the app', () => {
  const inside = `<p id="ends">Your time ends at 11:05 am.</p><p id="link">Read <a href="#rules">the rules</a>.</p><p tabindex="0">Notes</p>${more}<p slot="up" hidden>Send your answers now.</p>`
  const seen = async (page: Page) => {
    const found = []
    for (const [name, text] of [
      ['ends', 'Your time ends'],
      ['link', 'Read the rules'],
      ['notes', 'Notes'],
      ['form', 'Get 10'],
      ['up', 'Send your answers'],
    ] as const)
      if (await page.locator('ubc-timer > :is(p, form)', { hasText: text }).isVisible()) found.push(name)
    return found
  }

  test('each shows at its own time', async ({ page }) => {
    await put(page, runs(90), inside)
    expect(await seen(page)).toEqual(['ends', 'link', 'notes', 'form'])
    await pass(page, 31 * second)
    expect(await seen(page)).toEqual(['link', 'notes', 'form'])
    await set(page, paused(80))
    await pass(page, 20)
    expect(await seen(page)).toEqual(['link', 'notes', 'form'])
    await set(page, runs(1, undefined, 40))
    await pass(page, 1100)
    expect(await seen(page)).toEqual(['link', 'notes', 'form', 'up'])
    await set(page, runs(600, undefined, 50))
    await pass(page, 20)
    expect(await seen(page)).toEqual(['ends', 'link', 'notes', 'form'])
  })

  test('the focus stays on a button when its part goes to another place', async ({ page }) => {
    await put(page, runs(62), inside)
    const button = page.getByRole('button', { name: 'Get 10' })
    await button.focus()
    for (const [ms, words] of [
      [3 * second, 'Last minute'],
      [minute, 'Time is up'],
    ] as const) {
      await pass(page, ms)
      await expect(shown(page)).toHaveText(words)
      await expect(button).toBeFocused()
    }
    await set(page, runs(600, undefined, 90))
    await pass(page, 5 * second)
    await expect(button).toBeFocused()
  })

  test('the focus stays on Hide the time at the end, and the button goes after it', async ({ page }) => {
    await put(page, runs(2), inside)
    await hide(page).focus()
    await pass(page, 3 * second)
    await expect(shown(page)).toHaveText('Time is up')
    await expect(hide(page)).toBeFocused()
    await page.getByRole('button', { name: 'Get 10' }).focus()
    await pass(page, 20)
    await expect(hide(page)).toHaveCount(0)
  })

  test('the focus stays in the part for the end when there is more time', async ({ page }) => {
    await put(page, runs(1), '<p slot="up" hidden><button>Send answers</button></p>')
    await pass(page, 1100)
    const button = page.getByRole('button', { name: 'Send answers' })
    await button.focus()
    await set(page, runs(600, undefined, 30))
    await pass(page, 20)
    await expect(button).toBeFocused()
    await page.getByRole('link').focus()
    await pass(page, second)
    await expect(button).toBeHidden()
  })
})

test.describe('it warns the developer', () => {
  const warnings = async (page: Page, attributes: Record<string, unknown>, inside = '') => {
    const said = listen(page)
    await put(page, attributes, inside)
    await pass(page, 2 * second)
    return said
  }
  test('about a limit with no form and no exception, with the three ways', async ({ page }) => {
    const said = await warnings(page, runs(1800))
    expect(said).toHaveLength(1)
    for (const part of ['<ubc-timer>', '2.2.1', 'form', 'exception="open"', '"live"', '"essential"'])
      expect(said[0]).toContain(part)
  })
  test('not with a button for more time, in a form that is around the timer', async ({ page }) => {
    expect(
      await warnings(page, runs(1800), '<button data-ubc-more formaction="/more">Get 10 more minutes</button>'),
    ).toEqual([])
  })
  test('not with a form, with an exception, with 21 hours, or on a stage', async ({ page }) => {
    expect(await warnings(page, runs(1800), more)).toEqual([])
    for (const exception of ['live', 'essential', 'open'])
      expect(await warnings(page, { ...runs(1800), exception })).toEqual([])
    expect(await warnings(page, runs(21 * 3600))).toEqual([])
    const said = listen(page)
    await stopClock(page)
    await visit(page, blank)
    await page.evaluate((time) => {
      const stage = document.createElement('ubc-stage')
      const el = document.createElement('ubc-timer')
      el.time = time
      stage.append(el)
      document.querySelector('main')!.replaceWith(stage)
    }, runs(300))
    await pass(page, 20)
    expect(said).toEqual([])
  })
  for (const [name, right] of [
    ['look', 'clock'],
    ['finish', 'quiet'],
    ['exception', 'essential'],
  ] as const)
    test(`about another word in ${name}`, async ({ page }) => {
      const said = await warnings(page, { ...runs(300), [name]: 'round' }, more)
      expect(said).toEqual([expect.stringContaining(name)])
      expect(said[0]).toContain(`"${right}"`)
    })
  test('about no time at all, and shows only what is inside', async ({ page }) => {
    const said = await warnings(page, {}, `<p>Your time ends at 11:05 am.</p>${more}`)
    expect(said).toEqual([expect.stringContaining('has no time')])
    await expect(page.getByText('Your time ends')).toBeVisible()
    await expect(page.getByRole('button')).toHaveCount(1)
    await expect(shown(page)).toBeHidden()
  })
})

// The look "line" on a page, and the strip that stays at the top.

type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number }
const box = (page: Page, part: string): Promise<Box> =>
  timer(page)
    .locator(part)
    .evaluate((el) => el.getBoundingClientRect().toJSON())
const look = (page: Page, part: string, name: string) =>
  timer(page)
    .locator(part)
    .evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), name)
const windowWidth = (page: Page) => page.evaluate(() => document.documentElement.clientWidth)

/** Opens the quiz with a stopped clock and this time. */
async function openQuiz(page: Page, time: TimerTime = runs(1458, 1800), width = 390, height = 844) {
  await stopClock(page)
  await visit(page, quiz, width, height)
  await set(page, time)
  await pass(page, 200)
}
const change = async (page: Page, change: () => void) => {
  await page.evaluate(change)
  await pass(page, 100)
}

test('when its script is not there, the words and the button for more time still are', async ({ page }) => {
  await visitPage(page, blank, 390, 844)
  await page.route('**/ui/timer.js', (route) => route.fulfill({ status: 404 }))
  const missing = page.waitForEvent('console', (message) => message.text().includes('needs timer.js'))
  await page.evaluate((html) => {
    document.body.innerHTML = html
  }, quizBody)
  await missing
  await expect(page.getByText('Your time ends at')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Get 10 more minutes' })).toBeVisible()
  await expect(page.getByText('Send your answers now.')).toBeHidden()
  await expect(page.locator('ubc-timer form')).toHaveAttribute('action', '/quiz/3/more-time')
})

test.describe('the line', () => {
  test('is as long as the part of the time that is left, and moves with no transition', async ({ page }) => {
    await openQuiz(page, runs(900, 1800), 1280, 800)
    expect((await box(page, '.line')).width).toBeCloseTo(640, 0)
    await pass(page, 180 * second)
    expect((await box(page, '.line')).width).toBeCloseTo(512, 0)
    expect(await timer(page).evaluate((el) => el.shadowRoot!.getAnimations().length)).toBe(0)
  })

  test('is full when the app forgets to make total longer', async ({ page }) => {
    await openQuiz(page, runs(900, 300))
    expect((await box(page, '.line')).width).toBeCloseTo(390, 0)
  })

  test('a time that a script sets before the first drawing keeps the total of the page', async ({ page }) => {
    await openQuiz(page, runs(900))
    expect((await box(page, '.line')).width).toBeCloseTo(195, 0)
  })

  test('is not there without total', async ({ page }) => {
    await stopClock(page)
    await visit(page, quiz, 390, 844)
    await timer(page).evaluate((el) => el.removeAttribute('total'))
    await set(page, runs(900))
    await pass(page, 200)
    await expect(timer(page).locator('.line')).toBeHidden()
    await expect(figures(page)).toHaveText('15:00')
  })

  test('is thicker in the last minute, and hollow when paused', async ({ page }) => {
    await openQuiz(page, runs(900, 1800))
    const calm = await box(page, '.line')
    const color = await look(page, '.line', 'border-top-color')
    expect(await look(page, '.line', 'border-top-width')).toBe(`${calm.height}px`)
    await set(page, paused(900, 1800))
    await pass(page, 20)
    expect(await look(page, '.line', 'border-top-color')).toBe(color)
    expect(await look(page, '.line', 'border-top-width')).toBe('2px')
    expect((await box(page, '.line')).height).toBe(calm.height)
    await set(page, runs(48, 1800))
    await pass(page, 20)
    expect((await box(page, '.line')).height).toBeGreaterThan(calm.height)
  })

  test('--ubc-timer-line-size: 0px gives no line and no empty room', async ({ page }) => {
    for (const time of [runs(900, 1800), paused(900, 1800), runs(48, 1800)]) {
      await openQuiz(page, time)
      const before = await box(page, '.strip')
      expect((await box(page, '.line')).height).toBeGreaterThan(5)
      await adjust(page, ':root { --ubc-timer-line-size: 0px }')
      expect((await box(page, '.line')).height).toBe(0)
      expect((await box(page, '.strip')).height).toBe(before.height - 8) // the thicker line of the last minute needs no more room
    }
  })

  test('in forced colours it is solid, or hollow when paused', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari has no forced colours')
    await page.emulateMedia({ forcedColors: 'active' })
    await openQuiz(page, runs(900, 1800))
    const back = await look(page, '.strip', 'background-color')
    expect(await look(page, '.line', 'border-top-color')).not.toBe(back)
    expect(await look(page, '.line', 'border-top-width')).toBe('8px')
    await set(page, paused(900, 1800))
    await pass(page, 20)
    expect(await look(page, '.line', 'border-top-width')).toBe('2px')
    expect(await look(page, '.line', 'border-top-color')).not.toBe(back)
  })
})

test.describe('the strip', () => {
  test('is as wide as the window in ubc-app and in the body, below the header, and the page does not scroll sideways', async ({
    page,
  }) => {
    await openQuiz(page)
    for (const width of [320, 390, 1280, 1920]) {
      await page.setViewportSize({ width, height: 844 })
      await pass(page, 100)
      const strip = await box(page, '.strip')
      expect([strip.left, strip.right]).toEqual([0, await windowWidth(page)])
      expect(await sideways(page)).toBe(0)
      const [header, title] = await page.evaluate(() => [
        document.querySelector('ubc-app')!.shadowRoot.querySelector('header')!.getBoundingClientRect().bottom,
        document.querySelector('h1')!.getBoundingClientRect().left,
      ])
      expect(strip.top).toBe(header)
      expect((await box(page, '.figures')).left).toBeCloseTo(title, 0)
    }
    await put(page, runs(900, 1800), more, 'body')
    for (const width of [320, 1280, 1920]) {
      await page.setViewportSize({ width, height: 844 })
      await pass(page, 100)
      const strip = await box(page, '.strip')
      expect([strip.left, strip.right, strip.top]).toEqual([0, await windowWidth(page), 0])
      expect(await sideways(page)).toBe(0)
      expect((await box(page, '.figures')).left).toBeCloseTo(
        await page.locator('h1').evaluate((el) => el.getBoundingClientRect().left),
        0,
      )
    }
  })

  for (const [name, holder] of [
    ['ubc-app', 'ubc-app'],
    ['the body', 'body'],
  ] as const)
    test(`is as wide as the window, and stays, in a form of ${name}`, async ({ page }) => {
      await openQuiz(page, runs(90, 1800))
      await page.evaluate((holder) => {
        // The button is in the form of the answers, so what the person wrote goes with it.
        const [app, form, el] = ['ubc-app', '#answers', 'ubc-timer'].map((each) => document.querySelector(each)!) as [
          Element,
          Element,
          Element,
        ]
        el.querySelector('form')!.replaceWith(el.querySelector('button')!)
        form.prepend(Object.assign(document.createElement('button'), { hidden: true }), el)
        document.querySelector('h1')!.remove()
        if (holder === 'body') app.replaceWith(form)
      }, holder)
      await pass(page, 100)
      for (const words of ['left', 'Last minute', 'Time is up']) {
        await change(page, () => scrollTo(0, 0))
        await expect(shown(page)).toHaveText(words)
        await expect(page.getByRole('button', { name: 'Get 10' })).toBeVisible()
        let strip = await box(page, '.strip')
        expect([strip.left, strip.right]).toEqual([0, await windowWidth(page)])
        expect(strip.top).toBe(
          holder === 'body'
            ? 0
            : await page.evaluate(
                () =>
                  document.querySelector('ubc-app')!.shadowRoot.querySelector('header')!.getBoundingClientRect().bottom,
              ),
        )
        await change(page, () => scrollTo(0, 700))
        strip = await box(page, '.strip')
        expect([strip.left, strip.right, strip.top]).toEqual([0, await windowWidth(page), 0])
        expect(await sideways(page)).toBe(0)
        await pass(page, 45 * second)
      }
    })

  test('it goes up to the header, also when the paragraphs of the app have a margin', async ({ page }) => {
    await openQuiz(page)
    const top = (await box(page, '.strip')).top
    await adjust(page, 'p { margin: 1em 0 }')
    await page.setViewportSize({ width: 400, height: 844 }) // so the timer measures again
    await pass(page, 100)
    expect((await box(page, '.strip')).top).toBe(top)
    // The words are below the strip by its own space and their margin, and not farther.
    const words = await page.getByText('Your time ends').evaluate((el) => el.getBoundingClientRect().top)
    expect(words - (await box(page, '.strip')).bottom).toBeLessThanOrEqual(28)
  })

  test('has the room of its parent in another place, and beside an aside', async ({ page }) => {
    await put(page, runs(900, 1800))
    const inMain = await box(page, '.strip')
    expect(inMain.left).toBe(await page.locator('main').evaluate((el) => el.getBoundingClientRect().left))
    await openQuiz(page, runs(900, 1800), 1280, 800)
    await change(page, () => {
      const aside = document.createElement('p')
      aside.slot = 'aside'
      aside.textContent = 'Ask for help at the front.'
      document.querySelector('ubc-app')!.append(aside)
    })
    await pass(page, 100) // ubc-app drew its column in the last frame, and the timer hears of its new size after that
    const strip = await box(page, '.strip')
    const aside = await page.getByText('Ask for help').evaluate((el) => el.getBoundingClientRect().left)
    expect(strip.right).toBeLessThan(aside)
    expect(strip.left).toBe(await page.locator('h1').evaluate((el) => el.getBoundingClientRect().left))
  })

  test('the button for more time is below it, and in it as a main button in the last minute', async ({ page }) => {
    await openQuiz(page, runs(90, 1800))
    const button = page.getByRole('button', { name: 'Get 10' })
    const place = () =>
      button.evaluate((el) => ({
        top: el.getBoundingClientRect().top,
        bottom: el.getBoundingClientRect().bottom,
        back: getComputedStyle(el).backgroundColor,
      }))
    expect((await place()).top).toBeGreaterThan((await box(page, '.strip')).bottom)
    await pass(page, 31 * second)
    const now = await place()
    expect(now.bottom).toBeLessThan((await box(page, '.strip')).bottom)
    expect(now.back).toBe(
      await page.getByRole('button', { name: 'Send answers' }).evaluate((el) => getComputedStyle(el).backgroundColor),
    )
  })

  test.describe('the button for more time comes under a finger', () => {
    /** The quiz, 5 s into the last minute less this many ms, with the page at `top`. `sent` counts the presses that the app got. */
    async function openPress(page: Page, top: number) {
      await stopClock(page)
      await visit(page, quiz, 390, 760)
      await page.evaluate(() => {
        Object.assign(window, { sent: 0 })
        addEventListener('submit', (event) => {
          event.preventDefault()
          ;(window as unknown as { sent: number }).sent++
        })
      })
      await set(page, runs(61, 1800))
      await pass(page, 100)
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top)
      await pass(page, 100)
      const button = page.getByRole('button', { name: 'Get 10' })
      const from = (await button.boundingBox())!
      for (let i = 0; i < 100 && !(await has(page, 'last')); i++) await pass(page, 20)
      const to = (await button.boundingBox())!
      expect(Math.abs(to.y - from.y)).toBeGreaterThan(20)
      return { button, from, to, sent: () => page.evaluate(() => (window as unknown as { sent: number }).sent) }
    }

    for (const top of [0, 300])
      test(`a press counts only a moment later, ${top}`, async ({ page }) => {
        const { to, sent } = await openPress(page, top)
        await page.mouse.click(to.x + 30, to.y + 4)
        expect(await sent()).toBe(0)
        await pass(page, 500)
        await page.mouse.click(to.x + 30, to.y + 4)
        expect(await sent()).toBe(1)
      })

    for (const [name, end] of [
      ['became a scroll', 'pointercancel'],
      ['ended beside the button', ''],
    ] as const)
      test(`after a press that ${name}, a later click is not lost`, async ({ page }) => {
        const { button, to, sent } = await openPress(page, 300)
        const press = (type: string) =>
          button.evaluate(
            (el, [type, y]) =>
              el.dispatchEvent(new PointerEvent(type as string, { bubbles: true, clientY: y as number })),
            [type, to.y + 4],
          )
        await press('pointerdown')
        if (end) await press(end)
        else await pass(page, 600)
        await button.evaluate((el) =>
          el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })),
        )
        expect(await sent()).toBe(1)
      })

    test('a slow hand that holds a stray press asks for no time', async ({ page }) => {
      const { to, sent } = await openPress(page, 300)
      await page.mouse.move(to.x + 30, to.y + 4)
      await page.mouse.down()
      await pass(page, 700)
      await page.mouse.up()
      expect(await sent()).toBe(0)
    })

    test('a press where the button was counts', async ({ page }) => {
      const { from, to, sent } = await openPress(page, 0)
      expect(to.y + to.height).toBeGreaterThan(from.y + 1)
      await page.mouse.click(to.x + 30, (from.y + to.y + to.height) / 2)
      expect(await sent()).toBe(1)
    })

    test('no press of a keyboard or a screen reader is lost', async ({ page }) => {
      const { button, to, sent } = await openPress(page, 300)
      await page.mouse.click(to.x + 30, to.y + 4) // this one is
      await button.evaluate((el: HTMLElement) => el.click())
      expect(await sent()).toBe(1)
      await button.focus()
      await page.keyboard.press('Enter')
      expect(await sent()).toBe(2)
      await page.mouse.click(to.x + 30, to.y + 4) // a screen reader can press with a pointer, on the part with the focus
      expect(await sent()).toBe(3)
    })
  })

  test('stays at the top while the page scrolls, and the parts of the app do not', async ({ page }) => {
    await openQuiz(page)
    await change(page, () => scrollTo(0, 700))
    expect((await box(page, '.strip')).top).toBe(0)
    expect(await page.getByText('Your time ends').evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThan(0)
  })

  const sizes = [
    [390, 844],
    [390, 400],
    [1280, 800],
  ] as const
  for (const [state, time] of [
    ['calm', runs(1458, 1800)],
    ['the last minute', runs(59, 1800)],
    ['the end', runs(0, 1800)],
  ] as const)
    for (const [width, height] of sizes)
      test(`nothing that gets the focus is under it: ${state}, ${width} × ${height}`, async ({ page, browserName }) => {
        await openQuiz(page, time, width, height)
        const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
        /** The place of the focus, and the strip when it is not in the strip. A choice is its label. */
        const stop = () =>
          page.evaluate(() => {
            let el = document.activeElement!
            const strip = document.querySelector('ubc-timer')!.shadowRoot.querySelector('.strip')!
            const slot = strip.querySelector('slot:not([name])')
            const isIn = el.localName === 'ubc-timer' || Boolean(slot && el.closest('ubc-timer'))
            while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
            const part = el.matches('ubc-choice input') ? el.closest('label')! : el
            const { top, bottom } = part.getBoundingClientRect()
            return {
              name:
                el === document.body ? '' : `${el.localName} ${el.textContent.trim()}${el.getAttribute('value') ?? ''}`,
              isIn,
              top,
              bottom,
              stripTop: strip.getBoundingClientRect().top,
              stripBottom: strip.getBoundingClientRect().bottom,
              window: innerHeight,
            }
          })
        const names = new Set<string>()
        for (const press of [key, `Shift+${key}`])
          for (let i = 0; i < 24; i++) {
            await page.keyboard.press(press)
            await settle(page)
            const at = await stop()
            if (!at.name) continue
            names.add(at.name)
            // With its ring, which is 6 px. The ring of the skip link goes past the low header of a phone, also on a page with no timer.
            const ring = at.name.includes('Skip to the content') ? 0 : 6
            if (!at.isIn)
              expect(
                at.top - ring < at.stripBottom && at.bottom + ring > at.stripTop,
                `${press}: ${at.name}, ${at.top} to ${at.bottom}, and the strip ends at ${at.stripBottom}`,
              ).toBe(false)
            expect(at.bottom, `${press}: ${at.name}`).toBeGreaterThan(0)
            expect(at.top, `${press}: ${at.name}`).toBeLessThan(at.window)
          }
        expect(names.size).toBeGreaterThan(10)
      })

  test('does not stay in a low window, above the keyboard of a phone, or with very large text', async ({ page }) => {
    const stays = async () => {
      await change(page, () => scrollTo(0, 700))
      const { top } = await box(page, '.strip')
      const room = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)
      expect(room === 'auto').toBe(top !== 0)
      return top === 0
    }
    await openQuiz(page)
    expect(await stays()).toBe(true)
    await page.setViewportSize({ width: 390, height: 400 })
    expect(await stays()).toBe(false)
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await stays()).toBe(true)
    // The keyboard of a phone makes only the visual viewport smaller.
    await change(page, () => {
      Object.defineProperty(visualViewport, 'height', { value: 420, configurable: true })
      visualViewport!.dispatchEvent(new Event('resize'))
    })
    expect(await stays()).toBe(false)
    await change(page, () => {
      delete (visualViewport as unknown as { height?: number }).height
      visualViewport!.dispatchEvent(new Event('resize'))
    })
    expect(await stays()).toBe(true)
    await adjust(page, ':root { font-size: 200% }')
    await pass(page, 100)
    expect(await stays()).toBe(false)
  })

  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ] as const)
    for (const [moment, left] of [
      ['the last minute', 61],
      ['the end', 1],
    ] as const)
      for (const part of ['input[value="more"]', 'textarea'])
        test(`it does not grow over the focus: ${moment}, ${part}, ${width} × ${height}`, async ({ page }) => {
          // The browser keeps the page in its place only between two real frames, so this clock runs.
          await visit(page, quiz, width, height)
          await set(page, runs(left > 60 ? 900 : 30, 1800))
          await adjust(page, '#answers { padding-block-end: 100vh }') // room to scroll
          await settle(page)
          await page.locator(part).evaluate((el) => {
            ;(el as HTMLElement).focus({ preventScroll: true })
            const strip = document.querySelector('ubc-timer')!.shadowRoot.querySelector('.strip')!
            // Just below the strip. A tall field is partly under it, and its cursor is in the first line that shows.
            const from = el.localName === 'textarea' ? -40 : 30
            // Twice, because the header goes away first.
            for (let i = 0; i < 2; i++)
              scrollBy(0, el.getBoundingClientRect().top - strip.getBoundingClientRect().bottom - from)
          })
          await settle(page)
          const gap = () =>
            page
              .locator(part)
              .evaluate(
                (el) =>
                  el.getBoundingClientRect().top -
                  document.querySelector('ubc-timer')!.shadowRoot.querySelector('.strip')!.getBoundingClientRect()
                    .bottom,
              )
          const before = [await gap(), (await box(page, '.strip')).height] as const
          expect(Math.abs(before[0] - (part === 'textarea' ? -40 : 30)), 'Safari scrolls by whole pixels').toBeLessThan(
            2,
          )
          await set(page, runs(left, 1800, 9))
          await expect(shown(page)).toHaveText(left > 60 ? 'Last minute' : 'Time is up')
          await settle(page)
          expect((await box(page, '.strip')).height).toBeGreaterThan(before[1] + 10)
          await settle(page)
          await settle(page)
          expect((await box(page, '.strip')).top).toBe(0)
          expect(await gap()).toBeGreaterThanOrEqual(before[0] - 1)
        })

  test.describe('it leaves the scroll to the person', () => {
    /** Puts this part 30 px below the strip, with the focus, in a page that can scroll. */
    const focusBelow = async (page: Page, part: string) => {
      await adjust(page, '#answers { padding-block-end: 100vh } .far { margin-block-start: 40rem }')
      await settle(page)
      await page.locator(part).evaluate((el) => {
        ;(el as HTMLElement).focus({ preventScroll: true })
        const strip = document.querySelector('ubc-timer')!.shadowRoot.querySelector('.strip')!
        for (let i = 0; i < 2; i++)
          scrollBy(0, el.getBoundingClientRect().top - strip.getBoundingClientRect().bottom - 30)
      })
      await settle(page)
    }
    /** How far the questions go down when the last minute starts, and how much the strip grows. */
    const grow = async (page: Page) => {
      const see = async () =>
        [
          await page.locator('#answers').evaluate((el) => el.getBoundingClientRect().top),
          (await box(page, '.strip')).height,
        ] as const
      const before = await see()
      await set(page, runs(61, 1800, 9))
      await expect(shown(page)).toHaveText('Last minute')
      await settle(page)
      await settle(page)
      const now = await see()
      return { moved: now[0] - before[0], grew: now[1] - before[1] }
    }

    test('also when the window changes its height in each frame', async ({ page }) => {
      await visit(page, quiz, 390, 844)
      await set(page, runs(900, 1800))
      await focusBelow(page, 'input[value="more"]')
      const scrolled = await page.evaluate(async () => {
        const from = scrollY
        for (let i = 0; i < 10; i++) {
          scrollBy(0, 8)
          visualViewport!.dispatchEvent(new Event('resize'))
          await new Promise(requestAnimationFrame)
        }
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
        return scrollY - from
      })
      expect(scrolled).toBe(80)
    })

    test('when the focus is in an open dialog', async ({ page, browserName }) => {
      await visit(page, quiz, 390, 844)
      await set(page, runs(900, 1800))
      await focusBelow(page, 'input[value="more"]')
      await adjust(page, 'dialog { margin-block-start: 4rem } #answers { padding-block-end: 100vh }')
      await page.evaluate(() => {
        const dialog = document.body.appendChild(document.createElement('dialog'))
        dialog.append(Object.assign(document.createElement('button'), { textContent: 'Close' }))
        dialog.showModal()
      })
      await settle(page)
      const { moved, grew } = await grow(page)
      expect(grew).toBeGreaterThan(20)
      // Safari does not hold the page in its place when something above it grows, so there the page goes down by that.
      expect(moved).toBeLessThanOrEqual((browserName === 'webkit' ? grew : 0) + 1)
    })

    test('when the focus is beside the strip', async ({ page, browserName }) => {
      await visit(page, quiz, 1280, 800)
      await page.evaluate(() => {
        const aside = document.createElement('div')
        aside.slot = 'aside'
        aside.innerHTML = '<p class="far"><a href="#help" id="beside">Ask for help</a></p>'
        document.querySelector('ubc-app')!.append(aside)
      })
      await set(page, runs(900, 1800))
      await focusBelow(page, '#beside')
      const { moved, grew } = await grow(page)
      expect(grew).toBeGreaterThan(20)
      expect(moved).toBeLessThanOrEqual((browserName === 'webkit' ? grew : 0) + 1)
    })

    test('and it does not measure the focus for a tick', async ({ page }) => {
      await openQuiz(page)
      const input = page.locator('input[value="more"]')
      await input.focus()
      await pass(page, 100)
      await input.evaluate((el) => {
        const real = el.getBoundingClientRect
        Object.assign(window, { measured: 0 })
        el.getBoundingClientRect = function () {
          ;(window as unknown as { measured: number }).measured++
          return real.call(this)
        }
      })
      await pass(page, 20 * second)
      expect(await page.evaluate(() => (window as unknown as { measured: number }).measured)).toBe(0)
    })
  })

  test('another timer can take its place from a template, and the others are told', async ({ page }) => {
    const said = listen(page)
    await openQuiz(page)
    await page.evaluate((time) => {
      const last = document.createElement('ubc-timer')
      Object.assign(last, { exception: 'open', time })
      document.querySelector('h1')!.after(last)
    }, runs(900))
    await pass(page, 100)
    await page.evaluate(() => {
      const template = document.createElement('template')
      template.innerHTML = '<ubc-timer hidden exception="open" left="90"></ubc-timer>'
      document.querySelector('ubc-timer')!.replaceWith(template.content)
    })
    await pass(page, 100)
    await change(page, () => scrollTo(0, 700))
    expect(
      await timer(page)
        .last()
        .locator('.strip')
        .evaluate((el) => el.getBoundingClientRect().top),
    ).toBe(0)
    expect(said).toEqual([])
  })

  test('only the first timer on the page stays, and the next one when it goes', async ({ page }) => {
    await openQuiz(page)
    await page.evaluate((time) => {
      const next = document.createElement('ubc-timer')
      Object.assign(next, { id: 'next', exception: 'open', time })
      document.querySelector('h1')!.after(next)
    }, runs(900))
    await pass(page, 100)
    /** The timers that stay, and whether there is room for one. */
    const stay = async () => {
      await change(page, () => scrollTo(0, 700))
      await pass(page, 100)
      return timer(page).evaluateAll((all) => [
        ...all.map((el) => el.shadowRoot!.querySelector('.strip')!.getClientRects()[0]?.top === 0),
        parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) > 100,
      ])
    }
    expect(await stay()).toEqual([true, false, true])
    await change(page, () => {
      document.querySelector('ubc-timer')!.hidden = true
    })
    expect(await stay()).toEqual([false, true, true])
    await change(page, () => {
      document.querySelector('ubc-timer')!.hidden = false
    })
    expect(await stay()).toEqual([true, false, true])
    await change(page, () => document.querySelector('ubc-timer')!.remove())
    expect(await stay()).toEqual([true, true])
  })

  test('the first timer takes its place again when it leaves and comes back', async ({ page }) => {
    await openQuiz(page)
    await page.evaluate((time) => {
      const next = document.createElement('ubc-timer')
      Object.assign(next, { id: 'next', exception: 'open', time })
      document.querySelector('h1')!.after(next)
    }, runs(900))
    await pass(page, 100)
    const stay = () => timer(page).evaluateAll((all) => all.map((el) => !!el.shadowRoot!.querySelector('.stays')))
    expect(await stay()).toEqual([true, false])
    await change(page, () => {
      const first = document.querySelector('ubc-timer')!
      const place = document.createComment('')
      first.replaceWith(place)
      Object.assign(window, { comeBack: () => place.replaceWith(first) })
    })
    expect(await stay()).toEqual([true])
    await change(page, () => (window as unknown as { comeBack(): void }).comeBack())
    expect(await stay()).toEqual([true, false])
  })

  test('a hidden timer keeps no room', async ({ page }) => {
    await openQuiz(page)
    await change(page, () => {
      document.querySelector('ubc-timer')!.hidden = true
    })
    await pass(page, 100)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)).toBe('auto')
  })

  test('on paper it is an ordinary part of the page', async ({ page }) => {
    await openQuiz(page)
    await page.emulateMedia({ media: 'print' })
    expect(await look(page, '.strip', 'position')).not.toBe('sticky')
    expect(await look(page, '.strip', 'margin-top')).toBe('0px')
    const below = await box(page, '.below')
    for (const part of ['.strip', '.figures']) expect((await box(page, part)).left, part).toBe(below.left)
  })

  test('the room at the top of the page goes with the timer', async ({ page }) => {
    await openQuiz(page)
    const room = () => page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)
    expect(await room()).toMatch(/px$/)
    await change(page, () => document.querySelector('ubc-timer')!.remove())
    expect(await room()).toBe('auto')
  })

  test('is never over the column, the header or the menu of ubc-app', async ({ page }) => {
    await openQuiz(page, runs(1458, 1800), 1280, 800)
    await change(page, () => document.querySelector('ubc-app')!.setAttribute('layout', 'side'))
    for (const y of [0, 500]) {
      await page.evaluate((y) => scrollTo(0, y), y)
      await pass(page, 100)
      const strip = await box(page, '.strip')
      const nav = await page.evaluate(
        () => document.querySelector('ubc-app')!.shadowRoot.querySelector('nav')!.getBoundingClientRect().right,
      )
      expect(strip.left).toBe(nav)
      expect(strip.right).toBe(await windowWidth(page))
      expect(await sideways(page)).toBe(0)
      const link = await page.getByRole('link', { name: 'Quizzes' }).evaluate((el) => {
        const { left, top, width, height } = el.getBoundingClientRect()
        return document.elementFromPoint(left + width / 2, top + height / 2) === el
      })
      expect(link).toBe(true)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await change(page, () => scrollTo(0, 0))
    await page.getByRole('button', { name: 'Menu' }).click()
    await pass(page, 100)
    const strip = await box(page, '.strip')
    const link = (await page.getByRole('link', { name: 'Quizzes' }).boundingBox())!
    expect(link.y < strip.bottom && link.y + link.height > strip.top, 'the menu lies over the strip').toBe(true)
    for (const name of ['Quizzes', 'Marks'])
      expect(
        await page.getByRole('link', { name }).evaluate((el) => {
          const { left, top, height } = el.getBoundingClientRect()
          return document.elementFromPoint(left + 5, top + height / 2) === el
        }),
      ).toBe(true)
  })
})

test.describe('for everyone', () => {
  const moments: [string, TimerTime, boolean?][] = [
    ['running', runs(1458, 1800)],
    ['last minute', runs(59, 1800)],
    ['up', runs(0, 1800)],
    ['paused', paused(1458, 1800)],
    ['hidden', runs(1458, 1800), true],
  ]

  for (const colorScheme of ['light', 'dark'] as const)
    test(`axe finds nothing, and the colours have contrast, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      for (const [name, time, isHidden] of moments)
        for (const width of [1280, 320]) {
          // axe waits with the clock of the page, so this clock runs. No moment here changes in the next seconds.
          await visit(page, quiz, width)
          await set(page, time)
          await settle(page)
          if (isHidden && width === 1280) await hide(page).click()
          await settle(page)
          expect(await axe(page), name).toEqual([])
          const back = await look(page, '.strip', 'background-color')
          expect(contrast(await look(page, '.words', 'color'), back), name).toBeGreaterThanOrEqual(4.5)
          expect(contrast(await look(page, '.line', 'border-top-color'), back), name).toBeGreaterThanOrEqual(3)
        }
    })

  test('at 320 px nothing is cut, with 200% text and with the text spacing of WCAG 1.4.12', async ({ page }) => {
    for (const [name, time] of moments)
      for (const css of [':root { font-size: 200% }', spacing]) {
        await openQuiz(page, time, 320, 640)
        await page.evaluate((css) => {
          for (const root of [document, document.querySelector('ubc-timer')!.shadowRoot]) {
            const sheet = new CSSStyleSheet()
            sheet.replaceSync(css)
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
          }
        }, css)
        await pass(page, 100)
        expect(await sideways(page), name).toBe(0)
        expect(
          (await words(page)).filter(({ left, right }) => left < 0 || right > 320),
          name,
        ).toEqual([])
        const parts = await timer(page).evaluate((el) =>
          [...el.shadowRoot!.querySelectorAll('.figures, .words, button')]
            .map((each) => each.getBoundingClientRect())
            .filter(({ width }) => width)
            .map(({ left, right, top, bottom }) => ({ left, right, top, bottom })),
        )
        for (const a of parts)
          for (const b of parts)
            if (a !== b)
              expect(
                a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1,
                name,
              ).toBe(true)
      }
  })

  test('nothing moves for a person who asked for less movement, or for anyone', async ({ page }) => {
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion })
      await openQuiz(page, runs(62, 1800))
      await pass(page, 3 * second)
      expect(
        await page.evaluate(
          () =>
            [...document.getAnimations(), ...document.querySelector('ubc-timer')!.shadowRoot.getAnimations()].length,
        ),
      ).toBe(0)
    }
  })

  test('what a person presses is at least 44 px high', async ({ page }) => {
    await openQuiz(page)
    expect((await hide(page).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  test('the figures have one width', async ({ page }) => {
    await openQuiz(page, runs(1288))
    const widths = new Set<number>()
    for (let i = 0; i < 10; i++) {
      widths.add(Math.round((await box(page, '.figures')).width * 10))
      await pass(page, second)
    }
    expect(widths.size).toBe(1)
  })

  test('without the script it is readable, and the form is there', async ({ page }) => {
    await visit(page, quiz, 390, 844, false)
    await expect(page.getByText('Your time ends at 11:24 am.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Get 10 more minutes' })).toBeVisible()
    await expect(page.getByText('Send your answers now.')).toBeHidden()
    expect(await axe(page)).toEqual([])
  })

  test('its named values change it', async ({ page }) => {
    await openQuiz(page)
    await adjust(
      page,
      ':root { --ubc-timer-size: 50px; --ubc-timer-weight: 400; --ubc-timer-background: rgb(1, 2, 3); --ubc-timer-text: rgb(250, 251, 252); --ubc-timer-line: rgb(9, 200, 9) }',
    )
    expect(await look(page, '.figures', 'font-size')).toBe('50px')
    expect(await look(page, '.figures', 'font-weight')).toBe('400')
    expect(await look(page, '.strip', 'background-color')).toBe('rgb(1, 2, 3)')
    for (const part of ['.words', '.row button']) expect(await look(page, part, 'color')).toBe('rgb(250, 251, 252)')
    expect(await look(page, '.line', 'border-top-color')).toBe('rgb(9, 200, 9)')
    const color = () => page.getByRole('button', { name: 'Get 10' }).evaluate((el) => getComputedStyle(el).color)
    expect(await color()).not.toBe('rgb(250, 251, 252)')
    await set(page, { now: at(1), ends: at(1) })
    await pass(page, 20)
    expect(await color()).toBe('rgb(250, 251, 252)')
  })
})
