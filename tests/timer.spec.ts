import { expect, test, type Page } from '@playwright/test'
import type { TimerTime, UbcTimer } from '../src/types.ts'
import { background, listen, pass, settle, stopClock, visit } from './pages.ts'

const blank = 'tests/timer/index.html'
const quiz = 'tests/timer/quiz.html'
const second = 1000
const minute = 60 * second
/** A second changes, and then the timer draws in the next frame. */
const aSecond = 1020

const start = Date.parse('2027-01-14T19:00:00Z')
const at = (seconds: number) => new Date(start + seconds * second).toISOString()
/** A time that runs, with this many seconds left. */
const runs = (seconds: number, total?: number, from = 0): TimerTime => ({ now: at(from), ends: at(from + seconds), ...total && { total } })
const paused = (left: number, total?: number): TimerTime => ({ now: at(0), left, ...total && { total } })

const more = '<form method="post" action="/quiz/3/more-time"><button class="quiet" data-ubc-more>Get 10 more minutes</button></form>'

const timer = (page: Page) => page.locator('ubc-timer')
const figures = (page: Page) => timer(page).getByRole('timer')
const shown = (page: Page) => timer(page).locator('.words')
const voice = (page: Page) => timer(page).getByRole('status')
const hide = (page: Page) => timer(page).getByRole('button', { name: /the time$/ })
const has = (page: Page, state: string) => timer(page).evaluate((el: UbcTimer, state) => el.matches(`:state(${state})`), state)
const set = (page: Page, time: unknown) => timer(page).evaluate((el: UbcTimer, time) => { el.time = time as TimerTime }, time)

type Heard = { asked: number; ended: number; said: string[] }
/** What the timer sent and said since the page opened. */
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard)

/** Opens a page with a stopped clock and one timer in it, and draws it once. */
async function put(page: Page, attributes: Record<string, unknown>, inside = more, where = 'main') {
  await stopClock(page)
  await visit(page, blank)
  await page.evaluate(([attributes, inside, where]) => {
    const el = document.createElement('ubc-timer')
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value))
    el.innerHTML = inside
    const heard: Heard = { asked: 0, ended: 0, said: [] }
    Object.assign(window, { heard })
    document.addEventListener('ubc-time-ask', () => heard.asked++)
    document.addEventListener('ubc-time-up', () => heard.ended++)
    document.querySelector(where)!.prepend(el)
    const region = el.shadowRoot.querySelector('[role="status"]')
    if (region) new MutationObserver(() => { if (region.textContent) heard.said.push(region.textContent) }).observe(region, { childList: true })
  }, [attributes, inside, where] as const)
  await pass(page, 20)
}

/** The ordinary clock of the computer goes to another time, and the steady one does not. */
const moveOrdinaryClock = (page: Page, ms: number) => page.evaluate((ms) => {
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
      document.addEventListener('ubc-refit', () => { (window as unknown as { refits: number }).refits++ })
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
      proto.render = function () { draws++; render.call(this) }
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
    expect(await timer(page).evaluate((el: UbcTimer) => el.time)).toEqual(runs(300))
  })

  test('attributes that change later count, and all of them together', async ({ page }) => {
    await put(page, runs(300))
    await pass(page, 10 * second)
    await timer(page).evaluate((el: UbcTimer, time) => { for (const [name, value] of Object.entries(time)) el.setAttribute(name, value as string) }, runs(120, undefined, 50))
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
    await page.evaluate(([old, time]) => {
      const el = document.createElement('ubc-timer')
      for (const [name, value] of Object.entries(old)) el.setAttribute(name, value as string)
      el.setAttribute('exception', 'open')
      el.time = time
      document.querySelector('main')!.prepend(el)
    }, [runs(300), runs(200)] as const)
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
      proto.render = function () { (window as unknown as { draws: number }).draws++; render.call(this) }
    })
    await pass(page, 5 * minute)
    await expect(figures(page)).toHaveText('4:12')
    await expect(shown(page)).toHaveText('Paused')
    expect(await page.evaluate(() => (window as unknown as { draws: number }).draws)).toBe(0)
    await set(page, runs(252))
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

  test('the states say what it is', async ({ page }) => {
    await put(page, { ...runs(300), look: 'sentence' })
    const states = async () => {
      const found = []
      for (const state of ['clock', 'line', 'sentence', 'last', 'paused', 'up', 'hid', 'large']) if (await has(page, state)) found.push(state)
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

  test('the ordinary clock jumps 10 minutes ahead: 10 minutes fewer, and it asks once. Back: nothing changes', async ({ page }) => {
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

  test('the answer can come at once, in the event', async ({ page }) => {
    await put(page, runs(1800))
    await page.evaluate((time) => document.addEventListener('ubc-time-ask', (event) => { (event.target as UbcTimer).time = time }), runs(90))
    await moveOrdinaryClock(page, 10 * minute)
    await pass(page, 1100)
    await expect(figures(page)).toHaveText('1:30')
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
    const forms = () => page.evaluate(() => [...document.forms].map((form) => [form.outerHTML.replace(/ data-ubc-\w+=""/g, ''), [...new FormData(form)].join(), form.checkVisibility()]))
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
    await page.evaluate((time) => document.addEventListener('ubc-time-up', (event) => { (event.target as UbcTimer).time = time }, { once: true }), runs(60, undefined, 2))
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

  for (const [name, gain, said] of [['10 minutes', 600, '10 minutes added'], ['30 seconds', 30, '30 seconds added'], ['a minute and a half', 90, '1 minute 30 seconds added']] as const)
    test(name, async ({ page }) => {
      await put(page, runs(200))
      await set(page, runs(200 + gain))
      await pass(page, 200)
      await expect(shown(page)).toHaveText(said)
    })

  test('after the end, when the server counts from the old end, or from now', async ({ page }) => {
    await put(page, runs(2))
    await pass(page, 27 * second)
    await set(page, { now: at(27), ends: at(602) })
    await pass(page, 200)
    await expect(shown(page)).toHaveText('10 minutes added')
    await expect(figures(page)).toHaveText('9:35')
    await pass(page, 10 * minute)
    await expect(shown(page)).toHaveText('Time is up')
    await set(page, { now: at(700), ends: at(1300) })
    await pass(page, 200)
    await expect(shown(page)).toHaveText('10 minutes added')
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
    await set(page, paused(299))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('Paused')
    await pass(page, minute)
    await set(page, runs(299, undefined, 100))
    await pass(page, 200)
    await expect(shown(page)).toHaveText('left')
    expect((await heard(page)).said).toEqual(['Paused.'])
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
    expect((await heard(page)).said).toEqual(['1 minute left.', '10 minutes added.', '5 minutes left.', '1 minute left.', 'Time is up.'])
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
    await set(page, runs(100))
    await pass(page, 5 * second)
    expect((await heard(page)).said).toEqual([])
    for (let i = 0; i < 3; i++) {
      await set(page, paused(95))
      await pass(page, second)
    }
    expect((await heard(page)).said).toEqual(['Paused.'])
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
    await page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('no', 'SecurityError') } }))
    const said = listen(page)
    await put(page, runs(300))
    await hide(page).click()
    await pass(page, 20)
    await expect(shown(page)).toHaveText('Time hidden')
    expect(said).toEqual([])
  })
})

test.describe('the parts of the app', () => {
  const inside = `<p id="ends">Your time ends at 11:05 am.</p><p id="link">Read <a href="#rules">the rules</a>.</p>${more}<p slot="up" hidden>Send your answers now.</p>`
  const seen = async (page: Page) => {
    const found = []
    for (const [name, text] of [['ends', 'Your time ends'], ['link', 'Read the rules'], ['form', 'Get 10'], ['up', 'Send your answers']] as const)
      if (await page.locator('ubc-timer > :is(p, form)', { hasText: text }).isVisible()) found.push(name)
    return found
  }

  test('each shows at its own time', async ({ page }) => {
    await put(page, runs(90), inside)
    expect(await seen(page)).toEqual(['ends', 'link', 'form'])
    await pass(page, 31 * second)
    expect(await seen(page)).toEqual(['link', 'form'])
    await set(page, paused(80))
    await pass(page, 20)
    expect(await seen(page)).toEqual(['link', 'form'])
    await set(page, runs(1))
    await pass(page, 1100)
    expect(await seen(page)).toEqual(['link', 'form', 'up'])
    await set(page, runs(600, undefined, 30))
    await pass(page, 20)
    expect(await seen(page)).toEqual(['ends', 'link', 'form'])
  })

  test('the focus stays on a button when its part goes to another place', async ({ page }) => {
    await put(page, runs(62), inside)
    const button = page.getByRole('button', { name: 'Get 10' })
    await button.focus()
    for (const [ms, words] of [[3 * second, 'Last minute'], [minute, 'Time is up']] as const) {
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
    for (const part of ['<ubc-timer>', '2.2.1', 'form', 'exception="open"', '"live"', '"essential"']) expect(said[0]).toContain(part)
  })
  test('not with a form, with an exception, with 21 hours, or on a stage', async ({ page }) => {
    expect(await warnings(page, runs(1800), more)).toEqual([])
    for (const exception of ['live', 'essential', 'open']) expect(await warnings(page, { ...runs(1800), exception })).toEqual([])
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
  for (const [name, right] of [['look', 'clock'], ['finish', 'quiet'], ['exception', 'essential']] as const)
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
