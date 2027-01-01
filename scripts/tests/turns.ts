// `node scripts/tests/turns.ts`: turns each card of content/examples/flashcards/deck.html twice, and prints how many frames came late. It
// is no test: on a busy computer frames come late for no reason. So run it alone, on a quiet one. It takes about a minute.
// It hears the frames of the page. The browser can draw a turn on a thread of its own, so a turn is as smooth as this says, or smoother.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit, type BrowserType, type Page } from '@playwright/test'
import { answer } from '../../content/scripts/preview.ts'

/** What one browser did. `usual` is the time of a frame while nothing moves, and `times` are those of the frames of all turns, in ms. */
type Run = { usual: number; times: number[]; turns: number }

/** Turns each card to its answer and back, and then goes to the next one. */
const turnAll = (page: Page): Promise<Run> =>
  page.evaluate(async () => {
    const deck = document.querySelector('ubc-flashcards')!
    const press = (name: string) => deck.shadowRoot.querySelector<HTMLButtonElement>(name)!.click()
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
    /** The time of each frame, from now until `ms` later. */
    async function listen(ms: number): Promise<number[]> {
      const times: number[] = []
      const end = performance.now() + ms
      let last = await new Promise(requestAnimationFrame)
      while (last < end) {
        const now = await new Promise(requestAnimationFrame)
        times.push(now - last)
        last = now
      }
      return times
    }
    const quiet = (await listen(1000)).sort((a, b) => a - b)
    const times: number[] = []
    let turns = 0
    for (const _ of deck.querySelectorAll('[data-card]')) {
      for (let side = 0; side < 2; side++) {
        const heard = listen(450) // the turn takes 420 ms. It begins first, so the frame of the press counts too
        press(side ? '.back' : '.turn')
        if (!document.getAnimations().length) throw new Error('The card did not turn.')
        times.push(...(await heard))
        turns++
        await wait(100)
      }
      press('.next')
      await wait(200)
    }
    return { usual: quiet[Math.floor(quiet.length / 2)]!, times, turns }
  })

async function run(type: BrowserType, slower = 1): Promise<Run> {
  const browser = await type.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' })
    await page.route('**/*', async (route) => route.fulfill(await answer(new URL(route.request().url()).pathname)))
    await page.goto('http://ubc.test/flashcards/deck.html')
    await page.evaluate(() => customElements.whenDefined('ubc-flashcards').then(() => document.fonts.ready))
    await page.waitForTimeout(500)
    if (slower > 1) {
      const client = await page.context().newCDPSession(page)
      await client.send('Emulation.setCPUThrottlingRate', { rate: slower })
    }
    return await turnAll(page)
  } finally {
    await browser.close()
  }
}

for (const folder of ['../build.ts', '../../content/scripts/build.ts'])
  execFileSync('node', [fileURLToPath(new URL(folder, import.meta.url))], { stdio: ['ignore', 'ignore', 'inherit'] })
// One after another, because two at once take the processor from each other.
for (const [name, type, slower] of [
  ['Chromium', chromium, 1],
  ['Chromium, 4 times slower', chromium, 4],
  ['Firefox', firefox, 1],
  ['WebKit', webkit, 1],
] as const) {
  const { usual, times, turns } = await run(type, slower)
  const late = times.filter((time) => time > 1.5 * usual).length
  console.log(
    `${name}: ${turns} turns, ${times.length} frames of ${usual.toFixed(1)} ms. Late: ${late}. The longest: ${Math.max(...times).toFixed(1)} ms.`,
  )
}
