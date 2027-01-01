import { globSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'
import { onePage, visit } from './pages.ts'

// An element that draws because of its own drawing never stops. That empties the battery of a phone, and in a page that
// is hidden, as when a person leaves it, it stops the page for ever. These pages change by themselves.
const alive = ['examples/cards/live.html', 'examples/chart/live.html', 'examples/stage/live.html']
const pages = globSync('examples/*/*.html', { cwd: new URL('..', import.meta.url) })
  .filter((page) => !page.startsWith('examples/look/') && !alive.includes(page))
  .sort()

// With no page, the tests below would be none, and a run would say nothing about it.
test('there are example pages to look at', () => {
  expect(pages.length).toBeGreaterThan(20)
})

/** Waits this long, and for this many frames of the browser too. A busy computer, and a new window, draw fewer frames in
 * the same time. A page that starts up draws in each of them, so it needs the frames and not only the time. */
async function wait(page: Page, ms: number, frames: number) {
  const end = Date.now() + ms
  await page.evaluate((frames) => {
    const { realFrame } = window as unknown as { realFrame: typeof requestAnimationFrame }
    return new Promise<void>((done) => {
      const next = () => (frames-- > 0 ? realFrame(next) : done())
      next()
    })
  }, frames)
  await page.waitForTimeout(Math.max(0, end - Date.now()))
}

// One test for each page: they run side by side, and a change runs only the pages that it can touch.
test.describe('each example page', () => {
  // One window goes from page to page, as a person does. A new window for each page costs more time than the look at the
  // page, most of all in Firefox.
  let page: Page
  test.beforeAll(async ({ browser }, { project }) => {
    const { viewport, userAgent, deviceScaleFactor } = project.use
    page = await browser.newPage({ viewport, userAgent, deviceScaleFactor })
    await page.addInitScript(() => {
      const ask = window.requestAnimationFrame
      Object.assign(window, { realFrame: ask.bind(window) }) // the frames of the test do not count
      window.requestAnimationFrame = (draw) => {
        document.documentElement.dataset.frames = String(Number(document.documentElement.dataset.frames ?? 0) + 1)
        return ask(draw)
      }
    })
  })
  test.afterAll(() => page.close())

  for (const path of pages)
    test(`${path} comes to rest, and a person can leave it`, onePage, async () => {
      await open(page, path)
      await wait(page, 250, 15) // a page has this long to come to rest: at 60 frames in a second, 15 frames are 250 ms
      const frames = () => page.evaluate(() => Number(document.documentElement.dataset.frames ?? 0))
      const before = await frames()
      await wait(page, 150, 9) // the test counts for this long
      expect((await frames()) - before, 'the frames that the page asked for at rest').toBeLessThanOrEqual(1)
      // The next page starts with nothing kept, whichever page was here before.
      await page.evaluate(() => {
        localStorage.clear()
        sessionStorage.clear()
      })
      await page.goto('about:blank') // this leaves the page
      await page.unroute('http://ubc.test/**')
    })
})

// A framework sets every setting again each time it draws.
test('settings that are set again and again to the same value draw nothing, and say nothing', async ({ page }) => {
  await visit(page, 'examples/app/smallest.html')
  await page.evaluate(() => {
    document.querySelector('ubc-app')!.innerHTML = `<h1>Quiz</h1>
      <ubc-message kind="failed">We could not send it.</ubc-message>
      <ubc-chart><table><tr><th scope="row">Ozone</th><td>10</td></tr></table></ubc-chart>
      <ubc-cards><ul><li>Hello</li></ul></ubc-cards>
      <ubc-table><table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table></ubc-table>
      <form><ubc-choice><fieldset><legend>Which?</legend><label><input type="radio" name="gas" value="a"> A</label></fieldset></ubc-choice>
      <ubc-writing><label>Why? <textarea name="why" autocomplete="off"></textarea></label></ubc-writing></form>`
  })
  const set = () =>
    page.evaluate(() => {
      const all = {
        'ubc-app': { name: 'Quiz', person: 'Ada', signIn: null, signOut: '/out', layout: 'top' },
        'ubc-message': { kind: 'failed', hidden: false },
        'ubc-chart': { total: 20, unit: undefined },
        'ubc-cards': { moderate: false, unit: 'questions' },
        'ubc-table': { sortable: true, filter: true, wide: false },
        'ubc-choice': { name: 'gas', kind: 'one', required: true },
        'ubc-writing': { name: 'why', max: 500, keep: 'week-3' },
      }
      for (const [tag, props] of Object.entries(all)) Object.assign(document.querySelector(tag)!, props)
    })
  await set()
  await page.waitForTimeout(300) // the message is said
  await page.evaluate(() => {
    const seen = { frames: 0, changes: 0 }
    Object.assign(window, { seen })
    const ask = window.requestAnimationFrame
    window.requestAnimationFrame = (draw) => {
      seen.frames++
      return ask(draw)
    }
    const changes = new MutationObserver((records) => {
      seen.changes += records.length
    })
    changes.observe(document, { subtree: true, attributes: true, childList: true, characterData: true })
    for (const el of document.querySelectorAll('ubc-app, ubc-app *'))
      if (el.shadowRoot)
        changes.observe(el.shadowRoot, { subtree: true, attributes: true, childList: true, characterData: true })
  })
  for (let i = 0; i < 20; i++) await set()
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => (window as unknown as { seen: object }).seen)).toEqual({ frames: 0, changes: 0 })
})
