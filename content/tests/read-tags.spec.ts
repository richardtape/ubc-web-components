import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { decode, readTags } from '../../src/content/read-tags.ts'

// Attackers found that words of a person became HTML in `drawIn`. Most inputs here are theirs. No test here needs a page.
const { drawIn }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
const { warn } = console
let said: string[] = []
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
  said = []
  console.warn = (words: string) => said.push(words)
})
test.afterEach(() => {
  console.warn = warn
})

const one = '<ubc-formula>x</ubc-formula>'
const drawn = await drawIn(one)

test.describe('the words of a person stay words', () => {
  for (const [name, html] of Object.entries({
    'in the value of an attribute': `<p title="${one}<img src=x onerror=alert(1)>">hi</p>`,
    'in a value between single quotes': `<p title='${one}<img src=x onerror=alert(1)>'>hi</p>`,
    'in two values': `<p title="${one}" data-note="<img src=x onerror=alert(1)>">hi</p>`,
    'in an input': `<input value="${one}<img src=x onerror=alert(1)>">`,
    'in a value of ours': `<ubc-formula describe="${one}<img src=x onerror=alert(1)>"><b>y</b></ubc-formula>`,
    'in a value with no quotes': '<p title=<ubc-formula>x</p>',
    'in a comment': `<!-- ${one} -->`,
    'in a comment that a second mark ends': `<!-- ${one} --!>`,
    'in a bogus comment': `<? ${one.slice(0, 12)}`,
    'in a script': `<script>const a = {"q":"${one}"}</script>`,
    'in a style, in capitals': `<STYLE>${one}</StYlE >`,
    'in a textarea': `<textarea>${one}</textarea>`,
    'in a title': `<title>${one}</title>`,
    'in a script that looks as if it ends': `<script>"</scripts>${one}"</script>`,
    'in a tag that never ends': `<p title="a ${one}`,
    'in a comment that never ends': `<!-- ${one}`,
    'in a script that never ends': `<script>${one}`,
    'where SVG reads tags': `<svg><style><p title="</style>${one}<img src=x onerror=alert(1)>">a</p></svg>`,
    'after CDATA in SVG': `<svg><![CDATA[ > <p title=" ]]><p title="${one}">`,
    'where a select reads tags': `<select><title><p title="</title>${one}<img src=x onerror=alert(1)>">`,
    'where an end of SVG counts for nothing': `<svg><foreignObject><div></svg></div></foreignObject><style><p title="</style>${one}<img src=x onerror=alert(1)>">`,
    'where an end of maths counts for nothing': `<math><annotation-xml encoding="text/html"><div></math></div></annotation-xml><style><p title="</style>${one}<img src=x onerror=alert(1)>">`,
    'where noscript leaves SVG open': `<head><noscript><svg></noscript><style><p title="</style>${one}<img src=x onerror=alert(1)>">`,
    ...Object.fromEntries(
      [
        '<math><mtext><div></math></div></mtext>',
        '<svg><title><div></title></svg></div></title>',
        '<foreignObject><svg><desc><div></foreignObject></svg></div></desc>',
        '<select><template></select></template>',
        '<svg><noscript>',
      ].map((start) => [`after ${start}`, `${start}<style><p title="</style>${one}<img src=x onerror=alert(1)>">`]),
    ),
    'after a foreignObject with no picture around it': `<foreignObject><svg><![CDATA[ ><!-- ]]></svg></foreignObject><p title="-->${one}<img src=x onerror=alert(1)>">a</p>`,
    'in a picture after an end of foreignObject with no picture': `</svg><svg></style><foreignObject></svg></foreignObject><svg>${one}</svg>`,
    'in maths after a foreignObject with no picture': `<foreignObject><math>${one}</math>`,
    'in a script that holds a script': `<script>q="<!--<script>"</script>${one}</script>`,
    'directly in SVG': `<svg><text>${one}</text></svg>`,
    'directly in maths': `<math>${one}</math>`,
    'in a list of choices': `<select><option>${one}</option></select>`,
    'where noscript reads tags or words': `<noscript><p title="</noscript>${one}<img src=x onerror=alert(1)>">a</p>`,
    'after plaintext': `<plaintext>${one}`,
  }))
    test(name, async () => expect(await drawIn(html)).toBe(html))
})

test('what is text gets its drawing, whatever is around it', async () => {
  for (const [before, after] of [
    ['<p title="a > b < c">', '</p>'],
    ["<p title='\"'>", '</p>'],
    ['<p a"b>', '</p>'],
    ['<p a=b"c>', '</p>'],
    ['<p/a="1"/>', '</p>'],
    ['<p =a>', '</p>'],
    ['a < b ', ' c > d'],
    ['<!-->', ''],
    ['<!--->', ''],
    ['<!-- a --!>', ''],
    ['<!DOCTYPE html>', ''],
    ['</>', ''],
    ['</ a>', ''],
    ['<?a>', ''],
    ['<script>if (a < b) "<p title="</script>', ''],
    ['<title>a < "b"</title>', ''],
    ['<svg><title>Chart</title><path d="M0 0"/></svg>', ''],
    ['<svg></svg><script>a<b"</script>', ''],
    ['<noscript><p>a</p></noscript>', ''],
    ['<P CLASS="A">', '</P>'],
    ['<noscript><iframe src="https://a.example/ns.html?id=1" height="0"></iframe></noscript>', ''],
    ['<noscript><style>.a{display:none}</style></noscript>', ''],
    ['<svg><style><![CDATA[ .a{fill:red} ]]></style><path d="M0 0"/></svg>', ''],
    ['<svg class="i"/><script>if (a<b) c="x"</script>', ''],
    ['<svg><foreignObject><p>', '</p></foreignObject></svg>'],
    ['<noscript>', '</noscript>'],
    ['<select><option>a</option></select>', ''],
    ['<template>', '</template>'],
  ] as const)
    expect(await drawIn(before + one + after), before).toBe(before + drawn + after)
})

test('every form of a tag that a browser reads is drawn, and keeps its words', async () => {
  for (const [html, start] of [
    ['<ubc-molecule name=\'A "b"\'>CCO</ubc-molecule>', '<ubc-molecule name="A &quot;b&quot;">'],
    ['<ubc-formula block look=board>x</ubc-formula>', '<ubc-formula block look="board">'],
    ['<ubc-diagram\n  name="A"\n>a</ubc-diagram\n>', '<ubc-diagram name="A">'],
    ['<UBC-Formula LANG="fr">x</UBC-Formula>', '<ubc-formula lang="fr">'],
    ['<ubc-diagram name="a<b>c">x</ubc-diagram>', '<ubc-diagram name="a&lt;b&gt;c">'],
    [
      '<ubc-formula title="caf&eacute; &#x27;a&#39; &amp;lt;">x</ubc-formula>',
      '<ubc-formula title="caf&eacute; &#x27;a&#39; &amp;lt;">',
    ],
  ] as const)
    expect(await drawIn(html), html).toMatch(new RegExp(`^${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<`))
})

test('the source can have each form of a code, so a prime stays a prime', async () => {
  const wanted = await drawIn('<ubc-formula>f&#39;(x) &lt; "2"</ubc-formula>')
  expect(wanted).toContain('f&#39;(x) &lt; &quot;2&quot;')
  for (const source of [
    "f'(x) < &quot;2&quot;",
    'f&#x27;(x) &#60; &#34;2&#x22;',
    'f&#039;(x) &#x3C; "2"',
    'f&apos;(x) &lt; "2"',
    'f&#X27;(x) &LT; "2"',
    'f&#0000000039;(x) &lt "2"',
    'f<!-- -->&#x27;(x) &lt;<!----> "2"',
  ])
    expect(await drawIn(`<ubc-formula>${source}</ubc-formula>`), source).toBe(wanted)
  expect(decode('a &Lt; b &Gt; c &#146; &ltx &lt=')).toBe('a &Lt; b &Gt; c \u2019 &ltx &lt=') // &Lt; is another sign, much less than
  await drawIn('<ubc-formula>a &Lt; b</ubc-formula>')
  expect(said.join()).toContain('has the code &Lt;')
  expect(decode('&amp;lt; &#0;&#xD800;&#x110000; &eacute; &#43;&#46;')).toBe('&lt; \ufffd\ufffd\ufffd &eacute; +.')
})

test('only a real id of the text counts', async () => {
  const equation = '<ubc-formula block number="1">x</ubc-formula>'
  const isFree = async (before: string) =>
    (await drawIn(before + equation)).includes(' id="equation-1" data-ubc-id="equation-1"')
  for (const before of [
    '<p>I say id=equation-1 is best</p>',
    '<p title=" id=equation-1 ">a</p>',
    '<!-- <h2 id="equation-1"> -->',
    '<script>"<h2 id=equation-1>"</script>',
    '</h2 id="equation-1">',
  ])
    expect(await isFree(before), before).toBe(true)
  for (const before of [
    '<h2 class="a"id="equation-1">a</h2>',
    '<h2/id="equation-1">a</h2>',
    "<h2 id='equation-1'>a</h2>",
    '<h2 ID=equation-1>a</h2>',
    '<h2 id="equation&#45;1">a</h2>',
    '<ubc-diagram id="equation-1">a</ubc-diagram>',
  ])
    expect(await isFree(before), before).toBe(false)
})

test('an equation in a noscript lets the other one have the id, and a code in two halves is no code', async () => {
  const html = await drawIn(
    '<noscript><ubc-formula block number="1">x</ubc-formula></noscript><p><ubc-formula block number="1">x</ubc-formula></p>',
  )
  expect(html.split('data-ubc-id=').length).toBe(2)
  expect(html.indexOf('data-ubc-id=')).toBeGreaterThan(html.indexOf('</noscript>'))
  expect(await drawIn('<ubc-formula>a &l<!-- -->t; b</ubc-formula>')).toContain('a &amp;lt; b')
})

test('a few hundred short mistakes do not take the drawing from an equation after them', async () => {
  expect(await drawIn(`${'<ubc-formula>!bad</ubc-formula>'.repeat(500)}${one}`)).toMatch(/<math[^]*$/)
})

test('it says what it takes away, and what it cannot read', async () => {
  await drawIn('<ubc-formula style="display:none" data-q1="a" x-on:click="b">x</ubc-formula>')
  expect(said.join()).toContain('loses style, data-q1, x-on:click in drawIn')
  await drawIn('<ubc-formula>x<y</ubc-formula> a')
  expect(said.join()).toContain('holds <y>, so drawIn leaves it as it is')
  await drawIn('<ubc-formula>x</ubc-formula><p title="<ubc-formula>x</ubc-formula>')
  expect(said.join()).toContain('stays as source after "<p title=')
  expect(said.join()).toContain('because a tag has no end')
  await drawIn('<p><ubc-formula>x</p>')
  expect(said.join()).toContain('has no end tag')
  await drawIn('<svg><ubc-molecule>x</ubc-molecule></svg>') // another kind, because each thing is said once
  expect(said.join()).toContain('<ubc-molecule> is directly in <svg>')
  await drawIn('<ubc-formula>a<br>b</ubc-formula>')
  expect(said.join()).toContain('holds <br>')
  said = []
  expect(await drawIn(drawn + '<ubc-formula></ubc-formula><ubc-formulas>x</ubc-formulas>')).toContain(drawn)
  expect(said).toEqual([])
})

test('after a place that nobody can read, a number gives no id that can be there twice', async () => {
  expect(await drawIn('<ubc-formula block number="1">x</ubc-formula><plaintext><h2 id="equation-1">')).not.toContain(
    'data-ubc-id',
  )
})

test('many wrong sources do not hold a server', async () => {
  const wrong = '<ubc-diagram>!bad</ubc-diagram>'
  const html = await drawIn(wrong.repeat(50))
  expect(html.split('ubc-problem').length - 1).toBeLessThan(25)
  expect(html.endsWith(wrong)).toBe(true)
})

test('nobody writes a false line in the log, or fills it', async () => {
  await drawIn(`<ubc-formula block look="a\n[ERROR] fake \u001b[31mred">x</ubc-formula>`)
  expect(said.length).toBe(1)
  expect(said[0]).not.toMatch(/[\0-\x1f]/)
  said = []
  await drawIn(
    Array.from({ length: 3000 }, (_, i) => `<ubc-formula block number="!${i}" look="q${i}">x</ubc-formula>`).join(''),
  )
  expect(said.length).toBeLessThanOrEqual(20)
})

test('a long text costs no more than its length', async () => {
  const n = 1_000_000
  for (const [name, html] of Object.entries({
    'no end tag': `<ubc-formula>${'x'.repeat(n)}`,
    'a wrong end tag': `<ubc-formula>${'x'.repeat(n)}</ubc-molecule>`,
    'line breaks': `<ubc-formula>${'x'.repeat(n)}<br>y<br>z</ubc-formula>`,
    'comments in a script': `<script>{"q":"${'<!--'.repeat(n / 4)}"}</script>`,
    'nested noscript': '<noscript><b>'.repeat(n / 13),
    'open quotes': '<p a="'.repeat(n / 6),
    comments: '<!---->'.repeat(n / 7),
    'comments with no end': '<!--'.repeat(n / 4),
    'comments with the other end': '<!----!>'.repeat(n / 8),
    'bogus comments': '<!'.repeat(n / 2),
    signs: '<'.repeat(n),
    starts: '<ubc-formula '.repeat(n / 13),
    attributes: `<ubc-formula${' a'.repeat(n * 4)}>x</ubc-formula>`,
    scripts: '<script></script>'.repeat(n / 17),
    'open scripts': '<script>'.repeat(n / 8),
    'titles in SVG': `<svg>${'<title>'.repeat(n / 7)}`,
    'titles in SVG that end': `<svg>${'<title>a</title>'.repeat(n / 16)}`,
    noscript: '<noscript><p></noscript>'.repeat(n / 24),
    codes: `<p id="${'&#1'.repeat(n / 3)}">`,
    spaces: `<p ${' '.repeat(n)}`,
  })) {
    const start = performance.now()
    await drawIn(html)
    expect(performance.now() - start, name).toBeLessThan(1000)
  }
})

test('it reads tags as another small reader does, for 30,000 random texts', () => {
  // The other reader goes letter by letter through the states of the standard, and shares no code with ours.
  const read = (html: string) => {
    const found: string[] = []
    let state = 'text',
      name = '',
      attribute = '',
      value = '',
      isEnd = false,
      list: [string, string][] = [],
      start = 0
    const isSpace = (c: string) => ' \t\n\f\r'.includes(c)
    const put = () => {
      if (attribute && !list.some(([each]) => each === attribute)) list.push([attribute, value])
      attribute = value = ''
    }
    for (let i = 0; i < html.length; i++) {
      const c = html[i]!
      if (state === 'text') {
        if (c === '<') {
          start = i
          state = 'open'
        }
      } else if (state === 'open') {
        if (/[a-z]/i.test(c)) {
          state = 'name'
          name = c
          isEnd = false
          list = []
        } else if (c === '/') state = 'end'
        else if (c === '!') {
          state = html.startsWith('--', i + 1) ? 'comment' : 'bogus'
          if (state === 'comment') {
            i += 2
            start = i + 1
          }
        } else if (c === '?') state = 'bogus'
        else {
          state = 'text'
          i--
        }
      } else if (state === 'end') {
        if (/[a-z]/i.test(c)) {
          state = 'name'
          name = c
          isEnd = true
          list = []
        } else if (c === '>') state = 'text'
        else state = 'bogus'
      } else if (state === 'bogus') {
        if (c === '>') state = 'text'
      } else if (state === 'comment') {
        const text = html.slice(start, i + 1)
        if (text === '>' || text === '->' || text.endsWith('-->') || text.endsWith('--!>')) state = 'text'
      } else if (c === '>' && !['"', "'", 'value'].includes(state)) {
        put()
        found.push(JSON.stringify([isEnd, name.toLowerCase(), list, i + 1]))
        state = 'text'
      } else if (state === 'name') {
        if (isSpace(c) || c === '/') state = 'before'
        else name += c
      } else if (state === 'before' || state === 'after') {
        if (c === '=' && state === 'after') state = 'value'
        else if (c === '/') {
          put()
          state = 'before'
        } else if (!isSpace(c)) {
          put()
          attribute = c.toLowerCase()
          state = 'attribute'
        }
      } else if (state === 'attribute') {
        if (isSpace(c)) state = 'after'
        else if (c === '/') {
          put()
          state = 'before'
        } else if (c === '=') state = 'value'
        else attribute += c.toLowerCase()
      } else if (state === 'value') {
        if (c === '"' || c === "'") state = c
        else if (c === '>') {
          put()
          found.push(JSON.stringify([isEnd, name.toLowerCase(), list, i + 1]))
          state = 'text'
        } else if (!isSpace(c)) {
          value = c
          state = 'bare'
        }
      } else if (state === 'bare') {
        if (isSpace(c)) {
          put()
          state = 'before'
        } else value += c
      } else if (c === state) {
        put()
        state = 'before'
      } else value += c
    }
    return found
  }
  let seed = 11
  const next = (most: number) => (seed = (seed * 48271) % 2147483647) % most
  const words = [
    '<',
    '>',
    '/',
    '=',
    '"',
    "'",
    ' ',
    '\n',
    '!',
    '-',
    '--',
    '?',
    '<p',
    '<b ',
    '</p',
    'a',
    'id',
    'B',
    '<!--',
    '-->',
    '--!>',
    '</',
    '<ubc-formula',
    '</ubc-formula>',
    '&quot;',
    ' title="',
    " x='",
  ]
  const wrong: string[] = []
  for (let i = 0; i < 30_000; i++) {
    const html = Array.from({ length: 1 + next(16) }, () => words[next(words.length)]).join('')
    const ours = readTags(html).tags.map((tag) => JSON.stringify([tag.isEnd, tag.name, [...tag.attributes], tag.end]))
    if (JSON.stringify(ours) !== JSON.stringify(read(html)))
      wrong.push(`${html}\n  ours ${ours}\n  other ${read(html)}`)
  }
  expect(wrong.slice(0, 5)).toEqual([])
})
