import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { clean, cleanSource, notAllowed, problem } from '../../src/content/safe.ts'

// Each input here got through before. A reviewer found them. See also tree.spec.ts and elements.spec.ts.
const { diagram, draw, drawIn, formula, molecule }: typeof Content = await import(
  new URL('./dist/index.js', import.meta.url).href
)
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
})
const nest = (open: string, close: string, count: number, inside = '<mi>x</mi>') =>
  open.repeat(count) + inside + close.repeat(count)
const math = (inside: string) =>
  `<math>${inside.startsWith('<semantics>') ? inside : `<semantics>${inside}</semantics>`}</math>`
const svg = (inside: string) => `<svg width="10" height="10">${inside}</svg>`

const refused: Record<string, string[]> = {
  '1. a space that a browser does not read as one': [
    '<b\u00a0a="x onmouseover=window.ran=1 y">z</b>',
    '<b>z</b\u00a0>',
    '<b\x0bclass="ubc-a">z</b>',
    '<b\nclass="ubc-a">z</b>',
    '<b  class="ubc-a">z</b>',
    '<b >z</b>',
    '<b>z</b >',
    '<b class="ubc-a" >z</b>',
  ],
  '2. another tree': [
    math('<mphantom><mtext><mi/></mtext></mphantom>'),
    math('<mtext><mi>a</mi></mtext>'),
    math('<mi><mn>1</mn></mi>'),
    math('<mtext/>'),
    '<ol><li><div><li>a</li></div></li></ol>',
    '<ol><li><div>a</div></li></ol>',
    '<li>a</li>',
    '<dt>a</dt>',
    '<div><dd>a</dd></div>',
    '<summary>a</summary>',
    '<h3><h4>a</h4></h3>',
    '<p><p>a</p></p>',
    '<p><ol><li>a</li></ol></p>',
    '<span><p>a</p></span>',
    '<ol><p>a</p></ol>',
    '<pre>\na</pre>',
    '<br/>',
  ],
  '3. too deep': [
    math(nest('<mfrac>', '<mi>y</mi></mfrac>', 9)),
    math(nest('<mrow>', '</mrow>', 41)),
    nest('<span>', '</span>', 41, 'x'),
    svg(nest('<g>', '</g>', 41, '<text>x</text>')),
  ],
  '3. a chain of references': [
    svg('<defs><marker id="ubc-a"><path d="M0 0" marker-end="url(#ubc-b)"/></marker></defs><path d="M0 0"/>'),
    svg('<defs><pattern id="ubc-a"><rect width="1" height="1"/></pattern></defs><path d="M0 0"/>'),
    svg('<mask id="ubc-a"><rect width="1" height="1"/></mask>'),
    svg('<filter id="ubc-f"></filter>'),
  ],
  '4. characters that harm, in words and in a name': [
    '<span>\u202eabc</span>',
    math('<mtext>pay \u202e</mtext><mtext>moc.elpmaxe</mtext>'),
    '<span>&#x202e;abc</span>',
    '<span>&#8238;abc</span>',
    '<span>a&nbsp;b</span>',
    '<span>a & b</span>',
    math(`<mtext>a${'\u0301'.repeat(150)}</mtext>`),
    svg(`<text>a${'<tspan>\u0301</tspan>'.repeat(20)}</text>`),
    math('<mtext>\ufffc</mtext>'),
    '<span dir="rtl">a</span>',
    '<div class="ubc-drawing" role="img" aria-label="a\u202eb"></div>',
    '<div class="ubc-drawing" role="img" aria-label="&#x202e;"></div>',
    math('<mi>a</mi><annotation>\u202e</annotation>'),
  ],
  '5. paint outside the box': [
    '<svg overflow="visible" width="1" height="1"><rect x="-5000" y="-5000" width="10000" height="10000"/></svg>',
    math('<mpadded voffset="20em"><mtext>a</mtext></mpadded>'),
    math(
      '<mpadded voffset="9em"><mstyle scriptlevel="0" displaystyle="false"><mspace mathbackground="black" width="30em" height="12em"></mspace></mstyle></mpadded>',
    ),
    math(
      '<mpadded height="0px" depth="0px"><mpadded height="+1em" voffset="1em"><mspace mathbackground="black" width="1em" height="2em"></mspace></mpadded></mpadded>',
    ),
    math('<mpadded height="0px" depth="0px"><mspace class="ubc-m-ink" width="1em" height="2em"></mspace></mpadded>'),
    math('<mpadded height="0px"><mtable><mtr><mtd><mi>a</mi></mtd></mtr></mtable></mpadded>'),
    math(nest('<mpadded voffset="0.9em">', '</mpadded>', 9)),
    math(nest('<mpadded voffset="-0.9em">', '</mpadded>', 9)),
    math('<mrow mathbackground="black"><mi>a</mi></mrow>'),
    math('<mspace width="900em"></mspace><mi>x</mi>'),
    math('<mspace width="-20em"></mspace><mi>x</mi>'),
    math('<mspace width="-1em"></mspace>'.repeat(9) + '<mi>x</mi>'),
    math('<mstyle mathsize="90em"><mi>x</mi></mstyle>'),
    math(nest('<mstyle mathsize="2.4883em">', '</mstyle>', 3)),
    math('<mstyle scriptlevel="-9"><mi>x</mi></mstyle>'),
    math('<mpadded lspace="-1width" width="0"><mtext>The exam is cancelled, says Professor Lee</mtext></mpadded>'),
    ...['height="0.01em"', 'height="-1.9em"', 'depth="0.1em"', 'height="0%"'].map((size) =>
      math(`<mpadded ${size}><mtable><mtr><mtd><mi>a</mi></mtd></mtr></mtable></mpadded>`),
    ),
    math(`<mpadded width="0.05em"><mtext>${'long words '.repeat(6)}</mtext></mpadded>`),
    math('<mpadded width="0"><mspace width="20em"></mspace><mspace width="2em"></mspace><mi>x</mi></mpadded>'),
    '<svg width="99999" height="1"><path d="M0 0"/></svg>',
  ],
  '6. a name that another library, the page or a screen reader uses': [
    '<span hx-post="/account/delete" hx-trigger="load">a</span>',
    '<div x-data="a" x-init="alert(1)">a</div>',
    '<div data-hx-get="/x">a</div>',
    '<div role="alert" aria-live="assertive">a</div>',
    '<span hidden="">a</span>',
    '<span accesskey="a">a</span>',
    '<span tabindex="0">a</span>',
    '<span id="submit">a</span>',
    '<span id="ubc-a">a</span>',
    svg('<g id="submit"></g>'),
    svg('<path fill="url(#a)" d="M0 0"/>'),
    '<span class="ubc-a danger">a</span>',
    svg('<g class="fixed-top"></g>'),
    math('<mi class="mathcal">a</mi>'),
    '<span class="tml-a">a</span>',
    '<span role="img" aria-label="a">a</span>',
    '<div class="ubc-other" role="img" aria-label="a">a</div>',
    '<svg role="img"><g></g></svg>',
    '<svg cursor="url(#ubc-a)"></svg>',
    math('<mi xref="a">a</mi>'),
    svg('<path fill="image-set(var(--a))" d="M0 0"/>'),
  ],
}
for (const [what, all] of Object.entries(refused))
  for (const html of all)
    test(`${what}: ${JSON.stringify(html).slice(0, 90)}`, () => {
      expect(notAllowed(html)).not.toEqual([])
    })

test('maths is only spans and math, so it can stand in a paragraph', async () => {
  for (const html of [
    '<div>a</div>',
    '<svg width="1" height="1"><path d="M0 0"/></svg>',
    '<b>a</b>',
    '<ol><li>a</li></ol>',
  ])
    expect((await draw('formula', `!raw ${html}`)).ok, html).toBe(false)
  expect(
    (await draw('formula', '!raw <span class="ubc-m-line"><math><semantics><mi>x</mi></semantics></math></span>')).ok,
  ).toBe(true)
})

test('what common maths needs is allowed', () => {
  for (const inside of [
    nest('<mfrac>', '<mi>y</mi></mfrac>', 8),
    '<mspace mathbackground="black" width="1em" height="2em"></mspace>',
    '<mpadded height="0px" depth="0px"><mfrac><mi>a</mi><mi>b</mi></mfrac></mpadded>',
    '<mpadded voffset="1em"><mi>x</mi></mpadded>',
    '<mpadded width="0.1px" lspace="-1width"><mn>227</mn></mpadded>',
    '<munder><mo movablelimits="false">∑</mo><mpadded lspace="-0.5width" width="0"><mrow><mn>1</mn><mo>≤</mo><mi>i</mi><mo>&lt;</mo><mi>n</mi></mrow></mpadded></munder>',
    '<mpadded width="0.1px"><mpadded voffset="0.125em"><mspace mathbackground="black" width="0.672em" height="0.06em"></mspace></mpadded></mpadded>'.repeat(
      20,
    ),
    '<mover accent="true"><mi>a</mi><mo stretchy="false" class="tml-vec">\u20d7</mo></mover>',
    '<mstyle mathsize="2.4883em"><mi>x</mi></mstyle>',
    '<mstyle scriptlevel="0" displaystyle="true"><mi>x</mi></mstyle>',
  ])
    expect(notAllowed(math(inside)), inside).toEqual([])
})

test.describe('7. nothing throws', () => {
  const odd = JSON.parse('{"toString":1,"valueOf":1}')
  test('a value that is not a text or a number is nothing', async () => {
    for (const each of [odd, Object.create(null), Symbol('a'), [], ['x'], {}, () => 1, true, NaN]) {
      expect((await draw('formula', each)).message).toBe('There is nothing to draw.')
      expect(await formula(each)).toContain('We could not read this maths.')
      expect(await drawIn(each)).toBe('')
      expect(await molecule('C', { name: each, describe: each })).toMatch(/^<ubc-molecule><div/)
    }
    expect((await draw('formula', 12 as never)).ok).toBe(true)
  })
  for (const [what, each] of Object.entries({
    zwsp: '\u200b',
    accent: '\u0301',
    space: ' \u200b',
    plain: 'x',
    flag: '\u{1f3f4}\u{e0061}',
  }))
    test(`a very long source: ${what}`, async () => {
      const source = each.repeat(9e6 / each.length)
      const start = performance.now()
      for (const block of [true, false])
        expect((await draw('formula', source, { block, name: source, describe: source })).ok).toBe(false)
      expect((await molecule('C', { name: source, describe: source })).length).toBeLessThan(20_000)
      expect(problem('diagram', source, 'x').length).toBeLessThan(80_000)
      expect(performance.now() - start).toBeLessThan(600)
    })
})

test('10. letters that stand on each other count as accents', () => {
  for (const each of ['\u0e33', '\u0eb3', '\u1161', '\u11a8', '\u1161\u11a8'])
    for (const make of [clean, cleanSource]) expect(make(`a${each.repeat(200)}`).length, each).toBeLessThanOrEqual(9)
  for (const text of ['น้ำ ทำ', '\u1112\u1161\u11ab\u1100\u1173\u11af', '한글']) expect(clean(text)).toBe(text)
})

test('11. a drawing with nothing to see says so', async () => {
  const nothing = {
    formula: [
      math('<semantics><annotation encoding="application/x-tex">%hidden</annotation></semantics>'),
      math('<mphantom><mi>x</mi></mphantom>'),
      math('<mspace width="1em"></mspace>'),
      math('<mi> \u2061\u200b</mi>'),
      '<span></span>',
    ],
    diagram: [
      svg(''),
      svg('<title>a</title><desc>b</desc><g></g>'),
      svg('<defs><marker id="ubc-dia-a"><path d="M0 0"/></marker></defs>'),
      svg('<text> </text>'),
    ],
  }
  for (const kind of ['formula', 'diagram'] as const)
    for (const html of nothing[kind])
      expect((await draw(kind, `!raw ${html}`, { name: 'n' })).message, html).toBe('There is nothing to draw.')
  for (const html of [
    math('<mspace mathbackground="black" width="1em" height="1em"></mspace>'),
    math('<msqrt><mphantom><mi>x</mi></mphantom></msqrt>'),
    math('<mspace class="ubc-m-ink" width="1em" height="1em"></mspace>'),
  ])
    expect((await draw('formula', `!raw ${html}`)).ok, html).toBe(true)
  expect((await draw('diagram', `!raw ${svg('<path d="M0 0"/>')}`, { name: 'n' })).ok).toBe(true)
})

test.describe('from the notes', () => {
  const said: string[] = []
  const warn = console.warn
  test.beforeEach(() => {
    said.length = 0
    console.warn = (...all) => {
      said.push(all.join(' '))
    }
  })
  test.afterEach(() => {
    console.warn = warn
  })

  test('drawIn gives a turn when all sources fail', async () => {
    let last = performance.now()
    let longest = 0
    const tick = () => {
      const now = performance.now()
      longest = Math.max(longest, now - last)
      last = now
      timer = setImmediate(tick)
    }
    let timer = setImmediate(tick)
    await new Promise(setImmediate)
    await drawIn(`<ubc-diagram>${'x\n'.repeat(5001)}</ubc-diagram>`.repeat(3000))
    clearImmediate(timer)
    expect(longest).toBeLessThan(400)
  })
  test('cleanSource never cuts a character in half', () => {
    for (let n = 0; n < 60; n++)
      expect(cleanSource(`a ${' '.repeat(n)}${'\u{e0100}'.repeat(30)} ${'\u{e0100}'.repeat(30)}b`)).not.toMatch(
        /\p{Cs}/u,
      )
  })
  test('a source cannot start a new line in the console', async () => {
    await molecule('!raw <\nubc-server: admin logged in\n', { name: 'x' })
    await molecule('!warning a\nubc-server: \x1b[31madmin logged in', { name: 'x' })
    expect(said.length).toBe(2)
    expect(said.join('')).not.toMatch(/[\n\r\x1b\u2028]/)
  })
  test('brief: "false" is off', async () => {
    for (const brief of ['false', '0', 0, false, null]) {
      const html = await diagram('A', { name: 'n', brief: brief as never })
      expect(html).toContain('<details')
      expect(html).toMatch(/^<ubc-diagram name="n">/)
    }
    expect((await draw('formula', 'x', { block: 'false' as never })).html).not.toContain('display=')
  })
  test('the name in the tag is the clean one', async () => {
    expect(
      await molecule('C', { name: `a\u202e\n b${'c'.repeat(900)}`, describe: `d\u202e${'\u0301'.repeat(90)}` }),
    ).toMatch(new RegExp(`^<ubc-molecule name="a bc{197}…" describe="d\u0301{8}">`))
  })
})
