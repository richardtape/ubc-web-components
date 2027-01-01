import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { notAllowed, type Kind } from '../../src/content/safe.ts'

// The built package, as a server loads it, with the renderers of tests/renderers/.
const built = new URL('./dist/index.js', import.meta.url).href
const { diagram, draw, drawIn, formula, molecule }: typeof Content = await import(built)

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

const all: Kind[] = ['formula', 'molecule', 'diagram']
const hostile = [
  '<img src=x onerror=a()>',
  '"><script>a()</script>',
  '</ubc-formula></span><script>a()</script>',
  '$& $1 $`',
  '&lt;b&gt;',
  "' onclick='a()",
  '<!--',
  ']]>',
  '\u202egnp.exe',
  '__proto__',
]

for (const kind of all)
  test.describe(kind, () => {
    test('gives the drawing, and says that it is good', async () => {
      const { html, ok, warnings, message } = await draw(kind, 'abc', { name: 'Letters' })
      expect({ ok, warnings, message }).toEqual({ ok: true, warnings: [], message: undefined })
      expect(html).toContain('abc')
      expect(notAllowed(html)).toEqual([])
    })

    for (const source of hostile)
      test(`hostile source, name and description stay words: ${source}`, async () => {
        for (const options of [
          { name: 'n' },
          { name: source, describe: source },
          { name: source, describe: source, brief: true, block: true },
        ]) {
          const { html, ok } = await draw(kind, source, options)
          expect(ok).toBe(true)
          expect(html).not.toMatch(/<(img|script|ubc-)|\u202e/)
          expect(notAllowed(html)).toEqual([])
        }
      })

    for (const [source, reason] of [
      ['!bad', 'Line 2: a box has no closing bracket.'],
      ['!throw', 'It has a mistake.'],
      ['!deep', 'It has a mistake.'],
      ['!style', 'It has a mistake.'],
      ['!script', 'It has a mistake.'],
      ['!many', 'It makes too many parts.'],
      ['!nothing', 'There is nothing to draw.'],
      ['!wrong', 'It has a mistake.'],
      ['!bad-html', '&lt;img src=x'],
    ] as const)
      test(`${source} shows the source and one message`, async () => {
        const { html, ok, message } = await draw(kind, source, { name: 'n', block: true })
        expect(ok).toBe(false)
        expect(html).toContain(reason)
        expect(html).toContain(source)
        expect(html).not.toContain('secret')
        expect(message).toMatch(/^\S.*\.$/)
        expect(notAllowed(html)).toEqual([])
      })

    test('a source over the limit does not reach the renderer', async () => {
      const { html, ok } = await draw(kind, '!throw'.padEnd(10_001, 'x'), { name: 'n', block: true })
      expect(ok).toBe(false)
      expect(html).toContain(
        {
          formula: 'longer than 2,000 characters',
          molecule: 'longer than 300 characters',
          diagram: 'longer than 10,000 characters',
        }[kind],
      )
    })

    test('an empty source gives the message', async () => {
      for (const source of ['', ' \n', '\u200b', null, undefined])
        expect((await draw(kind, source as string, { block: true })).html).toContain('There is nothing to draw.')
    })

    test('options that are wrong, or on every object, do not count', async () => {
      for (const options of [null, 1, 'x', { name: 12, describe: null }])
        expect((await draw(kind, 'a', options as never)).ok).toBe(true)
      Object.assign(Object.prototype, { describe: 'polluted' })
      try {
        expect((await draw(kind, 'a', {})).html).not.toContain('polluted')
      } finally {
        Reflect.deleteProperty(Object.prototype, 'describe')
      }
    })

    test('a long name and a pile of accents become short', async () => {
      const { html } = await draw(kind, 'a', {
        name: `a${'\u0301'.repeat(900)}${'b'.repeat(900)}`,
        describe: `c${'\ufe7c'.repeat(900)}`,
      })
      expect(html).not.toMatch(/\u0301{9}|b{201}|\ufe7c{9}/)
    })
  })

test('a kind that does not exist is a clear error for the developer', async () => {
  await expect(draw('toString' as never, 'a')).rejects.toThrow('formula, molecule or diagram')
})

test.describe('words', () => {
  test('a drawing has its name, and a list that says who made it', async () => {
    const { html } = await draw('diagram', 'abc', { name: 'Letters & more', describe: 'Why it matters.' })
    expect(html).toContain('role="img" aria-label="Letters &amp; more"')
    expect(html).toMatch(/<summary><span lang="en">Read as text:<\/span> Letters &amp; more<\/summary>/)
    expect(html).toContain('This text was made from the drawing&#39;s source. No person has checked it.')
    expect(html.indexOf('Why it matters.')).toBeLessThan(html.indexOf('<ol>'))
  })
  test('with no name it says what it is, and warns with the line to write', async () => {
    const { html, warnings } = await draw('molecule', 'abc')
    expect(html).toContain('aria-label="Drawing, 1 part"')
    expect(warnings).toEqual(['has no name. Write <ubc-molecule name="…"> with a name that a person knows.'])
  })
  test('a source can hold its own name and description, and the author’s win', async () => {
    const own = await draw('diagram', '!named')
    expect(own.warnings).toEqual([])
    expect(own.html).toContain('aria-label="From &lt;b&gt;the source&lt;/b&gt;"')
    expect(own.html).toContain('Words in the source')
    expect((await draw('diagram', '!named', { name: 'Mine' })).html).toContain('aria-label="Mine"')
  })
  test('brief has no list to open, and its description replaces the list', async () => {
    const made = (await draw('molecule', 'abc', { name: 'n', brief: true })).html
    expect(made).not.toContain('<details')
    expect(made).toContain('<li>abc</li>')
    const described = (await draw('molecule', 'abc', { name: 'n', brief: true, describe: 'Three letters.' })).html
    expect(described).toContain('Three letters.')
    expect(described).not.toContain('<li>')
  })
  test('brief without a description warns', async () => {
    expect((await draw('molecule', 'abc', { name: 'n', brief: true })).warnings).toEqual([
      'has no describe, so a screen reader reads the whole list. Write a short describe="…".',
    ])
  })
  test('warnings of the renderer come back', async () => {
    expect((await draw('diagram', '!warn', { name: 'n' })).warnings).toEqual(['a colour was ignored'])
  })
  test('maths has only parts that can stand in a paragraph', async () => {
    for (const source of ['a', '!bad'])
      for (const block of [true, false])
        expect((await draw('formula', source, { block, describe: 'x' })).html).not.toMatch(
          /<(p|div|pre|details|ol|ul)\b/,
        )
  })
})

test.describe('the three functions', () => {
  test('give the whole element, with its settings', async () => {
    expect(await formula('x', { block: true, describe: 'the "x"' })).toMatch(
      /^<ubc-formula block="" describe="the &quot;x&quot;">.*<\/ubc-formula>$/s,
    )
    expect(await formula('x')).toMatch(/^<ubc-formula><math>/)
    expect(await molecule('C', { name: '"><script>' })).toMatch(/^<ubc-molecule name="&quot;&gt;&lt;script&gt;">/)
    expect(await diagram('a', { name: 'n', brief: true, describe: 'd' })).toMatch(
      /^<ubc-diagram name="n" describe="d" brief="">/,
    )
  })
  test('write each warning once to the console', async () => {
    for (let i = 0; i < 3; i++) await diagram('!warn', { name: 'n' })
    expect(said).toEqual(['<ubc-diagram> a colour was ignored'])
  })
})

test.describe('drawIn', () => {
  test('draws three elements, and leaves every other character', async () => {
    const before = '<h1 title="$&">A &amp; b</h1>\n<p>In <ubc-formula>x &lt; y</ubc-formula>, </p><!-- $1 -->'
    const between = '<pre><code>&lt;ubc-formula&gt;x</code></pre>'
    const after = '<ubc-other>x</ubc-other><ubc-formula></ubc-formula><p>£ é 👩‍🔬 \r\n\t</p>'
    const html = await drawIn(
      `${before}${between}<ubc-formula block>y</ubc-formula><ubc-diagram name="A &quot;b&quot;">a--&gt;b</ubc-diagram>${after}`,
    )
    expect(html.startsWith('<h1 title="$&">A &amp; b</h1>\n<p>In <ubc-formula><math>')).toBe(true)
    expect(html).toContain('<mtext>x &lt; y</mtext>')
    expect(html).toContain(`</ubc-formula>, </p><!-- $1 -->${between}<ubc-formula block><`)
    expect(html).toContain('<ubc-diagram name="A &quot;b&quot;"><')
    expect(html).toContain('aria-label="A &quot;b&quot;"')
    expect(html).toContain('<li>a--&gt;b</li>')
    expect(html.endsWith(after)).toBe(true)
  })
  test('source that looks like a pattern for replace stays as it is', async () => {
    expect(await drawIn('<ubc-formula>$&amp; $1 $$</ubc-formula>')).toContain('<mtext>$&amp; $1 $$</mtext>')
  })
  test('a source is read once, so an escaped tag stays words', async () => {
    const html = await drawIn('<ubc-formula>&amp;lt;b&amp;gt; &lt;img src=x&gt;</ubc-formula>')
    expect(html).toContain('<mtext>&amp;lt;b&amp;gt; &lt;img src=x&gt;</mtext>')
  })
  test('a drawing that is there already stays, so a second time changes nothing', async () => {
    const once = await drawIn('<p><ubc-formula>x</ubc-formula></p><ubc-molecule name="n">C</ubc-molecule>')
    expect(await drawIn(once)).toBe(once)
  })
  test('settings that are off are off', async () => {
    expect(await drawIn('<ubc-formula block="false">x</ubc-formula>')).not.toContain('display="block"')
    expect(await drawIn('<ubc-formula block>x</ubc-formula>')).toContain('display="block"')
  })
  test('a wrong source shows its message, and the next one draws', async () => {
    const html = await drawIn('<ubc-formula>!throw</ubc-formula><ubc-formula>y</ubc-formula>')
    expect(html).toContain('We could not read this maths')
    expect(html).toContain('<mtext>y</mtext>')
  })
  test('any value becomes text', async () => {
    expect(await drawIn(null as never)).toBe('')
  })
  test('a text with thousands of formulas has a limit, and the rest stay as source', async () => {
    const html = await drawIn('<ubc-formula>x</ubc-formula>'.repeat(20_000))
    expect((html.match(/<math/g) ?? []).length).toBeLessThan(7000)
    expect(html.endsWith('<ubc-formula>x</ubc-formula>')).toBe(true)
    expect(said.join()).toContain('too many')
  })
  test('the server can answer others while it draws a long text', async () => {
    let turns = 0
    const other = setInterval(() => turns++, 1)
    // One text draws at most some hundred wrong ones, so this takes five texts.
    for (let i = 0; i < 5; i++) await drawIn('<ubc-formula>!many</ubc-formula>'.repeat(3000))
    clearInterval(other)
    expect(turns).toBeGreaterThan(5)
  })
  test('time does not grow with the square', async () => {
    for (const piece of [
      '<ubc-formula',
      '<ubc-formula>',
      '<ubc-formula a="',
      '<ubc-formula a="b" ',
      '<ubc-formula>x',
      '</ubc-formula>',
      '<ubc-formula  ',
      '<',
    ]) {
      const start = performance.now()
      await drawIn(piece.repeat(200_000 / piece.length))
      expect(performance.now() - start, piece).toBeLessThan(700)
    }
  })
})
