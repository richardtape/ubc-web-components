import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { clean, cleanSource, inspect, notAllowed } from '../../src/content/safe.ts'
import { drawings, equations } from './good-list.ts'

// The second review: what still got through, and what was good and did not. paint.spec.ts has the wall of the styles.
// Node cannot load the module file of Temml: it needs a build.
const temml = createRequire(import.meta.url)('temml') as { renderToString(tex: string, options: object): string }
const { draw, molecule }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
})
const math = (inside: string) => `<math>${inside}</math>`
const svg = (inside: string, more = '') => `<svg width="400" height="400"${more}>${inside}</svg>`
const nest = (open: string, close: string, count: number, inside = '<mi>x</mi>') =>
  open.repeat(count) + inside + close.repeat(count)
const line = '<path d="M9 9L99 99"/>'
/** The probe of the reviewer: each marker inherits the next one. 2 KB of it stops a tab. */
const chain = (count: number, width: number) =>
  svg(
    Array.from(
      { length: count },
      (_, i) =>
        `<g marker-end="url(#ubc-m${i + 1})"><defs><marker id="ubc-m${i}" markerWidth="99" markerHeight="99">${'<path d="M0 0L9 9"/>'.repeat(width)}</marker></defs></g>`,
    ).join('') + '<path d="M9 9L99 99" marker-end="url(#ubc-m0)"/>',
  )

const refused: Record<string, string[]> = {
  '1. what a root svg needs': [
    ' transform="translate(-100,-100) scale(200)"',
    ' id="ubc-a"',
    ' stroke="red"',
    ' opacity="0.5"',
    ' x="1"',
    ' font-size="9"',
  ].map((more) => svg(line, more)),
  '2. markers': [
    chain(16, 3),
    chain(25, 2),
    svg(`<g><defs><marker id="ubc-a">${line}</marker></defs></g>${line}`),
    svg(`<marker id="ubc-a">${line}</marker>${line}`),
    svg(`<g marker-end="url(#ubc-a)">${line}</g>`),
    svg('<text marker-end="url(#ubc-a)">x</text>'),
    svg(
      `<defs><marker id="ubc-a">${'<path d="M0 0L9 9"/>'.repeat(50)}</marker></defs>${'<path d="M9 9L99 99" marker-end="url(#ubc-a)" marker-start="url(#ubc-a)"/>'.repeat(5000)}`,
    ),
    svg(
      `<defs><marker id="ubc-a">${line.repeat(40)}</marker></defs><path marker-mid="url(#ubc-a)" d="M0 0${'L1 1'.repeat(4900)}"/>`.replace(
        '</defs>',
        '</defs>' + `<path marker-mid="url(#ubc-a)" d="M0 0${'L1 1'.repeat(4900)}"/>`,
      ),
    ),
  ],
  '3. the size counts': [
    math(
      '<mstyle mathsize="2.4883em"><mpadded height="+2em" voffset="2em"><mspace mathbackground="black" width="20em" height="5em"></mspace></mpadded></mstyle>',
    ),
    math('<mstyle mathsize="5em"><mpadded voffset="2em"><mtext>The exam is cancelled</mtext></mpadded></mstyle>'),
    math('<mstyle mathsize="2em"><mspace width="-1.6em"></mspace><mi>x</mi></mstyle>'),
  ],
  '4. a size in other units, and a box that hides': [
    ...['1px', '320px', '12pt', '2ex'].map((size) => math(`<mstyle mathsize="${size}"><mi>x</mi></mstyle>`)),
    math(
      `<mpadded height="3em" depth="3em"><mtable>${'<mtr><mtd><mtext>The exam is off</mtext></mtd></mtr>'.repeat(40)}</mtable></mpadded>`,
    ),
    math(
      '<mpadded height="3em" depth="3em"><mspace mathbackground="red" width="20em" height="20em"></mspace></mpadded>',
    ),
    math(`<mpadded width="3em"><mtext>${'long words '.repeat(9)}</mtext></mpadded>`),
  ],
  '6. slow or tall': [
    svg('<path d="M0 0H400" stroke="red" stroke-dasharray="0.001"/>'),
    svg('<path d="M0 0H400" stroke="red" stroke-dasharray="0.1 0.1"/>'),
    svg(`<text dx="${'1 '.repeat(5000)}" x="1">a</text>`),
    svg('<text x="1 2 3">abc</text>'),
    svg('<text dy="1,2">abc</text>'),
    svg(`<path d="M0 0${'L9 9'.repeat(6000)}"/>`),
    svg('<path d="M0 0H999999999"/>'),
    svg('<circle r="999999"/>'),
    svg('<circle r="1e9"/>'),
    '<svg viewBox="0 0 1 999999" width="100%" height="100%"><path d="M0 0H1"/></svg>',
    '<svg viewBox="0 0 1 9999"><path d="M0 0H1"/></svg>',
    '<svg viewBox="0 0 10"><path d="M0 0H1"/></svg>',
    '<svg viewBox="0 0 0 10"><path d="M0 0H1"/></svg>',
    math(nest('<mroot>', '<mi>y</mi></mroot>', 37)),
    svg(line.repeat(60_000)),
  ],
}
for (const [what, all] of Object.entries(refused))
  for (const html of all)
    test(`${what}: ${JSON.stringify(html).slice(0, 100)}${html.length}`, () => {
      expect(notAllowed(html)).not.toEqual([])
    })

test('5. no cluster of letters is long, and ordinary words stay as they are', () => {
  const joints = /[\u094d\u09cd\u0c4d\u0ccd\u0d4d\u200d]/g
  for (const [first, each] of [
    ['क', '्क'],
    ['ক', '্ক'],
    ['క', '్క'],
    ['ಕ', '್ಕ'],
    ['ക', '്ക'],
    ['👩', '\u200d👩'],
    ['a', '\u200da'],
    ['👩', '\u200d👩🏽'],
  ] as const)
    for (const make of [clean, cleanSource]) {
      const made = make(first + each.repeat(300))
      for (const part of made.split(' '))
        expect([...part.matchAll(joints)].length, part.slice(0, 20)).toBeLessThanOrEqual(10)
      expect(make(made)).toBe(made)
    }
  for (const each of ['\ud7b0', '\ud7cb', '\uff9e', '\uff9f', '🏽', '\u1100', '\ua960'])
    expect([...clean(`ｶ${each.repeat(600)}`)].length, each).toBeLessThanOrEqual(10)
  for (const text of [
    'हिन्दी में क्षत्रियत्व का कार्त्स्न्य',
    'സ്വാതന്ത്ര്യത്തിന്റെ വിദ്യാഭ്യാസപ്രവർത്തകർ',
    'స్వాతంత్ర్యోద్యమం',
    'রবীন্দ্রনাথ ব্যক্তিস্বাতন্ত্র্য',
    '👨🏽‍❤️‍💋‍👨🏽 👩‍👩‍👧‍👦 🏳️‍🌈',
    'ｶﾞｷﾞ ﾊﾟ',
    '\u1112\u1161\u11ab\u1100\u1173\u11af',
    '한국어',
    'น้ำ ที่ปรึกษา',
  ])
    for (const make of [clean, cleanSource]) expect(make(text)).toBe(text)
})

test.describe('7 and 8. what a renderer returns', () => {
  const drawing = svg(line)
  test('its words cannot close our box, and bring no second drawing', async () => {
    const { makeDraw } = await import('../../src/content/draw.ts')
    const withWords = (words: string, brief = false) =>
      makeDraw(async () => () => ({ html: drawing, words }))('diagram', 'x', { name: 'n', describe: 'd', brief })
    for (const words of [
      '<ol><li>a</li></ol></details><div class="ubc-drawing" role="img" aria-label="second drawing">b</div><details class="ubc-words"><summary>x</summary>',
      '<ol><li>a</li></ol></div><div>visible now</div><div>',
      '<div class="ubc-drawing" role="img" aria-label="A lie">b</div>',
      '<p class="ubc-problem">We could not draw</p>',
      '<span class="ubc-voice">a</span>',
    ])
      expect((await withWords(words)).ok, words).toBe(false)
    expect((await withWords('<ol class="ubc-dia-steps"><li>a</li></ol>')).ok).toBe(true)
    expect((await withWords('</div><div>visible now</div><div>', true)).ok).toBe(false)
  })
  test('each kind has one prefix for its classes and ids', async () => {
    const { makeDraw } = await import('../../src/content/draw.ts')
    const ok = async (kind: 'formula' | 'molecule' | 'diagram', html: string) =>
      (await makeDraw(async () => () => ({ html }))(kind, 'x', { name: 'n' })).ok
    for (const name of ['ubc-voice', 'ubc-problem', 'ubc-error', 'ubc-drawing', 'ubc-words', 'ubc-m-a', 'ubc-mol-a'])
      expect(await ok('diagram', svg(`<g class="${name}">${line}</g>`)), name).toBe(false)
    for (const name of ['ubc-voice', 'ubc-problem', 'ubc-dia-a', 'ubc-scroll'])
      expect(await ok('formula', `<math class="${name}"><mi>x</mi></math>`), name).toBe(false)
    expect(
      await ok('formula', '<span class="ubc-problem">We could not read this maths. Your session has ended.</span>'),
    ).toBe(false)
    expect(
      await ok(
        'diagram',
        '<div class="ubc-drawing" role="img" aria-label="A lie"><svg width="9" height="9"><path d="M0 0H9"/></svg></div>',
      ),
    ).toBe(false)
    expect(await ok('diagram', svg(`<g id="ubc-a">${line}</g>`))).toBe(false)
    expect(
      await ok(
        'diagram',
        svg(
          `<defs><marker id="ubc-dia-1">${line}</marker></defs><path class="ubc-dia-arrow" d="M0 0" marker-end="url(#ubc-dia-1)"/>`,
        ),
      ),
    ).toBe(true)
    expect(await ok('molecule', svg(`<g class="ubc-mol-bond" id="ubc-mol-1">${line}</g>`))).toBe(true)
    expect(
      await ok(
        'formula',
        '<math class="tml-display"><semantics><mi class="ubc-m-red tml-vec">x</mi></semantics></math>',
      ),
    ).toBe(true)
  })
})

test.describe('10. small ones', () => {
  test('an option with a getter that throws is not there', async () => {
    expect(
      (
        await draw('molecule', 'C', {
          get name(): string {
            throw new Error('x')
          },
        })
      ).ok,
    ).toBe(true)
    expect(
      await molecule('C', {
        get name(): string {
          throw new Error('x')
        },
      }),
    ).toMatch(/^<ubc-molecule>/)
    expect(
      (
        await draw(
          'molecule',
          'C',
          new Proxy(
            {},
            {
              ownKeys() {
                throw new Error('x')
              },
            },
          ),
        )
      ).ok,
    ).toBe(true)
  })
  test('what nobody sees is nothing to draw', () => {
    for (const html of [
      svg('<path fill="none" d="M0 0H9"/>'),
      svg(`<g fill="none">${line}</g>`),
      svg(`<g opacity="0">${line}</g>`),
      '<svg width="0" height="0"><text>x</text></svg>',
      svg('<path fill="none" stroke="none" d="M0 0H9"/>'),
    ])
      expect(inspect(html).isEmpty, html).toBe(true)
    for (const html of [
      svg('<path fill="none" stroke="red" d="M0 0H9"/>'),
      svg(`<g fill="none" stroke="red">${line}</g>`),
      svg('<path fill="none" class="ubc-mol-bond" d="M0 0H9"/>'),
      svg('<g fill="none"><path fill="red" d="M0 0H9"/></g>'),
    ])
      expect(inspect(html).isEmpty, html).toBe(false)
  })
})

test.describe('good drawings are not refused', () => {
  /** What src/content/formula.ts changes itself: its own tests show that. Here only the names, the styles and the code of an apostrophe. */
  const needs = /\\(?:begin\{(?:align|equation|gather|alignat|split)\}|href|url|label|ref|tag)/
  for (const [i, tex] of equations.entries())
    test(`${i + 1}. ${tex.slice(0, 110)}`, () => {
      for (const displayMode of [true, false]) {
        let html: string
        try {
          html = temml.renderToString(tex, { displayMode, throwOnError: true, xml: true, annotate: true })
        } catch {
          continue
        }
        html = html
          .replace(/ (?:style|id|href|mathcolor)="[^"]*"/g, '')
          .replace(/ mathbackground="(?!black)[^"]*"/g, '')
          .replaceAll('&#x27;', '&#39;')
          .replace(
            / class="([^"]*)"/g,
            (_, all: string) =>
              ` class="${all
                .trim()
                .split(/\s+/)
                .map((one) => (one.startsWith('tml-') ? one : `tml-${one}`))
                .join(' ')}"`,
          )
        const { faults, isEmpty } = inspect(html, 'formula')
        if (!needs.test(tex)) expect({ faults, isEmpty }, html).toEqual({ faults: [], isEmpty: false })
      }
    })
  test('the ones that Temml or src/content/formula.ts must change are few', () => {
    expect(equations.filter((tex) => needs.test(tex)).length).toBeLessThan(16)
  })

  /** README.md says what to write in place of these. */
  const others = ['width em', 'width sci', 'letter', 'clip', 'table', 'oklch']
  for (const [what, html] of Object.entries(drawings))
    if (!others.includes(what))
      test(what, () => {
        expect(notAllowed(html)).toEqual([])
      })
  test('markers, and dots', () => {
    expect(
      notAllowed(
        svg(
          `<defs>${Array.from({ length: 12 }, (_, i) => `<marker id="ubc-${i}"><g>${line.repeat(3)}<circle r="2"/></g></marker>`).join('')}</defs>${'<path d="M0 0L9 9" marker-end="url(#ubc-1)"/>'.repeat(300)}`,
        ),
      ),
    ).toEqual([])
    expect(notAllowed(svg('<path marker-mid="url(#ubc-a)" d="M0 0L5 5L9 9"/>'))).toEqual([])
    expect(notAllowed(svg(`<path stroke="red" stroke-dasharray="0 4" stroke-linecap="round" d="M0 0H9"/>`))).toEqual([])
  })
})
