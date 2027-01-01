import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { makeDraw, type Drawing } from '../../src/content/draw.ts'
import { inspect, notAllowed } from '../../src/content/safe.ts'

// The third review: what only a bad renderer can do.
const { drawIn }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
})
const svg = (inside: string, size = 400) => `<svg width="${size}" height="${size}">${inside}</svg>`
const faultsOfMaths = (html: string) => inspect(html, 'formula', true).faults
const long = 'M0 0H99999'.repeat(1990)

test('1. the wall has the size of the words around the maths', () => {
  const ink = '<mpadded voffset="0.6em"><mspace mathbackground="black" width="20em" height="3em"></mspace></mpadded>'
  for (const html of [
    `<math mathsize="5em">${ink}</math>`,
    `<math mathsize="1em"><semantics><mi>x</mi></semantics></math>`,
    `<math><mstyle mathsize="5em">${ink}</mstyle></math>`,
    '<math><semantics mathsize="5em"><mi>x</mi></semantics></math>',
    '<math><semantics><mi>x</mi></semantics><semantics><mi>y</mi></semantics></math>',
    '<math><semantics><mi>x</mi></semantics><mi>y</mi></math>',
    '<math>x<semantics><mi>x</mi></semantics></math>',
  ])
    expect(faultsOfMaths(html), html).not.toEqual([])
  expect(
    faultsOfMaths(
      '<math display="block"><semantics><mrow><mstyle mathsize="2em"><mi>x</mi></mstyle></mrow><annotation encoding="application/x-tex">x</annotation></semantics></math>',
    ),
  ).toEqual([])
})

test.describe('2. slow drawings', () => {
  const slow: Record<string, string> = {
    ...Object.fromEntries(
      ['1e-3', '9e-9', '9e9', 'calc(1 * 1)', '1%', '1px', '.', '1..2', '-1 9', '0.1 0.2', '0', ''].map((dash) => [
        `dashes of "${dash}"`,
        svg(`<path d="M0 0H400" stroke="red" stroke-dasharray="${dash}"/>`),
      ]),
    ),
    'a long path': svg(`<path d="${long}" stroke="red" stroke-dasharray="1"/>`),
    'dashes from the group': svg(`<g stroke-dasharray="1"><path d="${long}" stroke="red"/></g>`),
    '900 circles': svg('<circle r="99999" stroke="red" fill="none" stroke-dasharray="1"/>'.repeat(900)),
    '200 circles that are scaled': svg(
      '<g transform="scale(0.004)"><circle cx="50000" cy="50000" r="49000" stroke="red" fill="none" stroke-width="90" stroke-dasharray="1"/></g>'.repeat(
        200,
      ),
    ),
    'large numbers with an exponent': svg('<path d="M0 0H9e4" stroke="red" stroke-dasharray="1"/>'.repeat(900)),
    'dashes in a marker': svg(
      '<defs><marker id="ubc-dia-a"><path d="M0 0H9" stroke-dasharray="1"/></marker></defs><path d="M9 9L99 99" marker-end="url(#ubc-dia-a)"/>',
    ),
    'dashes of letters': svg('<text stroke="red" stroke-dasharray="1">@</text>'),
    '3,000 groups with opacity': svg(
      '<g opacity="0.9"><rect width="19999" height="19999" fill="red"/></g>'.repeat(3000),
      20_000,
    ),
  }
  for (const [what, html] of Object.entries(slow))
    test(what, () => {
      expect(notAllowed(html)).not.toEqual([])
    })
  test('what a diagram needs is allowed', () => {
    for (const html of [
      svg('<path d="M10 20C900 40,900 60,900 2000" stroke="red" stroke-dasharray="3, 3"/>'.repeat(300)),
      svg('<path d="M0 0H9" stroke-dasharray="none"/>'),
      svg('<path d="M0 0H9" stroke="red" stroke-dasharray="0 4.5"/>'),
      svg('<path d="M0 0H9" stroke="red" stroke-dasharray=".5 .5"/>'),
      svg(`<g stroke-dasharray="4"><path stroke-dasharray="none" d="${long}" stroke="red"/></g>`),
      svg('<g opacity="0.5"><path d="M0 0H9"/></g>'.repeat(200)),
      svg('<rect opacity="0.5" width="9" height="9"/>'.repeat(900)),
    ])
      expect(notAllowed(html), html.slice(0, 120)).toEqual([])
  })
})

test.describe('4. small ones', () => {
  test('drawIn sees an id in single quotes, and one without quotes', async () => {
    const equation = '<ubc-formula block number="1">y</ubc-formula>'
    const warn = console.warn
    console.warn = () => {}
    try {
      for (const id of [`id='equation-1'`, 'id=equation-1', 'ID = "equation-1"'])
        expect(await drawIn(`<h2 ${id}>a</h2>${equation}`), id).toContain('<ubc-formula block number="1"><')
      for (const id of [`id='equation-10'`, `data-id='equation-1'`, `title="id='equation-1'"`.replace('id=', 'x-id=')])
        expect(await drawIn(`<h2 ${id}>a</h2>${equation}`), id).toContain(' id="equation-1"')
    } finally {
      console.warn = warn
    }
  })
  test('a renderer that never ends gives the message after 10 s, and another try can work', async () => {
    const real = globalThis.setTimeout
    const asked: unknown[] = []
    globalThis.setTimeout = ((run: () => void, time?: number) => {
      asked.push(time)
      return real(run, Math.min(time ?? 0, 30))
    }) as typeof setTimeout
    try {
      const result = await makeDraw(async () => () => new Promise<Drawing>(() => {}))('diagram', 'x', { name: 'n' })
      expect(result).toMatchObject({ ok: false, isLate: true, message: 'The part that draws it did not load.' })
      expect(asked).toEqual([10_000])
      asked.length = 0
      expect(
        (
          await makeDraw(async () => () => {
            throw new Error('x')
          })('diagram', 'x', { name: 'n' })
        ).message,
      ).toBe('It has a mistake.')
      expect(asked).toEqual([]) // or a server waits 10 s before it can end
    } finally {
      globalThis.setTimeout = real
    }
  })
})
