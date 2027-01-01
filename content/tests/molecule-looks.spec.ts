import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { pageScroll, settle, spacing, wcag } from '../../tests/look.ts'
import { styles } from '../../src/content/molecule-styles.ts'
import { pageStyles } from '../../src/content/page-styles.ts'
import { blocks, firstStyles, shared } from '../../src/content/styles.ts'
import { open } from './open.ts'

// The real element is not here: these tests are about the styles. Each runs on the same HTML in two places, as in an app: in the
// page, as the server writes it, and in a shadow root. The HTML is that of the contract in plans/2026-12-24-molecule.md.
const places = ['page', 'shadow'] as const
type Place = (typeof places)[number]
const looks = ['figure', 'board', 'beside'] as const
const inPage = pageStyles('/no-font.woff2')
/** The two sheets of a shadow root, in their order: one from content.js, and one that comes with the renderer. */
const inShadow = [firstStyles(blocks.molecule), shared.parts + blocks.molecule.parts + styles]

/** Drawings of OpenChemLib. */
const drawings = {
  aspirin:
    '<svg class="ubc-mol-pic" viewBox="392 273 132 155" width="5.5em" height="6.46em"><path class="ubc-mol-ring" d="M470.8,308L450,296M470.8,308L470.8,332M470.8,308h.01M450,296h.01M470.8,332h.01" fill="none" stroke-width="1.5"/><path class="ubc-mol-edge" d="M470.8,308L450,296M470.8,308L470.8,332M470.8,308h.01M450,296h.01M470.8,332h.01" fill="none" stroke-width="25"/><path class="ubc-mol-mark" d="M470.8,308L450,296M470.8,308L470.8,332M470.8,308h.01M450,296h.01M470.8,332h.01" fill="none" stroke-width="22"/><g class="ubc-mol-lines"><line x1="472.6" y1="307" x2="457.4" y2="298.2"/><line x1="470.8" y1="310.1" x2="455.6" y2="301.3"/><line x1="450" y1="344" x2="429.2" y2="332"/><line x1="446" y1="345.8" x2="429.6" y2="336.4"/><line x1="408.4" y1="344" x2="408.4" y2="368"/><line x1="412" y1="346.6" x2="412" y2="365.4"/><line x1="429.2" y1="380" x2="450" y2="368"/><line x1="429.6" y1="375.6" x2="446" y2="366.2"/><line x1="469" y1="379" x2="469" y2="397"/><line x1="472.6" y1="379" x2="472.6" y2="397"/><line x1="491.6" y1="296" x2="470.8" y2="308"/><line x1="470.8" y1="308" x2="470.8" y2="325"/><line x1="464.3" y1="335.7" x2="450" y2="344"/><line x1="429.2" y1="332" x2="408.4" y2="344"/><line x1="408.4" y1="368" x2="429.2" y2="380"/><line x1="450" y1="344" x2="450" y2="368"/><line x1="450" y1="368" x2="470.8" y2="380"/><line x1="470.8" y1="380" x2="485.1" y2="371.7"/></g><g class="ubc-mol-letters"><text x="444.6" y="300.7" font-size="14">O</text><text x="465.3" y="336.7" font-size="14">O</text><text x="465.3" y="408.7" font-size="14">O</text><text x="486.1" y="372.7" font-size="14">O</text><text x="497" y="372.7" font-size="14">H</text></g></svg>',
  glycine:
    '<svg class="ubc-mol-pic" viewBox="386 309 133 83" width="5.54em" height="3.46em"><path class="ubc-mol-ring" d="M439.6,356L439.6,332M439.6,356L418.8,368M439.6,356h.01M439.6,332h.01M418.8,368h.01M418.8,368L408.3,367.7" fill="none" stroke-width="1.5"/><path class="ubc-mol-edge" d="M439.6,356L439.6,332M439.6,356L418.8,368M439.6,356h.01M439.6,332h.01M418.8,368h.01M418.8,368L408.3,367.7" fill="none" stroke-width="25"/><path class="ubc-mol-mark" d="M439.6,356L439.6,332M439.6,356L418.8,368M439.6,356h.01M439.6,332h.01M418.8,368h.01M418.8,368L408.3,367.7" fill="none" stroke-width="22"/><g class="ubc-mol-lines"><line x1="441.4" y1="357" x2="441.4" y2="339"/><line x1="437.8" y1="357" x2="437.8" y2="339"/><line x1="475.1" y1="359.5" x2="460.4" y2="368"/><line x1="460.4" y1="368" x2="439.6" y2="356"/><line x1="439.6" y1="356" x2="425.3" y2="364.3"/></g><g class="ubc-mol-letters"><text class="ubc-mol-N" x="476.1" y="360.7" font-size="14">N</text><text x="496.3" y="364" font-size="9">2</text><text x="486.2" y="360.7" font-size="14">H</text><text class="ubc-mol-O" x="434.2" y="336.7" font-size="14">O</text><text class="ubc-mol-O" x="413.4" y="372.7" font-size="14">O</text><text x="403.3" y="372.7" font-size="14">H</text></g></svg>',
  ibuprofen:
    '<svg class="ubc-mol-pic" viewBox="342 306 200 89" width="8.33em" height="3.71em"><g class="ubc-mol-lines"><line x1="470.8" y1="326" x2="450" y2="314"/><line x1="466.8" y1="327.8" x2="450.4" y2="318.4"/><line x1="429.2" y1="326" x2="429.2" y2="350"/><line x1="432.8" y1="328.6" x2="432.8" y2="347.4"/><line x1="450" y1="362" x2="470.8" y2="350"/><line x1="450.4" y1="357.6" x2="466.8" y2="348.2"/><line x1="389.4" y1="351" x2="389.4" y2="333"/><line x1="385.9" y1="351" x2="385.9" y2="333"/><line x1="533.1" y1="314" x2="512.4" y2="326"/><line x1="512.4" y1="326" x2="512.4" y2="350"/><line x1="512.4" y1="326" x2="491.6" y2="314"/><line x1="491.6" y1="314" x2="470.8" y2="326"/><line x1="450" y1="314" x2="429.2" y2="326"/><line x1="429.2" y1="350" x2="450" y2="362"/><line x1="470.8" y1="326" x2="470.8" y2="350"/><line x1="429.2" y1="350" x2="408.4" y2="362"/><line x1="408.1" y1="364.8" x2="408.8" y2="364.8"/><line x1="407.7" y1="367.6" x2="409.2" y2="367.6"/><line x1="407.3" y1="370.5" x2="409.6" y2="370.5"/><line x1="406.9" y1="373.3" x2="409.9" y2="373.3"/><line x1="406.6" y1="376.1" x2="410.3" y2="376.1"/><line x1="406.2" y1="378.9" x2="410.7" y2="378.9"/><line x1="405.8" y1="381.8" x2="411.1" y2="381.8"/><line x1="405.4" y1="384.6" x2="411.4" y2="384.6"/><line x1="408.4" y1="362" x2="387.6" y2="350"/><line x1="387.6" y1="350" x2="373.3" y2="358.3"/></g><g class="ubc-mol-letters"><text x="382.2" y="330.7" font-size="14">O</text><text x="361.4" y="366.7" font-size="14">O</text><text x="351.3" y="366.7" font-size="14">H</text><text class="ubc-mol-stereo" x="398.9" y="370.5" text-anchor="middle" font-size="11">(S)</text></g></svg>',
  propanal:
    '<svg class="ubc-mol-pic" viewBox="404 336 86 36" width="3.58em" height="1.5em"><g class="ubc-mol-lines"><line x1="438.7" y1="342.4" x2="424.4" y2="350.7"/><line x1="438.3" y1="346.8" x2="426.2" y2="353.8"/><line x1="481.2" y1="344" x2="460.4" y2="356"/><line x1="460.4" y1="356" x2="438.7" y2="342.4"/></g><g class="ubc-mol-letters"><text x="413.4" y="360.7" font-size="14">O</text></g></svg>',
  propanone:
    '<svg class="ubc-mol-pic" viewBox="414 324 65 60" width="2.71em" height="2.5em"><g class="ubc-mol-lines"><line x1="450" y1="353.9" x2="434.8" y2="362.7"/><line x1="451.8" y1="357" x2="436.6" y2="365.8"/><line x1="470.8" y1="368" x2="450" y2="356"/><line x1="450" y1="356" x2="450" y2="332"/></g><g class="ubc-mol-letters"><text x="423.8" y="372.7" font-size="14">O</text></g></svg>',
  propanol:
    '<svg class="ubc-mol-pic" viewBox="404 324 75 60" width="3.13em" height="2.5em"><g class="ubc-mol-lines"><line x1="470.8" y1="368" x2="450" y2="356"/><line x1="450" y1="356" x2="450" y2="332"/><line x1="450" y1="356" x2="435.7" y2="364.3"/></g><g class="ubc-mol-letters"><text x="423.8" y="372.7" font-size="14">O</text><text x="413.7" y="372.7" font-size="14">H</text></g></svg>',
  ester:
    '<svg class="ubc-mol-pic" viewBox="404 324 86 60" width="3.58em" height="2.5em"><g class="ubc-mol-lines"><line x1="439.6" y1="353.9" x2="424.4" y2="362.7"/><line x1="441.4" y1="357" x2="426.2" y2="365.8"/><line x1="481.2" y1="356" x2="466.8" y2="364.3"/><line x1="453.9" y1="364.3" x2="439.6" y2="356"/><line x1="439.6" y1="356" x2="439.6" y2="332"/></g><g class="ubc-mol-letters"><text x="454.9" y="372.7" font-size="14">O</text><text x="413.4" y="372.7" font-size="14">O</text></g></svg>',
}
/** A chain that is `bonds` long. */
function chain(bonds: number): string {
  const width = bonds * 24
  const name = bonds > 28 ? ' ubc-mol-wide ubc-mol-very-wide' : bonds > 14 ? ' ubc-mol-wide' : ''
  const lines = Array.from(
    { length: Math.floor(bonds) - 1 },
    (_, i) => `<line x1="${12 + i * 24}" y1="${i % 2 ? 12 : 24}" x2="${36 + i * 24}" y2="${i % 2 ? 24 : 12}"/>`,
  ).join('')
  return `<svg class="ubc-mol-pic${name}" viewBox="0 0 ${width} 36" width="${bonds}em" height="1.5em"><g class="ubc-mol-lines">${lines}</g><g class="ubc-mol-letters"><text x="${width - 16}" y="28" font-size="14">O</text></g></svg>`
}

type Settings = {
  id?: string
  look?: string
  is?: keyof typeof drawings
  svg?: string
  name?: string
  brief?: boolean
  caption?: string
  describe?: string
  note?: string
  atoms?: number
}
function molecule({
  id = 'a',
  look,
  is = 'aspirin',
  svg = drawings[is],
  name = 'Aspirin',
  brief = false,
  caption = brief ? 'none' : 'name formula',
  describe = '',
  note = '',
  atoms = 13,
}: Settings = {}): string {
  const inCaption = [
    caption.includes('name') && `<b class="ubc-name">${name}</b>`,
    caption.includes('formula') && '<span class="ubc-sum">C<sub>9</sub>H<sub>8</sub>O<sub>4</sub></span>',
  ]
    .filter(Boolean)
    .join(' ')
  const list = `<ol>${'<li>Carbon, <strong>marked</strong>: single bond to carbon 2, double bond to oxygen 3.</li>'.repeat(atoms)}</ol>`
  const side = [
    inCaption && `<p class="ubc-caption">${inCaption}</p>`,
    !brief && describe && `<p class="ubc-describe">${describe}</p>`,
    !brief && note && `<p class="ubc-note" lang="en">${note}</p>`,
    !brief &&
      `<details class="ubc-words${atoms < 12 ? ' ubc-short' : ''}"><summary><span lang="en">Read as text:</span> ${name}</summary><p class="ubc-made" lang="en">This text was made from the drawing's source. No person has checked it.</p>${list}</details>`,
  ]
    .filter(Boolean)
    .join('')
  return `<ubc-molecule id="${id}"${look === undefined ? '' : ` look="${look}"`}><div class="ubc-molecule-all"><div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="${name}">${svg}</div></div>${side && `<div class="ubc-side">${side}</div>`}${brief ? `<div class="ubc-voice">${describe || list}</div>` : ''}</div></ubc-molecule>`
}
type Each = Settings & { input?: string; after?: string }
const four = (each: (i: number) => Each = () => ({})): Each[] =>
  (['propanal', 'propanone', 'propanol', 'ester'] as const).map((is, i) => ({
    id: `m${i}`,
    is,
    name: `Molecule ${'ABCD'[i]}`,
    brief: true,
    ...each(i),
  }))
/** A question whose answers are molecules, with a letter before each. */
const question = (answers: Each[], { attributes = '', inside = '', letter = true, set = '' } = {}) =>
  `<ubc-choice id="q" name="q" kind="one" ${attributes}><fieldset${set}><legend>Which of these is a ketone?</legend>${inside}${answers.map(({ input = '', after = '', ...each }, i) => `<label id="l${i}"><input type="radio" name="q" value="${i}"${input}> ${letter ? `<b>${'ABCDEF'[i]}</b>` : ''}${molecule(each)}${after}</label>`).join('')}</fieldset></ubc-choice>`

/** Opens a page with this body, and puts the styles where the place has them. */
async function show(page: Page, place: Place, body: string, { css = '' } = {}) {
  await page.unrouteAll()
  await open(page, body, { block: /\/content\/content\./ })
  await page.evaluate(
    ([place, inPage, first, second, css]) => {
      customElements.define('ubc-molecule', class extends HTMLElement {})
      const sheet = (text: string) => {
        const made = new CSSStyleSheet()
        made.replaceSync(text)
        return made
      }
      document.adoptedStyleSheets = [sheet(inPage!), sheet(css!)]
      if (place === 'page') return
      const sheets = [sheet(first!), sheet(second!)]
      for (const each of document.querySelectorAll('ubc-molecule')) {
        const root = each.attachShadow({ mode: 'open' })
        const drawn = document.createElement('span')
        drawn.append(...each.childNodes)
        const slot = document.createElement('slot')
        slot.hidden = true
        root.append(drawn, slot)
        root.adoptedStyleSheets = sheets
      }
    },
    [place, inPage, ...inShadow, css],
  )
  await settle(page)
}

type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number }
/** Where a part of a molecule is. A locator looks through shadow roots. */
const at = (page: Page, id: string, part = ''): Promise<Box> =>
  page
    .locator(`#${id} ${part}`.trim())
    .first()
    .evaluate((element) => {
      const { left, right, top, bottom, width, height } = element.getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    })
const styleOf = (page: Page, id: string, part: string, name: string, pseudo?: string): Promise<string> =>
  page
    .locator(`#${id} ${part}`.trim())
    .first()
    .evaluate((element, [name, pseudo]) => getComputedStyle(element, pseudo).getPropertyValue(name!), [name, pseudo])
/** The length of a bond as a person sees it, in px. */
const bondOf = (page: Page, id: string) =>
  page
    .locator(`#${id} .ubc-mol-pic`)
    .evaluate((svg) => (svg.getBoundingClientRect().width / (svg as SVGSVGElement).viewBox.baseVal.width) * 24)
/** The height of the letters, in px. A letter is 14 units high. */
const letterOf = async (page: Page, id: string) => ((await bondOf(page, id)) * 14) / 24
/** Which look a molecule has, by what a person sees. */
async function lookOf(page: Page, id: string): Promise<string> {
  const [name, drawing] = [await at(page, id, '.ubc-caption'), await at(page, id, '.ubc-mol-pic')]
  return name.bottom <= drawing.top
    ? 'board'
    : name.left >= drawing.right
      ? 'beside'
      : name.top >= drawing.bottom
        ? 'figure'
        : 'one over the other'
}
/** Colours as the browser paints them, the first one at the back. */
async function contrastOf(page: Page, front: string, ...grounds: string[]): Promise<number> {
  return page.evaluate(
    ([front, ...grounds]) => {
      const light = (colors: string[]) => {
        const canvas = new OffscreenCanvas(1, 1).getContext('2d')!
        for (const color of colors) {
          canvas.fillStyle = color
          canvas.fillRect(0, 0, 1, 1)
        }
        const [red, green, blue] = [...canvas.getImageData(0, 0, 1, 1).data]
          .map((part) => part / 255)
          .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
        return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
      }
      const both = [light(grounds), light([...grounds, front!])]
      return Math.max(...both) / Math.min(...both)
    },
    [front, ...grounds],
  )
}
/** All that is behind a part, from the page to it. */
const groundsOf = (page: Page, id: string, part: string): Promise<string[]> =>
  page
    .locator(`#${id} ${part}`.trim())
    .first()
    .evaluate((element) => {
      const found: string[] = []
      for (
        let each: Element | null = element;
        each;
        each = each.parentElement ?? (each.getRootNode() as Partial<ShadowRoot>).host ?? null
      )
        found.unshift(getComputedStyle(each).backgroundColor)
      return ['white', ...found]
    })
const change = async (page: Page, css: string) => {
  await page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [document.adoptedStyleSheets[0]!, sheet]
  }, css)
  await settle(page)
}
/** How many answers stand beside the first one, and it. */
const inRow = (page: Page) =>
  page
    .locator('#q label')
    .evaluateAll(
      (labels) =>
        labels.filter((each) => Math.abs(each.getBoundingClientRect().top - labels[0]!.getBoundingClientRect().top) < 2)
          .length,
    )

test('the rules can be turned into rules for the page, and name no fixed colour', () => {
  expect(inPage).not.toContain(':host')
  expect(inPage).toMatch(/ubc-molecule\[look~="board" i\]/)
  const own = styles + inPage.slice(inPage.indexOf('[data-molecules'))
  expect(own).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgb|hsl|lab|black|white(?!-)|gr[ae]y)\b/i)
  expect(own).not.toContain('undefined')
})

for (const place of places)
  test.describe(`in the ${place}`, () => {
    test('the nearest look wins: look, data-molecules, and one in another. With none it is figure', async ({
      page,
    }) => {
      const of = (id: string, look?: string) => molecule({ id, ...(look === undefined ? {} : { look }) })
      await show(
        page,
        place,
        `${of('a')}<div data-molecules="board">${of('b')}${of('c', 'beside')}${of('d', 'figure')}<section data-molecules="figure">${of('e')}${of('f', 'board')}</section>
      <section data-molecules="beside">${of('g')}</section>${of('h', 'center')}${of('i', '')}</div><div data-molecules="nothing">${of('j')}</div>${of('k', 'Board ')}`,
      )
      const found: Record<string, string> = {}
      for (const id of 'abcdefghijk') found[id] = await lookOf(page, id)
      expect(found).toEqual({
        a: 'figure',
        b: 'board',
        c: 'beside',
        d: 'figure',
        e: 'figure',
        f: 'board',
        g: 'beside',
        h: 'board',
        i: 'board',
        j: 'figure',
        k: 'board',
      })
      // Each look sets every value, so nothing of the one around it stays.
      for (const part of [
        '.ubc-molecule-all',
        '.ubc-mol-pic',
        '.ubc-mol-letters text',
        '.ubc-mol-lines',
        '.ubc-mol-ring',
        '.ubc-caption',
        '.ubc-words',
      ])
        for (const name of [
          'padding',
          'background-color',
          'border-block-width',
          'font-size',
          'font-weight',
          'fill',
          'stroke',
          'stroke-dasharray',
          'stroke-width',
          'scale',
          'order',
          'text-align',
        ])
          for (const id of ['d', 'e', 'j'])
            expect(await styleOf(page, id, part, name), `${id} ${part} ${name}`).toBe(
              await styleOf(page, 'a', part, name),
            )
    })

    test('each look is as it was shown: the length of a bond, the lines, the letters, the ground and the open list', async ({
      page,
    }) => {
      await show(
        page,
        place,
        looks.map((look) => molecule({ id: look, look, describe: 'Some words.', atoms: 5 })).join(''),
      )
      const found = []
      for (const look of looks)
        found.push([
          await bondOf(page, look),
          await styleOf(page, look, '.ubc-mol-lines', 'stroke-width'),
          await styleOf(page, look, '.ubc-mol-letters text', 'font-weight'),
          await styleOf(page, look, '.ubc-molecule-all', 'padding-left'),
          await styleOf(page, look, '.ubc-molecule-all', 'border-top-width'),
          (await styleOf(page, look, '', '--_ubc-mol-open')) || '0',
        ])
      expect(found).toEqual([
        [expect.closeTo(27.2, 0), '1.25px', '400', '0px', '0px', '0'],
        [expect.closeTo(40, 0), '2px', '700', '24px', '0px', '0'],
        [expect.closeTo(30.4, 0), '1.6px', '600', '0px', '2px', '1'],
      ])
      const middle = async (part: string) => {
        const { left, right } = await at(page, 'board', part)
        return (left + right) / 2
      }
      expect(await middle('.ubc-mol-pic')).toBeCloseTo(await middle('.ubc-molecule-all'), 0)
      expect((await at(page, 'figure', '.ubc-mol-pic')).left).toBeCloseTo((await at(page, 'figure')).left, 0)
    })

    test('beside is one column when its own box is narrow, not when the window is', async ({ page }) => {
      await show(
        page,
        place,
        `${molecule({ id: 'a', look: 'beside' })}<div class="card">${molecule({ id: 'b', look: 'beside' })}</div>`,
        { css: '.card { inline-size: 22rem }' },
      )
      expect(await lookOf(page, 'a')).toBe('beside')
      expect((await at(page, 'b', '.ubc-side')).top).toBeGreaterThanOrEqual((await at(page, 'b', '.ubc-scroll')).bottom)
    })

    test('each named value wins over each look, and an app rule with one class wins too', async ({ page }) => {
      const css =
        ':root { --ubc-molecule-size: 50px; --ubc-molecule-line: rgb(1, 1, 1); --ubc-molecule-label: rgb(2, 2, 2); --ubc-molecule-line-width: 3px; --ubc-molecule-ground: rgb(3, 3, 3); --ubc-molecule-mark: rgb(4, 4, 4); --ubc-molecule-mark-edge: rgb(5, 5, 5) } .mine { --ubc-molecule-size: 60px; margin-block: 3px }'
      await show(
        page,
        place,
        looks.map((look) => molecule({ id: look, look })).join('') +
          molecule({ id: 'mine', look: 'board' }).replace('<ubc-molecule', '<ubc-molecule class="mine"'),
        { css },
      )
      for (const look of looks) {
        expect(await bondOf(page, look)).toBeCloseTo(50, 0)
        expect([
          await styleOf(page, look, '.ubc-mol-lines', 'stroke'),
          await styleOf(page, look, '.ubc-mol-letters text', 'fill'),
          await styleOf(page, look, '.ubc-mol-lines', 'stroke-width'),
          await styleOf(page, look, '.ubc-molecule-all', 'background-color'),
          await styleOf(page, look, '.ubc-mol-ring', 'stroke'),
        ]).toEqual(['rgb(1, 1, 1)', 'rgb(2, 2, 2)', '3px', 'rgb(3, 3, 3)', 'rgb(5, 5, 5)'])
        expect(await contrastOf(page, await styleOf(page, look, '.ubc-mol-ring', 'fill'), 'rgb(4, 4, 4)')).toBeCloseTo(
          1,
          1,
        )
      }
      expect([Math.round(await bondOf(page, 'mine')), await styleOf(page, 'mine', '', 'margin-top')]).toEqual([
        60,
        '3px',
      ])
    })

    test('letters are never under 12px: a drawing shrinks to that, and then it scrolls in its box, and nothing is cut', async ({
      page,
    }) => {
      const lengths = [1, 2.04, 4.96, 9.5, 13.7, 14.3, 20.02, 27.9, 28, 33, 70]
      for (const width of [320, 390, 1040]) {
        await page.setViewportSize({ width, height: 800 })
        await show(
          page,
          place,
          looks
            .map(
              (look) =>
                `${lengths.map((bonds, i) => molecule({ id: `${look}${i}`, look, svg: chain(bonds) })).join('')}${molecule({ id: `${look}x`, look })}`,
            )
            .join(''),
          { css: ':root { --ubc-molecule-size: 1.7rem } #figure0 { --ubc-molecule-size: 3px }' },
        )
        expect((await pageScroll(page))[0], `${width}`).toBe(0)
        for (const look of looks)
          for (const [i, bonds] of lengths.entries()) {
            const id = `${look}${i}`,
              say = `${id}, ${bonds} bonds, ${width}`
            expect(await letterOf(page, id), say).toBeGreaterThanOrEqual(11.99)
            const { scrolls, client, whole, svg } = await page.locator(`#${id} .ubc-scroll`).evaluate((box) => {
              const picture = box.querySelector('svg')!.getBoundingClientRect(),
                drawing = box.querySelector('.ubc-drawing')!.getBoundingClientRect()
              return {
                scrolls: box.scrollWidth,
                client: box.clientWidth,
                svg: picture.width,
                whole: picture.right <= drawing.right + 0.5 && picture.left >= drawing.left - 0.5,
              }
            })
            expect(whole, `${say}: the drawing is cut`).toBe(true)
            if (svg > client + 1) expect(scrolls, say).toBeGreaterThanOrEqual(Math.floor(svg))
            else expect(scrolls, say).toBeLessThanOrEqual(client + 1)
            // When it could fit with letters of 12px, it does not scroll. The last bond can be a part of one.
            if (Math.ceil(bonds) * 20.6 <= client && bonds <= 28) expect(svg, say).toBeLessThanOrEqual(client + 0.5)
          }
      }
    })

    test('at 320px, with 200% text and with the spacing of 1.4.12, the page has no sideways scroll in any look', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await show(
        page,
        place,
        looks
          .map((look) =>
            molecule({
              id: look,
              look,
              describe: 'It is a medicine.',
              note: 'Carbon 2 has 5 bonds. That is not usual.',
            }),
          )
          .join('') + looks.map((look) => `<div data-molecules="${look}">${question(four())}</div>`).join(''),
      )
      await page.locator('details').evaluateAll((all) => {
        for (const each of all) (each as HTMLDetailsElement).open = true
      })
      for (const css of ['', 'html { font-size: 200% }', spacing, `html { font-size: 200% } ${spacing}`]) {
        await change(page, css)
        expect((await pageScroll(page))[0], css).toBe(0)
      }
    })

    test('in a bubble, a table cell, a flex row and a grid, the drawing is wider than 0', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      const css =
        '.bubble { inline-size: fit-content } .row { display: flex } .row p { flex: none; inline-size: 150px } .grid { display: grid; grid-template-columns: auto 1fr }'
      for (const look of looks) {
        const of = (id: string) => molecule({ id, look, is: 'propanone' })
        await show(
          page,
          place,
          `<div class="bubble">${of('a')}</div><table><tr><td>${of('b')}</td><td>Some words</td></tr></table><div class="row">${of('c')}<p>Words</p></div><div class="grid">${of('d')}<p>Words</p></div>`,
          { css },
        )
        expect((await pageScroll(page))[0], look).toBe(0)
        for (const id of 'abcd') expect(await letterOf(page, id), `${look} ${id}`).toBeGreaterThanOrEqual(11.99)
      }
    })

    for (const colorScheme of ['light', 'dark'] as const)
      test(`${colorScheme}: lines are 3 to 1 and letters 4.5 to 1, on the ground, on a mark, and in a chosen answer; axe finds nothing`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme })
        const answers = four((i) => ({
          is: 'glycine',
          caption: 'name formula',
          ...(i === 1 ? { input: ' checked' } : {}),
        }))
        for (const look of looks) {
          await show(
            page,
            place,
            `<h1>Molecules</h1><div data-molecules="${look}">${molecule({ id: 'a', is: 'glycine', describe: 'It is an amino acid.', note: 'Carbon 2 has 5 bonds. That is not usual.' })}${question(answers)}</div>`,
          )
          await page.locator('#a details').evaluate((each) => {
            ;(each as HTMLDetailsElement).open = true
          })
          for (const id of ['a', 'm0', 'm1']) {
            const grounds = await groundsOf(page, id, '.ubc-drawing')
            const color = (part: string, name: string) => styleOf(page, id, part, name)
            const hasBand = (await color('.ubc-mol-ring', 'fill')) !== 'none'
            const mark = hasBand ? await color('.ubc-mol-ring', 'fill') : 'transparent'
            for (const [part, name, least] of [
              ['.ubc-mol-lines', 'stroke', 3],
              ['.ubc-mol-N', 'fill', 4.5],
              ['.ubc-mol-O', 'fill', 4.5],
              ['.ubc-mol-letters text:not([class])', 'fill', 4.5],
            ] as const)
              for (const behind of [grounds, [...grounds, mark]])
                expect(
                  await contrastOf(page, await color(part, name), ...behind),
                  `${look} ${id} ${part}`,
                ).toBeGreaterThanOrEqual(least)
            for (const behind of hasBand ? [grounds, [mark]] : [grounds])
              expect(
                await contrastOf(page, await color('.ubc-mol-ring', 'stroke'), ...behind),
                `${look} ${id}: the edge of a mark`,
              ).toBeGreaterThanOrEqual(3)
            for (const part of [
              '.ubc-name',
              '.ubc-sum',
              ...(id === 'a' ? ['.ubc-describe', '.ubc-note', '.ubc-made', '.ubc-words li'] : []),
            ])
              expect(
                await contrastOf(page, await color(part, 'color'), ...grounds),
                `${look} ${id} ${part}`,
              ).toBeGreaterThanOrEqual(4.5)
          }
          expect(
            (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations.map(({ id, nodes }) => [
              id,
              nodes.map(({ html }) => html.slice(0, 200)),
            ]),
            look,
          ).toEqual([])
        }
      })

    test('forced colours: every line and letter has the colour of the words, a mark is a ring, and board has an edge', async ({
      page,
    }) => {
      await page.emulateMedia({ forcedColors: 'active' })
      await show(
        page,
        place,
        looks.map((look) => molecule({ id: look, look, is: 'glycine' })).join('') +
          `<div data-molecules="figure">${question(four((i) => (i === 1 ? { is: 'glycine', input: ' checked' } : {})))}</div>`,
      )
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true)
      for (const id of [...looks, 'm1']) {
        const color = await styleOf(page, id, '.ubc-mol-pic', 'color')
        expect(
          await Promise.all(
            [
              ['lines', 'stroke'],
              ['O', 'fill'],
              ['ring', 'stroke'],
              ['ring', 'fill'],
              ['edge', 'display'],
              ['mark', 'display'],
            ].map(([part, name]) => styleOf(page, id, `.ubc-mol-${part}`, name!)),
          ),
          id,
        ).toEqual([color, color, color, 'none', 'none', 'none'])
        expect(await styleOf(page, id, '.ubc-mol-ring', 'stroke-dasharray'), id).toBe('6px, 4px')
        expect(await styleOf(page, id, '.ubc-molecule-all', 'outline-width'), id).toBe(id === 'board' ? '1px' : '0px')
      }
    })

    test('the answers of a question: two in a row, four, and one; on a phone two, two and one; with no class', async ({
      page,
    }) => {
      for (const [width, expected] of [
        [1040, [2, 4, 1]],
        [390, [2, 2, 1]],
        [320, null],
      ] as const) {
        await page.setViewportSize({ width, height: 900 })
        const found = []
        for (const look of looks) {
          await show(page, place, `<div data-molecules="${look}">${question(four())}</div>`)
          found.push(await inRow(page))
          expect((await pageScroll(page))[0]).toBe(0)
          for (const i of [0, 1, 2, 3]) {
            const [box, letter, circle, drawing] = [
              await at(page, `l${i}`),
              await at(page, `l${i}`, '> b'),
              await at(page, `l${i}`, '> input'),
              await at(page, `m${i}`, '.ubc-mol-pic'),
            ]
            for (const each of [letter, circle, drawing])
              expect(
                each.left >= box.left &&
                  each.right <= box.right + 0.5 &&
                  each.top >= box.top &&
                  each.bottom <= box.bottom,
                `${look} ${width} ${i}`,
              ).toBe(true)
            for (const each of [letter, circle])
              expect(
                each.right <= drawing.left ||
                  each.left >= drawing.right ||
                  each.bottom <= drawing.top ||
                  each.top >= drawing.bottom,
                `${look} ${width} ${i}: something is on the drawing`,
              ).toBe(true)
            expect(await letterOf(page, `m${i}`)).toBeGreaterThanOrEqual(11.99)
          }
        }
        if (expected) expect(found, `${width}`).toEqual(expected)
      }
    })

    test('in a small window an answer with a large drawing takes a row of its own, and nothing is cut or under the letter', async ({
      page,
    }) => {
      for (const width of [320, 390])
        for (const look of looks) {
          await page.setViewportSize({ width, height: 900 })
          await show(
            page,
            place,
            `<div data-molecules="${look}">${question(four((i) => (i === 1 ? { is: 'ibuprofen' } : i === 2 ? { is: 'aspirin' } : i === 3 ? { svg: chain(20) } : {})))}</div>`,
          )
          expect((await pageScroll(page))[0]).toBe(0)
          for (const i of [0, 1, 2]) {
            const [letter, drawing, box] = [
              await at(page, `l${i}`, '> b'),
              await at(page, `m${i}`, '.ubc-mol-pic'),
              await at(page, `m${i}`, '.ubc-scroll'),
            ]
            expect(drawing.right, `${look} ${width} ${i}`).toBeLessThanOrEqual(box.right + 0.5)
            expect(
              letter.left >= drawing.right || letter.right <= drawing.left || letter.bottom <= drawing.top + 8,
              `${look} ${width} ${i}: the letter`,
            ).toBe(true)
          }
          for (const i of [1, 2])
            expect(await letterOf(page, `m${i}`), `${look} ${width} ${i}`).toBeGreaterThanOrEqual(11.99)
        }
    })

    test('on paper a long drawing shrinks to fit, because nobody scrolls there', async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 900 })
      await show(
        page,
        place,
        looks
          .flatMap((look) => [20, 60, 120].map((bonds) => molecule({ id: `${look}${bonds}`, look, svg: chain(bonds) })))
          .join(''),
      )
      await page.emulateMedia({ media: 'print' })
      for (const look of looks)
        for (const bonds of [20, 60, 120]) {
          const [box, drawing] = [
            await at(page, `${look}${bonds}`, '.ubc-scroll'),
            await at(page, `${look}${bonds}`, '.ubc-mol-pic'),
          ]
          expect(drawing.right, `${look} ${bonds}`).toBeLessThanOrEqual(box.right + 1)
          expect(drawing.width, `${look} ${bonds}`).toBeGreaterThan(200)
        }
    })

    test('in a label, a button, a link and a stage a drawing always shrinks to fit: a keyboard could not scroll it', async ({
      page,
    }) => {
      test.slow()
      for (const width of [320, 390, 1280])
        for (const look of looks)
          for (const bonds of [9.5, 20.02, 27.9, 40, 120]) {
            await page.setViewportSize({ width, height: 720 })
            const of = (id: string) => molecule({ id, brief: true, svg: chain(bonds) })
            const body = `${question(four(() => ({ svg: chain(bonds) })))}<label>${of('a')}</label><button>${of('b')}</button><a href="#a">${of('c')}</a>`
            for (const [html, ids] of [
              [`<div data-molecules="${look}">${body}</div>`, ['m0', 'm3', 'a', 'b', 'c']],
              [`<ubc-stage data-molecules="${look}"><h1 slot="title">How long?</h1>${of('s')}</ubc-stage>`, ['s']],
            ] as const) {
              await show(page, place, html)
              expect((await pageScroll(page))[0], `${look} ${bonds} ${width}`).toBe(0)
              for (const id of ids) {
                const fits = await page.locator(`#${id} .ubc-scroll`).evaluate((box) => {
                  const [picture, around] = [
                    box.querySelector('svg')!.getBoundingClientRect(),
                    box.getBoundingClientRect(),
                  ]
                  return (
                    box.scrollWidth <= box.clientWidth + 1 &&
                    picture.width > 20 &&
                    picture.left >= around.left - 0.5 &&
                    picture.right <= around.right + 0.5
                  )
                })
                expect(fits, `${look} ${bonds} bonds at ${width}: ${id}`).toBe(true)
              }
            }
          }
    })

    test('the question takes its look from itself, from what is around it, or from its answers, and not from a molecule in the question', async ({
      page,
    }) => {
      for (const [body, count] of [
        [question(four(), { attributes: 'data-molecules="board"' }), 4],
        [question(four(() => ({ look: 'board' }))), 4],
        [`<div data-molecules="board">${question(four(), { attributes: 'data-molecules="beside"' })}</div>`, 1],
        [`<div data-molecules="board">${question(four(() => ({ look: 'figure' })))}</div>`, 2],
        [question(four(), { inside: molecule({ id: 'x', look: 'board' }) }), 2],
      ] as const) {
        await show(page, place, body)
        expect(await inRow(page)).toBe(count)
      }
    })

    test('a chosen answer: figure and beside are filled, board has a thick edge and keeps its colours; click, keyboard and ring', async ({
      page,
      browserName,
    }) => {
      for (const look of looks) {
        await show(page, place, `<div data-molecules="${look}">${question(four(() => ({ is: 'glycine' })))}</div>`)
        const before = await styleOf(page, 'm1', '.ubc-mol-O', 'fill')
        await page.locator('#m1 .ubc-mol-pic').click()
        expect(await page.locator('#l1 > input').isChecked()).toBe(true)
        await page.mouse.move(0, 0)
        const action = await page.evaluate(() => {
          document.body.style.color = 'var(--ubc-color-action)'
          const { color } = getComputedStyle(document.body)
          document.body.style.color = ''
          return color
        })
        const ground = await styleOf(page, 'l1', '', 'background-color')
        if (look === 'board') {
          expect(await contrastOf(page, ground, 'white')).toBeCloseTo(1, 2)
          expect([
            await styleOf(page, 'l1', '', 'border-top-width', '::after'),
            await styleOf(page, 'l0', '', 'border-top-width', '::after'),
            await styleOf(page, 'm1', '.ubc-mol-O', 'fill'),
          ]).toEqual(['5px', '2px', before])
        } else {
          expect(await contrastOf(page, ground, action)).toBeCloseTo(1, 1)
          expect(await styleOf(page, 'm1', '.ubc-mol-O', 'fill')).not.toBe(before)
        }
        // The keyboard alone, on a new page: after a mouse, Safari gives a radio button no focus and no ring, on any page.
        await show(
          page,
          place,
          `<div data-molecules="${look}">${question(four((i) => ({ is: 'glycine', input: i === 1 ? ' checked' : '' })))}</div>`,
        )
        await page.locator('#l1 > input').focus()
        expect([
          await styleOf(page, 'l1', '', 'outline-style'),
          await styleOf(page, 'l1', '', 'outline-width'),
        ]).toEqual(['solid', '3px'])
        await page.keyboard.press('ArrowDown')
        expect(await page.locator('#l2 > input').isChecked()).toBe(true)
        // WebKit shows no ring after an arrow key in any ubc-choice, also one with only words: `:focus-visible` is false there. That is for the core.
        if (browserName !== 'webkit')
          expect([
            await styleOf(page, 'l2', '', 'outline-style'),
            await styleOf(page, 'l2', '', 'outline-width'),
          ]).toEqual(['solid', '3px'])
      }
    })

    test('marked answers keep the colours of the page, with the result under the drawing; one that is not available has a dashed edge', async ({
      page,
    }) => {
      for (const look of looks) {
        await show(
          page,
          place,
          `<div data-molecules="${look}">${question(
            four((i) =>
              i === 0
                ? { input: ' checked', after: ' <small data-mark="wrong">You chose this. It is not right.</small>' }
                : i === 1
                  ? { after: ' <small data-mark="right">Right.</small>' }
                  : {},
            ),
            { set: ' disabled', inside: '<p data-mark="wrong">Not right.</p>' },
          )}</div>`,
        )
        for (const i of [0, 1]) {
          const grounds = await groundsOf(page, `l${i}`, '')
          for (const color of [
            await styleOf(page, `l${i}`, '> small', 'color'),
            await styleOf(page, `m${i}`, '.ubc-mol-letters text', 'fill'),
          ])
            expect(await contrastOf(page, color, ...grounds), `${look} ${i}`).toBeGreaterThanOrEqual(4.5)
          const [small, drawing, box] = [
            await at(page, `l${i}`, '> small'),
            await at(page, `m${i}`),
            await at(page, `l${i}`),
          ]
          expect(small.top).toBeGreaterThanOrEqual(drawing.bottom - 1)
          expect(small.bottom).toBeLessThanOrEqual(box.bottom)
        }
        expect((await at(page, 'q', 'p[data-mark]')).width).toBeGreaterThan(300)
        await show(
          page,
          place,
          `<div data-molecules="${look}">${question(four((i) => (i === 2 ? { input: ' disabled' } : {})))}</div>`,
        )
        expect(
          [
            await styleOf(page, 'l2', '', 'border-bottom-style', '::after'),
            await styleOf(page, 'l1', '', 'border-bottom-style', '::after'),
          ],
          look,
        ).toEqual(['dashed', 'solid'])
      }
    })

    test('on a stage of 1280 by 720 the drawing takes the room, and nothing is cut or scrolls', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      const body = (look: string, settings: Settings) =>
        `<ubc-stage data-molecules="${look}"><h1 slot="title">Which group makes aspirin an acid?</h1>${molecule({ brief: true, ...settings })}</ubc-stage>`
      for (const look of looks)
        for (const [what, settings, least] of [
          ['aspirin', {}, 55],
          ['named', { caption: 'name formula' }, 55],
          ['small', { is: 'propanone' }, 80],
          ['wide', { svg: chain(17) }, 50],
          ['very wide', { svg: chain(40) }, 20],
        ] as [string, Settings, number][]) {
          await show(page, place, body(look, settings))
          await page.locator('ubc-stage').evaluate((stage) => {
            stage.dispatchEvent(new CustomEvent('ubc-refit', { bubbles: true }))
          })
          await settle(page)
          const say = `${look} ${what}`
          expect(await bondOf(page, 'a'), say).toBeGreaterThan(least)
          const picture = await at(page, 'a', '.ubc-mol-pic')
          expect(picture.left >= 0 && picture.right <= 1280 && picture.top >= 0 && picture.bottom <= 720, say).toBe(
            true,
          )
          expect(
            await page
              .locator('#a .ubc-scroll')
              .evaluate((box) => box.scrollWidth <= box.clientWidth + 1 && box.scrollHeight <= box.clientHeight + 1),
            say,
          ).toBe(true)
          expect(
            await page.locator('ubc-stage').evaluate((stage) => stage.shadowRoot!.querySelectorAll('.scrolls').length),
            say,
          ).toBe(0)
          if (settings.caption) {
            const name = await at(page, 'a', '.ubc-name')
            expect(name.left >= picture.right || name.right <= picture.left, `${say}: the name is on the drawing`).toBe(
              true,
            )
            expect(parseFloat(await styleOf(page, 'a', '.ubc-name', 'font-size'))).toBeGreaterThanOrEqual(24)
          }
        }
    })

    test('from right to left each letter and the formula stand where they stand from left to right, and no circle is on a drawing', async ({
      page,
    }) => {
      const body = (dir: string) =>
        `<div dir="${dir}">${looks.map((look) => molecule({ id: look, look, is: 'glycine' }) + molecule({ id: `${look}s`, look, is: 'ibuprofen' })).join('')}${question(four(), { attributes: 'data-molecules="figure"' })}</div>`
      const lettersOf = () =>
        page.evaluate(
          (ids) =>
            ids.map((id) => {
              const root = document.getElementById(id)!.shadowRoot ?? document.getElementById(id)!
              const { left, top } = root.querySelector('svg')!.getBoundingClientRect()
              const parts = [...root.querySelectorAll('svg text, svg line, svg path')]
                .filter((each) => each.getClientRects().length)
                .map((each) => {
                  const box = each.getBoundingClientRect()
                  return [box.left - left, box.top - top, box.width].map(Math.round)
                })
              const sum = root.querySelector('.ubc-sum')
              const from = sum?.getBoundingClientRect().left ?? 0
              const range = document.createRange()
              return [
                parts,
                [...(sum?.childNodes ?? [])].map((node) => {
                  range.selectNodeContents(node)
                  return Math.round(range.getBoundingClientRect().left - from)
                }),
              ]
            }),
          [...looks.flatMap((look) => [look, `${look}s`]), 'm0', 'm3'],
        )
      await show(page, place, body('ltr'))
      const before = await lettersOf()
      await show(page, place, body('rtl'))
      expect(await lettersOf()).toEqual(before)
      for (const i of [0, 1, 2, 3]) {
        const [circle, drawing, box] = [
          await at(page, `l${i}`, '> input'),
          await at(page, `m${i}`, '.ubc-mol-pic'),
          await at(page, `l${i}`),
        ]
        expect(circle.left).toBeGreaterThanOrEqual(drawing.right)
        expect(circle.right).toBeLessThanOrEqual(box.right)
      }
    })

    test('on a ground that we do not know, the drawing has one colour, and a mark is a ring with nothing in it', async ({
      page,
    }) => {
      const css =
        '.mine { --ubc-choice-chosen-background: transparent; --ubc-choice-chosen-text: var(--ubc-color-text) }'
      for (const look of looks) {
        const of = (id: string) => molecule({ id, is: 'glycine', brief: true })
        const answer = (id: string, inside: string, attributes = '') =>
          `<ubc-choice name="${id}" ${attributes}><fieldset><legend>Which?</legend><fieldset><legend>Group</legend><label id="${id}l"><input type="radio" name="${id}" checked> ${inside}</label></fieldset></fieldset></ubc-choice>`
        await show(
          page,
          place,
          `<div data-molecules="${look}"><button id="f">${of('a')}</button><button class="quiet">${of('b')}</button><label><input type="checkbox" checked> ${of('g')}</label>${answer('c', of('cm'), 'layout="tiles"')}${answer('d', `<span>${of('dm')}</span>`)}${answer('e', of('em'), 'class="mine"')}</div>`,
          { css },
        )
        for (const id of ['a', 'cm', 'dm', ...(look === 'board' ? [] : ['em'])]) {
          const [words, grounds] = [
            await styleOf(page, id, '.ubc-mol-pic', 'color'),
            await groundsOf(page, id, '.ubc-drawing'),
          ]
          expect(
            [
              await styleOf(page, id, '.ubc-mol-O', 'fill'),
              await styleOf(page, id, '.ubc-mol-lines', 'stroke'),
              await styleOf(page, id, '.ubc-mol-ring', 'stroke'),
            ],
            `${look} ${id}`,
          ).toEqual([words, words, words])
          expect(await contrastOf(page, words, ...grounds), `${look} ${id}`).toBeGreaterThanOrEqual(4.5)
          expect(
            await Promise.all(['fill', 'stroke-dasharray'].map((name) => styleOf(page, id, '.ubc-mol-ring', name))),
            `${look} ${id}`,
          ).toEqual(['none', '6px, 4px'])
        }
        // A quiet button, and a box to tick that is not in a ubc-choice, are on the page: the band has its ground, and elements their colours.
        for (const id of ['b', 'g']) {
          expect(await styleOf(page, id, '.ubc-mol-ring', 'fill'), `${look} ${id}`).not.toBe('none')
          expect(await styleOf(page, id, '.ubc-mol-ring', 'stroke-dasharray'), `${look} ${id}`).toBe('none')
          expect(await styleOf(page, id, '.ubc-mol-O', 'fill'), `${look} ${id}`).not.toBe(
            await styleOf(page, id, '.ubc-mol-pic', 'color'),
          )
        }
      }
    })

    test('a long drawing never pushes the page sideways: in a grid, a flex row, and a table in a box that scrolls', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 800 })
      const css =
        '.grid { display: grid; grid-template-columns: 1fr } .two { display: grid; grid-template-columns: 1fr 1fr } .row { display: flex; gap: 1rem } .box { overflow-x: auto }'
      for (const look of looks)
        for (const bonds of [14, 20, 40]) {
          const of = (id: string) => molecule({ id, look, svg: chain(bonds) })
          await show(
            page,
            place,
            `<div class="grid">${of('a')}</div><div class="two">${of('b')}<p>Words</p></div><div class="row">${of('c')}<p>Words</p></div><div class="box" tabindex="0" role="region" aria-label="Table"><table><tr><td>${of('d')}</td><td>Words</td></tr></table></div>`,
            { css },
          )
          expect((await pageScroll(page))[0], `${look} ${bonds}`).toBe(0)
          for (const id of 'abcd')
            expect(await letterOf(page, id), `${look} ${bonds} ${id}`).toBeGreaterThanOrEqual(11.99)
        }
    })

    test('forced colours: a chosen answer has the edge of all chosen answers, also a marked one', async ({ page }) => {
      await page.emulateMedia({ forcedColors: 'active' })
      for (const look of looks)
        for (const after of ['', ' <small data-mark="wrong">Not right.</small>']) {
          await show(
            page,
            place,
            `<div data-molecules="${look}">${question(four((i) => (i === 1 ? { input: ' checked', after } : {})))}</div><ubc-choice name="w" kind="one"><fieldset><legend>Words</legend><label id="w"><input type="radio" name="w" checked> Words${after}</label></fieldset></ubc-choice>`,
          )
          const edge = (id: string) =>
            Promise.all(
              ['border-top-width', 'border-left-width', 'border-bottom-width', 'border-bottom-style'].map((name) =>
                styleOf(page, id, '', name, '::after'),
              ),
            )
          expect(await edge('l1'), look).toEqual(['4px', '4px', '4px', 'solid'])
          expect(await edge('l1')).toEqual(await edge('w'))
        }
    })

    test('the dots of a radical have the colour of the lines, in the dark and in forced colours', async ({ page }) => {
      const svg =
        '<svg class="ubc-mol-pic" viewBox="0 0 48 36" width="2em" height="1.5em"><g class="ubc-mol-lines"><circle cx="10" cy="10" r="1.44"/><line x1="12" y1="24" x2="36" y2="24"/></g></svg>'
      for (const media of [
        { colorScheme: 'light' },
        { colorScheme: 'dark' },
        { colorScheme: 'dark', forcedColors: 'active' },
      ] as const) {
        await page.emulateMedia(media)
        await show(page, place, molecule({ svg }))
        expect(await styleOf(page, 'a', 'circle', 'fill')).toBe(await styleOf(page, 'a', 'line', 'stroke'))
        expect(await styleOf(page, 'a', 'circle', 'fill')).toBe(await styleOf(page, 'a', '.ubc-mol-pic', 'color'))
      }
    })

    test('an answer in words looks like its neighbours, chosen and not', async ({ page }) => {
      const words = (checked = '') =>
        `<label id="w"><input type="radio" name="q" value="w"${checked}> <b>E</b> None of these, not even CO<sub>2</sub></label></fieldset>`
      for (const look of looks)
        for (const checked of ['', ' checked']) {
          await show(
            page,
            place,
            `<div data-molecules="${look}">${question(four((i) => (i === 2 && checked ? { input: '' } : {}))).replace('</fieldset>', words(checked))}</div>`,
          )
          const props = [
            'background-color',
            'border-top-left-radius',
            'min-height',
            'padding-top',
            'padding-left',
            'color',
          ]
          const other = checked ? 'l3' : 'l0'
          const of = (id: string) =>
            Promise.all([
              ...props.map((name) => styleOf(page, id, '', name)),
              ...['border-top-width', 'border-bottom-width'].map((name) => styleOf(page, id, '', name, '::after')),
            ])
          const mine = await of('w')
          if (checked) await page.locator('#l3 > input').check()
          expect(mine, look).toEqual(await of(other))
          const [letter, sub, box] = [await at(page, 'w', '> b'), await at(page, 'w', '> sub'), await at(page, 'w')]
          expect(letter.left >= box.left && letter.right <= box.right && sub.right <= box.right, look).toBe(true)
          expect(box.height).toBeLessThan((await at(page, 'l0')).height * 1.6) // the words are not split into columns
        }
    })

    test('an explanation is right under its own answer, over the whole width, and each answer has a row', async ({
      page,
    }) => {
      const why = (i: number) =>
        `<div data-explains="choice" id="why${i}"><p>This one has its C=O at the end.</p></div>`
      for (const width of [1040, 390])
        for (const look of looks)
          for (const places of [[0], [1], [0, 1, 2, 3]]) {
            await page.setViewportSize({ width, height: 900 })
            let count = 0
            const body = question(four(), { set: ' disabled' }).replace(/<\/label>/g, () => {
              const i = count++
              return `</label>${places.includes(i) ? why(i) : ''}`
            })
            await show(page, place, `<div data-molecules="${look}">${body}</div>`)
            const say = `${look} ${width} ${places}`
            const labels = await Promise.all([0, 1, 2, 3].map((i) => at(page, `l${i}`)))
            for (const [i, label] of labels.entries())
              if (i) expect(label.top, say).toBeGreaterThanOrEqual(labels[i - 1]!.bottom - 0.5)
            const whole = await at(page, 'q', '> fieldset')
            for (const i of places) {
              const box = await at(page, `why${i}`)
              expect(box.width, say).toBeCloseTo(whole.width, 0)
              expect(box.top, say).toBeGreaterThanOrEqual(labels[i]!.bottom - 0.5)
              for (const label of labels)
                expect(label.top >= box.bottom - 0.5 || label.bottom <= box.top + 0.5, `${say}: on an answer`).toBe(
                  true,
                )
              if (labels[i + 1])
                expect(labels[i + 1]!.top, `${say}: before the next answer`).toBeGreaterThanOrEqual(box.bottom - 0.5)
            }
          }
    })

    test('answers on a stage of 1280 by 720: letters are 24px or more, and all four are in sight', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      for (const look of looks) {
        await show(
          page,
          place,
          `<ubc-stage data-molecules="${look}"><h1 slot="title">Which of these is a ketone?</h1>${question(four()).replace(/<legend>.*?<\/legend>/, '')}</ubc-stage>`,
        )
        for (const i of [0, 1, 2, 3]) {
          expect(await letterOf(page, `m${i}`), `${look} ${i}`).toBeGreaterThanOrEqual(24)
          const [box, letter, drawing] = [
            await at(page, `l${i}`),
            await at(page, `l${i}`, '> b'),
            await at(page, `m${i}`, '.ubc-mol-pic'),
          ]
          expect(
            letter.left >= drawing.right || letter.right <= drawing.left || letter.bottom <= drawing.top + 8,
            `${look} ${i}: the letter`,
          ).toBe(true)
          if (look !== 'beside') expect(box.bottom, look).toBeLessThanOrEqual(720) // four rows can scroll in their part
        }
      }
    })

    test('on a stage the letter of an answer is never on a wide drawing', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      for (const look of looks) {
        await show(
          page,
          place,
          `<ubc-stage data-molecules="${look}"><h1 slot="title">Which?</h1>${question(four((i) => ({ svg: chain([6, 9, 13, 20][i]!) }))).replace(/<legend>.*?<\/legend>/, '')}</ubc-stage>`,
        )
        for (const i of [0, 1, 2, 3]) {
          const [letter, drawing] = [await at(page, `l${i}`, '> b'), await at(page, `m${i}`, '.ubc-mol-pic')]
          expect(
            letter.left >= drawing.right || letter.right <= drawing.left || letter.bottom <= drawing.top + 0.5,
            `${look} ${i}`,
          ).toBe(true)
        }
      }
    })

    test('(R) and (S) are 12px high or more in each look, also in a small box, where the drawing then scrolls', async ({
      page,
    }) => {
      for (const width of [1040, 320]) {
        await page.setViewportSize({ width, height: 800 })
        await show(
          page,
          place,
          looks.map((look) => molecule({ id: look, look, is: 'ibuprofen' })).join('') +
            `<div class="small">${molecule({ id: 'x', is: 'ibuprofen' })}</div>`,
          { css: '.small { inline-size: 8rem }' },
        )
        for (const id of [...looks, 'x']) {
          const size = Number(await page.locator(`#${id} .ubc-mol-stereo`).getAttribute('font-size'))
          expect(((await bondOf(page, id)) * size) / 24, `${id} ${width}`).toBeGreaterThanOrEqual(11.99)
        }
        expect((await pageScroll(page))[0]).toBe(0)
      }
    })

    test('the accessibility tree is equal in the three looks', async ({ page }) => {
      const trees: string[] = []
      for (const look of looks) {
        await show(page, place, molecule({ look, describe: 'It is a medicine.', note: 'Carbon 2 has 5 bonds.' }))
        trees.push(await page.locator('main').ariaSnapshot())
      }
      expect(trees[0]).toContain('Aspirin')
      // Board puts the name first for the eyes only.
      expect(trees[1]).toBe(trees[0])
      expect(trees[2]).toBe(trees[0])
    })
  })

test('50 molecules on a page: they are there in time, and then nothing moves', async ({ page }) => {
  const sources = [
    'CC(=O)Oc1ccccc1C(=O)O',
    'Cn1cnc2c1c(=O)n(C)c(=O)n2C',
    'CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O',
    'CCO',
    'CCCCCCCCCCCCCCCCCC(=O)O',
  ]
  await page.addInitScript(() => {
    const counts = { drawn: 0, refit: 0, last: 0 }
    Object.assign(window, { counts })
    addEventListener('ubc-drawn', () => {
      counts.drawn++
      counts.last = performance.now()
    })
    addEventListener('ubc-refit', () => counts.refit++)
  })
  const { errors } = await open(
    page,
    Array.from(
      { length: 50 },
      (_, i) =>
        `<ubc-molecule name="Molecule ${i}" look="${looks[i % 3]}" mark="1-2" stereo colors>${sources[i % 5]}</ubc-molecule>`,
    ).join(''),
    { real: true },
  )
  await page.waitForFunction(() => (window as unknown as { counts: { drawn: number } }).counts.drawn >= 50, undefined, {
    timeout: 15_000,
  })
  const now = () =>
    page.evaluate(() => ({
      ...(window as unknown as { counts: { drawn: number; refit: number; last: number } }).counts,
      height: document.documentElement.scrollHeight,
    }))
  const before = await now()
  expect(before.last).toBeLessThan(10_000)
  await page.evaluate(() => new Promise((done) => setTimeout(done, 500)))
  expect(await now()).toEqual(before)
  expect(before.drawn).toBe(50)
  expect(errors).toEqual([])
})

test('the real element opens a short list through data-molecules="beside", and no other', async ({ page }) => {
  await open(
    page,
    `<div data-molecules="beside"><ubc-molecule id="a" name="Ethanol">CCO</ubc-molecule><ubc-molecule id="b" name="Aspirin">CC(=O)Oc1ccccc1C(=O)O</ubc-molecule><ubc-molecule id="c" name="Ethanol" look="board">CCO</ubc-molecule><ubc-molecule id="d" name="Ethanol" open="false">CCO</ubc-molecule></div><ubc-molecule id="e" name="Ethanol">CCO</ubc-molecule>`,
    { real: true },
  )
  await expect(page.locator('ubc-molecule details')).toHaveCount(5)
  expect(
    await page
      .locator('ubc-molecule')
      .evaluateAll((all) => all.map((each) => each.shadowRoot!.querySelector('details')!.open)),
  ).toEqual([true, false, false, false, false])
})
