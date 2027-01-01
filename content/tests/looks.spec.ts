import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { buildSync } from 'esbuild'
import { adjust, pageScroll, settle, spacing, wcag } from '../../tests/look.ts'
import { formulaBlock } from '../../src/content/formula-styles.ts'
import { lookStyles } from '../../src/content/look-styles.ts'
import { moreOf } from '../../src/content/more.ts'
import { pageStyles } from '../../src/content/page-styles.ts'
import { firstStyles, shared } from '../../src/content/styles.ts'
import { open } from './open.ts'

// The real element is not here: these tests are about the styles. Each runs on the same HTML in two places, as in an app: in the
// page, as the server writes it, and in a shadow root.
const places = ['page', 'shadow'] as const
type Place = (typeof places)[number]
const looks = ['lines', 'textbook', 'board'] as const

const inPage = pageStyles('/no-font.woff2')
const inShadow = firstStyles(formulaBlock) + shared.parts + formulaBlock.parts
/** fit.ts as one script for the page. */
const more = buildSync({
  entryPoints: [new URL('../../src/content/fit.ts', import.meta.url).pathname],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'more',
}).outputFiles[0]!.text

const sub = (base: string, under: string, over = '<mn>2</mn>') => `<msubsup><mi>${base}</mi>${under}${over}</msubsup>`
const over = (top: string, bottom: string) => `<mfrac><mrow>${top}</mrow><mrow>${bottom}</mrow></mfrac>`
const cell = (html: string) => `<mtd><mrow>${html}</mrow></mtd>`
const square = (html: string) => `<msup><mrow><mo>(</mo>${html}<mo>)</mo></mrow><mn>2</mn></msup>`
const half = (a: string, b: string, c: string, d: string) =>
  over(
    square(`${over(a, b)}<mo>+</mo>${over(c, d)}`),
    `${over(square(`${a}<mo>/</mo>${b}`), `${b}<mo>−</mo><mn>1</mn>`)}<mo>+</mo>${over(square(`${c}<mo>/</mo>${d}`), `${d}<mo>−</mo><mn>1</mn>`)}`,
  )
const maths = {
  short: `<mover><mi>x</mi><mo stretchy="false">‾</mo></mover><mo>±</mo><msup><mi>t</mi><mo>∗</mo></msup>${over('<mi>s</mi>', '<msqrt><mi>n</mi></msqrt>')}`,
  tiny: '<mi>x</mi>',
  matrix: `<mi mathvariant="normal">Σ</mi><mo>=</mo><mrow><mo>[</mo><mtable><mtr>${cell(sub('σ', '<mi>x</mi>'))}${cell('<mi>ρ</mi><msub><mi>σ</mi><mi>x</mi></msub>')}</mtr><mtr>${cell('<mi>ρ</mi><msub><mi>σ</mi><mi>y</mi></msub>')}${cell(sub('σ', '<mi>y</mi>'))}</mtr></mtable><mo>]</mo></mrow>`,
  cases: `<mi>f</mi><mrow><mo>(</mo><mi>x</mi><mo>)</mo></mrow><mo>=</mo><mrow><mo>{</mo><mtable><mtr>${cell(over('<mn>1</mn>', '<mn>10</mn>'))}${cell('<mtext>if </mtext><mn>0</mn><mo>≤</mo><mi>x</mi><mo>≤</mo><mn>10</mn>')}</mtr><mtr>${cell('<mn>0</mn>')}${cell('<mtext>otherwise</mtext>')}</mtr></mtable></mrow>`,
  /** Equation 2.3 of the design page. It is wider than a phone. */
  wide: `<mi>ν</mi><mo>≈</mo>${half(sub('s', '<mn>1</mn>'), '<msub><mi>n</mi><mn>1</mn></msub>', sub('s', '<mn>2</mn>'), '<msub><mi>n</mi><mn>2</mn></msub>')}<mo>=</mo>${half('<msup><mn>1.2</mn><mn>2</mn></msup>', '<mn>25</mn>', '<msup><mn>0.9</mn><mn>2</mn></msup>', '<mn>30</mn>')}<mo>≈</mo><mn>43.8</mn>`,
}
/** It is too wide for every projector. */
const endless = Array(4).fill(maths.wide).join('<mo>=</mo>')
/** One long line of a fraction, so there is ink at each edge of the box. */
const fraction = over(endless, endless)
type Settings = {
  id?: string
  number?: string
  look?: string
  is?: keyof typeof maths | 'endless' | 'fraction'
  wrong?: boolean
}

/** The exact HTML of an equation. */
function equation({ id = 'a', number = '', look, is = 'short', wrong = false }: Settings = {}): string {
  const count = number && `<span class="ubc-number"><span class="ubc-word" lang="en">Equation </span>${number}</span>`
  const inside = wrong
    ? '<span class="ubc-problem"><span lang="en"><strong>We could not read this maths.</strong> A bracket is not closed. Here is what was written:</span> <code class="ubc-source ubc-alone" dir="ltr">\\frac{1}{2</code></span>'
    : `<span class="ubc-scroll"><span class="ubc-line"><math display="block"><mrow>${is === 'endless' ? endless : is === 'fraction' ? fraction : maths[is]}</mrow></math></span></span>`
  return `<ubc-formula block id="${id}"${look === undefined ? '' : ` look="${look}"`}><span class="ubc-equation">${count}${inside}</span></ubc-formula>`
}

/** Opens a page with this body, and puts the styles where the place has them. */
async function show(page: Page, place: Place, body: string, { css = '' } = {}) {
  await open(page, body, { block: /\/content\/content\./ })
  await page.evaluate(
    ([place, inPage, inShadow, css]) => {
      customElements.define('ubc-formula', class extends HTMLElement {})
      const sheet = (text: string) => {
        const made = new CSSStyleSheet()
        made.replaceSync(text)
        return made
      }
      document.adoptedStyleSheets = [sheet(inPage!), sheet(css!)]
      if (place === 'page') return
      const styles = sheet(inShadow!)
      for (const each of document.querySelectorAll('ubc-formula')) {
        const root = each.attachShadow({ mode: 'open' })
        const drawn = document.createElement('span')
        drawn.append(...each.childNodes)
        root.append(drawn)
        root.adoptedStyleSheets = [styles]
      }
    },
    [place, inPage, inShadow, css],
  )
  await settle(page)
}

type Box = { left: number; right: number; top: number; bottom: number; width: number; middle: number }
/** Where a part of an equation is. A locator looks through shadow roots. */
const at = (page: Page, id: string, part = ''): Promise<Box> =>
  page.locator(`#${id} ${part}`.trim()).evaluate((element) => {
    const { left, right, top, bottom, width } = element.getBoundingClientRect()
    return { left, right, top, bottom, width, middle: (left + right) / 2 }
  })
const styleOf = (page: Page, id: string, part: string, name: string, pseudo?: string): Promise<string> =>
  page
    .locator(`#${id} ${part}`.trim())
    .evaluate((element, [name, pseudo]) => getComputedStyle(element, pseudo).getPropertyValue(name!), [name, pseudo])
const sizeOf = async (page: Page, id: string, part = 'math') => parseFloat(await styleOf(page, id, part, 'font-size'))
/** Which look an equation has, by what a person sees. */
async function lookOf(page: Page, id: string): Promise<string> {
  const [number, line] = [await at(page, id, '.ubc-number'), await at(page, id, 'math')]
  return number.bottom <= line.top
    ? 'board'
    : number.right <= line.left
      ? 'lines'
      : number.left >= line.right
        ? 'textbook'
        : 'one over the other'
}
const adjustSize = async (page: Page, size: string) => {
  await page.evaluate(
    (size) => document.adoptedStyleSheets[1]!.replaceSync(`:root { --ubc-formula-size: ${size} }`),
    size,
  )
  await settle(page)
}
/** A colour as the browser paints it, on the colour behind it. */
const painted = (page: Page, ...colors: string[]): Promise<number[][]> =>
  page.evaluate(
    (colors) =>
      colors.map((color) => {
        const canvas = document.createElement('canvas').getContext('2d')!
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
        return [...canvas.getImageData(0, 0, 1, 1).data]
      }),
    colors,
  )
async function contrastOf(page: Page, a: string, b: string): Promise<number> {
  const [front, back] = await painted(page, a, b)
  const over = front!.map((part, i) => (part * front![3]! + back![i]! * (255 - front![3]!)) / 255) // some words let the ground through
  const light = [over, back!].map((all) => {
    const [red, green, blue] = all
      .map((part) => part / 255)
      .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
  })
  return Math.max(...light) / Math.min(...light)
}
/** The pixels of a part of the window, each as red, green and blue. */
async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<number[][]> {
  const picture = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async (picture) => {
    const bitmap = await createImageBitmap(
      new Blob([Uint8Array.from(atob(picture), (each) => each.charCodeAt(0))], { type: 'image/png' }),
    )
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!
    canvas.drawImage(bitmap, 0, 0)
    const { data } = canvas.getImageData(0, 0, bitmap.width, bitmap.height)
    return Array.from({ length: data.length / 4 }, (_, i) => [...data.slice(i * 4, i * 4 + 3)])
  }, picture)
}
const valueOf = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = `var(${name})`
    const { color } = getComputedStyle(probe)
    probe.remove()
    return color
  }, name)
/** What the element does while a box scrolls. */
async function markMore(page: Page, id: string): Promise<string> {
  const box = page.locator(`#${id} .ubc-scroll`)
  const more = await box.evaluate(moreOf)
  await box.evaluate((each, more) => {
    if (more) each.dataset.more = more
    else delete each.dataset.more
  }, more)
  return more
}

test('the rules can be turned into rules for the page, name no fixed colour, and set no look on an element without one', () => {
  expect(inPage).not.toContain(':host')
  expect(inPage).toMatch(/ubc-formula\[look~?="board"/)
  const all = lookStyles.host + lookStyles.parts + lookStyles.page
  expect(all).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch|lab|black|white(?!-)|gr[ae]y)\b/i)
  for (const [, selector, rules] of lookStyles.host.matchAll(/(:host[^{]*)\{([^}]*)\}/g))
    if (!selector!.includes('look')) expect(rules).not.toMatch(/--_[\w-]+:/)
})

for (const place of places) {
  test.describe(`in the ${place}`, () => {
    test('no look is lines: the number is before the maths, and 2.1, 2.2 and one with no number start at one edge', async ({
      page,
    }) => {
      await show(
        page,
        place,
        equation({ id: 'a', number: '2.1' }) +
          equation({ id: 'b', number: '2.2', is: 'matrix' }) +
          equation({ id: 'c', is: 'cases' }) +
          equation({ id: 'd', number: '2.4', look: 'lines' }),
      )
      expect(await lookOf(page, 'a')).toBe('lines')
      const [a, b, c, d] = [
        await at(page, 'a', '.ubc-line'),
        await at(page, 'b', '.ubc-line'),
        await at(page, 'c', '.ubc-line'),
        await at(page, 'd', '.ubc-line'),
      ]
      const { left } = await at(page, 'a')
      for (const each of [a, b, c, d]) expect(each.left).toBeCloseTo(left + 52, 0)
      expect((await at(page, 'a', '.ubc-number')).left).toBeCloseTo(left, 0)
      expect(await sizeOf(page, 'a')).toBeCloseTo(17.28, 1)
      expect(await sizeOf(page, 'a', '.ubc-number')).toBe(16)
      expect(parseFloat(await styleOf(page, 'a', '', 'margin-top'))).toBeCloseTo(13.6, 1)
    })

    test('textbook: the middle of the maths is the middle of the column, within 1 px, with and without a number', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 600 + 40 + 400, height: 800 })
      await show(
        page,
        place,
        (['short', 'matrix', 'cases'] as const)
          .map(
            (is) =>
              equation({ id: `${is}1`, number: '2.2', look: 'textbook', is }) +
              equation({ id: `${is}0`, look: 'textbook', is }),
          )
          .join(''),
      )
      for (const id of ['short1', 'short0', 'matrix1', 'matrix0', 'cases1', 'cases0']) {
        const column = await at(page, id, '.ubc-equation')
        expect(column.width).toBe(680)
        expect(Math.abs((await at(page, id, 'math')).middle - column.middle), id).toBeLessThan(1)
      }
      expect((await at(page, 'short1', '.ubc-number')).right).toBeCloseTo(
        (await at(page, 'short1', '.ubc-equation')).right,
        0,
      )
      expect(await styleOf(page, 'short1', '.ubc-number', 'content', '::before')).toContain('"("')
      expect(await styleOf(page, 'short1', '.ubc-number', 'content', '::after')).toContain('")"')
      expect(await sizeOf(page, 'short1')).toBeCloseTo(19.2, 1)
      expect(await styleOf(page, 'short1', '', 'margin-top')).toBe('28px')
    })

    test('board: "Equation 2.2" is above the maths, on --ubc-color-surface', async ({ page }) => {
      await show(page, place, equation({ number: '2.2', look: 'board' }) + equation({ id: 'b', look: 'board' }))
      expect(await lookOf(page, 'a')).toBe('board')
      const [word, number, line] = [
        await at(page, 'a', '.ubc-word'),
        await at(page, 'a', '.ubc-number'),
        await at(page, 'a', '.ubc-line'),
      ]
      expect(word.width).toBeGreaterThan(50)
      expect(number.left).toBeCloseTo(line.left, 0)
      expect(await styleOf(page, 'a', '.ubc-word', 'clip-path')).toBe('none')
      const [ground, surface] = await painted(
        page,
        await styleOf(page, 'a', '.ubc-equation', 'background-color'),
        await valueOf(page, '--ubc-color-surface'),
      )
      expect(ground).toEqual(surface)
      expect((await at(page, 'a', '.ubc-equation')).width).toBe(768)
      expect(await sizeOf(page, 'a')).toBe(24)
      // With no number there is no empty line above.
      const [box, scroll] = [await at(page, 'b', '.ubc-equation'), await at(page, 'b', '.ubc-scroll')]
      expect(scroll.top - box.top).toBeCloseTo(17.6, 0)
    })

    test('the nearest wins: look in data-formulas, and data-formulas in data-formulas', async ({ page }) => {
      const of = (id: string, look?: string) => equation({ id, number: '1', ...(look === undefined ? {} : { look }) })
      await show(
        page,
        place,
        `${of('a')}<div data-formulas="board">${of('b')}${of('c', 'textbook')}${of('d', 'lines')}<section data-formulas="lines">${of('e')}${of('f', 'board')}</section>
        <section data-formulas="textbook">${of('g')}</section>${of('h', 'center')}${of('i', '')}</div><div data-formulas="nothing">${of('j')}</div>${of('k', 'Board ')}`,
      )
      const found: Record<string, string> = {}
      for (const id of 'abcdefghijk') found[id] = await lookOf(page, id)
      expect(found).toEqual({
        a: 'lines',
        b: 'board',
        c: 'textbook',
        d: 'lines',
        e: 'lines',
        f: 'board',
        g: 'textbook',
        h: 'board',
        i: 'board',
        j: 'lines',
        k: 'board',
      })
      // Each look sets every value, so nothing of the one around it stays.
      for (const id of 'ade')
        expect(
          [
            await sizeOf(page, id),
            await styleOf(page, id, '.ubc-equation', 'padding-top'),
            await styleOf(page, id, '.ubc-equation', 'max-width'),
            parseFloat(await styleOf(page, id, '', 'margin-top')),
          ],
          id,
        ).toEqual([expect.closeTo(17.28, 1), '0px', 'none', expect.closeTo(13.6, 1)])
    })

    test('a part with its own brand colour gives it to a board, also when data-formulas is outside it', async ({
      page,
    }) => {
      await show(
        page,
        place,
        `<div data-formulas="board"><div data-ubc-brand class="biology">${equation({ number: '1' })}</div>${equation({ id: 'b', number: '2' })}</div>`,
        { css: '.biology { --ubc-color-brand: #00703c }' },
      )
      const [mine, other] = [
        await styleOf(page, 'a', '.ubc-equation', 'background-color'),
        await styleOf(page, 'b', '.ubc-equation', 'background-color'),
      ]
      expect(mine).not.toBe(other)
    })

    test('--ubc-formula-size and -ground on :root win over each look, and an app rule with one class wins too', async ({
      page,
    }) => {
      await show(
        page,
        place,
        looks.map((look) => equation({ id: look, number: '1', look })).join('') +
          equation({ id: 'mine', number: '1', look: 'board' }).replace('<ubc-formula', '<ubc-formula class="mine"'),
        {
          css: ':root { --ubc-formula-size: 40px; --ubc-formula-ground: rgb(1, 2, 3) } .mine { --ubc-formula-size: 2em; --ubc-formula-ground: rgb(4, 5, 6); margin-block: 3px; inline-size: 300px } .ubc-number { text-align: end }',
        },
      )
      for (const look of looks)
        expect([await sizeOf(page, look), await styleOf(page, look, '.ubc-equation', 'background-color')]).toEqual([
          40,
          'rgb(1, 2, 3)',
        ])
      expect([
        await sizeOf(page, 'mine'),
        await styleOf(page, 'mine', '.ubc-equation', 'background-color'),
        await styleOf(page, 'mine', '', 'margin-top'),
        (await at(page, 'mine')).width,
      ]).toEqual([32, 'rgb(4, 5, 6)', '3px', 300])
      if (place === 'page') expect(await styleOf(page, 'mine', '.ubc-number', 'text-align')).toBe('end')
    })

    test('at 320 px, with 200% text and with the spacing of 1.4.12, the page has no sideways scroll in any look', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      const all = looks
        .map(
          (look) =>
            equation({ id: `${look}1`, look, number: '2.3', is: 'wide' }) +
            equation({ id: `${look}2`, look, number: '12.34.56-abc', is: 'wide' }) +
            equation({ id: `${look}3`, look, is: 'cases' }) +
            equation({ id: `${look}4`, look, number: '2.4', wrong: true }),
        )
        .join('')
      await show(page, place, all)
      for (const css of ['', 'html { font-size: 200% }', spacing, `html { font-size: 200% } ${spacing}`]) {
        await page.evaluate((text) => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(text)
          document.adoptedStyleSheets[1] = sheet
        }, css)
        await settle(page)
        expect((await pageScroll(page))[0], css).toBe(0)
        for (const look of looks)
          for (const each of [1, 2]) {
            expect((await at(page, `${look}${each}`, '.ubc-scroll')).width, `${look}${each} ${css}`).toBeGreaterThan(60)
            const [number, box] = [
              await at(page, `${look}${each}`, '.ubc-number'),
              await at(page, `${look}${each}`, '.ubc-scroll'),
            ]
            expect(
              number.right <= box.left + 0.5 || number.left >= box.right - 0.5 || number.bottom <= box.top + 0.5,
              `${look}${each}: the number is on the maths`,
            ).toBe(true)
          }
      }
    })

    test('in a fit-content bubble, a table cell, a flex row and a grid, the maths is wider than 0 and scrolls in its box', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      const css =
        '.bubble { inline-size: fit-content } .row { display: flex } .row p { flex: none; inline-size: 200px } .grid { display: grid; grid-template-columns: auto 1fr } .least { display: grid; grid-template-columns: min-content 1fr }'
      for (const look of looks)
        for (const is of ['wide', 'short', 'tiny'] as const) {
          const of = (id: string) => equation({ id, look, is, number: '2.3' })
          await page.unrouteAll()
          await show(
            page,
            place,
            `<div class="bubble">${of('a')}</div><table><tr><td>${of('b')}</td><td>Some words in a cell beside it</td></tr></table><div class="row">${of('c')}<p>Words</p></div>
          <div class="grid">${of('d')}<p>Words that are beside it in a grid</p></div><div class="least">${of('e')}<p>Words</p></div>`,
            { css },
          )
          expect((await pageScroll(page))[0], `${look} ${is}`).toBe(0)
          for (const id of 'abcde') {
            const [line, box] = [await at(page, id, '.ubc-line'), await at(page, id, '.ubc-scroll')]
            expect(box.width, `${look} ${is} ${id}`).toBeGreaterThanOrEqual(Math.min(line.width, 60) - 0.5)
          }
          const [line, box, bubble] = [
            await at(page, 'a', '.ubc-line'),
            await at(page, 'a', '.ubc-scroll'),
            await at(page, 'a'),
          ]
          if (is === 'wide') expect(line.width).toBeGreaterThan(box.width)
          else if (look !== 'textbook') expect(box.width).toBeCloseTo(line.width, 0)
          else {
            // The room before the maths is as wide as the one after it, so a short equation is in the middle of its box.
            const math = await at(page, 'a', 'math')
            expect(math.left - box.left, `${is}, the room before it`).toBeCloseTo(box.right - math.right, 0)
            expect(box.width - line.width).toBeCloseTo(line.width - math.width, 0)
          }
          if (is !== 'wide') expect(bubble.width).toBeLessThan(300)
        }
    })

    test('equation 2.3 at 390 px: the hidden edge fades, not at its end; the number stays in sight', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      await show(
        page,
        place,
        looks.map((look) => equation({ id: look, look, number: '2.3', is: 'wide' })).join('') +
          equation({ id: 'fits', number: '2.2' }),
      )
      for (const look of looks) {
        const box = page.locator(`#${look} .ubc-scroll`)
        const before = await at(page, look, '.ubc-number')
        const mask = () => styleOf(page, look, '.ubc-scroll', 'mask-image')
        expect(await mask()).toBe('none') // no script, no fade
        expect(await markMore(page, look)).toBe('end')
        const atStart = await mask()
        expect(atStart).toContain('gradient')
        await box.evaluate((each) => {
          each.scrollLeft = 30
        })
        expect(await markMore(page, look)).toBe('both')
        const between = await mask()
        await box.evaluate((each) => {
          each.scrollLeft = 9999
        })
        expect(await markMore(page, look)).toBe('start')
        expect(new Set([atStart, between, await mask()]).size).toBe(3)
        const after = await at(page, look, '.ubc-number')
        expect(after).toEqual(before)
        expect(after.left).toBeGreaterThanOrEqual(0)
        expect(after.right).toBeLessThanOrEqual(390)
        expect((await at(page, look, '.ubc-line')).right).toBeCloseTo((await at(page, look, '.ubc-scroll')).right, 0)
      }
      expect(await markMore(page, 'fits')).toBe('')
    })

    test('the focus ring of a box that scrolls is whole, and 3 to 1', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      await show(page, place, looks.map((look) => equation({ id: look, look, number: '2.3', is: 'wide' })).join(''))
      for (const colorScheme of ['light', 'dark'] as const)
        for (const look of looks) {
          await page.emulateMedia({ colorScheme })
          await page.locator(`#${look} .ubc-scroll`).evaluate((box) => {
            box.tabIndex = 0
            box.focus({ focusVisible: true })
          })
          await markMore(page, look)
          expect(await styleOf(page, look, '.ubc-scroll', 'outline-style')).toBe('none')
          expect([
            await styleOf(page, look, '.ubc-equation', 'outline-style'),
            await styleOf(page, look, '.ubc-equation', 'outline-width'),
            await styleOf(page, look, '.ubc-equation', 'mask-image'),
          ]).toEqual(['solid', '3px', 'none'])
          const ring = await styleOf(page, look, '.ubc-equation', 'outline-color')
          for (const ground of ['--ubc-color-page', '--ubc-color-surface'])
            expect(await contrastOf(page, ring, await valueOf(page, ground))).toBeGreaterThanOrEqual(3)
          const { left, right } = await at(page, look, '.ubc-equation')
          expect(left - 6).toBeGreaterThanOrEqual(0)
          expect(right + 6).toBeLessThanOrEqual(390)
        }
    })

    test('the accessibility tree is equal in the three looks', async ({ page, browserName }) => {
      const trees: string[] = []
      for (const look of looks) {
        await page.unrouteAll()
        await show(
          page,
          place,
          equation({ look, number: '2.2' }) + equation({ id: 'b', look, number: '2.4', wrong: true }),
        )
        let tree = await page.locator('main').ariaSnapshot()
        if (browserName === 'chromium') {
          // the tree of the browser itself
          const { nodes } = await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree')
          tree += JSON.stringify(
            nodes
              .filter(({ ignored, role }) => !ignored && role?.value !== 'InlineTextBox')
              .map(({ role, name }) => [role?.value, name?.value]),
          )
        }
        trees.push(tree)
      }
      expect(trees[0]).toMatch(/Equation\s*2\.2/)
      expect(trees[1]).toBe(trees[0])
      expect(trees[2]).toBe(trees[0])
    })

    for (const colorScheme of ['light', 'dark'] as const)
      test(`axe finds nothing, and words are 4.5 to 1, in each look, ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await show(
          page,
          place,
          `<h1>Looks</h1>${looks.map((look) => equation({ id: look, look, number: '2.2' }) + equation({ id: `${look}2`, look, number: '2.4', wrong: true })).join('')}`,
        )
        expect(
          (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations.map(({ id, nodes }) => [
            id,
            nodes.map(({ html }) => html),
          ]),
        ).toEqual([])
        for (const look of looks) {
          const ground =
            look === 'board'
              ? await styleOf(page, look, '.ubc-equation', 'background-color')
              : await valueOf(page, '--ubc-color-page')
          for (const part of ['.ubc-number', 'math'])
            expect(
              await contrastOf(page, await styleOf(page, look, part, 'color'), ground),
              `${look} ${part}`,
            ).toBeGreaterThanOrEqual(4.5)
        }
      })

    test('forced colours keep an edge around board, and draw a solid edge at the side that hides more, not a fade', async ({
      page,
    }) => {
      await page.emulateMedia({ forcedColors: 'active' })
      await page.setViewportSize({ width: 390, height: 800 })
      await show(page, place, looks.map((look) => equation({ id: look, look, number: '2.3', is: 'wide' })).join(''))
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true)
      for (const look of looks) {
        await markMore(page, look)
        expect([
          await styleOf(page, look, '.ubc-equation', 'border-top-width'),
          await styleOf(page, look, '.ubc-scroll', 'mask-image'),
        ]).toEqual([look === 'board' ? '1px' : '0px', 'none'])
      }
      // The pixels: one line from the top to the bottom, 3 px wide. On the light page, nothing but the line
      // is dark from the top to the bottom.
      for (const look of looks) {
        const box = page.locator(`#${look} .ubc-scroll`)
        const { left, right, top, bottom } = await at(page, look, '.ubc-scroll')
        const isLine = async (x: number) =>
          (await pixels(page, { x, y: Math.ceil(top) + 1, width: 1, height: Math.floor(bottom - top) - 3 })).every(
            (each) => Math.max(...each) < 80,
          )
        const edges = async () => [await isLine(Math.ceil(left) + 1), await isLine(Math.floor(right) - 2)]
        expect(await edges(), `${look}, at the start`).toEqual([false, true])
        await box.evaluate((each) => {
          each.scrollLeft = 30
        })
        await markMore(page, look)
        expect(await edges(), `${look}, between`).toEqual([true, true])
        await box.evaluate((each) => {
          each.scrollLeft = 9999
        })
        await markMore(page, look)
        expect(await edges(), `${look}, at the end`).toEqual([true, false])
      }
    })

    test('a message for wrong LaTeX has the size of the words, starts at the left and keeps its number', async ({
      page,
    }) => {
      await show(page, place, looks.map((look) => equation({ id: look, look, number: '2.4', wrong: true })).join(''))
      for (const look of looks) {
        expect(await sizeOf(page, look, '.ubc-problem')).toBe(16)
        expect(await styleOf(page, look, '.ubc-problem', 'text-align')).toBe('start')
        const [message, number, box] = [
          await at(page, look, '.ubc-problem'),
          await at(page, look, '.ubc-number'),
          await at(page, look, '.ubc-equation'),
        ]
        expect(message.left - box.left).toBeCloseTo({ lines: 52, textbook: 0, board: 24 }[look], 0)
        expect(number.right <= message.left || number.left >= message.right || number.bottom <= message.top, look).toBe(
          true,
        )
      }
    })

    test('from right to left: the number changes its side, and the maths does not turn', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      await show(
        page,
        place,
        looks
          .map(
            (look) =>
              equation({ id: look, look, number: '2.2' }) +
              equation({ id: `${look}2`, look, number: '2.3', is: 'wide' }),
          )
          .join(''),
      )
      await page.evaluate(() => {
        document.documentElement.dir = 'rtl'
      })
      await settle(page)
      expect((await pageScroll(page))[0]).toBe(0)
      expect((await at(page, 'lines', '.ubc-number')).left).toBeGreaterThanOrEqual(
        (await at(page, 'lines', '.ubc-line')).right,
      )
      expect((await at(page, 'textbook', '.ubc-number')).right).toBeLessThanOrEqual(
        (await at(page, 'textbook', '.ubc-line')).left,
      )
      expect((await at(page, 'board', '.ubc-line')).right).toBeCloseTo(
        (await at(page, 'board', '.ubc-number')).right,
        0,
      )
      // The number is at the right side of the column of `lines`, and short maths is beside it.
      expect((await at(page, 'lines', '.ubc-line')).right).toBeCloseTo((await at(page, 'lines')).right - 48, 0)
      for (const look of looks) {
        const [first, last] = await page
          .locator(`#${look}2 math`)
          .evaluate((math) =>
            [...math.querySelectorAll('mi, mn')]
              .filter((_, i, all) => !i || i === all.length - 1)
              .map((each) => each.getBoundingClientRect().left),
          )
        expect(first).toBeLessThan(last!)
        // It opens at the start of the maths.
        expect((await at(page, `${look}2`, '.ubc-line')).left).toBeCloseTo(
          (await at(page, `${look}2`, '.ubc-scroll')).left,
          0,
        )
        expect(await markMore(page, `${look}2`)).toBe('end')
      }
    })

    const spots = {
      content: (html: string) => html,
      heading: (html: string) => `<h2>${html}</h2><p>Words</p>`,
      large: (html: string) => `<div class="large">${html}</div>`,
      aside: (html: string) => `<p>Words</p><div slot="aside">${html}</div>`,
      'aside itself': (html: string) => `<p>Words</p>${html.replace('<ubc-formula', '<ubc-formula slot="aside"')}`,
    }
    /** A projector. It does what the element does when its size changes, and returns how often the stage had to look for a size. */
    async function showStage(page: Page, look: string, html: string, title = 'How many degrees of freedom?') {
      await page.unrouteAll()
      await show(page, place, `<ubc-stage data-formulas="${look}"><h1 slot="title">${title}</h1>${html}</ubc-stage>`, {
        css: '.large { font-size: 1.5em }',
      })
      await page.evaluate(`${more}; globalThis.more = more`)
      return fitAll(page)
    }
    const fitAll = async (page: Page) => {
      const times = await page.evaluate(() => {
        let times = 0
        const host = document.querySelector('ubc-formula')!
        const boxes = [...document.querySelectorAll('ubc-formula')].flatMap((each) => [
          ...(each.shadowRoot ?? each).querySelectorAll('.ubc-scroll'),
        ])
        const { more } = globalThis as unknown as {
          more: { fitOnStage(stage: Element, boxes: Element[], refit: () => void): void }
        }
        more.fitOnStage(document.querySelector('ubc-stage')!, boxes, () => {
          times++
          host.dispatchEvent(new CustomEvent('ubc-refit', { bubbles: true, composed: true }))
        })
        return times
      })
      await settle(page)
      return times
    }
    const isWhole = async (page: Page) =>
      (await at(page, 'a', '.ubc-line')).width <= (await at(page, 'a', '.ubc-scroll')).width + 0.5

    for (const [width, height] of [
      [1024, 768],
      [1280, 720],
      [1920, 1080],
    ] as const)
      for (const look of looks)
        test(`${look} on a ubc-stage at ${width} × ${height}: 2.3 is whole in each place, and a short one is not smaller than the words`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height })
          for (const [name, put] of Object.entries(spots))
            for (const is of ['wide', 'short'] as const) {
              const times = await showStage(page, look, put(equation({ is, number: '2.3' })))
              const what = `${name}, ${is}`
              expect(times, `${what}: the start and four steps`).toBeLessThanOrEqual(5)
              const [across, down] = await pageScroll(page)
              expect(across, what).toBe(0)
              // With the fonts of GitHub this one ends at 769.7 px, in a window of 768 px. The stage rounds that to 1 px too much, which
              // it allows, and the page rounds it to 2 px. Nobody sees a part missing: the lines below measure each part of the maths.
              expect(down, what).toBeLessThanOrEqual(
                look === 'board' && width === 1024 && what === 'large, short' ? 2 : 0,
              )
              // The line at the bottom has 40% of the height at most. A board with 2.3 can be taller. Then the stage scrolls, and says so.
              const isTall = look === 'board' && is === 'wide' && name.startsWith('aside')
              const said = await page.locator('ubc-stage .more:visible').allTextContents()
              if (isTall)
                for (const each of said) expect(each, what).toMatch(/^The last \d+% is below\. Scroll to see it\.$/)
              else expect(said, `${what}: the stage scrolls`).toEqual([])
              expect(await isWhole(page), `${what}: a part of the maths is hidden`).toBe(true)
              expect(await markMore(page, 'a'), what).toBe('')
              const [size, words, high] = [await sizeOf(page, 'a'), await sizeOf(page, 'a', ''), await at(page, 'a')]
              expect(high.bottom - high.top, what).toBeLessThan(height)
              if (look === 'textbook')
                expect(
                  (await at(page, 'a', '.ubc-number')).left +
                    parseFloat(await styleOf(page, 'a', '.ubc-number', 'padding-left')) -
                    (await at(page, 'a', 'math')).right,
                  `${what}: the number looks like a part of the maths`,
                ).toBeGreaterThan(words / 2)
              if (is === 'short')
                expect(size / words, what).toBeCloseTo(
                  { lines: 1.08, textbook: 1.2, board: 1.5 }[look] * (name.startsWith('aside') ? 1 : 1.75),
                  2,
                )
              else expect(size, what).toBeGreaterThanOrEqual(Math.min(words, 24) - 0.05)
              for (const part of ['.ubc-number', '.ubc-equation']) {
                const { left, right, bottom } = await at(page, 'a', part)
                expect(left, what).toBeGreaterThanOrEqual(0)
                expect(right, what).toBeLessThanOrEqual(width)
                if (!said.length) expect(bottom, what).toBeLessThanOrEqual(height)
              }
            }
        })

    test('an equation that is too wide for a projector stops at 24 px, and scrolls in its box with the fade', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      for (const look of looks) {
        await showStage(page, look, equation({ is: 'endless', number: '2.3' }))
        expect(await sizeOf(page, 'a'), look).toBeCloseTo(24, 1)
        expect(await markMore(page, 'a'), look).toBe('end')
        expect(await styleOf(page, 'a', '.ubc-scroll', 'mask-image')).toContain('gradient')
        expect(await page.locator('ubc-stage .more:visible').count(), `${look}: the stage scrolls`).toBe(0)
        const { left, right } = await at(page, 'a', '.ubc-number')
        expect(left).toBeGreaterThanOrEqual(0)
        expect(right).toBeLessThanOrEqual(1280)
      }
    })

    for (const look of looks)
      for (const [name, put] of Object.entries(spots))
        test(`${look}, ${name}: it ends at one size, from a small and a large start, again, and after the window changes`, async ({
          page,
        }) => {
          const what = `${look}, ${name}`
          const sizes = async () =>
            [await sizeOf(page, 'a'), await sizeOf(page, 'a', '')].map((size) => Math.round(size * 10) / 10)
          const html = put(equation({ is: 'wide', number: '2.3' }))
          const fresh: Record<number, number[]> = {}
          for (const [width, height] of [
            [1920, 1080],
            [1024, 768],
          ] as const) {
            await page.setViewportSize({ width, height })
            await showStage(page, look, html)
            fresh[width] = await sizes()
          }
          for (const start of ['5px', '400px', '']) {
            await page.locator('#a .ubc-scroll').evaluate((box: HTMLElement, start) => {
              box.style.setProperty('--_formula-fit', start)
            }, start)
            await settle(page)
            await fitAll(page)
            expect(await sizes(), `${what}, from ${start}`).toEqual(fresh[1024])
          }
          for (const [width, height] of [
            [1920, 1080],
            [1024, 768],
          ] as const) {
            await page.setViewportSize({ width, height })
            await settle(page)
            await fitAll(page)
            expect(await sizes(), `${what}, then ${width} px`).toEqual(fresh[width])
            expect(await isWhole(page), what).toBe(true)
          }
        })

    test('--ubc-formula-size in px, rem and em grows on a projector', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      await showStage(page, 'lines', equation({ number: '1' }))
      for (const [size, wanted] of [
        ['20px', 35],
        ['1.25rem', 35],
      ] as const) {
        await adjustSize(page, size)
        expect(await sizeOf(page, 'a'), size).toBeCloseTo(wanted, 1)
      }
      await adjustSize(page, '2em')
      expect((await sizeOf(page, 'a')) / (await sizeOf(page, 'a', ''))).toBeCloseTo(3.5, 1)
    })

    test('on an ordinary page, maths that is too wide has no other size', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      await show(page, place, equation({ is: 'wide', number: '2.3' }))
      await page.evaluate(`${more}; globalThis.more = more`)
      expect(
        await page
          .locator('#a .ubc-scroll')
          .evaluate((box) => (globalThis as unknown as { more: { fitOf(box: Element): number } }).more.fitOf(box)),
      ).toBe(0)
      expect(await isWhole(page)).toBe(false)
    })

    for (const width of [390, 1000])
      test(`at ${width} px, lines has one edge for 2.1, 2.13, 10.12 and no number, and textbook has one middle`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 })
        const numbers = ['2.1', '2.13', '10.12', '']
        await show(
          page,
          place,
          numbers
            .map((number, i) => equation({ id: `l${i}`, number }) + equation({ id: `t${i}`, number, look: 'textbook' }))
            .join(''),
        )
        const edges: number[] = []
        for (const i of numbers.keys()) edges.push((await at(page, `l${i}`, 'math')).left)
        expect(Math.max(...edges) - Math.min(...edges), `${edges}`).toBeLessThan(0.1)
        for (const i of width === 390 ? [3] : numbers.keys())
          expect(
            Math.abs((await at(page, `t${i}`, 'math')).middle - (await at(page, `t${i}`, '.ubc-equation')).middle),
            `textbook ${numbers[i]}`,
          ).toBeLessThan(1)
      })

    /** How much of the ink there is in a strip of the page, from 0 to 1: the strongest pixel, beside the colour at its first corner. */
    const inkIn = async (page: Page, clip: { x: number; y: number; width: number; height: number }) => {
      const all = await pixels(page, clip)
      return Math.max(...all.map((each) => Math.abs(each[0]! - all[0]![0]!))) / 255
    }

    test('the pixels fade at the side that hides more, and only there', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 400 })
      for (const look of looks) {
        await page.unrouteAll()
        await show(page, place, equation({ look, number: '2.3', is: 'fraction' }))
        const { left, right, top, bottom } = await at(page, 'a', '.ubc-scroll')
        const strip = (x: number) => ({
          x: Math.round(x),
          y: Math.ceil(top),
          width: 4,
          height: Math.floor(bottom - top) - 1,
        })
        const number = await at(page, 'a', '.ubc-number')
        const onNumber = {
          x: Math.floor(number.left),
          y: Math.floor(number.top),
          width: Math.ceil(number.width),
          height: Math.ceil(number.bottom - number.top),
        }
        const box = page.locator('#a .ubc-scroll')
        await box.evaluate((each) => {
          each.scrollLeft = 45
        })
        const [start, end, count] = [
          await inkIn(page, strip(left + 1)),
          await inkIn(page, strip(right - 5)),
          await pixels(page, onNumber),
        ]
        expect(Math.min(start, end), look).toBeGreaterThan(0.3)
        expect(await markMore(page, 'a')).toBe('both')
        expect(await inkIn(page, strip(left + 1)), look).toBeLessThan(start / 2)
        expect(await inkIn(page, strip(right - 5)), look).toBeLessThan(end / 2)
        expect(await pixels(page, onNumber)).toEqual(count)
        await box.evaluate((each) => {
          each.scrollLeft = 9999
        })
        expect(await markMore(page, 'a')).toBe('start')
        const last = strip(right - 24)
        last.width = 23 // at the end nothing fades
        const shown = await inkIn(page, last)
        await box.evaluate((each) => {
          delete each.dataset.more
        })
        expect(shown, look).toBeCloseTo(await inkIn(page, last), 2)
      }
    })

    test('the pixels of the ring are there at all four sides', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 400 })
      for (const look of looks) {
        await page.unrouteAll()
        await show(page, place, `<p>Words</p>${equation({ look, number: '2.3', is: 'wide' })}`)
        await page.locator('#a .ubc-scroll').evaluate((box) => {
          box.tabIndex = 0
          box.focus({ focusVisible: true })
        })
        await markMore(page, 'a')
        const { left, right, top, bottom, middle } = await at(page, 'a', '.ubc-equation')
        const [ring] = await painted(page, await valueOf(page, '--ubc-color-focus'))
        for (const [x, y] of [
          [left - 4.5, (top + bottom) / 2],
          [right + 4.5, (top + bottom) / 2],
          [middle, top - 4.5],
          [middle, bottom + 4.5],
        ] as const) {
          const near = await pixels(page, { x: Math.floor(x) - 1, y: Math.floor(y) - 1, width: 3, height: 3 })
          expect(
            near.some((each) => each.every((part, i) => Math.abs(part - ring![i]!) < 6)),
            `${look} ${x} ${y}`,
          ).toBe(true)
        }
      }
    })

    test('on paper nothing is cut and nothing fades, also with no script, and the maths never stands on its number', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 718, height: 800 })
      await show(
        page,
        place,
        looks
          .map(
            (look) =>
              equation({ id: look, look, number: '2.3', is: 'endless' }) +
              equation({ id: `${look}2`, look, number: '2.4', wrong: true }),
          )
          .join(''),
      )
      for (const look of looks) await markMore(page, look)
      await page.emulateMedia({ media: 'print' })
      for (const look of looks) {
        expect([
          await styleOf(page, look, '.ubc-scroll', 'mask-image'),
          await styleOf(page, look, '.ubc-scroll', 'overflow-x'),
          await styleOf(page, look, '.ubc-scroll', 'overflow-y'),
        ]).toEqual(['none', 'visible', 'visible'])
        const [maths, number] = [await at(page, look, '.ubc-line'), await at(page, look, '.ubc-number')]
        expect(maths.width, look).toBeGreaterThan(718)
        // Their edges can touch, and in Firefox the two numbers then differ by less than 0.001 px.
        expect(
          number.right <= maths.left + 0.01 || number.left >= maths.right - 0.01 || number.bottom <= maths.top + 0.01,
          look,
        ).toBe(true)
        expect((await at(page, `${look}2`, '.ubc-problem')).right, `${look}, wrong`).toBeLessThanOrEqual(718)
      }
    })

    test('the size for paper counts only there', async ({ page }) => {
      await show(page, place, looks.map((look) => equation({ id: look, look, number: '2.3', is: 'wide' })).join(''))
      const before = await Promise.all(looks.map((look) => sizeOf(page, look)))
      await page
        .locator('.ubc-scroll')
        .evaluateAll((all) => all.forEach((box) => (box as HTMLElement).style.setProperty('--_formula-paper', '10px')))
      expect(await Promise.all(looks.map((look) => sizeOf(page, look)))).toEqual(before)
      await page.emulateMedia({ media: 'print' })
      for (const look of looks) expect(await sizeOf(page, look), look).toBeCloseTo(10, 1)
    })

    test('board brings the colour of its words with its ground, and the other looks keep the colour around them', async ({
      page,
    }) => {
      const css = '.own { background: rgb(0, 60, 120); color: rgb(255, 250, 200) } .mine { color: rgb(120, 0, 0) }'
      const [mine, link] = ['<ubc-formula class="mine"', '<a href="#a">equation 1</a>']
      await show(
        page,
        place,
        `<div class="own">${looks.map((look) => equation({ id: look, look, number: '1' })).join('')}${link}${equation({ id: 'app', look: 'board', number: '2' }).replace('<ubc-formula', mine)}${equation({ id: 'bad', look: 'board', number: '3', wrong: true })}</div>`,
        { css },
      )
      const [around, own, text] = await painted(
        page,
        'rgb(255, 250, 200)',
        'rgb(120, 0, 0)',
        await valueOf(page, '--ubc-color-text'),
      )
      const of = async (id: string, part = 'math') => (await painted(page, await styleOf(page, id, part, 'color')))[0]
      const near = (color: number[]) => color.map((part) => expect.closeTo(part, -0.5))
      expect(await of('lines')).toEqual(near(around!))
      expect(await of('textbook')).toEqual(near(around!))
      expect(await of('board')).toEqual(near(text!))
      expect(await of('bad', '.ubc-problem')).toEqual(near(text!))
      expect(await of('app')).toEqual(near(own!))
      for (const part of ['math', '.ubc-number'])
        expect(
          await contrastOf(
            page,
            await styleOf(page, 'board', part, 'color'),
            await styleOf(page, 'board', '.ubc-equation', 'background-color'),
          ),
        ).toBeGreaterThanOrEqual(4.5)
      for (const id of ['lines', 'textbook'])
        expect(await of(id, '.ubc-number'), 'the number has the colour of the words around it').toEqual(near(around!))
    })
  })
}

test('maths in a line is a little larger than the words, and the size of a block does not change it', async ({
  page,
}) => {
  await show(page, 'page', `<p data-formulas="board">In <ubc-formula id="a"><math><mi>x</mi></math></ubc-formula>.</p>`)
  expect(await sizeOf(page, 'a', 'math')).toBeCloseTo(17.28, 1)
})

test("with no script, the server's equation has its look", async ({ page }) => {
  await open(
    page,
    `<div class="own">${equation({ number: '2.2', look: 'board' })}${equation({ id: 'b', number: '2.2' })}</div>`,
    { script: false },
  )
  await adjust(page, `${inPage} .own { background: rgb(0, 60, 120); color: rgb(255, 250, 200) }`)
  expect(await page.locator('#a').evaluate((element) => element.matches(':defined'))).toBe(false)
  for (const part of ['math', '.ubc-number'])
    expect(
      await contrastOf(
        page,
        await styleOf(page, 'a', part, 'color'),
        await styleOf(page, 'a', '.ubc-equation', 'background-color'),
      ),
    ).toBeGreaterThanOrEqual(4.5)
  expect(await contrastOf(page, await styleOf(page, 'b', 'math', 'color'), 'rgb(0, 60, 120)')).toBeGreaterThanOrEqual(
    4.5,
  )
  expect(await lookOf(page, 'a')).toBe('board')
  expect(await styleOf(page, 'a', '', 'display')).toBe('block')
})

for (const dir of ['ltr', 'rtl'])
  test(`moreOf finds the sides that hide more, ${dir}`, async ({ page }) => {
    await page.setContent(
      `<div dir="${dir}" id="a" style="width: 100px; overflow: auto"><div style="width: 300px">wide</div></div><div id="b" style="width: 100px; overflow: auto"><div style="width: 101px">fits</div></div>`,
    )
    const box = page.locator('#a')
    const found = []
    for (const place of [0, 50, 200]) {
      await box.evaluate(
        (each, left) => {
          each.scrollLeft = left
        },
        dir === 'rtl' ? -place : place,
      )
      found.push(await box.evaluate(moreOf))
    }
    expect(found).toEqual(['end', 'both', 'start'])
    expect(await page.locator('#b').evaluate(moreOf)).toBe('')
  })
