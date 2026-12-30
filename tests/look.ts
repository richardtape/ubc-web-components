// What the tests of more than one element use to open a page and look at it.
import { expect, type Page } from '@playwright/test'
import { extrasReady, open } from './open.ts'

export const windows = [
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const
export const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
/** The text spacing of WCAG 1.4.12. */
export const spacing = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }
  p { margin-block-end: 2em !important }`

/** Two frames: one for an element to draw, one for what that drawing changes. */
export const settle = (page: Page) =>
  page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))),
  )

export const visit = async (page: Page, path: string, width = 1440, height = 900, script = true) => {
  await page.setViewportSize({ width, height })
  await open(page, path, { script })
  const defined = await page.evaluate(() =>
    Boolean(document.querySelector('ubc-app, ubc-stage, ubc-chart, ubc-table')!.shadowRoot),
  )
  if (defined !== script) throw new Error(`The script ${script ? 'did not run' : 'ran'}`)
  if (script) await extrasReady(page)
  await settle(page)
}

/** Adds a sheet, as an app does. */
export const adjust = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = [sheet]
  }, css)

/** Gives the page a font of ours, so its words are as wide on each computer. */
export const useOneFont = async (page: Page) => {
  const faces = await page.evaluate(async () => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`@font-face { font-family: "One font"; font-weight: 100 900; src: url("/node_modules/@fontsource/stix-two-math/files/stix-two-math-latin-400-normal.woff2") }
      :root { --ubc-font: "One font" }`)
    document.adoptedStyleSheets.push(sheet) // it does not take the place of a sheet of an element
    return (await document.fonts.load('1em "One font"')).length
  })
  expect(faces).toBe(1)
  await settle(page)
  await settle(page)
}

/** Takes the focus away from a field with an error. On Linux, Firefox shows a message of its own below that field while it has the
 * focus, also in a page with no element of ours. The message covers what is there, and takes the press. */
export const hideMessage = (page: Page) =>
  page.evaluate(() => {
    const field = document.activeElement
    if (field instanceof HTMLElement) field.blur()
  })

/** How far the page itself scrolls. */
export const pageScroll = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement
    return [scrollWidth - clientWidth, scrollHeight - clientHeight]
  })

export type Words = {
  text: string
  size: number
  part: string
  left: number
  right: number
  top: number
  bottom: number
}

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
        if (!node.textContent!.trim() || !parent?.checkVisibility({ visibilityProperty: true })) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const { left, right, top, bottom } = range.getBoundingClientRect()
        const size = parseFloat(getComputedStyle(parent).fontSize)
        found.push({
          text: node.textContent!.trim(),
          size,
          part: parent.closest('[slot]')?.getAttribute('slot') ?? 'content',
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

/** The words are all on the screen, large enough, and the parts are not on top of each other. */
export const expectFitted = async (page: Page, what: string) => {
  expect(await pageScroll(page), `${what}: the page scrolls`).toEqual([0, 0])
  const all = await words(page)
  const { width, height } = page.viewportSize()!
  expect(all.length).toBeGreaterThan(5)
  expect(
    all.filter(({ size }) => size < 24),
    `${what}: under 24 px`,
  ).toEqual([])
  expect(
    all.filter((each) => each.left < 0 || each.top < 0 || each.right > width || each.bottom > height),
    `${what}: off the screen`,
  ).toEqual([])
  const over = all.flatMap((a) =>
    all
      .filter(
        (b) =>
          a.part !== b.part &&
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1,
      )
      .map((b) => [a.text, b.text]),
  )
  expect(over, `${what}: one part covers another`).toEqual([])
  await expect(page.locator('ubc-stage .more:visible'), `${what}: it scrolls`).toHaveCount(0)
}

/** A computed colour as red, green and blue, each from 0 to 255. The browser gives a colour that we make from the brand colour
 * as oklch(), or as color(xyz-d65). */
export const shown = (color: string) => {
  const parts = color
    .replace('xyz-d65', '')
    .match(/-?[\d.]+(e-?\d+)?/g)!
    .map(Number) as [number, number, number]
  if (color.startsWith('rgb')) return parts.slice(0, 3)
  const mix = ([x, y, z]: [number, number, number], rows: [number, number, number][]) =>
    rows.map(([a, b, c]) => a * x + b * y + c * z)
  let light: number[]
  if (color.startsWith('oklch')) {
    const [l, c, h] = parts
    const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
    const lms = [
      l + 0.3963377774 * a + 0.2158037573 * b,
      l - 0.1055613458 * a - 0.0638541728 * b,
      l - 0.0894841775 * a - 1.291485548 * b,
    ].map((part) => part ** 3) as [number, number, number]
    light = mix(lms, [
      [4.0767416621, -3.3077115913, 0.2309699292],
      [-1.2684380046, 2.6097574011, -0.3413193965],
      [-0.0041960863, -0.7034186147, 1.707614701],
    ])
  } else if (color.startsWith('color(xyz'))
    light = mix(parts, [
      [3.2409699419, -1.5373831776, -0.4986107603],
      [-0.9692436363, 1.8759675015, 0.0415550574],
      [0.0556300797, -0.2039769589, 1.0569715142],
    ])
  else throw new Error(`shown() cannot read ${color}`)
  return light
    .map((part) => Math.min(1, Math.max(0, part)))
    .map((part) => Math.round(255 * (part <= 0.0031308 ? 12.92 * part : 1.055 * part ** (1 / 2.4) - 0.055)))
}

export const contrast = (a: string, b: string) => {
  const bright = (color: string) => {
    const [red, green, blue] = shown(color)
      .map((part) => part / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
  }
  return Math.max(bright(a), bright(b)) / Math.min(bright(a), bright(b))
}
