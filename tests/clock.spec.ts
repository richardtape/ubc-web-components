// The sums of ubc-timer: the time that is left, the settings and the warnings. The two clocks of the computer are ones that the test sets.
import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'

type Sums = typeof import('../src/clock.ts')
declare global {
  interface Window {
    sums: Sums
    /** `steady` is performance.now() and `wall` is Date.now(). */
    at: { steady: number; wall: number }
    /** Both clocks go on by `ms`. The ordinary one can go another way. */
    pass: (ms: number, wall?: number) => void
  }
}

test.beforeEach(async ({ page }) => {
  await open(page, 'tests/base/index.html')
  await page.evaluate(async () => {
    const path = '/src/clock.ts'
    window.sums = await import(path)
    window.at = { steady: 1000, wall: Date.parse('2026-03-02T18:55:00Z') }
    window.pass = (ms, wall = ms) => {
      window.at.steady += ms
      window.at.wall += wall
    }
    performance.now = () => window.at.steady
    Date.now = () => window.at.wall
  })
})

const minute = 60_000

test.describe('the clock', () => {
  /** A clock with 30 minutes, then one minute in the way that `run` says. */
  const clocked = (page: Page, run: string, isRunning = true) =>
    page.evaluate(
      ([run, isRunning]) => {
        let woken = 0
        const clock = window.sums.makeClock(() => woken++)
        clock.set(1_800_000, isRunning)
        new Function('clock', 'pass', run)(clock, window.pass)
        return { left: clock.left(), woken, isRunning: clock.isRunning }
      },
      [run, isRunning] as const,
    )

  test('counts the time that passes', async ({ page }) => {
    expect(await clocked(page, 'pass(60000)')).toEqual({ left: 29 * minute, woken: 0, isRunning: true })
  })

  test('many small looks add up to the same as one long look', async ({ page }) => {
    expect(await clocked(page, 'for (let i = 0; i < 600; i++) { pass(100); clock.left() }')).toMatchObject({
      left: 29 * minute,
      woken: 0,
    })
  })

  test('is never under 0', async ({ page }) => {
    expect(await clocked(page, 'pass(3600000)')).toMatchObject({ left: 0, woken: 0 })
  })

  test('takes the ordinary clock after a sleep, and says so once', async ({ page }) => {
    expect(await clocked(page, 'pass(1000, 601000); clock.left(); pass(1000)')).toEqual({
      left: 30 * minute - 602_000,
      woken: 1,
      isRunning: true,
    })
  })

  test('takes a drift of 1.9 s in one look for no sleep', async ({ page }) => {
    expect(await clocked(page, 'pass(1000, 2900)')).toMatchObject({ left: 30 * minute - 1000, woken: 0 })
    expect(await clocked(page, 'pass(1000, 3100)')).toMatchObject({ left: 30 * minute - 3100, woken: 1 })
  })

  test('takes exactly 2 s ahead for no sleep', async ({ page }) => {
    expect(await clocked(page, 'pass(1000, 3000)')).toMatchObject({ left: 30 * minute - 1000, woken: 0 })
  })

  test('does not add up small drifts to a sleep', async ({ page }) => {
    expect(await clocked(page, 'for (let i = 0; i < 10; i++) { pass(1000, 2900); clock.left() }')).toMatchObject({
      left: 30 * minute - 10_000,
      woken: 0,
    })
  })

  test('changes nothing when the ordinary clock goes back', async ({ page }) => {
    expect(await clocked(page, 'pass(60000, -3600000)')).toMatchObject({ left: 29 * minute, woken: 0 })
    expect(await clocked(page, 'pass(1000, -3600000); clock.left(); pass(59000)')).toMatchObject({
      left: 29 * minute,
      woken: 0,
    })
  })

  test('counts nothing while it is paused, also after a sleep', async ({ page }) => {
    expect(await clocked(page, 'pass(60000); clock.left(); pass(1000, 600000)', false)).toEqual({
      left: 30 * minute,
      woken: 0,
      isRunning: false,
    })
  })

  test('starts both clocks from the moment of set', async ({ page }) => {
    expect(await clocked(page, 'pass(1000, 601000); clock.set(120000, true); pass(1000)')).toMatchObject({
      left: 119_000,
      woken: 0,
    })
    expect(
      await clocked(
        page,
        'clock.set(120000, false); pass(60000); clock.left(); clock.set(clock.left(), true); pass(1000)',
      ),
    ).toMatchObject({ left: 119_000, woken: 0, isRunning: true })
  })

  test('has the new time when it says that the computer woke', async ({ page }) => {
    expect(
      await page.evaluate(() => {
        const seen: number[] = []
        const clock = window.sums.makeClock(() => seen.push(clock.left()))
        clock.set(1_800_000, true)
        window.pass(1000, 601_000)
        clock.left()
        return seen
      }),
    ).toEqual([1_199_000])
  })
})

test.describe('the settings', () => {
  const read = (page: Page, time: Record<string, unknown>) => page.evaluate((time) => window.sums.readTime(time), time)
  const thirty = { now: '2026-03-02T18:55:00Z', ends: '2026-03-02T19:25:00Z' }

  for (const [name, hours] of [
    ['an hour fast', 1],
    ['an hour slow', -1],
  ] as const) {
    test(`a computer ${name} gets the same 30 minutes`, async ({ page }) => {
      expect(
        await page.evaluate(
          ([time, hours]) => {
            window.at.wall += hours * 3_600_000
            const { left, isRunning } = window.sums.readTime(time) as { left: number; isRunning: boolean }
            const clock = window.sums.makeClock(() => {})
            clock.set(left, isRunning)
            window.pass(60_000)
            return [left, clock.left()]
          },
          [thirty, hours] as const,
        ),
      ).toEqual([30 * minute, 29 * minute])
    })
  }

  test.describe('in Tokyo', () => {
    test.use({ timezoneId: 'Asia/Tokyo' })
    test('gets the same 30 minutes', async ({ page }) => {
      expect(await read(page, thirty)).toEqual({ left: 30 * minute, isRunning: true, total: undefined })
    })
  })

  test('takes a time with any zone', async ({ page }) => {
    for (const [now, ends] of [
      ['2026-03-02T10:55:00-08:00', '2026-03-03T04:25:00+09:00'],
      ['2026-03-02T10:55-0800', '2026-03-02T19:25Z'],
      ['2026-03-02T18:55:00.123456+00:00', '2026-03-02T19:25:00.123456+00:00'],
    ])
      expect(await read(page, { now, ends }), now).toMatchObject({ left: 30 * minute })
  })

  test('takes seconds as a number or as text, and gives ms', async ({ page }) => {
    expect(await read(page, { left: '252', total: 300 })).toEqual({ left: 252_000, isRunning: false, total: 300_000 })
    expect(await read(page, { now: thirty.now, left: 252 })).toEqual({
      left: 252_000,
      isRunning: false,
      total: undefined,
    })
    expect(await read(page, { left: 0, total: '90.5' })).toEqual({ left: 0, isRunning: false, total: 90_500 })
    expect(await read(page, { ...thirty, total: '1800' })).toEqual({
      left: 30 * minute,
      isRunning: true,
      total: 30 * minute,
    })
  })

  test('an end before now is 0 left', async ({ page }) => {
    expect(await read(page, { now: thirty.ends, ends: thirty.now })).toEqual({
      left: 0,
      isRunning: true,
      total: undefined,
    })
  })

  test('no end and no time left is no time at all', async ({ page }) => {
    for (const time of [{}, { now: thirty.now }, { total: 300 }, { now: null, ends: null, left: null, total: null }])
      expect(await read(page, time), JSON.stringify(time)).toBeUndefined()
  })

  const wrong: [name: string, time: Record<string, unknown>, message: RegExp][] = [
    [
      'both ends and left',
      { ...thirty, left: 60 },
      /^has both ends and left: .*ends is for a time that runs.*left for a pause/,
    ],
    ['ends without now', { ends: thirty.ends }, /^has ends and no now: .*now="/],
    ['an end with no zone', { now: thirty.now, ends: '2026-03-02T19:25:00' }, /^has a wrong ends: .*ends="2026/],
    ['a now with no zone', { now: '2026-03-02T18:55:00', ends: thirty.ends }, /^has a wrong now: .*now="2026/],
    ['an end that is only a date', { now: thirty.now, ends: '2026-03-02' }, /^has a wrong ends: /],
    ['an end that is no date', { now: thirty.now, ends: '2026-13-02T19:25:00Z' }, /^has a wrong ends: /],
    ['an end that is a number', { now: thirty.now, ends: 1_800_000_000 }, /^has a wrong ends: /],
    [
      'a pause with a now that has no zone',
      { now: '2026-03-02T19:05:00', left: 1000 },
      /^has a wrong now: .*now="2026/,
    ],
    ['a negative left', { left: -1 }, /^has a wrong left: .*left="252"/],
    ['a left of words', { left: '4:12' }, /^has a wrong left: /],
    ['an empty left', { left: '' }, /^has a wrong left: /],
    ['an endless left', { left: 'Infinity' }, /^has a wrong left: /],
    ['a negative total', { left: 60, total: '-300' }, /^has a wrong total: .*total="300"/],
    ['a total of words', { ...thirty, total: 'five' }, /^has a wrong total: /],
    ['a wrong total and nothing else', { total: -1 }, /^has a wrong total: /],
  ]
  for (const [name, time, message] of wrong) {
    test(`says what is wrong with ${name}`, async ({ page }) => {
      expect(await read(page, time)).toMatch(message)
    })
  }
})

test.describe('the figures and the words', () => {
  const both = (page: Page, ms: number) => page.evaluate((ms) => [window.sums.figures(ms), window.sums.inWords(ms)], ms)

  for (const [ms, figures, words] of [
    [299_000, '4:59', '4 minutes 59 seconds'],
    [298_001, '4:59', '4 minutes 59 seconds'],
    [1_458_000, '24:18', '24 minutes 18 seconds'],
    [3_849_000, '1:04:09', '1 hour 4 minutes 9 seconds'],
    [3_600_000, '1:00:00', '1 hour'],
    [3_599_001, '1:00:00', '1 hour'],
    [7_201_000, '2:00:01', '2 hours 1 second'],
    [300_000, '5:00', '5 minutes'],
    [60_000, '1:00', '1 minute'],
    [1000, '0:01', '1 second'],
    [1, '0:01', '1 second'],
    [0, '0:00', '0 seconds'],
  ] as const) {
    test(`${ms} ms is ${figures}`, async ({ page }) => {
      expect(await both(page, ms)).toEqual([figures, words])
    })
  }
})

test.describe('the warnings', () => {
  for (const [name, whole, warnings] of [
    ['30 minutes', 1800, [300, 60]],
    ['5 minutes', 300, [60]],
    ['2 minutes', 120, [60]],
    ['90 seconds', 90, [60]],
    ['60 seconds', 60, [30]],
    ['30 seconds', 30, [20]],
    ['20 seconds', 20, []],
    ['10 seconds', 10, []],
  ] as const) {
    test(`for ${name}`, async ({ page }) => {
      expect(await page.evaluate((ms) => window.sums.warningsFor(ms), whole * 1000)).toEqual(
        warnings.map((s) => s * 1000),
      )
    })
  }
})
