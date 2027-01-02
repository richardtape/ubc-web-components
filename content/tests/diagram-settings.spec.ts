import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { escape, notAllowed, unescape } from '../../src/content/safe.ts'
import {
  diagramAttributes,
  diagramChoiceOf,
  diagramLookOf,
  exactDiagram,
  directionOf,
  faultOfDiagram,
  writtenSwitch,
} from '../../src/content/settings.ts'
import { open } from './open.ts'

const { diagram, draw, drawIn, formula }: typeof Content = await import(
  new URL('./dist/index.js', import.meta.url).href
)

const picture = (name: string, wide: number, box = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" class="ubc-dia-pic ${name}" viewBox="0 0 ${wide} 160" width="${wide}" height="160"><g class="ubc-dia-node${box}"><rect x="1" y="1" width="80" height="40" fill="var(--_dia-box)"/><text x="8" y="24">Valid?</text><g class="ubc-dia-number"><circle cx="80" cy="8" r="8"/><text x="80" y="12" font-size="10">1</text></g></g></svg>`
const pictures = (box = '') =>
  picture('ubc-dia-written ubc-dia-from-20', 320, box) + picture('ubc-dia-narrow ubc-dia-below-20', 160, box)
const list = '<ol class="ubc-dia-list"><li><b>Valid?</b>: nothing follows</li></ol>'

// What draw.ts makes, part by part, as in the contract of plans/2026-12-24-diagram.md.
const all = (...parts: string[]) => `<div class="ubc-diagram-all">${parts.join('')}</div>`
const side = (...parts: string[]) => `<div class="ubc-side">${parts.join('')}</div>`
const caption = '<p class="ubc-caption">A &amp; B</p>'
const scroll = (name = 'A &amp; B') =>
  `<div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="${name}">${pictures()}</div></div>`
const describe = '<p class="ubc-describe">Why &lt;b&gt;.</p>'
const note = '<p class="ubc-note" lang="en">One &lt;line&gt; is long.</p>'
const words = (open = '', name = 'A &amp; B') =>
  `<details class="ubc-words"${open}><summary><span lang="en">Read as text:</span> ${name}</summary><p class="ubc-made" lang="en">This text was made from the drawing&#39;s source. No person has checked it.</p>${list}</details>`
const voice = (...parts: string[]) => `<div class="ubc-voice">${parts.join('')}</div>`
const named = { name: 'A & B' }
const noted = '!noted One <line> is long.'

/** The attributes of the first tag, as a browser reads them: the rules of the HTML standard for a start tag. The first of two with one name wins. */
function attributesOf(html: string): { names: string[]; values: Record<string, string>; rest: string } {
  const names: string[] = []
  const values: Record<string, string> = {}
  let at = html.indexOf('<ubc-') + /<[a-z-]+/.exec(html.slice(html.indexOf('<ubc-')))![0].length
  const is = (letters: RegExp) => at < html.length && letters.test(html[at]!)
  for (;;) {
    while (is(/[ \t\n\f\r/]/)) at++
    if (at >= html.length || html[at] === '>') break
    const from = at++ // also a "=" can start a name
    while (is(/[^ \t\n\f\r/>=]/)) at++
    const name = html.slice(from, at).toLowerCase()
    while (is(/[ \t\n\f\r]/)) at++
    let value = ''
    if (html[at] === '=') {
      at++
      while (is(/[ \t\n\f\r]/)) at++
      const quote = is(/["']/) ? html[at++]! : ''
      const start = at
      while (at < html.length && (quote ? html[at] !== quote : is(/[^ \t\n\f\r>]/))) at++
      value = html.slice(start, at)
      if (quote) at++
    }
    names.push(name)
    values[name] ??= unescape(value)
  }
  return { names, values, rest: html.slice(at + 1) }
}

/** With no description, a screen reader hears the list, and first that nobody checked it. */
const unchecked = `<p class="ubc-made" lang="en">This text was made from the drawing&#39;s source. No person has checked it.</p>`

test.describe('on a server', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'no page')
  })
  let said: string[] = []
  const warn = console.warn
  test.beforeEach(() => {
    said = []
    console.warn = (...words) => {
      said.push(words.join(' '))
    }
  })
  test.afterEach(() => {
    console.warn = warn
  })

  const forms: [string, string, Content.Options, string][] = [
    ['nothing but a name', '!fixed', named, all(caption, scroll(), side(words()))],
    ['a description', '!fixed', { ...named, describe: 'Why <b>.' }, all(caption, scroll(), side(describe, words()))],
    ['a note', noted, named, all(caption, scroll(), side(note, words()))],
    [
      'a description and a note',
      noted,
      { ...named, describe: 'Why <b>.' },
      all(caption, scroll(), side(describe, note, words())),
    ],
    [
      'the words first',
      noted,
      { ...named, describe: 'Why <b>.', wordsFirst: true },
      all(caption, side(describe, note, words()), scroll()),
    ],
    ['no caption', '!fixed', { ...named, caption: false }, all(scroll(), side(words()))],
    [
      'no caption, and the words first',
      '!fixed',
      { ...named, caption: false, wordsFirst: true },
      all(side(words()), scroll()),
    ],
    ['a list that is closed', '!fixed', { ...named, open: false }, all(caption, scroll(), side(words()))],
    ['a list that is open', '!fixed', { ...named, open: true }, all(caption, scroll(), side(words(' open=""')))],
    ['brief', '!fixed', { ...named, brief: true }, all(scroll(), voice(unchecked + list))],
    [
      'brief, with a description',
      '!fixed',
      { ...named, brief: true, describe: 'Why <b>.' },
      all(scroll(), voice('Why &lt;b&gt;.')),
    ],
    [
      'brief, with a description and a note',
      noted,
      { ...named, brief: true, describe: 'Why <b>.' },
      all(scroll(), voice('Why &lt;b&gt;. ', '<span lang="en">One &lt;line&gt; is long.</span>')),
    ],
    [
      'brief, with a caption',
      '!fixed',
      { ...named, brief: true, caption: true },
      all(caption, scroll(), voice(unchecked + list)),
    ],
    [
      'brief, with a list that is open',
      '!fixed',
      { ...named, brief: true, open: true },
      all(scroll(), voice(unchecked + list)),
    ],
    [
      'brief, and the words first',
      '!fixed',
      { ...named, brief: true, wordsFirst: true },
      all(voice(unchecked + list), scroll()),
    ],
    ['no name', '!fixed', {}, all(scroll('Flowchart, 1 box'), side(words('', 'Flowchart, 1 box')))],
    [
      'no name, with a caption',
      '!fixed',
      { caption: true },
      all(scroll('Flowchart, 1 box'), side(words('', 'Flowchart, 1 box'))),
    ],
  ]
  for (const [what, source, options, wanted] of forms)
    test(`the HTML of the contract: ${what}`, async () => {
      const { html, warnings } = await draw('diagram', source, options)
      expect(html).toBe(wanted)
      expect(notAllowed(html, 'diagram')).toEqual([])
      expect(warnings.filter((each) => !/has no (name|describe)/.test(each))).toEqual([])
    })
  test('parts with nothing in them are not there', async () => {
    const { html } = await draw('diagram', '!raw <svg width="9" height="9"><path d="M0 0H9"/></svg>', {
      ...named,
      wordsFirst: true,
    })
    expect(html).toBe(
      all(
        caption,
        '<div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="A &amp; B"><svg width="9" height="9"><path d="M0 0H9"/></svg></div></div>',
      ),
    )
  })
  test('a name in the source is a caption too', async () => {
    expect((await draw('diagram', '!named')).html).toContain(
      '<div class="ubc-diagram-all"><p class="ubc-caption">From &lt;b&gt;the source&lt;/b&gt;</p>',
    )
  })

  test('an empty name or description takes the one of the source, on each way, and a written one wins', async () => {
    const own = all(
      '<p class="ubc-caption">From &lt;b&gt;the source&lt;/b&gt;</p>',
      '<div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="From &lt;b&gt;the source&lt;/b&gt;"><span>a</span></div></div>',
      '<div class="ubc-side"><p class="ubc-describe">Words in the source</p>',
    )
    const start = own.slice(0, -'</div>'.length)
    for (const nothing of ['', ' ', null, undefined]) {
      const options = { name: nothing, describe: nothing } as never
      expect((await draw('diagram', '!named', options)).html.startsWith(start)).toBe(true)
      expect(await diagram('!named', options)).toContain(`<ubc-diagram>${start}`)
    }
    expect(await drawIn('<ubc-diagram>!named</ubc-diagram>')).toContain(start)
    expect(await drawIn('<ubc-diagram name="" describe="">!named</ubc-diagram>')).toContain(start)
    expect((await draw('diagram', '!named', { describe: '', brief: true })).html).toContain(
      voice('Words in the source'),
    )
    const mine = await drawIn('<ubc-diagram name="Mine" describe="My words">!named</ubc-diagram>')
    expect(mine).toContain('<p class="ubc-caption">Mine</p>')
    expect(mine).toContain('<p class="ubc-describe">My words</p>')
    expect(mine).not.toContain('the source<')
    expect(said).toEqual([])
  })

  test('maths and molecules do not read the settings of a diagram', async () => {
    const more = { wordsFirst: true, direction: 'up', current: 'A' } as const
    for (const own of [
      { name: 'n', describe: 'd' },
      { name: 'n', describe: 'd', brief: true },
      { name: 'n', open: true },
    ])
      expect((await draw('molecule', 'C', { ...own, ...more })).html).toBe((await draw('molecule', 'C', own)).html)
    expect((await draw('formula', 'x', { block: true, describe: 'd', caption: true, open: true, ...more })).html).toBe(
      '<span class="ubc-equation"><span class="ubc-scroll"><span class="ubc-line"><math display="block"><semantics><mrow><mtext>x</mtext></mrow></semantics></math></span></span></span><span class="ubc-voice">d</span>',
    )
    expect((await draw('molecule', 'C', { name: 'n', direction: 'x' as never })).warnings).toEqual([])
  })

  test('the renderer gets the direction and the box where the reader is', async () => {
    const asked = async (options: Content.Options) => (await draw('diagram', '!asked', { ...named, ...options })).html
    expect(await asked({ direction: ' Right ' as never, current: ' C ' })).toContain('<li>right C</li>')
    expect(await asked({ current: 3 as never })).toContain('<li>none 3</li>')
    expect(await asked({ current: 'a\u202e<b>' })).toContain('<li>none a&lt;b&gt;</li>')
    expect(await asked({ direction: 'sideways' as never, current: {} as never })).toContain('<li>none none</li>')
    expect((await draw('diagram', '!fixed', { ...named, current: 'A' })).html).toContain(
      'class="ubc-dia-node ubc-dia-current"',
    )
  })
  test('an unknown box or direction warns, and still draws', async () => {
    const { ok, warnings } = await draw('diagram', '!fixed', { ...named, current: 'Z', direction: 'sideways' as never })
    expect(ok).toBe(true)
    expect(warnings).toEqual([
      'has direction="sideways". Write down, up, right or left.',
      'has current="Z", but no box has this id.',
    ])
  })

  test('diagram() writes each setting on the element, and the element can read it back', async () => {
    const html = await diagram('!fixed', {
      ...named,
      look: 'board',
      current: 'A',
      direction: 'left',
      fit: 'scroll',
      open: false,
      wordsFirst: true,
      caption: false,
    })
    expect(html).toMatch(
      /^<ubc-diagram name="A &amp; B" look="board" current="A" direction="left" fit="scroll" open="false" words-first="" caption="false"><div class="ubc-diagram-all"><div class="ubc-side">/,
    )
    expect(await diagram('!fixed', { ...named, look: ' KEY ' as never, open: false })).toMatch(
      /^<ubc-diagram name="A &amp; B" look="key" open="false">/,
    )
    expect(await diagram('!fixed', { ...named, brief: true, caption: true })).toMatch(
      /^<ubc-diagram name="A &amp; B" brief="" caption="">/,
    )
    expect(said).toEqual([
      '<ubc-diagram> has no describe, so a screen reader reads the whole list. Write a short describe="…".',
    ])
  })
  test('diagram() with the look key opens the list, unless the app says no', async () => {
    expect(await diagram('!fixed', { ...named, look: 'key' })).toBe(
      `<ubc-diagram name="A &amp; B" look="key">${all(caption, scroll(), side(words(' open=""')))}</ubc-diagram>`,
    )
    expect(await diagram('!fixed', { ...named, open: true })).toBe(
      `<ubc-diagram name="A &amp; B" open="">${all(caption, scroll(), side(words(' open=""')))}</ubc-diagram>`,
    )
    expect(await diagram('!fixed', { ...named, look: 'key', open: false })).not.toContain(
      '<details class="ubc-words" open',
    )
    expect(await diagram('!fixed', { ...named, look: 'key', brief: true })).not.toContain('<details')
  })
  test('off is off: "false", "0", 0 and false. null and nothing are not written', async () => {
    for (const off of ['false', ' FALSE ', '0', 0, false]) {
      const html = await diagram('!fixed', { ...named, look: 'key', wordsFirst: off, caption: off, open: off } as never)
      expect(html).toBe(
        `<ubc-diagram name="A &amp; B" look="key" open="false" caption="false">${all(scroll(), side(words()))}</ubc-diagram>`,
      )
    }
    for (const nothing of [null, undefined])
      expect(
        await diagram('!fixed', {
          ...named,
          wordsFirst: nothing,
          caption: nothing,
          open: nothing,
          look: nothing,
          fit: nothing,
          direction: nothing,
          current: nothing,
        } as never),
      ).toBe(`<ubc-diagram name="A &amp; B">${all(caption, scroll(), side(words()))}</ubc-diagram>`)
  })
  test('a wrong look, fit or direction warns with the right ones, and is not written', async () => {
    const html = await diagram('!fixed', { ...named, look: 'lines', fit: 'wide', direction: 'TD' } as never)
    expect(html).toMatch(/^<ubc-diagram name="A &amp; B"><div/)
    expect(said).toEqual(
      [
        'has direction="TD". Write down, up, right or left.',
        'has look="lines". Write figure, key or board.',
        'has fit="wide". Write turn or scroll.',
      ].map((each) => `<ubc-diagram> ${each}`),
    )
  })
  test('hostile settings stay words', async () => {
    const bad = '"><img src=x onerror=a()>'
    const html = await diagram('!asked', {
      name: bad,
      look: bad,
      fit: bad,
      direction: bad,
      current: bad,
      open: bad,
      caption: bad,
      wordsFirst: bad,
      describe: bad,
    } as never)
    expect(html).not.toContain('<img')
    expect(html.split('>')[0]).toContain('current="&quot;')
  })

  // Each value is written correctly. A careless change of the tag makes attributes of the text in them. The order of the attributes is free.
  const click = 'x onclick=alert(1) tabindex=0 y'
  const ofId = (number: string) => ({ id: `equation-${number}`, 'data-ubc-id': `equation-${number}` })
  const tags: [string, string, Record<string, string>][] = [
    [
      'diagram',
      ` name="my look=" current="${click}" look="Board"`,
      { name: 'my look=', current: click, look: 'board' },
    ],
    ['diagram', ` describe="a fit=" name="${click}" fit="turn"`, { describe: 'a fit=', name: click, fit: 'turn' }],
    [
      'diagram',
      ` look="KEY" name="x look=" describe="${click}" fit=" Scroll" words-first`,
      { look: 'key', name: 'x look=', describe: click, fit: 'scroll', 'words-first': '' },
    ],
    [
      'diagram',
      ` name="a direction=" current="${click}" direction="Up" open="false" caption="false" brief`,
      { name: 'a direction=', current: click, direction: 'up', open: 'false', caption: 'false', brief: '' },
    ],
    ['diagram', ' look="KEY" look="board" name="n"', { look: 'key', name: 'n' }],
    ['diagram', ' name="&quot; onclick=&quot;a()" look="KEY"', { name: '" onclick="a()', look: 'key' }],
    [
      'molecule',
      ` name="my describe=" title="${click}" describe="d"`,
      { name: 'my describe=', title: click, describe: 'd' },
    ],
    [
      'formula',
      ` block describe="my look=" number="${click}" look="Board"`,
      { block: '', describe: 'my look=', number: click, look: 'board' },
    ],
    [
      'formula',
      ` block describe="my id=" title="${click}" id="equation-1" data-ubc-id="equation-1" number="2"`,
      { block: '', describe: 'my id=', title: click, number: '2', ...ofId('2') },
    ],
    [
      'formula',
      ` block describe="my data-ubc-id=" title="${click}" data-ubc-id="equation-1" id="equation-1" number="2"`,
      { block: '', describe: 'my data-ubc-id=', title: click, number: '2', ...ofId('2') },
    ],
    [
      'formula',
      ' block describe="my id=" id="mine" number="2"',
      { block: '', describe: 'my id=', id: 'mine', number: '2' },
    ],
  ]
  for (const [kind, before, after] of tags)
    test(`drawIn never makes an attribute from the text of another one: ${kind}${before}`, async () => {
      const { names, values, rest } = attributesOf(await drawIn(`<ubc-${kind}${before}>C</ubc-${kind}>`))
      expect(values).toEqual(after)
      expect(names).toHaveLength(Object.keys(after).length)
      expect(rest).toMatch(/^<(?:div|span)/) // the tag ends where it should
    })
  test('drawIn keeps the names and the values of the attributes, for some thousand random mixes', async () => {
    test.slow() // it only calculates, for about 25 s on a busy computer
    // A copy of its own: each says a warning once, and other tests listen for the same ones.
    const { drawIn }: typeof Content = await import(new URL('./dist/index.js?random', import.meta.url).href)
    let seed = 7
    const random = (most: number) => {
      seed = (seed * 48271) % 2147483647
      return seed % most
    }
    const pick = <T>(all: readonly T[]) => all[random(all.length)]!
    const names = {
      formula: ['describe', 'block', 'number', 'look'],
      molecule: ['name', 'describe', 'brief'],
      diagram: diagramAttributes,
    }
    const pieces = [
      ' look=',
      ' fit=',
      ' direction=',
      ' id=',
      ' data-ubc-id=',
      'look="',
      '"',
      "'",
      ' onclick=a() ',
      ' onfocus=a() tabindex=0 ',
      '$&',
      '$1',
      "$'",
      '>',
      '<b>',
      '&quot;',
      '&',
      '=',
      '/',
      'x',
      ' ',
      'equation-1',
      'Board',
      'turn',
      'key',
      'lines',
      '2.2',
      'false',
    ]
    const isOfId = (name: string) => name === 'id' || name === 'data-ubc-id'
    for (let i = 0; i < 4000; i++) {
      const kind = pick(['formula', 'molecule', 'diagram'] as const)
      const all = [...names[kind], 'id', 'data-ubc-id', 'class', 'title']
        .filter(() => random(3) === 0)
        .map((name) => ({ name, at: random(1000) }))
        .sort((a, b) => a.at - b.at)
        .map(
          ({ name }) =>
            [
              name,
              random(3)
                ? Array.from({ length: 1 + random(5) }, () => pick(pieces)).join('')
                : pick(['Board', ' TURN ', 'KEY', 'lines', 'equation-1', '2']),
            ] as const,
        )
      const before = Object.fromEntries(all) as Record<string, string>
      const html = await drawIn(
        `<ubc-${kind}${all.map(([name, value]) => ` ${name}="${escape(value)}"`).join('')}>C</ubc-${kind}>`,
      )
      const { names: after, values } = attributesOf(html)
      expect(new Set(after).size, html).toBe(after.length)
      expect(after.filter((each) => !isOfId(each)).sort(), html).toEqual(
        Object.keys(before)
          .filter((each) => !isOfId(each))
          .sort(),
      )
      if (kind !== 'formula') expect(values.id, html).toBe(before.id)
      for (const name of after) {
        if (isOfId(name)) continue
        const isChoice = /^(?:look|fit|direction)$/.test(name) && values[name] !== before[name]
        expect(values[name], html).toBe(isChoice ? before[name]!.trim().toLowerCase() : before[name])
      }
    }
  })
  test('the text of an attribute does not take the id of an equation', async () => {
    expect(
      await drawIn(
        '<ubc-diagram name="see id=equation-1 there">C</ubc-diagram><ubc-formula block number="1">x</ubc-formula>',
      ),
    ).toContain(' id="equation-1"')
  })

  test('drawIn takes each setting, and writes the exact name of a look and a fit', async () => {
    const html = await drawIn(
      '<p>a</p><ubc-diagram name="A &amp; B" look="Board" fit=" SCROLL" words-first caption="false" direction="up" current="A">!fixed</ubc-diagram>',
    )
    const { values, rest } = attributesOf(html)
    expect(values).toEqual({
      name: 'A & B',
      look: 'board',
      fit: 'scroll',
      'words-first': '',
      caption: 'false',
      direction: 'up',
      current: 'A',
    })
    expect(html.startsWith('<p>a</p><ubc-diagram ')).toBe(true)
    expect(rest).toBe(`${all(side(words()), scroll()).replace(pictures(), pictures(' ubc-dia-current'))}</ubc-diagram>`)
    expect(await drawIn('<ubc-diagram name="A &amp; B" open="false" look="key">!fixed</ubc-diagram>')).toContain(
      all(caption, scroll(), side(words())),
    )
    expect(await drawIn('<ubc-diagram name="A &amp; B" brief caption describe="d">!fixed</ubc-diagram>')).toContain(
      all(caption, scroll(), voice('d')),
    )
    expect(await drawIn('<ubc-diagram name="A &amp; B" words-first="0">!fixed</ubc-diagram>')).toContain(
      all(caption, scroll(), side(words())),
    )
    expect(said).toEqual([])
    const wrong = await drawIn('<ubc-diagram name="n" look="nice" fit="big" direction="TB">!fixed</ubc-diagram>')
    expect(attributesOf(wrong).values).toEqual({ name: 'n', look: 'nice', fit: 'big', direction: 'TB' })
    expect(said).toEqual(
      [
        'has direction="TB". Write down, up, right or left.',
        'has look="nice". Write figure, key or board.',
        'has fit="big". Write turn or scroll.',
      ].map((each) => `<ubc-diagram> ${each}`),
    )
  })
  test('a wrong setting cannot write a new line or a code of colour in the console', async () => {
    const bad = 'x\n[ERROR] \x1b[31mgone'
    await diagram('!bad', { ...named, look: bad, fit: bad, direction: bad } as never)
    await diagram('!fixed', { ...named, look: bad, fit: bad, direction: bad } as never)
    await formula('x', { block: true, look: bad as never })
    await drawIn(`<ubc-diagram name="n" look="${bad}" fit="${bad}" direction="${bad}">!bad</ubc-diagram>`)
    expect((await draw('diagram', '!bad', { ...named, direction: bad as never })).warnings.join()).not.toMatch(
      /[\n\x1b]/,
    )
    expect(said.length).toBeGreaterThan(3)
    expect(said.join('')).not.toMatch(/[\n\r\x1b]/)
  })
  test('what drawIn needs of a diagram: the names of its attributes, and the exact values', () => {
    const source = readFileSync(new URL('../../src/elements/diagram.ts', import.meta.url), 'utf8')
    const ofClass = /class UbcDiagram .*?static observedAttributes = \[(.*?)\]/s.exec(source)![1]!.match(/[\w-]+/g)
    expect([...diagramAttributes]).toEqual(ofClass)
    expect(
      [.../@element ubc-diagram\n(.*?)\*\//s.exec(source)![1]!.matchAll(/@attr \{[^}]+\} ([\w-]+)/g)].map(
        ([, name]) => name,
      ),
    ).toEqual(ofClass)
    const settings = new Map([
      ['look', ' KEY'],
      ['fit', 'Scroll'],
      ['direction', 'sideways'],
      ['name', 'look="x"'],
      ['current', 'Board'],
      ['open', 'false'],
    ])
    exactDiagram(settings)
    expect([...settings]).toEqual([
      ['look', 'key'],
      ['fit', 'scroll'],
      ['direction', 'sideways'],
      ['name', 'look="x"'],
      ['current', 'Board'],
      ['open', 'false'],
    ])
    const none = new Map<string, string>()
    exactDiagram(none)
    expect(none.size).toBe(0)
  })

  test('drawIn opens the list with open, and with the look key', async () => {
    for (const each of ['open', 'open=""', 'look="key"', 'look="KEY" open'])
      expect(await drawIn(`<ubc-diagram name="A &amp; B" ${each}>!fixed</ubc-diagram>`), each).toContain(
        words(' open=""'),
      )
  })
  test('a wrong source keeps its settings, and the message', async () => {
    const html = await diagram('!bad', { ...named, look: 'board', caption: true })
    expect(html).toMatch(/^<ubc-diagram name="A &amp; B" look="board" caption=""><span class="ubc-problem">/)
  })

  test('the names of settings.ts', () => {
    expect(['figure', ' Key', 'BOARD', 'lines', '', null, {}, 1].map(diagramLookOf)).toEqual([
      'figure',
      'key',
      'board',
      '',
      '',
      '',
      '',
      '',
    ])
    expect(['down', 'UP', 'right ', 'left', 'LR', undefined].map(directionOf)).toEqual([
      'down',
      'up',
      'right',
      'left',
      '',
      '',
    ])
    expect(['turn', 'Scroll', 'x'].map((each) => diagramChoiceOf('fit', each))).toEqual(['turn', 'scroll', ''])
    expect(['', null, 'key', {}].map((each) => faultOfDiagram('look', each))).toEqual(['', '', '', ''])
    expect(['', 'true', true, 1, 'false', '0', 0, false, null, undefined].map(writtenSwitch)).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      undefined,
      undefined,
    ])
  })
})

// ---- In a page

type Drawn = HTMLElement & { source: string } & Record<string, unknown>
const one = (settings = '', source = '!fixed') => `<ubc-diagram name="A &amp; B" ${settings}>${source}</ubc-diagram>`
const element = (page: Page) => page.locator('ubc-diagram').first()
/** What the shadow root shows, as HTML. */
const inside = (page: Page) => element(page).evaluate((each) => each.shadowRoot!.querySelector('span')!.innerHTML)
/** The same HTML, as this browser writes it. */
const asBrowser = (page: Page, html: string) =>
  page.evaluate((html) => new DOMParser().parseFromString(html, 'text/html').body.innerHTML, html)
/** Counts what the first element sends from now on. */
const count = (page: Page) =>
  element(page).evaluate((each) => {
    const sent = Object.assign(window, { sent: { drawn: 0, refit: 0 } }).sent
    each.addEventListener('ubc-drawn', () => sent.drawn++)
    each.addEventListener('ubc-refit', () => sent.refit++)
  })
const sent = (page: Page) => page.evaluate(() => (window as never as { sent: { drawn: number; refit: number } }).sent)
const frames = (page: Page) =>
  page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))),
  )
const isOpen = (page: Page) =>
  page
    .locator('ubc-diagram details')
    .first()
    .evaluate((each) => (each as HTMLDetailsElement).open)
/** A rule of the page, as content.css has it for `data-diagrams`. */
const addRules = (page: Page) =>
  page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(
      '[data-diagrams="key"], ubc-diagram[look="key"] { --_dia-open: 1 } [data-diagrams="figure"], ubc-diagram[look="figure"] { --_dia-open: 0 }',
    )
    document.adoptedStyleSheets = [sheet]
  })

for (const [settings, options] of [
  ['', {}],
  ['words-first caption="false" describe="d"', { wordsFirst: true, caption: false, describe: 'd' }],
  ['brief caption', { brief: true, caption: true }],
  ['current="A" direction="up"', { current: 'A', direction: 'up' }],
  ['open="false"', { open: false }],
  ['open', { open: true }],
] as [string, Content.Options][])
  test(`the element makes the same as the server: ${settings || 'no settings'}`, async ({ page }) => {
    await open(page, one(settings))
    await expect(page.locator('ubc-diagram svg').first()).toBeAttached()
    expect(await inside(page)).toBe(
      await asBrowser(page, (await draw('diagram', '!fixed', { ...named, ...options })).html),
    )
  })

test('the element takes the name and the description of the source, and an attribute wins', async ({ page }) => {
  await open(page, '<ubc-diagram>!named</ubc-diagram>')
  await expect(page.locator('.ubc-describe')).toHaveText('Words in the source')
  await expect(page.locator('.ubc-caption')).toHaveText('From <b>the source</b>')
  await element(page).evaluate((each: Drawn) => {
    each.name = 'Mine'
    each.describe = 'My words'
  })
  await expect(page.locator('.ubc-describe')).toHaveText('My words')
  await expect(page.locator('.ubc-caption')).toHaveText('Mine')
})

test('look and fit draw nothing again, and send ubc-refit', async ({ page }) => {
  const { said } = await open(page, one())
  await expect(page.locator('ubc-diagram svg').first()).toBeVisible()
  await count(page)
  for (const [i, [name, value]] of [
    ['look', 'board'],
    ['fit', 'scroll'],
    ['look', null],
  ].entries()) {
    await element(page).evaluate(
      (each: Drawn, [name, value]) => {
        each[name!] = value
      },
      [name, value] as const,
    )
    await frames(page)
    expect(await sent(page)).toEqual({ drawn: 0, refit: i + 1 })
  }
  expect(await element(page).evaluate((each) => each.outerHTML)).toBe(
    '<ubc-diagram name="A &amp; B" fit="scroll">!fixed</ubc-diagram>',
  )
  expect(said).toEqual([])
})

test('each other setting draws again', async ({ page }) => {
  await open(page, one('', '!asked'))
  await expect(page.locator('li')).toHaveText('none none')
  await count(page)
  const set = (name: string, value: unknown) =>
    element(page).evaluate(
      (each: Drawn, [name, value]) => {
        each[name as string] = value
      },
      [name, value],
    )
  await set('direction', 'up')
  await expect(page.locator('li')).toHaveText('up none')
  await set('current', 'C')
  await expect(page.locator('li')).toHaveText('up C')
  await set('caption', false)
  await expect(page.locator('.ubc-caption')).toHaveCount(0)
  await set('wordsFirst', true)
  await expect(page.locator('.ubc-side + .ubc-scroll')).toHaveCount(1)
  expect(await sent(page)).toEqual({ drawn: 4, refit: 4 })
})

test('caption and open are properties that can say no, also before the script', async ({ page }) => {
  await open(page, '<p>Words</p>', { script: false })
  await page.evaluate(() => {
    const early = Object.assign(document.createElement('ubc-diagram'), {
      name: 'n',
      caption: false,
      open: false,
      textContent: '!fixed',
    })
    document.querySelector('main')!.append(early)
    document.head.append(
      Object.assign(document.createElement('script'), { type: 'module', src: '/ui/content/content.js' }),
    )
  })
  await expect(page.locator('ubc-diagram svg').first()).toBeAttached()
  const seen = await element(page).evaluate((each: Drawn) => {
    const now = () => [each.getAttribute('caption'), each.caption]
    const all = [now()]
    for (const value of [true, null, 0, '', undefined, 'false']) {
      each.caption = value
      all.push(now())
    }
    return [...all, each.getAttribute('open')]
  })
  expect(seen).toEqual([
    ['false', false],
    ['', true],
    [null, null],
    ['0', false],
    ['', true],
    [null, null],
    ['false', false],
    'false',
  ])
})

test('a wrong look, fit or direction warns once, and the names can have capitals', async ({ page }) => {
  const { said } = await open(
    page,
    `${one('look="nice" fit="big" direction="TB" current="Z"')}${one('look=" Board" fit="SCROLL" words-first="false"')}`,
  )
  await expect(page.locator('ubc-diagram svg')).toHaveCount(4)
  await element(page).evaluate((each: Drawn) => {
    each.source = '!fixed '
  })
  await frames(page)
  expect(said.map((each) => each.split(' JSHandle')[0]!.replace(/ <ubc-diagram.*$/, '')).sort()).toEqual([
    '<ubc-diagram> has current="Z", but no box has this id.',
    '<ubc-diagram> has direction="TB". Write down, up, right or left.',
    '<ubc-diagram> has fit="big". Write turn or scroll.',
    '<ubc-diagram> has look="nice". Write figure, key or board.',
    '<ubc-diagram> has words-first="false", so it is off. To turn it off, remove the attribute.',
  ])
  expect(
    await page
      .locator('ubc-diagram')
      .last()
      .evaluate((each) => [each.getAttribute('look'), each.getAttribute('fit')]),
  ).toEqual(['board', 'scroll'])
})

test('the look key opens the list, by the element and by what is around it, for the browser and the server', async ({
  page,
}) => {
  await open(page, one('look="key"'))
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
  await element(page).evaluate((each: Drawn) => {
    each.look = null
  })
  await expect(page.locator('ubc-diagram details')).not.toHaveAttribute('open')
  await addRules(page)
  for (const html of [one(), await diagram('!fixed', named)]) {
    await page.evaluate((html) => {
      document.querySelector('main')!.innerHTML = `<div data-diagrams="key">${html}</div>`
    }, html)
    await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
    await page.evaluate(
      ([html, plain]) => {
        document.querySelector('main')!.innerHTML = `<div data-diagrams="key">${html}${plain}</div>`
      },
      [html.replace('name=', 'open="false" name='), html.replace('name=', 'look="figure" name=')],
    )
    await expect(page.locator('ubc-diagram svg')).toHaveCount(4)
    await frames(page)
    expect(await page.locator('ubc-diagram details[open]').count()).toBe(0)
  }
})

test('a list that a reader opened or closed stays so', async ({ page }) => {
  await open(page, one('look="key"'))
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
  await page.locator('summary').click() // closed by the reader
  const change = async (name: string, value: unknown) => {
    await element(page).evaluate(
      (each: Drawn, [name, value]) => {
        each[name as string] = value
      },
      [name, value],
    )
    await frames(page)
  }
  await change('current', 'A')
  expect(await isOpen(page)).toBe(false)
  await change('look', 'figure')
  await change('look', 'key')
  expect(await isOpen(page)).toBe(false)
  await page.locator('summary').click() // opened by the reader
  await change('look', 'figure')
  await change('source', '!bad')
  await expect(page.locator('.ubc-problem')).toBeVisible()
  await change('source', '!fixed')
  expect(await isOpen(page)).toBe(true)
  await change('open', false) // now the app asks for it
  expect(await isOpen(page)).toBe(false)
})

test('a list that a reader opened before the script came stays open', async ({ page }) => {
  await open(page, await diagram('!fixed', named), { script: false })
  await page.locator('summary').click()
  await page.evaluate(() => {
    document.head.append(
      Object.assign(document.createElement('script'), { type: 'module', src: '/ui/content/content.js' }),
    )
  })
  await page.waitForFunction(() => customElements.get('ubc-diagram'))
  await frames(page)
  expect(await isOpen(page)).toBe(true)
})

test('another drawing of the server, with no list, takes the place of an open one, and the element rests', async ({
  page,
}) => {
  await open(page, '<div data-diagrams="key"></div>')
  await addRules(page)
  await page.locator('[data-diagrams]').evaluate(
    (box, html) => {
      box.innerHTML = html
    },
    await diagram('!fixed', named),
  )
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
  const asked = await element(page).evaluate(
    async (each, html) => {
      each.innerHTML = html
      const real = getComputedStyle
      let asked = 0
      window.getComputedStyle = (...all) => {
        asked++
        return real(...all)
      }
      for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame)
      return asked
    },
    (await draw('diagram', '!fixed', { ...named, brief: true, describe: 'd' })).html,
  )
  expect(asked).toBeLessThan(5)
})

test('a list that a reader closed before the script came stays closed', async ({ page }) => {
  await open(page, await diagram('!fixed', { ...named, open: true }), { script: false })
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
  await page.locator('summary').click()
  await page.evaluate(() => {
    document.head.append(
      Object.assign(document.createElement('script'), { type: 'module', src: '/ui/content/content.js' }),
    )
  })
  await page.waitForFunction(() => customElements.get('ubc-diagram'))
  await frames(page)
  expect(await isOpen(page)).toBe(false)
  await element(page).evaluate((each) => {
    each.removeAttribute('open')
  })
  await element(page).evaluate((each: Drawn) => {
    each.open = true
  }) // the app asks for it later
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
})

test('a molecule that a reader opened stays open, and the look of a diagram does not touch it', async ({ page }) => {
  await open(page, '<div data-diagrams="key"><ubc-molecule name="One">C</ubc-molecule></div>')
  await addRules(page)
  await page.locator('ubc-molecule').evaluate((each: Drawn) => {
    each.source = 'CCC'
  })
  await expect(page.locator('li')).toHaveText('CCC')
  await expect(page.locator('ubc-molecule details')).not.toHaveAttribute('open')
  await page.locator('summary').click()
  await page.locator('ubc-molecule').evaluate((each: Drawn) => {
    each.source = 'CC'
  })
  await expect(page.locator('li')).toHaveText('CC')
  await expect(page.locator('ubc-molecule details')).toHaveAttribute('open')
})

test('a list that the look opened stays open in another document', async ({ page }) => {
  await open(page, one('look="key"'))
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open')
  const seen = await element(page).evaluate(async (each) => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    frame.contentDocument!.body.append(each)
    for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
    await new Promise((done) => setTimeout(done, 100))
    return each.shadowRoot!.querySelector('details')!.open
  })
  expect(seen).toBe(true)
})

test('what drawIn wrote gives the element no attribute of an attacker', async ({ page }) => {
  await open(
    page,
    await drawIn('<ubc-diagram name="my look=" current="x onclick=alert(1) y" look="Board">!fixed</ubc-diagram>'),
  )
  expect(await element(page).evaluate((each) => each.getAttributeNames().sort())).toEqual(['current', 'look', 'name'])
})

test('of fast changes only the last one draws', async ({ page }) => {
  await open(page, one('', 'first'))
  await expect(page.locator('li')).toHaveText('first')
  await count(page)
  await element(page).evaluate(async (each: Drawn) => {
    const frame = () => new Promise(requestAnimationFrame)
    each.source = '!slow 400 a'
    await frame()
    each.current = 'A'
    each.direction = 'up'
    await frame()
    each.current = null
    each.direction = 'left'
    each.source = '!asked'
  })
  await expect(page.locator('li')).toHaveText('left none')
  await page.waitForTimeout(1000)
  await expect(page.locator('li')).toHaveText('left none')
  expect((await sent(page)).drawn).toBe(1)
})

test('on a drawing of the server, the settings change nothing but the list, and load nothing', async ({ page }) => {
  const { asked } = await open(page, await diagram('!fixed', named))
  await frames(page)
  const html = () => element(page).evaluate((each) => each.innerHTML)
  const before = await html()
  for (const [name, value] of [
    ['current', 'A'],
    ['direction', 'up'],
    ['caption', false],
    ['wordsFirst', true],
    ['name', 'x'],
    ['describe', 'x'],
    ['brief', true],
    ['look', 'board'],
    ['fit', 'scroll'],
    ['open', true],
  ] as const) {
    await element(page).evaluate(
      (each: Drawn, [name, value]) => {
        each[name] = value
      },
      [name, value] as const,
    )
    await frames(page)
    expect(await html(), name).toBe(
      name === 'open' ? before.replace('<details class="ubc-words">', '<details class="ubc-words" open="">') : before,
    )
  }
  expect(asked.filter((each) => /\/(diagram|draw)-/.test(each))).toEqual([])
})

test('a new box for the reader keeps the place of the scroll, and a new form does not', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await open(page, one('', '!wide'))
  const box = page.locator('ubc-diagram .ubc-scroll')
  await expect(box).toHaveAttribute('tabindex', '0')
  const place = () => box.evaluate((each) => each.scrollLeft)
  await box.evaluate((each) => {
    each.scrollLeft = 200
  })
  await count(page)
  for (const [i, [name, value]] of (
    [
      ['current', 'B'],
      ['open', false],
    ] as const
  ).entries()) {
    await element(page).evaluate(
      (each: Drawn, [name, value]) => {
        each[name] = value
      },
      [name, value] as const,
    )
    await expect.poll(async () => (await sent(page)).drawn).toBe(i + 1)
    expect(await place()).toBe(200)
  }
  await element(page).evaluate((each: Drawn) => {
    each.direction = 'up'
  })
  await expect.poll(async () => (await sent(page)).drawn).toBe(3)
  expect(await place()).toBe(0)
})

test('open of the app wins, also when the reader has just pressed', async ({ page }) => {
  await open(page, one())
  await expect(page.locator('ubc-diagram details')).toBeAttached()
  await element(page).evaluate((each: Drawn) => {
    each.shadowRoot!.querySelector('summary')!.click() // its event comes later
    each.open = false
  })
  await frames(page)
  expect(await isOpen(page)).toBe(false)
})

test('on a stage, words under 24 px warn once, and larger ones do not', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const stage = (size: string) =>
    `<ubc-stage><h1 slot="title">Q</h1><div class="${size}"><ubc-diagram brief describe="d" name="n">!fixed</ubc-diagram></div></ubc-stage>`
  const { said } = await open(page, '<p>Words</p>')
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    // The wide drawing has 320 units and letters of 16. At 640 px they are 32 px, and at 320 px they are 16.
    sheet.replaceSync('.large { inline-size: 640px } .small { inline-size: 320px }')
    document.adoptedStyleSheets = [sheet]
  })
  const show = (size: string) =>
    page.evaluate(
      ([html]) => {
        document.body.innerHTML = html!
        const inner = new CSSStyleSheet()
        inner.replaceSync(
          '.ubc-dia-pic { inline-size: 100% !important; font-size: 16px } .ubc-dia-narrow { display: none !important }',
        )
        document.querySelector('ubc-diagram')!.shadowRoot.adoptedStyleSheets.push(inner)
      },
      [stage(size)],
    )
  const warned = () => said.filter((each) => each.includes('has too many boxes for a projector.')).length
  await show('large')
  await expect(page.locator('ubc-diagram svg').first()).toBeVisible()
  await page.waitForTimeout(600)
  expect(warned()).toBe(0)
  await page.evaluate(() => {
    document.querySelector('.large')!.className = 'small'
  })
  await expect.poll(warned).toBe(1)
  await page.evaluate(() => {
    document.querySelector('.small')!.className = 'large'
  })
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    document.querySelector('.large')!.className = 'small'
  })
  await page.waitForTimeout(600)
  expect(warned()).toBe(1)
  await show('small') // a new element, after its first drawing
  await expect.poll(warned).toBe(2)
  await page.setViewportSize({ width: 390, height: 844 }) // on a phone, a stage is an ordinary page
  await show('small')
  await page.waitForTimeout(800)
  expect(warned()).toBe(2)
})
