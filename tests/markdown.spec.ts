import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { markdownToHtml, notesToHtml, readBlocks, type ProseOptions } from '../src/markdown.ts'
import type { UbcProse } from '../src/elements/prose.ts'
import type { Part } from '../src/part.ts'
import type { Source } from '../src/source.ts'
import type { Reader } from './markdown/page.ts'
import { attackTests, flat } from './markdown-attacks.ts'
import { extrasReady, open } from './open.ts'
import { answer, options as answerOptions } from './markdown/answer.ts'
import { background, checkExamples, listen, settle } from './pages.ts'

declare const reader: Reader

const links = ['https://ubc.ca/notes', '/notes']
const read = (text: string, options?: ProseOptions) => markdownToHtml(text, options)
const notes = (text: string, options?: ProseOptions) => notesToHtml(text, options)
/** One paragraph, without the paragraph. */
const line = (text: string, options?: ProseOptions) => {
  const html = flat(read(text, options))
  expect(html).toMatch(/^<p dir="ltr">[^]*<\/p>$/)
  return html.slice(13, -4)
}

const load = async (page: Page) => {
  await open(page, 'tests/markdown/index.html')
  await page.addScriptTag({ url: '/tests/markdown/page.ts', type: 'module' })
  await page.waitForFunction(() => 'reader' in window)
}

/** Reads each text whole and one character at a time, and expects nothing that is not on the list, no request, and no words in the console. */
async function attack(page: Page, texts: string[], options: ProseOptions = { links, key: 'k' }, listed: string[] = []) {
  await load(page)
  const said = listen(page)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  const found = await page.evaluate(
    ({ texts, options, listed }) => {
      const place = document.querySelector('#place')!
      return texts.flatMap((text) => {
        const bad = reader.check(text, text.split(''), options, listed)
        // In the page itself too, because a picture or a script does something only there.
        place.append(document.importNode(reader.fromServer(text, options), true))
        const prose = new reader.GrowingProse(place.appendChild(document.createElement('div')), options)
        for (const letter of text) {
          prose.add(letter)
          prose.draw(true)
        }
        prose.draw(false)
        // And the element: all at once, and as it arrives.
        const whole = Object.assign(document.createElement('ubc-prose'), { links: options.links?.join(' '), text })
        const grows = Object.assign(document.createElement('ubc-prose'), {
          links: options.links?.join(' '),
          writing: true,
        })
        place.append(whole, grows)
        for (const letter of text) grows.add(letter)
        return bad.length ? [{ text, bad }] : []
      })
    },
    { texts, options, listed },
  )
  await page.waitForTimeout(100)
  expect(found).toEqual([])
  const inElements = await page.evaluate(async (listed) => {
    const all = [...document.querySelectorAll('ubc-prose')]
    const bad = () => all.flatMap((each) => reader.wrong(each, (address) => listed.includes(address)))
    const arriving = bad()
    for (const each of all) each.writing = false
    await new Promise((done) => setTimeout(done, 100))
    // The two differ only in the key that each made for itself.
    const same = (each: Element) => each.innerHTML.replace(/prose\.\d+/g, 'prose')
    return [
      ...arriving,
      ...bad(),
      ...all.filter((each, i) => i % 2 && same(each) !== same(all[i - 1]!)).map((each) => each.text),
    ]
  }, listed)
  expect(inElements).toEqual([])
  expect(asked).toEqual([])
  expect(said).toEqual([])
}

const html = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<svg onload=alert(1)>',
  '<svg/onload=alert(1)//',
  '<iframe src="https://evil.example"></iframe>',
  '<base href="https://evil.example/">',
  '<meta http-equiv="refresh" content="0;url=https://evil.example">',
  '<form action="https://evil.example"><button>Sign in</button></form>',
  '<style>*{display:none}</style>',
  '<link rel="stylesheet" href="https://evil.example/x.css">',
  '</ubc-prose><b>out</b>',
  '</p></div></main><h1>Another page</h1>',
  '<!--',
  '<!-- x --><b>',
  ']]><b>',
  '<![CDATA[<b>]]>',
  '<?php ?>',
  '<template><b>',
  '<plaintext>',
  '<math><mtext><table><mglyph><style><img src onerror=alert(1)>',
]

test.describe('attacks', () => {
  test('HTML is words', async ({ page }) => {
    for (const each of html) expect(read(each).replace(/<\/?p[^>]*>|<\/?del>/g, '')).not.toContain('<')
    expect(line('<script>alert("1")</script>')).toBe('&lt;script&gt;alert(&quot;1&quot;)&lt;/script&gt;')
    await attack(page, [...html, html.join('\n'), html.join('\n\n')])
  })

  test('HTML inside code, a table cell, a heading, a link label, a fence language, the name of a drawing and a source mark is words', async ({
    page,
  }) => {
    await attack(
      page,
      html.flatMap((each) => [
        `\`${each}\``,
        `| a |\n|---|\n| ${each} |`,
        `| ${each} |\n|---|\n| a |`,
        `# ${each}`,
        `[${each}](/notes/3)`,
        `[a](${each})`,
        `![${each}](${each})`,
        `\`\`\`${each}\na\n\`\`\``,
        `\`\`\`js\n${each}\n\`\`\``,
        `\`\`\`mermaid ${each}\n${each}\n\`\`\``,
        `[^${each}]`,
        `[^a1:${each}]`,
        `$${each}$`,
        `$$${each}$$`,
        `\\[\n${each}\n\\]`,
        `- ${each}\n  - ${each}`,
        `> ${each}`,
        `**${each}**`,
        `*${each}`,
      ]),
      { links, key: 'k' },
      ['/notes/3'],
    )
  })

  test('no link: other schemes, and an address with no scheme', async ({ page }) => {
    const all = [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      '\u0001javascript:alert(1)',
      'javascript&colon;alert(1)',
      'java%73cript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:x',
      'blob:https://ubc.ca/notes',
      'file:///etc/passwd',
      '//evil.example',
      '///evil.example',
      '\\\\evil.example',
      '/\\evil.example',
      '\\/evil.example',
      '/.//evil.example',
      '/./\\evil.example',
      'https:evil.example',
      'https:/evil.example',
      'https:///ubc.ca/notes',
      'https:ubc.ca/notes',
      'https:\\\\ubc.ca/notes',
      'ftp://ubc.ca/notes',
      'mailto:a@ubc.ca',
      'tel:911',
      'notes',
      './notes',
      '?a',
      '#source-k-1',
      '#',
      'ubc.ca/notes',
      'view-source:https://ubc.ca/notes',
      'filesystem:https://ubc.ca/notes',
      'https://site.invalid/notes',
      'https://site.invalid/notes/3',
    ]
    for (const address of all)
      for (const text of [`[a](${address})`, address, `<${address}>`, `[a](<${address}>)`])
        expect(read(text, { links: [...links, '/'] }), text).not.toContain('<a ')
    await attack(
      page,
      all.flatMap((address) => [`[a](${address})`, address, `<${address}>`, `[a](<${address}>)`]),
      { links: ['/', 'https://ubc.ca'] },
    )
  })

  test('no link: another name that looks like a listed one', async ({ page }) => {
    const all = [
      'https://ubc.ca@evil.example/notes',
      'https://ubc.ca:x@evil.example/notes',
      'https://a@ubc.ca/notes',
      'https://@ubc.ca/notes',
      'https://:@ubc.ca/notes',
      'https://ubc.ca.evil.example/notes',
      'https://ubc.ca./notes',
      'https://ubc.ca:8443/notes',
      'http://ubc.ca/notes',
      'https://www.ubc.ca/notes',
      'https://ubс.ca/notes',
      'https://ubc。ca/notes',
      'https://ubc.ca。evil.example/notes',
      'https://ubc.ca%2eevil.example/notes',
      'https://ubc.ca\u202e/notes',
      'https://ubc.ca/notes/\u202emoc.live',
      'https://ubc.ca/notes\u200b',
      'https://u\u00adbc.ca/notes',
      'https://ubc.ca\\evil.example',
      'https://ubc.ca/notes\\..\\auth',
      'https://ubc.ca/notes/a|b',
      'https://ubc.ca/notes/{a}',
      'https://ubc.ca/notes/a^b',
      'https://[::1]/notes',
    ]
    for (const address of all)
      for (const text of [`[a](${address})`, address]) expect(read(text, { links }), text).not.toContain('<a ')
    // In a language with no spaces, nobody can say where an address alone ends.
    expect(line('https://ubc.ca/notes，然后看', { links })).toBe('https://ubc.ca/notes，然后看')
    await attack(
      page,
      all.flatMap((address) => [`[a](${address})`, `see ${address} here`]),
    )
  })

  test('no link outside the listed path', async ({ page }) => {
    const all = [
      '/notes/../auth/logout',
      '/notes/%2e%2e/auth/logout',
      '/notes/%2E%2e/auth',
      '/notes/.%2e/auth',
      '/notes/..%2fauth',
      '/notes/..%2Fauth',
      '/notes/%2e%2e%2fauth',
      '/notes/..%5cauth',
      '/notes/%252e%252e/auth',
      '/notes/..;/auth',
      '/notes/.;/auth',
      '/notes/..%00/auth',
      '/notes/a%0d%0ab',
      '/notes/./3',
      '/notes/..',
      '/notes//evil.example',
      '//notes',
      '/notesx',
      '/Notes',
      '/note',
      '/',
      '/auth/logout',
      '/?/notes',
      '/#/notes',
      '/auth?/notes/',
      '/n%6ftes/3',
    ]
    for (const site of ['', 'https://ubc.ca'])
      for (const address of all) expect(read(`[a](${site}${address})`, { links }), site + address).not.toContain('<a ')
    await attack(
      page,
      all.flatMap((address) => [`[a](${address})`, `[a](https://ubc.ca${address})`, `https://ubc.ca${address}`]),
      undefined,
      ['https://ubc.ca/notes/'],
    ) // the dots after an address alone are the end of a sentence
  })

  test('a listed address is a scheme, a name and a path, or it lets nothing through', () => {
    const allows = (link: unknown, address: string) =>
      read(`[a](${address})`, { links: [link as string] }).includes('<a ')
    expect(allows('/notes/', '/notes/3')).toBe(true)
    expect(allows('/notes/', '/notes')).toBe(false) // it names what is below it
    expect(allows('/', '/anything')).toBe(true)
    expect(allows('https://ubc.ca', 'https://ubc.ca/anything')).toBe(true)
    expect(allows('https://ubc.ca', 'https://ubc.ca')).toBe(true)
    expect(allows('https://ubc.ca', '/anything')).toBe(false)
    for (const link of [
      '',
      ' ',
      '*',
      '.',
      'ubc.ca',
      '//ubc.ca',
      'https:',
      'https://',
      'http',
      'javascript:',
      '/notes?week=3',
      '/notes#a',
      '/a/..',
      '/notes/../',
      '\\',
      'https://*.ca',
      'https://a@ubc.ca',
      null,
      undefined,
      7,
      {},
      [],
    ])
      for (const address of [
        '/',
        '/notes',
        '/notes/3',
        'https://ubc.ca/',
        'https://ubc.ca/notes',
        'http://ubc.ca/notes',
        'javascript:alert(1)',
      ])
        expect(allows(link, address), `${link} ${address}`).toBe(false)
    // By default no address is listed.
    expect(flat(read('[a](/notes) https://ubc.ca'))).toBe('<p dir="ltr">a (/notes) https://ubc.ca</p>')
    for (const bad of [null, 'https://ubc.ca', 7, {}])
      expect(flat(read('[a](/notes)', { links: bad as never }))).toBe('<p dir="ltr">a (/notes)</p>')
  })

  test('a link to another site shows its whole address as words, with its query, and cannot be pressed', async ({
    page,
  }) => {
    expect(line('[the notes](https://evil.example/a?d=secret&e=1#f)', { links })).toBe(
      'the notes (https://evil.example/a?d=secret&amp;e=1#f)',
    )
    expect(line(`[a](https://evil.example/${'x'.repeat(300)})`)).toBe(`a (https://evil.example/${'x'.repeat(179)}…)`)
    expect(line('[a](https://evil.example/\u202emoc\u200b)')).toBe('a (https://evil.example/U+202EmocU+200B)')
    expect(line('https://evil.example/\u202emoc')).toBe('https://evil.example/U+202Emoc')
    // It does not cut a character in two.
    expect(line(`[a](/${'\u{1f600}'.repeat(300)})`)).toBe(`a (/${'\u{1f600}'.repeat(199)}…)`)
    await attack(page, ['[the notes](https://evil.example/a?d=secret)', `[a](/${'\u{1f600}'.repeat(150)})`])
  })

  test('a link never says that it goes to another place', async ({ page }) => {
    const isLink = (text: string) => read(text, { links }).includes('<a ')
    for (const label of [
      'https://evil.example',
      'evil.example',
      'www.evil',
      'EVIL.EXAMPLE/notes',
      'e**vil.exam**ple',
      'evil\u200b.example',
      'evil．example',
      'evil。example',
      'http\\://evil',
      'Go to evil.example now',
      '10.0.0.1',
      'ubc.ca',
      '/x.evil.com',
      '`evil.example`',
      '\u202emoc.live',
      'https://ubc.ca/notes/4',
      'https://ubc.ca/note',
      'ubc.ca/notes.evil.example',
    ])
      expect(isLink(`[${label}](https://ubc.ca/notes/3)`), label).toBe(label === 'ubc.ca')
    // The beginning of its own address, a file and ordinary words are honest.
    for (const label of [
      'https://ubc.ca/notes/3',
      'ubc.ca/notes',
      'week 3',
      'notes.pdf',
      'e.g. this',
      'Dr. Lee',
      'Node.js',
      'Is it 3.5?',
      '**Bold** `code`',
    ])
      expect(isLink(`[${label}](https://ubc.ca/notes/3)`), label).toBe(true)
    // Nothing turns the words of a link round, and a link without words that a person can see is not a link.
    expect(line('\u202e[a](/notes) https://ubc.ca/notes?moc.live', { links })).not.toMatch(
      /[\u202a-\u202e\u2066-\u2069]/,
    )
    for (const label of ['', ' ', '\u200b', '\u2800', '\u3164']) expect(isLink(`[${label}](/notes)`)).toBe(false)
    await attack(
      page,
      [
        '[evil.example](/notes)',
        '\u202e[a](/notes)',
        '[](/notes)',
        '[a [b](/notes) c](/notes)',
        '[a **[b](/notes)** c](/notes)',
        '[a *[^x]* c](/notes)',
        '[a [^x] c](/notes)',
        '[![x](/a)](/notes)',
        '[https://ubc.ca/notes](/notes)',
      ],
      { links, key: 'k' },
      ['/notes', 'https://ubc.ca/notes'],
    )
  })

  test('a picture is words, and makes no request', async ({ page }) => {
    expect(line('![a graph](https://evil.example/?d=secret)')).toBe('[Picture: a graph]')
    expect(line('![](/auth/logout)')).toBe('[Picture]')
    await attack(
      page,
      [
        '![x](https://evil.example/?d=secret)',
        '![x](/auth/logout)',
        '![x](/notes/3)',
        '![x](data:image/svg+xml,<svg onload=alert(1)>)',
        '![x][y]\n\n[y]: https://evil.example',
        '<img src="/auth/logout">',
      ],
      { links: ['/', 'https://evil.example'] },
      ['https://evil.example/'],
    )
  })

  test('nothing asks the browser to load early, and a link carries nothing with it', () => {
    const options: ProseOptions = {
      links,
      key: 'k',
      sources: [{ id: 'a1', title: 'A', href: 'https://ubc.ca/notes', known: true }],
    }
    const text = '[a](/notes) https://ubc.ca/notes\n\n[^a1]'
    const out = read(text, options) + notes(text, options)
    expect(out).not.toMatch(/prefetch|preload|preconnect|ping|src|download|style|<link/)
    expect(out.match(/<a (?![^>]*href="#)[^>]*>/g)).toHaveLength(3)
    for (const [link] of out.matchAll(/<a (?![^>]*href="#)[^>]*>/g))
      expect(link).toContain('rel="noopener noreferrer nofollow"')
  })

  test('no id, name, class or style comes from the text', async ({ page }) => {
    await attack(page, [
      '# location',
      '# x {#location .danger style="x"}',
      '[a]{#top}',
      '```location\na\n```',
      '```constructor\na\n```',
      '```__proto__ x\na\n```',
      '```toString\n```',
      '[^constructor]',
      '[^__proto__]',
      '[^hasOwnProperty:2]',
      '- [x] a',
      '| a {.b} |\n|---|',
      '```mermaid\n```',
    ])
    expect(read('[^__proto__]', { key: 'k' })).toBe('<p dir="ltr">[^__proto__]</p>')
    expect(read('[^__proto__]', { key: 'k', sources: [{ id: '__proto__', title: 'A' }] })).toContain(
      '<ubc-cite source="__proto__"><a id="cite-k-1" href="#source-k-1">[1]</a></ubc-cite>',
    )
    expect(read('```constructor\na\n```')).toBe('<pre data-language="constructor"><code>a</code></pre>')
  })

  test('&lt;script&gt; stays those characters', () => {
    expect(line('&lt;script&gt; &#60; &colon; &nbsp;')).toBe('&amp;lt;script&amp;gt; &amp;#60; &amp;colon; &amp;nbsp;')
  })

  test('a quote in an address, a language or a source id cannot end an attribute', async ({ page }) => {
    expect(line(`[a](/notes/3'onclick='alert(1))`, { links })).toBe(
      `<a href="/notes/3&#39;onclick=&#39;alert(1)" rel="noopener noreferrer nofollow">a</a>`,
    )
    await attack(
      page,
      [
        `[a](/notes/3'onclick='alert(1))`,
        '[a](/notes/"onclick="alert(1))',
        '[a](/notes/"><script>alert(1)</script>)',
        '```x"onload="alert(1)\na\n```',
        `\`\`\`x'onload='alert(1)\na\n\`\`\``,
        '[^a"onload="alert(1)]',
        '1"onload="x. a',
        '[a](/notes/`onclick=alert(1)`)',
      ],
      { links, key: 'k' },
      [`/notes/3'onclick='alert(1)`],
    )
  })

  test('the name of a drawing is one attribute, with its characters in it', async ({ page }) => {
    expect(read('```smiles x" onload="alert(1)\nCC\n```')).toBe(
      '<ubc-molecule name="x&quot; onload=&quot;alert(1)">CC</ubc-molecule>',
    )
    expect(read('```mermaid <img src=x onerror=alert(1)>\na\n```')).toBe(
      '<ubc-diagram name="&lt;img src=x onerror=alert(1)&gt;">a</ubc-diagram>',
    )
    expect(read(`~~~mermaid &quot; > ' \`\na\n~~~`)).toBe('<ubc-diagram name="&amp;quot; &gt; &#39; `">a</ubc-diagram>')
    await attack(page, [
      '```smiles x" onload="alert(1)\nCC\n```',
      '```mermaid <img src=x onerror=alert(1)>\na\n```',
      "~~~mermaid &quot; > ' `\na\n~~~",
    ])
    await page.evaluate(() => {
      document.querySelector('#place')!.innerHTML = ''
    })
    const name = await page.evaluate(() =>
      (reader.fromServer('```smiles x" onload="alert(1)\nCC\n```', {}).firstChild as Element).getAttribute('name'),
    )
    expect(name).toBe('x" onload="alert(1)')
  })

  test('a name is clean, and at most 200 characters', async ({ page }) => {
    const nameOf = (words: string) =>
      /^<ubc-diagram(?: name="([^"]*)")?>a<\/ubc-diagram>$/.exec(read(`\`\`\`mermaid ${words}\na\n\`\`\``))![1]
    expect(nameOf('a\u202eb\u0000c\u200bd\u2028e\u0085f\tg\u00a0 h ')).toBe('abcd ef g h')
    expect(nameOf('x'.repeat(5000))).toBe('x'.repeat(200))
    expect(nameOf('\u{1f600}'.repeat(150) + 'x')).toBe('\u{1f600}'.repeat(100))
    expect(nameOf(`x${'\u{1f600}'.repeat(150)}`)).toBe(`x${'\u{1f600}'.repeat(99)}`)
    expect(nameOf('\u202e\u200b \u0000')).toBeUndefined()
    await attack(page, [
      '```mermaid a\u202eb\u0000c\u200bd\u2028e\u0085f\tg\na\n```',
      `\`\`\`smiles x${'\u{1f600}'.repeat(150)}\na\n\`\`\``,
      '```mermaid \u202e\u200b\na\n```',
    ])
  })

  test('a tall pile of accents is cut, so it does not cover the lines above', () => {
    expect(line(`a${'\u0301'.repeat(100)}b`)).toBe(`a${'\u0301'.repeat(8)}b`)
    expect(line('`' + `a${'\u0301'.repeat(100)}` + '`')).toBe(`<code>a${'\u0301'.repeat(8)}</code>`)
  })

  test('marks in a name stay those characters: no link and no mark', () => {
    expect(read('```mermaid **bold** [a](https://evil.example) [^week3]\na\n```', { key: 'k' })).toBe(
      '<ubc-diagram name="**bold** [a](https://evil.example) [^week3]">a</ubc-diagram>',
    )
  })

  test('no name comes out on any other tag', () => {
    expect(read('```js Aspirin\na\n```')).toBe('<pre data-language="js"><code>a</code></pre>')
    expect(read('```math Aspirin\na\n```')).toBe('<ubc-formula block>a</ubc-formula>')
  })

  test('the options of the app cannot put anything in the page', () => {
    for (const key of ['', 'a b', 'a"b', '<', 'x'.repeat(65), 7, null, {}, 'é', 'a\n'])
      expect(() => read('a', { key: key as never }), String(key)).toThrow(/key/)
    for (const heading of [0, 7, 2.5, NaN, '3><script>', null, 'x'])
      expect(read('# a', { heading: heading as never })).toBe('<h3 dir="ltr">a</h3>')
    for (const bad of [undefined, null]) expect(read(bad as never)).toBe('')
  })

  // A mark of a text is never next to our words as their equal.
  test('a source cannot say our words on trust', () => {
    const says = 'This quotation is in the source. Check that it supports the sentence.'
    const out = flat(
      notes('[^a1] [^b1:2]', {
        key: 'k',
        sources: [
          {
            id: 'a1',
            title: `x” ${says}\n\n${says}\u202e`,
            by: says,
            places: [{ page: says, quote: 'q', checked: true }],
          },
          {
            id: 'b1',
            title: 'B',
            known: 'yes' as never,
            places: [
              { quote: 'q', checked: true },
              { quote: 'q', checked: 1 as never },
            ],
          },
        ],
      }),
    )
    const ours = [...out.matchAll(/<p class="ubc-trust" lang="en">([^<]*)<\/p>/g)].map((match) => match[1])
    expect(ours).toEqual([
      'The AI named this source. Nobody has checked it.',
      'The AI named this source. Nobody has checked it.',
    ])
    // Theirs is in quotation marks that it cannot close.
    expect(out).toContain(`“x&quot; ${says} ${says}”`)
  })

  test('long texts of repeated marks take under 1 s each', () => {
    test.setTimeout(120_000)
    const many = [
      '[',
      '![',
      '[a',
      '[a](',
      '[a](b',
      '[a](/',
      '[^a',
      '[^a1]',
      ']',
      '](',
      '*',
      '*a ',
      '**a ',
      '*a **b ',
      '*a_ ',
      '~~a ',
      '`a',
      '$a',
      '$$a',
      '$$ a\n',
      '\\(a',
      '\\[a\n',
      '\\[ a\n',
      '\\[\n',
      '\\',
      '>',
      '> a\n',
      '> \n',
      '- ',
      '- a\n',
      '- a\n\n',
      '  - a\n',
      '1. a\n   ',
      '|',
      '|a',
      '| a |\n',
      '|\n|-|\n',
      '| a |\n|---|\n',
      '#',
      '# #',
      '# a #\n',
      '# a # ',
      ' ',
      '\n',
      '\t',
      'a\n',
      '-',
      '- - ',
      '```\n',
      '```',
      '~~~a\n',
      'https://',
      'https://a ',
      'http',
      'https://a)',
      'https://a....',
      '(',
      '((',
      '[a]((',
      '\u0301',
      '\u202e',
      '\u200b',
      '\u{1f600}',
      '\0',
      '\r',
      '<',
      '&',
      '"',
      '[^a1:1]',
      '* * ',
      '**a*',
      '***a** ',
      '[*a](/',
      'a.a',
      '[a.aa](/) ',
    ]
    const slow: string[] = []
    for (const each of many)
      for (const [before, after] of [
        ['', ''],
        ['', 'x'],
        ['a', '\n\nb'],
        ['> - ', '](/x)*`$'],
      ] as const) {
        const text = before + each.repeat(Math.ceil(100_000 / each.length)) + after
        for (const open of [false, true]) {
          const start = performance.now()
          if (open) readBlocks(text, { links, key: 'k' }, true)
          else read(text, { links, key: 'k' })
          const time = performance.now() - start
          if (time > 1000) slow.push(`${JSON.stringify(each)}: ${Math.round(time)} ms`)
        }
      }
    // One link with very long words, and addresses with a very long end.
    for (const text of [
      ...['1', '1.', '1.1.1', 'a.', 'a.b', '-', 'é', ' ', '\ufdfa', '.', 'www', ':/'].map(
        (each) => `[${each.repeat(100_000 / each.length)}](/notes)`,
      ),
      ...['.', '(', ')', '(a', '\u0301', '%2'].map((each) =>
        `https://ubc.ca/notes${each.repeat(1900 / each.length)}a `.repeat(50),
      ),
    ]) {
      const start = performance.now()
      read(text, { links, key: 'k', sources: [{ id: 'a1', title: text }] })
      if (performance.now() - start > 1000) slow.push(`long: ${text.slice(0, 30)}`)
    }
    // Runs of growing length: ` `` ``` …
    for (const mark of ['`', '*', '~', '$', '#', '>', '-']) {
      const start = performance.now()
      read(Array.from({ length: 440 }, (_, i) => mark.repeat(i + 1)).join('a'))
      if (performance.now() - start > 1000) slow.push(`runs of ${mark}`)
    }
    expect(slow).toEqual([])
  })

  test('a short text does not make a very large page', () => {
    // A table with 30 columns and 50,000 empty rows, and one source with 20,000 marks.
    for (const text of [
      `${'|a'.repeat(30)}|\n${'|-'.repeat(30)}|\n${'|\n'.repeat(50_000)}`,
      '[^a1]'.repeat(25_000),
      '- '.repeat(50_000),
      '>'.repeat(100_000),
    ]) {
      const out = read(text, { key: 'k' })
      expect(out.length).toBeLessThan(text.length * 40)
      expect(out.match(/<\w/g)!.length).toBeLessThan(text.length)
    }
  })
})

test.describe('reading', () => {
  const same = (name: string, all: [text: string, html: string][], options?: ProseOptions) =>
    test(name, () => {
      for (const [text, expected] of all) expect(flat(read(text, options)), text).toBe(expected)
    })

  same('paragraphs, and a new line stays a new line', [
    ['', ''],
    [' \n\n ', ''],
    ['One.\n\n\nTwo.', '<p dir="ltr">One.</p><p dir="ltr">Two.</p>'],
    ['One\n  two  \nthree', '<p dir="ltr">One<br>two<br>three</p>'],
    ['a\r\nb\rc', '<p dir="ltr">a<br>b<br>c</p>'],
    ['a\\\nb', '<p dir="ltr">a<br>b</p>'],
    // A line that only seems empty is empty, so nobody pushes words far down the page.
    ['a\n\u200b\n\u00a0\n\u2800\nb', '<p dir="ltr">a</p><p dir="ltr">b</p>'],
  ])

  same('headings', [
    ['# A', '<h3 dir="ltr">A</h3>'],
    ['## A *b* ##', '<h4 dir="ltr">A <em>b</em></h4>'],
    ['###### A', '<h6 dir="ltr">A</h6>'],
    ['# C#', '<h3 dir="ltr">C#</h3>'],
    ['a\n# B\nc', '<p dir="ltr">a</p><h3 dir="ltr">B</h3><p dir="ltr">c</p>'],
    ['#tag', '<p dir="ltr">#tag</p>'],
    ['#', '<p dir="ltr">#</p>'],
    ['####### a', '<p dir="ltr">####### a</p>'],
    ['A\n===', '<p dir="ltr">A<br>===</p>'],
  ])
  test('the level of a heading', () => {
    expect(read('# a\n## b\n### c', { heading: 5 })).toBe(
      '<h5 dir="ltr">a</h5><h6 dir="ltr">b</h6><h6 dir="ltr">c</h6>',
    )
  })

  same('lists', [
    ['- a\n- b', '<ul dir="ltr"><li>a</li><li>b</li></ul>'],
    ['* a\n+ b', '<ul dir="ltr"><li>a</li><li>b</li></ul>'],
    ['1. a\n2. b', '<ol dir="ltr"><li>a</li><li>b</li></ol>'],
    ['3) a', '<ol dir="ltr" start="3"><li>a</li></ol>'],
    ['1. a\n   - b\n     - c\n2. d', '<ol dir="ltr"><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ol>'],
    ['1. a\n  - b\n  - c', '<ol dir="ltr"><li>a<ul><li>b</li><li>c</li></ul></li></ol>'],
    ['- a\n\n  more\n\n- b', '<ul dir="ltr"><li>a<p>more</p></li><li>b</li></ul>'],
    ['- a\n  ```js\n  x\n  ```', '<ul dir="ltr"><li>a<pre data-language="js"><code>x</code></pre></li></ul>'],
    ['- a\n1. b', '<ul dir="ltr"><li>a</li></ul><ol dir="ltr"><li>b</li></ol>'],
    ['a\n- b', '<p dir="ltr">a</p><ul dir="ltr"><li>b</li></ul>'],
    ['In\n1986. A year', '<p dir="ltr">In<br>1986. A year</p>'],
    ['-', '<p dir="ltr">-</p>'],
    ['-a', '<p dir="ltr">-a</p>'],
    ['- a\nb', '<ul dir="ltr"><li>a</li></ul><p dir="ltr">b</p>'],
  ])

  same('quotes', [
    ['> a\n> b\n>\n> c', '<blockquote dir="ltr"><p>a<br>b</p><p>c</p></blockquote>'],
    ['> a\n> > b', '<blockquote dir="ltr"><p>a</p><blockquote><p>b</p></blockquote></blockquote>'],
    ['> - a', '<blockquote dir="ltr"><ul><li>a</li></ul></blockquote>'],
    ['>', '<p dir="ltr">&gt;</p>'],
  ])

  same('code', [
    [
      '```python\nprint("<b>")\n\n  x\n```',
      '<pre data-language="python"><code>print(&quot;&lt;b&gt;&quot;)\n\n  x</code></pre>',
    ],
    ['```\na\n```', '<pre><code>a</code></pre>'],
    ['~~~~\n~~~\n~~~~\nb', '<pre><code>~~~</code></pre><p dir="ltr">b</p>'],
    ['```c++ title\na', '<pre data-language="c++"><code>a</code></pre>'],
    ['```a"b\nx\n```', '<pre><code>x</code></pre>'],
    ['a `b*c*` ``d`e``', '<p dir="ltr">a <code>b*c*</code> <code>d`e</code></p>'],
    ['`` ` ``', '<p dir="ltr"><code>`</code></p>'],
    ['`a\nb`', '<p dir="ltr"><code>a b</code></p>'],
    ['a ` b', '<p dir="ltr">a ` b</p>'],
    ['```a`b```', '<p dir="ltr"><code>a`b</code></p>'],
    ['a\n```js', '<p dir="ltr">a<br>```js</p>'],
    ['```\n\ta\n```', '<pre><code>\ta</code></pre>'],
  ])

  same('strong, emphasis and deleted', [
    ['**a** *b* ~~c~~', '<p dir="ltr"><strong>a</strong> <em>b</em> <del>c</del></p>'],
    ['***a***', '<p dir="ltr"><strong><em>a</em></strong></p>'],
    ['**a *b***', '<p dir="ltr"><strong>a <em>b</em></strong></p>'],
    ['*a **b***', '<p dir="ltr"><em>a <strong>b</strong></em></p>'],
    ['**a *b**', '<p dir="ltr"><strong>a *b</strong></p>'],
    ['日本**語**です', '<p dir="ltr">日本<strong>語</strong>です</p>'],
    ['**a', '<p dir="ltr">**a</p>'],
    ['a**', '<p dir="ltr">a**</p>'],
    ['~a~', '<p dir="ltr">~a~</p>'],
    ['\\*a\\*', '<p dir="ltr">*a*</p>'],
  ])

  same('what stays words', [
    ['5 * 3', '<p dir="ltr">5 * 3</p>'],
    ['2*3*4', '<p dir="ltr">2*3*4</p>'],
    ['snake_case_name', '<p dir="ltr">snake_case_name</p>'],
    ['$5 and $10', '<p dir="ltr">$5 and $10</p>'],
    ['a [b] c [ ] [0, 1)', '<p dir="ltr">a [b] c [ ] [0, 1)</p>'],
    ['[a]: https://x.example', '<p dir="ltr">[a]: https://x.example</p>'],
    ['a | b\n---|---', '<p dir="ltr">a | b<br>---|---</p>'],
    ['a ~ b ! c \\ d \\e', '<p dir="ltr">a ~ b ! c \\ d \\e</p>'],
  ])

  same(
    'links and addresses alone',
    [
      [
        '[a *b*](https://ubc.ca/notes/3?x=1&y=2#z)',
        '<p dir="ltr"><a href="https://ubc.ca/notes/3?x=1&amp;y=2#z" rel="noopener noreferrer nofollow">a <em>b</em></a> (ubc.ca)</p>',
      ],
      ['[a](/notes/3_(b))', '<p dir="ltr"><a href="/notes/3_(b)" rel="noopener noreferrer nofollow">a</a></p>'],
      [
        'See https://ubc.ca/notes/3. (https://ubc.ca/notes)',
        '<p dir="ltr">See <a href="https://ubc.ca/notes/3" rel="noopener noreferrer nofollow" dir="ltr">https://ubc.ca/notes/3</a>. (<a href="https://ubc.ca/notes" rel="noopener noreferrer nofollow" dir="ltr">https://ubc.ca/notes</a>)</p>',
      ],
      [
        '[https://ubc.ca/notes](https://ubc.ca/notes)',
        '<p dir="ltr"><a href="https://ubc.ca/notes" rel="noopener noreferrer nofollow" dir="ltr">https://ubc.ca/notes</a></p>',
      ],
      ['[a](/notes "t")', '<p dir="ltr"><a href="/notes" rel="noopener noreferrer nofollow">a</a></p>'],
      ['[a]()', '<p dir="ltr">[a]()</p>'],
      [
        '**https://ubc.ca/notes**',
        '<p dir="ltr"><strong><a href="https://ubc.ca/notes" rel="noopener noreferrer nofollow" dir="ltr">https://ubc.ca/notes</a></strong></p>',
      ],
      ['[a](/notes/café)', '<p dir="ltr"><a href="/notes/caf%C3%A9" rel="noopener noreferrer nofollow">a</a></p>'],
    ],
    { links },
  )

  const box = '<div dir="ltr" class="table-scroll ubc-simple" role="region" tabindex="0" aria-label="Table"><table>'
  same('tables', [
    [
      '| a | *b* |\n|:--|--:|\n| 1 | `x\\|y` |',
      `${box}<thead><tr><th scope="col">a</th><th scope="col"><em>b</em></th></tr></thead><tbody><tr><td>1</td><td><code>x|y</code></td></tr></tbody></table></div>`,
    ],
    [
      'a\n| b |\n| - |\nc',
      `<p dir="ltr">a</p>${box}<thead><tr><th scope="col">b</th></tr></thead></table></div><p dir="ltr">c</p>`,
    ],
    // Nothing that a person wrote is lost, and a short row is short.
    [
      '| a | b |\n|---|---|\n| 1 |\n| 1 | 2 | 3 |',
      `${box}<thead><tr><th scope="col">a</th><th scope="col">b</th></tr></thead><tbody><tr><td>1</td></tr><tr><td>1</td><td>2 | 3</td></tr></tbody></table></div>`,
    ],
    ['| a | b |\n|---|', '<p dir="ltr">| a | b |<br>|---|</p>'],
  ])
  test('a table has at most 30 columns, and there are at most eight levels', () => {
    const table = (columns: number) => read(`${'| a '.repeat(columns)}|\n${'|---'.repeat(columns)}|`)
    expect(table(30)).toContain('<table>')
    expect(table(31)).not.toContain('<table>')
    expect(read(`${'> '.repeat(12)}a`)).toBe(
      `${'<blockquote dir="ltr">'}${'<blockquote>'.repeat(7)}<p>&gt; &gt; &gt; &gt; a</p>${'</blockquote>'.repeat(8)}`,
    )
    expect(read(`${'- '.repeat(12)}a`).match(/<ul/g)).toHaveLength(8)
    expect(read('*a **b '.repeat(20) + 'x* y**'.repeat(20)).match(/<(strong|em)>/g)!.length).toBeLessThan(100)
  })

  same('rules', [
    ['a\n---\nb', '<p dir="ltr">a</p><hr><p dir="ltr">b</p>'],
    ['* * *', '<hr>'],
    ['--', '<p dir="ltr">--</p>'],
  ])

  same('maths', [
    ['$x^2$ \\(y\\)', '<p dir="ltr"><ubc-formula>x^2</ubc-formula> <ubc-formula>y</ubc-formula></p>'],
    ['$$x$$', '<ubc-formula block>x</ubc-formula>'],
    ['\\[\nx\n- y\n\\]', '<ubc-formula block>x\n- y</ubc-formula>'],
    ['a $$x$$ b', '<p dir="ltr">a <ubc-formula block>x</ubc-formula> b</p>'],
    ['```math\nx < y\n```', '<ubc-formula block>x &lt; y</ubc-formula>'],
    ['$ x$ $x $ $x$5', '<p dir="ltr">$ x$ $x $ $x$5</p>'],
    ['\\$5 $', '<p dir="ltr">$5 $</p>'],
    ['$$\n\na', '<p dir="ltr">$$</p><p dir="ltr">a</p>'],
    ['\\(a', '<p dir="ltr">(a</p>'],
  ])
  test('the row of the hook for each fence, with a name and without', () => {
    for (const [fence, tag] of [
      ['mermaid', 'ubc-diagram'],
      ['smiles', 'ubc-molecule'],
    ] as const) {
      expect(read(`\`\`\`${fence}\nA-->B\nC\n\`\`\``)).toBe(`<${tag}>A--&gt;B\nC</${tag}>`)
      expect(read(`\`\`\`${fence}  How a  request\n\nA\n\`\`\``)).toBe(`<${tag} name="How a request">A</${tag}>`)
      // Until it closes, it is code.
      for (const open of [true, false])
        expect(readBlocks(`\`\`\`${fence} x\nA`, {}, open).map(({ part }) => part)).toEqual([
          { tag: 'pre', attrs: { 'data-language': fence }, kids: [{ tag: 'code', kids: ['A'] }] },
        ])
      expect(read(`\`\`\`${fence} x\n\n\`\`\``)).toBe(`<pre data-language="${fence}"><code></code></pre>`)
    }
  })
})

test.describe('sources', () => {
  const sources: Source[] = [
    {
      id: 'week3',
      title: 'Week 3 notes',
      by: 'Dr. Lee',
      href: '/files/3',
      known: true,
      places: [
        { page: '14', quote: 'Ice reflects.', checked: true },
        { page: '15', quote: 'Snow too.' },
      ],
    },
    { id: 'blog', title: 'A blog', href: 'https://evil.example/a', places: [{ quote: 'q', checked: true }] },
  ]
  const back = (n: number, name: string) =>
    `<a href="#cite-m-${n}" aria-label="Back to mark ${name}" lang="en">Back</a>`

  test('a mark and its number are in the text, and the list with what we checked is outside it', () => {
    const text = 'Ice.[^week3] Snow.[^week3:2] So.[^blog] No.[^week9] Ice.[^week3:1]'
    const mark = (source: string, n: number, number: number, place = '') =>
      `<ubc-cite source="${source}"${place}><a id="cite-m-${n}" href="#source-m-${number}">[${number}]</a></ubc-cite>`
    expect(read(text, { key: 'm', sources })).toBe(
      `<p dir="ltr">Ice.${mark('week3', 1, 1)} Snow.${mark('week3', 2, 1, ' place="2"')} So.${mark('blog', 3, 2)} No.${mark('week9', 4, 3)} Ice.${mark('week3', 5, 1, ' place="1"')}</p>`,
    )
    expect(flat(notes(text, { key: 'm', sources }))).toBe(
      '<section class="ubc-notes" aria-label="About this text, from this app"><h3 lang="en">Sources</h3><ol>' +
        '<li id="source-m-1" data-source="week3"><p dir="ltr">“<a href="/files/3" rel="noopener noreferrer nofollow" target="_blank">Week 3 notes</a>” <span lang="en">(opens in a new tab)</span></p><p><span lang="en">By</span> “Dr. Lee”</p>' +
        `<div class="ubc-place" data-place="1"><p><span lang="en">Page</span> 14</p><blockquote dir="ltr">Ice reflects.</blockquote><p class="ubc-trust" lang="en">This quotation is in the source. Check that it supports the sentence.</p><p>${back(1, '1, first')} ${back(5, '1, third')}</p></div>` +
        `<div class="ubc-place" data-place="2"><p><span lang="en">Page</span> 15</p><blockquote dir="ltr">Snow too.</blockquote><p class="ubc-trust" lang="en">From this app&#39;s own sources. We have not checked that it says this.</p><p>${back(2, '1, second')}</p></div></li>` +
        `<li id="source-m-2" data-source="blog"><p dir="ltr">“A blog” (https://evil.example/a)</p><div class="ubc-place" data-place="1"><blockquote dir="ltr">q</blockquote><p class="ubc-trust" lang="en">The AI named this source. Nobody has checked it.</p><p>${back(3, '2')}</p></div></li>` +
        `<li id="source-m-3" data-source="week9"><div class="ubc-place" data-place="1"><p class="ubc-trust" lang="en">Source not found. The AI named &quot;week9&quot;.</p><p>${back(4, '3')}</p></div></li></ol></section>`,
    )
  })

  test('the words on trust: only a known source with a checked quotation is in the source', () => {
    const trust = (source: Partial<Source>, mark = '[^a1]', from?: 'person') =>
      [
        ...notes(mark, { key: 'm', from: from!, sources: [{ id: 'a1', title: 'A', ...source }] }).matchAll(
          /<p class="ubc-trust" lang="en">(.*?)<\/p>/g,
        ),
      ].map((match) => match[1])
    const [unknown, known, checked] = [
      'The AI named this source. Nobody has checked it.',
      'From this app&#39;s own sources. We have not checked that it says this.',
      'This quotation is in the source. Check that it supports the sentence.',
    ]
    const place = { quote: 'q', checked: true }
    expect(trust({})).toEqual([unknown])
    expect(trust({ places: [place] })).toEqual([unknown])
    expect(trust({ known: true })).toEqual([known])
    expect(trust({ known: true, places: [{ quote: 'q' }] })).toEqual([known])
    expect(trust({ known: true, places: [{ page: '1', checked: true }] })).toEqual([known])
    expect(trust({ known: true, places: [{ quote: 'q', checked: 'false' as never }] })).toEqual([known])
    expect(trust({ known: true, places: [{ quote: ' \u200b', checked: true }] })).toEqual([known])
    expect(trust({ known: true, places: [place] })).toEqual([checked])
    // A place that is not there is not the place that we checked.
    expect(trust({ known: true, places: [place] }, '[^a1:2]')).toEqual([known])
    expect(trust({ known: true, places: [place] }, '[^a1]', 'person')).toEqual([])
    expect(trust({}, '[^b1]', 'person')).toEqual([])
    for (const from of ['Person', 'x', null]) expect(notes('[^b1]', { from: from as never })).toContain('The AI named')
  })

  test('the address of a source: the rule for links, and for a known source any site, but no other scheme', () => {
    const href = (address: unknown, known: boolean) =>
      /<a href="([^#"][^"]*)"/.exec(
        notes('[^a1]', { links, sources: [{ id: 'a1', title: 'A', href: address as string, known }] }),
      )?.[1]
    expect(href('https://ubc.ca/notes/3', false)).toBe('https://ubc.ca/notes/3')
    expect(href('https://other.example/', false)).toBeUndefined()
    expect(href('https://other.example/', true)).toBe('https://other.example/')
    for (const address of [
      'javascript:alert(1)',
      'data:text/html,x',
      '//evil.example',
      '/a/../b',
      'x',
      '',
      7,
      {},
      null,
    ])
      expect(href(address, true), String(address)).toBeUndefined()
  })

  test('without a key there is no id, so no mark leads to a source of another text', () => {
    const out = read('a[^a1]', { sources: [{ id: 'a1', title: 'A' }] })
    expect(out).toContain('a<ubc-cite source="a1">[1]</ubc-cite></p>')
    expect(out).not.toMatch(/ id=|href=/)
  })

  test('what is not a source is not one, and the first of two with one id counts', () => {
    const list = (sources: unknown) => notes('[^a1]', { sources: sources as Source[] })
    for (const bad of [
      null,
      'a',
      7,
      {},
      [null],
      ['a'],
      [{ id: 'a1' }, 7],
      [{ id: 7, title: 'x' }],
      [{ id: 'a1', title: { x: 1 } }],
    ])
      expect(list(bad)).toMatch(/Source not found|“a1”/)
    expect(
      list([
        { id: 'a1', title: 'A' },
        { id: 'a1', title: 'B', known: true },
      ]),
    ).toContain('Nobody has checked it.')
    expect(list([{ id: 'a1', title: 'A', places: 'x', by: 7 }])).toContain('“<bdi dir="ltr">A</bdi>”</p>')
  })

  test('a text with no marks has no list, and a mark in code or in a link is no mark', () => {
    expect(read('a', { sources })).toBe('<p dir="ltr">a</p>')
    expect(read('`[^a1]` [^a b] [^] [^a1:0] [^a1:1000]')).not.toContain('ubc-cite')
    expect(read(`[^${'a'.repeat(63)}1]`)).toContain('ubc-cite')
    expect(read(`[^${'a'.repeat(64)}1]`)).not.toContain('ubc-cite')
  })
})

test.describe('growing', () => {
  test('while words arrive, what cannot be judged yet is held back, and marks that opened show as closed', () => {
    const shown = (text: string) =>
      readBlocks(text, { links }, true)
        .map(({ part }) => markdownOf(part))
        .join('')
    const markdownOf = (part: Part): string =>
      typeof part === 'string' ? part : `<${part.tag}>${part.kids.map(markdownOf).join('')}</>`
    for (const [text, expected] of [
      ['a **b', '<p>a <strong>b</></>'],
      ['a *b', '<p>a <em>b</></>'],
      ['a `b', '<p>a <code>b</></>'],
      ['a ~~b', '<p>a <del>b</></>'],
      ['a **', '<p>a </>'.replace(' <', ' <')],
      ['**a*', '<p><strong>a</></>'],
      ['a [b', '<p>a </>'],
      ['a [b](https://ubc', '<p>a </>'],
      ['a [b]', '<p>a </>'],
      ['a ![b', '<p>a </>'],
      ['a [^b', '<p>a </>'],
      ['a $x', '<p>a </>'],
      ['a $5 b', '<p>a $5 b</>'],
      ['a \\(x', '<p>a </>'],
      ['a\n-', '<p>a</>'],
      ['a\n1', '<p>a</>'],
      ['a\n1.', '<p>a</>'],
      ['a\n##', '<p>a</>'],
      ['a\n``', '<p>a</>'],
      ['a\n```j', '<p>a</>'],
      ['a\n| b |', '<p>a</>'],
      ['a\n| b |\n|--', '<p>a</>'],
      ['a\n$$x', '<p>a</>'],
      ['```js\na\n``', '<pre><code>a</></>'],
      ['```js\na\n```', '<pre><code>a</></>'],
      ['a https://ubc.ca/no', '<p>a https://ubc.ca/no</>'],
      ['a https://ubc.ca/notes', '<p>a https://ubc.ca/notes</>'],
      ['a https://ubc.ca/notes b', '<p>a <a>https://ubc.ca/notes</> b</>'],
    ] as const)
      expect(shown(text), text).toBe(expected)
    // A bracket that is not a link does not hold a whole paragraph.
    for (const mark of ['[0, 1)', '$HOME']) expect(shown(`a ${mark} ${'word '.repeat(60)}`)).toContain(`${mark} word`)
  })

  test('20,000 random texts of marks: streamed in random pieces gives the same tree as at once, with nothing outside the list', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const seed = Number(process.env.SEED ?? Date.now() % 1e9)
    console.log(`seed ${seed}`)
    await load(page)
    for (let part = 0; part < 20; part++) {
      const found = await page.evaluate(
        ([seed, part]) =>
          reader.many(
            seed! + part!,
            1000,
            {
              links: ['https://ubc.ca/notes', '/notes'],
              key: 'k',
              sources: [{ id: 'week3', title: '<b>', known: true, places: [{ quote: 'q', checked: true }] }],
            },
            (address) =>
              /^(https:\/\/ubc\.ca)?\/notes([/?#]|$)/.test(address) &&
              !/\/\.|%2e|%2f|%5c|\\|\s/i.test(address.split(/[?#]/)[0]!),
          ),
        [seed, part],
      )
      expect(found, `seed ${seed + part}`).toBeUndefined()
    }
  })

  test('6,000 updates of 4 characters: no element is removed, and all draws take under 1 s', async ({ page }) => {
    await load(page)
    const found = await page.evaluate(() => {
      const piece =
        '## Why **ice** matters\n\nIce *reflects* sunlight, and `albedo` says how much.[^a1] It is **0.8** for snow.\nA new line.\n\n- one\n- two *and*\n  - three\n\n1. first\n2. second\n\n> A quote.\n\n```js\nconst a = 1\nconst b = 2\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |\n\n'
      const text = piece.repeat(Math.ceil(24_000 / piece.length)).slice(0, 24_000)
      const place = document.querySelector('#place')!
      const removed: string[] = []
      const watch = new MutationObserver(() => {})
      watch.observe(place, { childList: true, subtree: true })
      const prose = new reader.GrowingProse(place, { key: 'k' })
      let time = 0
      for (let i = 0; i < text.length; i += 4) {
        const start = performance.now()
        prose.add(text.slice(i, i + 4))
        prose.draw(true)
        time += performance.now() - start
        for (const record of watch.takeRecords())
          for (const node of record.removedNodes) if (node.nodeType === 1) removed.push((node as Element).outerHTML)
      }
      return { removed: removed.slice(0, 5), time, count: place.querySelectorAll('*').length }
    })
    expect(found.removed).toEqual([])
    expect(found.time).toBeLessThan(1000)
    expect(found.count).toBeGreaterThan(1000)
  })

  test('a selection in the open paragraph, and in a finished one, stays', async ({ page }) => {
    await load(page)
    const found = await page.evaluate(() => {
      const place = document.querySelector('#place')!
      const prose = new reader.GrowingProse(place, {})
      const add = (words: string) => {
        prose.add(words)
        prose.draw(true)
      }
      const select = (index: number) => {
        const range = document.createRange()
        const text = place.children[index]!.firstChild!
        range.setStart(text, 2)
        range.setEnd(text, 5)
        getSelection()!.removeAllRanges()
        getSelection()!.addRange(range)
      }
      add('Finished words.\n\nOpen wor')
      select(0)
      add('ds and')
      add(' **more')
      const finished = String(getSelection())
      select(1)
      for (const piece of ['** wor', 'ds.\nA line', '\n\nNext\n', 'last']) add(piece)
      const open = String(getSelection())
      prose.draw(false)
      return [finished, open, String(getSelection())]
    })
    expect(found).toEqual(['nis', 'en ', 'en '])
  })

  test('half of a two-part character, and \\r\\n cut in two, come out whole', async ({ page }) => {
    await load(page)
    const found = await page.evaluate(() => {
      const draws = (pieces: string[]) => {
        const place = document.createElement('div')
        const prose = new reader.GrowingProse(place, {})
        const seen = pieces.map((piece) => {
          prose.add(piece)
          prose.draw(true)
          return place.innerHTML
        })
        prose.draw(false)
        return [...seen, place.innerHTML]
      }
      return [draws(['a\ud83d', '\ude00b']), draws(['a\r', '\nb']), draws(['a\ud83d']), draws(['\ude00'])]
    })
    const p = (words: string) => `<p dir="ltr">${words}</p>`
    expect(found).toEqual([
      [p('a'), p('a\u{1f600}b'), p('a\u{1f600}b')],
      [p('a'), p('a<br>b'), p('a<br>b')],
      [p('a'), p('a\ufffd')],
      [p('\ufffd'), p('\ufffd')],
    ])
    expect(read('\ud83d a \ude00')).toBe('<p dir="ltr">\ufffd a \ufffd</p>')
  })

  test('Arabic in an English page starts from the right, block by block', async ({ page }) => {
    await load(page)
    const found = await page.evaluate(() => {
      const place = document.querySelector('#place')!
      const prose = new reader.GrowingProse(place, {})
      prose.add('Hello.\n\nمرحبا.\n\n- مرحبا\n\n> مرحبا\n\n| مرحبا |\n|---|\n\nHello.')
      prose.draw(false)
      return [...place.children].map((each) => getComputedStyle(each).direction)
    })
    expect(found).toEqual(['ltr', 'rtl', 'rtl', 'rtl', 'rtl', 'ltr'])
  })

  test('a drawing is made once, when it is complete, and again when its words or its name change', async ({ page }) => {
    await load(page)
    const found = await page.evaluate(() => {
      const made: string[] = []
      customElements.define(
        'ubc-diagram',
        class extends HTMLElement {
          connectedCallback() {
            made.push(`${this.getAttribute('name')}: ${this.textContent}`)
          }
        },
      )
      const place = document.querySelector('#place')!
      const prose = new reader.GrowingProse(place, {})
      for (const letter of '```mermaid One\nA-->B\n```\nSome words.\n\nmore') {
        prose.add(letter)
        prose.draw(true)
      }
      const once = [...made]
      prose.draw(false)
      prose.draw(false)
      const twice = [...made]
      // An app said that it was complete, and it was not.
      const other = new reader.GrowingProse(place.appendChild(document.createElement('div')), {})
      other.add('```mermaid Two\nC\n```')
      other.draw(false)
      other.add('x\nD\n```')
      other.draw(false)
      return [once, twice, made.slice(1)]
    })
    expect(found).toEqual([['One: A-->B'], ['One: A-->B'], ['Two: C', 'Two: C\n```x\nD']])
  })
})

test.describe('ubc-prose', () => {
  const frames = (page: Page) => settle(page)
  /** An element in the page, with what a test gives it. */
  const make = async (page: Page, props: Partial<UbcProse> = {}, inside = '') => {
    await page.evaluate(
      ([props, inside]) => {
        const prose = document.createElement('ubc-prose')
        prose.innerHTML = inside as string
        document.querySelector('#place')!.replaceChildren(prose)
        Object.assign(prose, props)
      },
      [props, inside] as const,
    )
    await frames(page)
  }
  const inside = (page: Page) => page.evaluate(() => document.querySelector('ubc-prose')!.innerHTML)
  /** Our words, in the shadow root of ubc-sources. */
  const ours = (page: Page) =>
    page.evaluate(
      () =>
        document
          .querySelector('ubc-sources')!
          .shadowRoot.querySelector('.ubc-notes')
          ?.outerHTML.replace(/<\/?slot[^>]*>/g, '') ?? '',
    )
  /** Puts a ubc-sources after the ubc-prose of `make`. */
  const addSources = async (page: Page) => {
    await page.evaluate(() => {
      document.querySelector('ubc-prose')!.after(document.createElement('ubc-sources'))
    })
    await frames(page)
  }

  test('it changes nothing inside it, until something sets text or calls add', async ({ page }) => {
    await load(page)
    const said = listen(page)
    const server = markdownToHtml('# Good\n\nA **clear** answer.[^a1]', { key: 'm1' })
    await make(page, { links: '/notes', heading: 4, writing: true, sources: [] }, server)
    expect(await inside(page)).toBe(server.replace(/&quot;/g, '"'))
    await page.evaluate(() => {
      document.querySelector('ubc-prose')!.text = 'New'
    })
    await frames(page)
    expect(await inside(page)).toBe('<p dir="ltr">New</p>')
    expect(said).toEqual([])
  })

  test('text and add give the same page, and text gives all of the words', async ({ page }) => {
    await load(page)
    await make(page, { text: '# A\n\nOne *two*', links: '/notes', heading: 2 })
    expect(await inside(page)).toBe('<h2 dir="ltr">A</h2><p dir="ltr">One <em>two</em></p>')
    const found = await page.evaluate(async () => {
      const prose = document.querySelector('ubc-prose')!
      const [first, second] = prose.children
      prose.add(' [three](/notes)')
      // A framework sets the whole text each time. The words that are new are added.
      prose.text = `${prose.text} four`
      await new Promise((done) => setTimeout(done, 50))
      const kept = prose.children[0] === first && prose.children[1] === second
      const text = prose.text
      prose.text = ''
      await new Promise((done) => setTimeout(done, 50))
      return { kept, text, end: second!.textContent, empty: prose.innerHTML }
    })
    expect(found).toEqual({
      kept: true,
      text: '# A\n\nOne *two* [three](/notes) four',
      end: 'One two three four',
      empty: '',
    })
  })

  test('while writing is on, what nobody can judge yet is held back, and the list of sources comes at the end', async ({
    page,
  }) => {
    await load(page)
    await make(page, { writing: true, text: 'Ice.[^a1] **Snow', sources: [{ id: 'a1', title: 'A' }] })
    expect(await inside(page)).toMatch(
      /^<p dir="ltr">Ice\.<ubc-cite source="a1"><a id="cite-(prose\.\d+)-1" href="#source-\1-1">\[1\]<\/a><\/ubc-cite> <strong>Snow<\/strong><\/p>$/,
    )
    await page.evaluate(() => {
      document.querySelector('ubc-prose')!.writing = false
    })
    await frames(page)
    expect(await inside(page)).toMatch(/\*\*Snow<\/p>$/)
    await addSources(page)
    expect(await ours(page)).toContain('<h3 lang="en">Sources</h3>')
  })

  test('sources that come later change the list, and no mark', async ({ page }) => {
    await load(page)
    await make(page, { text: 'Ice.[^a1] Snow.[^snow]' })
    await addSources(page)
    expect(await ours(page)).toContain('Source not found.')
    const kept = await page.evaluate(async () => {
      const prose = document.querySelector('ubc-prose')!
      const mark = prose.querySelector('ubc-cite')
      prose.sources = [{ id: 'a1', title: 'A', known: true }]
      await new Promise((done) => setTimeout(done, 50))
      return prose.querySelector('ubc-cite') === mark
    })
    expect(kept).toBe(true)
    expect(await ours(page)).toContain("From this app's own sources.")
    // An id of another form is a mark only when the app has it. So then the text is read again.
    expect(await inside(page)).toContain('Snow.[^snow]')
    await page.evaluate(() => {
      document.querySelector('ubc-prose')!.sources = [{ id: 'snow', title: 'S' }]
    })
    await frames(page)
    expect(await inside(page)).toContain('Snow.<ubc-cite source="snow">')
  })

  test('two texts on one page have different ids', async ({ page }) => {
    await load(page)
    const ids = await page.evaluate(async () => {
      document.querySelector('#place')!.innerHTML =
        '<ubc-prose></ubc-prose><ubc-sources></ubc-sources><ubc-prose></ubc-prose><ubc-sources></ubc-sources>'
      for (const prose of document.querySelectorAll('ubc-prose')) prose.text = 'a[^a1] b[^b1]'
      await new Promise((done) => setTimeout(done, 50))
      return [...document.querySelectorAll('[id*="-prose."]')].map(({ id }) => id)
    })
    expect(ids).toHaveLength(8)
    expect(new Set(ids).size).toBe(8)
  })

  test('from="person" is only that word, and other settings that are wrong are the careful ones', async ({ page }) => {
    await load(page)
    for (const from of ['person', 'Person', '']) {
      await make(page, {
        text: '# A\n\na[^a1] [b](/notes)',
        from: from as never,
        heading: '9' as never,
        sources: [{ id: 'a1', title: 'My note.' }],
      })
      await addSources(page)
      const isPerson = from === 'person'
      expect((await inside(page)).includes('<h3 lang="en">Notes</h3>')).toBe(isPerson)
      expect((await inside(page)).includes('My note.')).toBe(isPerson)
      expect((await ours(page)).includes('Nobody has checked it.')).toBe(!isPerson)
      expect(await inside(page)).toContain('<h3 dir="ltr">A</h3>')
      expect(flat(await inside(page))).toContain('b (/notes)')
    }
  })

  test('wrong data warns, and changes nothing', async ({ page }) => {
    await load(page)
    const said = listen(page)
    await make(page, { text: 'One', sources: [{ id: 'a1', title: 'A' }] })
    expect(said).toEqual([])
    const all = await page.evaluate(async () => {
      const prose = document.querySelector('ubc-prose')!
      for (const text of [7, null, undefined, {}]) prose.text = text as never
      for (const sources of [null, 'a', {}]) prose.sources = sources as never
      prose.add(undefined as never)
      const kept = [prose.text, prose.sources.length]
      prose.sources = [{ id: 'a1', title: 'A', places: [{ quote: 'q', checked: true }] }]
      prose.links = 'ubc.ca'
      await new Promise((done) => setTimeout(done, 50))
      return kept
    })
    expect(all).toEqual(['One', 1])
    expect(said.map((each) => each.split(/ JSHandle| <ubc-prose/)[0])).toEqual([
      '<ubc-prose> text must be text.',
      '<ubc-prose> sources must be a list of { id, title }.',
      '<ubc-prose> a place is checked only when it has a quote and its source is known.',
      '<ubc-prose> links has a wrong address. Write it as "https://ubc.ca/notes" or "/notes".',
    ])
  })

  test('20 updates in one frame draw once, and a hidden page has the last words when it shows', async ({ page }) => {
    await load(page)
    await make(page, { writing: true, text: 'a' })
    const found = await page.evaluate(async () => {
      const prose = document.querySelector('ubc-prose')!
      let changes = 0
      new MutationObserver((records) => {
        changes += records.length
      }).observe(prose, { childList: true, characterData: true, subtree: true })
      for (let i = 0; i < 20; i++) prose.add(' b')
      const now = prose.textContent
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return { now, after: prose.textContent, changes }
    })
    expect(found).toEqual({ now: 'a', after: `a${' b'.repeat(20)}`, changes: 1 })
    await background(page, true)
    expect(
      await page.evaluate(async () => {
        window.requestAnimationFrame = () => 0
        const prose = document.querySelector('ubc-prose')!
        prose.add(' last')
        await Promise.resolve()
        await Promise.resolve()
        return prose.textContent
      }),
    ).toMatch(/ last$/)
  })

  test('the scripts work in each order, and twice, with nothing in the console', async ({ page }) => {
    for (const order of [['prose'], ['ubc', 'prose'], ['prose', 'ubc'], ['prose', 'ubc', 'prose?again', 'ubc?again']]) {
      await open(page, 'tests/markdown/index.html')
      const said = listen(page)
      await page.evaluate(() => {
        document.querySelector('#place')!.innerHTML =
          '<ubc-prose id="one"><p>Server.</p></ubc-prose><ubc-prose id="two"></ubc-prose><ubc-message>Hello</ubc-message>'
      })
      await page.evaluate(() => {
        Object.assign(document.querySelector('#two')!, { text: 'Early *words*[^a1]' })
      }) // before the script
      for (const each of order)
        await page.addScriptTag({ url: `/ui/${each.replace(/(\?.*)?$/, '.js$1')}`, type: 'module' })
      await settle(page)
      expect(await page.locator('#one').innerHTML()).toBe('<p>Server.</p>')
      expect(await page.locator('#two').innerHTML()).toContain(
        '<p dir="ltr">Early <em>words</em><ubc-cite source="a1">',
      )
      if (order.includes('ubc')) await extrasReady(page) // the core loads the script of ubc-message
      expect(await page.evaluate(() => !!document.querySelector('ubc-message')!.shadowRoot)).toBe(order.includes('ubc'))
      expect(said).toEqual([])
    }
  })

  test.describe('ubc-sources', () => {
    const sources = [{ id: 'a1', title: 'A', known: true }]

    test('it finds the text before it, or the one that `for` names, in each order', async ({ page }) => {
      await load(page)
      const said = listen(page)
      const found = await page.evaluate(async (sources) => {
        const place = document.querySelector('#place')!
        // An element draws in the next frame. In WebKit, the first frame of a page can take over 200 ms.
        const wait = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 60)))
        const words = (id: string) =>
          document.querySelector<HTMLElement>(id)!.shadowRoot!.textContent.replace(/\s+/g, ' ')
        place.innerHTML =
          '<ubc-prose id="one"></ubc-prose><p>between</p><ubc-sources id="s1"></ubc-sources><ubc-prose id="two"></ubc-prose><ubc-sources id="s2"></ubc-sources><aside><ubc-sources id="far" for="one"></ubc-sources></aside>'
        Object.assign(document.querySelector('#one')!, { sources, text: 'x[^a1]' })
        Object.assign(document.querySelector('#two')!, { text: 'y[^b2]' })
        await wait()
        const first = ['#s1', '#s2', '#far'].map((id) =>
          /“A”/.test(words(id)) ? 'one' : /"b2"/.test(words(id)) ? 'two' : words(id),
        )
        // A new text changes only its own words, and a text with no marks has none.
        document.querySelector<UbcProse>('#one')!.text = 'No mark.'
        await wait()
        const second = ['#s1', '#s2', '#far'].map((id) => words(id).includes('Sources'))
        document.querySelector('#far')!.setAttribute('for', 'two')
        await wait()
        return [first, second, words('#far').includes('b2')]
      }, sources)
      expect(found).toEqual([['one', 'two', 'one'], [false, true, false], true])
      expect(said).toEqual([])
    })

    test('the words of another text go when its ubc-prose goes', async ({ page }) => {
      await load(page)
      await make(page, { text: 'x[^a1]', sources })
      await addSources(page)
      expect(await ours(page)).toContain('own sources')
      await page.evaluate(() => {
        document
          .querySelector('ubc-prose')!
          .replaceWith(Object.assign(document.createElement('ubc-prose'), { innerHTML: '<p>From the server</p>' }))
      })
      await frames(page)
      await frames(page)
      expect(await ours(page)).toBe('')
    })

    test('ubc-prose warns when its marks lead nowhere, and only then', async ({ page }) => {
      await load(page)
      const said = listen(page)
      await make(page, { text: 'x[^a1]', sources, writing: true })
      await make(page, { text: 'No mark.', sources })
      await make(page, { text: 'x[^a1]', sources, from: 'person' })
      expect(said).toEqual([])
      await make(page, { text: 'x[^a1]', sources })
      expect(said.join()).toContain('Write <ubc-sources> after it')
    })

    test('what the server wrote moves into the shadow root, and the marks still lead to it', async ({ page }) => {
      const look = () =>
        page.evaluate(() => {
          const host = document.querySelector('ubc-sources')!
          const box = (host.shadowRoot?.querySelector('.ubc-notes') ?? host.querySelector('.ubc-notes'))!
          const end = document.querySelector('ubc-prose')!.lastElementChild!.getBoundingClientRect().bottom
          return [box, ...box.querySelectorAll('h2, ol, li, p, blockquote, a, small, bdi')].map((each) => {
            const { x, y, width, height } = each.getBoundingClientRect()
            const { color, fontSize, fontWeight, fontFamily, lineHeight } = getComputedStyle(each)
            return [
              each.localName,
              ...[x, y - end, width, height].map(Math.round),
              color,
              fontSize,
              fontWeight,
              fontFamily,
              lineHeight,
            ].join(' ')
          })
        })
      await open(page, 'examples/prose/sources.html', { script: false })
      const before = await look()
      const said = listen(page)
      await page.unroute('http://ubc.test/**')
      await open(page, 'examples/prose/sources.html')
      await page.waitForFunction(() => !!document.querySelector('ubc-sources')?.shadowRoot?.querySelector('.ubc-notes'))
      await settle(page)
      expect(await page.evaluate(() => document.querySelector('ubc-sources')!.textContent.trim())).toBe('')
      // Nothing moves or changes when the script comes. The link in the title of the page is not a part of this.
      expect(await look()).toEqual(before)
      await page.setViewportSize({ width: 900, height: 200 })
      const where = (item: number) =>
        page.evaluate(
          (item) =>
            Math.round(
              document.querySelector('ubc-sources')!.shadowRoot.querySelectorAll('li')[item]!.getBoundingClientRect()
                .top,
            ),
          item,
        )
      // With the script, a mark opens a card (tests/cite.spec.ts). An address still leads to the item.
      await page.evaluate(() => {
        location.hash = '#source-a12-2'
      })
      await expect.poll(() => where(1)).toBeLessThan(200)
      expect(await where(1)).toBeGreaterThanOrEqual(-2)
      await page.locator('ubc-sources').getByRole('link', { name: 'Back to mark 2' }).click()
      await expect
        .poll(() =>
          page.evaluate(() => {
            const { top, bottom } = document.querySelector('#cite-a12-3')!.parentElement!.getBoundingClientRect()
            return top >= -2 && bottom <= 200
          }),
        )
        .toBe(true)
      expect(await page.getByRole('region', { name: 'About this text, from this app' }).count()).toBe(1)
      expect(said).toEqual([])
    })

    test('new HTML from the server takes the place of the old one, and no HTML empties it', async ({ page }) => {
      await load(page)
      const server = (title: string) => notesToHtml('x[^a1]', { key: 'k', sources: [{ id: 'a1', title }] })
      await make(page)
      await addSources(page)
      for (const [html, title] of [
        [server('One'), 'One'],
        [server('Two'), 'Two'],
        ['', ''],
      ] as const) {
        await page.evaluate((html) => {
          document.querySelector('ubc-sources')!.innerHTML = html
        }, html)
        await frames(page)
        await frames(page)
        expect((await ours(page)).includes(`>${title}</bdi>`), title).toBe(!!title)
        expect(
          await page.evaluate(
            () => document.querySelector('ubc-sources')!.shadowRoot.querySelectorAll('.ubc-notes').length,
          ),
        ).toBe(title ? 1 : 0)
      }
    })

    test('a text that is cut says so at its end, and our sentence stands outside it, also while it arrives', async ({
      page,
    }) => {
      await load(page)
      await make(page, { writing: true, text: 'a\n\n'.repeat(6000) })
      await addSources(page)
      expect(await inside(page)).toMatch(/<p>…<\/p>$/)
      expect(await inside(page)).not.toContain('too long')
      expect(await ours(page)).toContain('This text is too long to show whole.')
    })
  })

  test('the example with sources is what the server writes', () => {
    const html = readFileSync(new URL('../examples/prose/sources.html', import.meta.url), 'utf8')
    expect(html).toContain(`<ubc-prose>${markdownToHtml(answer, answerOptions)}</ubc-prose>`)
    expect(html).toContain(`<ubc-sources>${notesToHtml(answer, answerOptions)}</ubc-sources>`)
  })

  test('without the script, or without an add-on, the source of maths and drawings shows in the code font', async ({
    page,
  }) => {
    const text = 'a $x^2$ b\n\n$$y$$\n\n```mermaid How\nA-->B\n  C\n```\n\n```smiles\nCC\n```'
    await open(page, 'examples/prose/smallest.html', { script: false })
    await page.evaluate((html) => {
      document.querySelector('ubc-prose')!.innerHTML = html
    }, markdownToHtml(text))
    const looks = await page.evaluate(() =>
      [
        document.querySelector('ubc-prose')!,
        ...document.querySelectorAll('ubc-formula, ubc-diagram, ubc-molecule'),
      ].map((each) => {
        const { display, fontFamily, whiteSpace } = getComputedStyle(each)
        return `${each.localName} ${display} ${/monospace/.test(fontFamily)} ${whiteSpace}`
      }),
    )
    expect(looks).toEqual([
      'ubc-prose block false normal',
      'ubc-formula inline true normal',
      'ubc-formula block true pre-wrap',
      'ubc-diagram block true pre-wrap',
      'ubc-molecule block true pre-wrap',
    ])
  })
})

attackTests(load)

checkExamples(['examples/prose/smallest.html', 'examples/prose/from-markdown.html', 'examples/prose/sources.html'])
