// What the tests of cards and messages share.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Frame, type Page } from '@playwright/test'
import { extrasReady, open } from './open.ts'

const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Two real frames, also when the test controls the clock. */
export const settle = (page: Page | Frame) =>
  page.evaluate(() => {
    const real = (window as unknown as { realFrame?: typeof requestAnimationFrame }).realFrame ?? requestAnimationFrame
    return new Promise<void>((done) => real(() => real(() => done())))
  })

/** Everything that the page wrote to the console. */
export const listen = (page: Page) => {
  const said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  return said
}

/** Stops the clock of the page. After this, time passes only with `pass`. Call it before the page opens. */
const stopped = new WeakSet<Page>()
export async function stopClock(page: Page) {
  if (stopped.has(page)) return
  stopped.add(page)
  // On the context, because in Firefox and WebKit the clock of Playwright runs before the scripts of the page.
  await page.context().addInitScript(() => {
    Object.assign(window, { realFrame: requestAnimationFrame.bind(window) })
    // The answer to the request of the page came at this moment, on the clock of the test too.
    let start = 0
    document.addEventListener('readystatechange', () => {
      start ||= performance.now()
    })
    Object.defineProperty(PerformanceNavigationTiming.prototype, 'responseStart', { get: () => start })
  })
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
}

/** Time passes. The browser's own observers need real frames, so there is one on each side. */
export async function pass(page: Page, ms: number) {
  await settle(page)
  await page.clock.runFor(ms)
  await settle(page)
}

export async function visit(page: Page, path: string, width = 1440, height = 900, script = true) {
  await page.setViewportSize({ width, height })
  await open(page, path, { script })
  if (script) await extrasReady(page)
  await settle(page)
}

/** Puts the tab in the background, or brings it back. */
export const background = (page: Page, isHidden: boolean) =>
  page.evaluate((isHidden) => {
    Object.defineProperty(document, 'hidden', { value: isHidden, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, isHidden)

/** Adds a sheet, as an app does. */
export const adjust = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = [sheet]
  }, css)

export const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** What a person presses or types in, and that is less than 44 px high, in the page and inside its elements. */
export const tooSmall = (page: Page) =>
  page
    .locator(
      'button:visible, select:visible, textarea:visible, summary:visible, input:visible:not([type=radio], [type=checkbox])',
    )
    .evaluateAll((all) => all.filter((each) => each.getBoundingClientRect().height < 44).map((each) => each.outerHTML))

export const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations

/** `scrolls`: they are in a table that scrolls in its own box, so they can be outside the window. */
type Words = { text: string; size: number; scrolls: boolean; left: number; right: number; top: number; bottom: number }

/** All the words that a person sees, in the page and inside its elements. */
export const words = (page: Page): Promise<Words[]> =>
  page.evaluate(() => {
    const found: Words[] = []
    const isInBox = (el: Element) => {
      // The cards beside the middle of a strip are only to see, and the row cuts them.
      if (el.closest('ubc-flashcards[data-ubc-layout="strip"] > ol > li[inert]')) return true
      const box = el.closest('.table-scroll')
      if (!box || !/auto|scroll/.test(getComputedStyle(box).overflowX)) return false
      const { left, right } = box.getBoundingClientRect()
      return left >= 8 && right <= innerWidth - 8
    }
    const read = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (node instanceof Element) {
          if (node.shadowRoot) read(node.shadowRoot)
          continue
        }
        const parent = node.parentElement
        if (
          !node.textContent!.trim() ||
          !parent?.checkVisibility({ visibilityProperty: true }) ||
          parent.closest('.voice, .skip')
        )
          continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const { left, right, top, bottom, width } = range.getBoundingClientRect()
        if (width)
          found.push({
            text: node.textContent!.trim(),
            size: parseFloat(getComputedStyle(parent).fontSize),
            scrolls: isInBox(parent),
            left,
            right,
            top,
            bottom,
          })
      }
    }
    read(document.body)
    return found
  })

/** The mark of a test that opens only the page in its title, and adds no element to it.
 * `npm run test:changed` runs such a test for the elements of that page, and not for all that its spec names. */
export const onePage = { tag: '@one-page' }

/** The checks that every example page passes. `ready` brings a page with a story to its end. */
export function checkExamples(paths: string[], ready: (page: Page) => Promise<void> = async () => {}) {
  for (const path of paths)
    test.describe(path, () => {
      for (const colorScheme of ['light', 'dark'] as const)
        test(
          `axe finds nothing, and the console stays empty, ${colorScheme}, wide and at 320 px`,
          onePage,
          async ({ page }) => {
            // axe takes its time. So this test also hears what a page says some time after it opens.
            const said = listen(page)
            await page.emulateMedia({ colorScheme })
            for (const width of [1440, 320]) {
              await visit(page, path, width)
              expect(await axe(page), 'as it opens').toEqual([])
              await ready(page)
              expect(await axe(page)).toEqual([])
            }
            expect(said).toEqual([])
          },
        )

      test('it is a page to copy, with one main landmark and nothing in the console', onePage, async ({ page }) => {
        const said = listen(page)
        await visit(page, path)
        await ready(page)
        const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
        expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
        expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
        expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
        await expect(page.getByRole('main')).toHaveCount(1)
        expect(said).toEqual([])
      })

      test('without the script it is readable, in light and dark, wide and at 320 px', onePage, async ({ page }) => {
        const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
          .split('<body>')[1]!
          .replace(/<!--[\s\S]*?-->/g, '')
          .replace(/<option[\s\S]*?<\/option>/g, '') // a closed list shows only its choice
          .replace(/<\/summary>[\s\S]*?<\/details>/g, '</summary></details>') // closed, until a person opens it
          .replace(/<([\w-]+)[^>]*\shidden>[\s\S]*?<\/\1>/g, '') // a message that shows later
          .replace(/<div data-choices>[\s\S]*?<\/div>/g, '') // nobody hears a choice then, so ubc-flashcards does not show them
        const all = html
          .match(/(?<=>)[^<>]*[^\s<>][^<>]*(?=<)/g)!
          .map((text) => text.trim().replaceAll('&#39;', "'").replaceAll('&quot;', '"'))
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme })
          for (const width of [1440, 320]) {
            await visit(page, path, width, 900, false)
            const seen = await words(page)
            for (const text of all.filter((each) => !html.includes(`>${each}</textarea>`)))
              expect(seen.map((each) => each.text)).toContain(text)
            expect(seen.filter(({ scrolls, left, right }) => !scrolls && (left < 8 || right > width - 8))).toEqual([])
            expect(await sideways(page)).toBe(0)
            expect(await axe(page)).toEqual([])
          }
        }
      })

      test(
        'at 320 px nothing scrolls sideways or is cut, also with the text spacing of WCAG 1.4.12',
        onePage,
        async ({ page }) => {
          await visit(page, path, 320, 640)
          await ready(page)
          for (const spacing of [false, true]) {
            if (spacing) {
              // An element's own styles are out of reach of a sheet on the page, so this goes into each element too.
              await page.evaluate(() => {
                const css = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }`
                const add = (root: Document | ShadowRoot) => {
                  const sheet = new CSSStyleSheet()
                  sheet.replaceSync(css)
                  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
                  for (const el of root.querySelectorAll('*')) if (el.shadowRoot) add(el.shadowRoot)
                }
                add(document)
              })
              await settle(page)
            }
            expect(await sideways(page)).toBe(0)
            expect(
              (await words(page)).filter(({ scrolls, left, right }) => !scrolls && (left < 0 || right > 320)),
            ).toEqual([])
          }
        },
      )
    })
}
