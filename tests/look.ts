// What the tests of more than one element use to open a page and look at it.
import { expect, type Page } from '@playwright/test'
import { open } from './open.ts'

export const windows = [[1024, 768], [1440, 900], [1920, 1080]] as const
export const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
/** The text spacing of WCAG 1.4.12. */
export const spacing = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }
  p { margin-block-end: 2em !important }`

/** Two frames: one for an element to draw, one for what that drawing changes. */
export const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))))

export const visit = async (page: Page, path: string, width = 1440, height = 900, script = true) => {
  await page.setViewportSize({ width, height })
  await open(page, path, { script })
  const defined = await page.evaluate(() => Boolean(document.querySelector('ubc-app, ubc-stage, ubc-chart, ubc-table')!.shadowRoot))
  if (defined !== script) throw new Error(`The script ${script ? 'did not run' : 'ran'}`)
  await settle(page)
}

/** Adds a sheet, as an app does. */
export const adjust = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = [sheet]
  }, css)

/** How far the page itself scrolls. */
export const pageScroll = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement
    return [scrollWidth - clientWidth, scrollHeight - clientHeight]
  })

export type Words = { text: string; size: number; part: string; left: number; right: number; top: number; bottom: number }

/** All the words that a person sees, in the page and inside its elements. */
export const words = (page: Page): Promise<Words[]> =>
  page.evaluate(() => {
    const found: Words[] = []
    const read = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (node instanceof Element) {
          if (node.shadowRoot) read(node.shadowRoot)
          continue
        }
        const parent = node.parentElement
        if (!node.textContent!.trim() || !parent?.checkVisibility()) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const { left, right, top, bottom } = range.getBoundingClientRect()
        const size = parseFloat(getComputedStyle(parent).fontSize)
        found.push({ text: node.textContent!.trim(), size, part: parent.closest('[slot]')?.getAttribute('slot') ?? 'content', left, right, top, bottom })
      }
    }
    read(document.body)
    return found
  })

/** The words are all on the screen, large enough, and the parts are not on top of each other. */
export const expectFitted = async (page: Page, what: string) => {
  expect(await pageScroll(page), `${what}: the page scrolls`).toEqual([0, 0])
  const all = await words(page)
  const { width, height } = page.viewportSize()!
  expect(all.length).toBeGreaterThan(5)
  expect(all.filter(({ size }) => size < 24), `${what}: under 24 px`).toEqual([])
  expect(all.filter((each) => each.left < 0 || each.top < 0 || each.right > width || each.bottom > height), `${what}: off the screen`).toEqual([])
  const over = all.flatMap((a) => all.filter((b) => a.part !== b.part && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map((b) => [a.text, b.text]))
  expect(over, `${what}: one part covers another`).toEqual([])
  await expect(page.locator('ubc-stage .more:visible'), `${what}: it scrolls`).toHaveCount(0)
}

export const contrast = (a: string, b: string) => {
  const bright = (color: string) => {
    const [red, green, blue] = color.match(/[\d.]+/g)!.map((part) => Number(part) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
  }
  return Math.max(bright(a), bright(b)) / Math.min(bright(a), bright(b))
}
