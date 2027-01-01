import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'

const { drawIn, molecule }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)

/** The attributes of the first tag, as a browser reads them. */
const attributesOf = (html: string) =>
  new Map(
    [...html.slice(0, html.search(/>/)).matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|([^\s"'>]+)))?/g)]
      .slice(1)
      .map(([, name = '', value, bare]) => [name, value ?? bare ?? '']),
  )

test.describe('drawIn, and words that look like an attribute', () => {
  const words = ' onclick=alert(1) y'
  for (const [what, html, name] of [
    ['a molecule', `<ubc-molecule name="x look=" describe="${words}" look="Board">CCO</ubc-molecule>`, 'describe'],
    [
      'a molecule with the right look',
      `<ubc-molecule describe="x look=" name="${words}" look="board">CCO</ubc-molecule>`,
      'name',
    ],
    ['maths', `<ubc-formula block describe="x look=" name="${words}" look="Board">x</ubc-formula>`, 'name'],
    [
      'maths with an id of ours',
      `<ubc-formula block describe="x id=" name="${words}" id="equation-1" data-ubc-id="equation-1" number="1">x</ubc-formula>`,
      'name',
    ],
    [
      'maths with a mark of ours',
      `<ubc-formula block describe="x data-ubc-id=" name="${words}" id="equation-1" data-ubc-id="equation-1" number="1">x</ubc-formula>`,
      'name',
    ],
  ] as const) {
    test(`they stay words: ${what}`, async () => {
      const found = attributesOf(await drawIn(html))
      expect([...found.keys()]).not.toContain('onclick')
      expect(found.get(name)).toBe(words)
    })
  }

  test('a look still gets its exact name, and our old id goes', async () => {
    expect(await drawIn('<ubc-molecule name="A" look="Board">CCO</ubc-molecule>')).toMatch(
      /^<ubc-molecule name="A" look="board">/,
    )
    expect(
      await drawIn(
        '<ubc-formula block id="equation-1" data-ubc-id="equation-1" number="2" look="Board">x</ubc-formula>',
      ),
    ).toMatch(/^<ubc-formula block number="2" look="board" id="equation-2" data-ubc-id="equation-2">/)
  })

  // Each setting of a molecule, with words that try to leave their quotation marks. `molecule()` gets them as they are, `drawIn` escaped.
  const known = ['name', 'describe', 'brief', 'look', 'mark', 'hydrogens', 'stereo', 'colors', 'caption', 'open']
  const texts = known.filter((each) => !['brief', 'hydrogens', 'stereo', 'colors', 'open'].includes(each))
  const bad = [
    'x" onclick="alert(1)',
    "x' onclick='alert(1)",
    'x look=',
    ' onclick=alert(1) y',
    '"><img src=x onerror=alert(1)>',
    'board" onclick="alert(1)',
    '2-4" onclick="alert(1)',
    'name" onclick="alert(1)',
    '&quot; onclick=&quot;alert(1)',
    'x look="board" onclick="alert(1)',
  ]
  const escaped = (text: string) =>
    text.replace(/[&<>"']/g, (each) =>
      `&#${each.charCodeAt(0)};`
        .replace('&#38;', '&amp;')
        .replace('&#60;', '&lt;')
        .replace('&#62;', '&gt;')
        .replace('&#34;', '&quot;'),
    )
  // Each of these words is a mistake that a developer hears of. Here that is only noise.
  const say = console.warn
  test.beforeAll(() => {
    console.warn = () => {}
  })
  test.afterAll(() => {
    console.warn = say
  })
  test('no setting of a molecule makes an attribute that is not ours', async () => {
    for (const setting of known)
      for (const words of bad)
        for (const other of texts) {
          const made = await molecule('CCO', {
            name: 'Ethanol',
            look: 'board',
            [setting]: words,
            [other]: words,
          } as never)
          expect(
            [...attributesOf(made).keys()].filter((each) => !known.includes(each)),
            `molecule(), ${setting} and ${other}: ${words}`,
          ).toEqual([])
          const pair = other === setting ? '' : ` ${other}="${escaped(words)}"`
          const drawn = await drawIn(
            `<ubc-molecule ${setting}="${escaped(words)}"${pair}${[setting, other].includes('look') ? '' : ' look="Board"'}>CCO</ubc-molecule>`,
          )
          expect(
            [...attributesOf(drawn).keys()].filter((each) => !known.includes(each)),
            `drawIn, ${setting} and ${other}: ${words}`,
          ).toEqual([])
          for (const html of [made, drawn]) expect(html).not.toMatch(/<img|<script/)
        }
  })
})
