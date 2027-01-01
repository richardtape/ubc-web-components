import { expect, test } from '@playwright/test'
import {
  clean,
  cleanSource,
  escape,
  inspect,
  limits,
  notAllowed,
  problem,
  withoutCodes,
} from '../../src/content/safe.ts'

// These need no page, so they run once.
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
})

const tower = 'a' + ('\u0301'.repeat(8) + '\u0489').repeat(40)

test.describe('escape', () => {
  test('makes words of every character that HTML reads', () => {
    expect(escape(`<img src=x onerror="a('b')">&amp;`)).toBe(
      '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;amp;',
    )
  })
})

test.describe('notAllowed', () => {
  const good = [
    '<math class="tml-display" display="block" xmlns="http://www.w3.org/1998/Math/MathML"><mfrac><mn>1</mn><mi>x</mi></mfrac></math>',
    '<svg viewBox="0 0 10 10" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ubc-m1"><path d="M0 0L1 1"/></marker></defs><path fill="var(--ubc-diagram-box, #fff)" marker-end="url(#ubc-m1)" d="M0,0"/><text>a &lt; b</text></svg>',
    '<ol class="ubc-list"><li>Ask: goes to <b>Answer</b>.</li></ol><br><p lang="en">Words with http://example.org in them.</p>',
    '<div class="ubc-drawing" role="img" aria-label="See https://ubc.ca/x">1 &amp; 2 &#39;</div>',
  ]
  for (const html of good)
    test(`accepts ${html.slice(0, 40)}`, () => {
      expect(notAllowed(html)).toEqual([])
    })

  const bad: Record<string, string> = {
    'a style attribute': '<p style="color:red">a</p>',
    'a style attribute in capitals': '<p STYLE="color:red">a</p>',
    'a style tag': '<svg><style>a{}</style></svg>',
    'a script': '<script>alert(1)</script>',
    'a script in a drawing': '<svg><script>alert(1)</script></svg>',
    'a script in capitals': '<SCRIPT>alert(1)</SCRIPT>',
    'an on… attribute': '<p onclick="a()">a</p>',
    'an on… attribute in a drawing': '<svg><path onload="a()" d="M0 0"/></svg>',
    'a link': '<a href="/x">a</a>',
    'a link in a drawing': '<svg><path xlink:href="/x"/></svg>',
    'a link in maths': '<math><mi href="/x">a</mi></math>',
    'an address in an attribute': '<svg><path fill="http://evil.example/x"/></svg>',
    'an address with https': '<svg><path fill="HTTPS://evil.example/x"/></svg>',
    'an address in url()': '<svg><path fill="url(//evil.example/x)"/></svg>',
    'an own file in url()': '<svg><path fill="url(/logout)"/></svg>',
    'url() that is not closed': '<svg><path fill="url(#a"/></svg>',
    'image-set()': `<svg><path fill="image-set('/logout' 1x)"/></svg>`,
    'url() behind CSS escapes': '<svg><path fill="u\\72l(//evil.example/x)"/></svg>',
    'url() behind HTML escapes': '<svg><path fill="&#117;rl(//evil.example/x)"/></svg>',
    'url() behind a CSS comment': '<svg><path fill="url(/**///evil.example)"/></svg>',
    'a javascript: value': '<svg><path fill="java\tscript:alert(1)"/></svg>',
    'another namespace': '<math xmlns="http://evil.example/x"><mi>x</mi></math>',
    'a picture': '<img src="/x">',
    'HTML in a drawing': '<svg><foreignObject><p>a</p></foreignObject></svg>',
    'an animation': '<svg><set attributeName="href" to="x"/></svg>',
    'a frame': '<iframe srcdoc="a"></iframe>',
    'a control': '<button>a</button>',
    'another of our elements': '<ubc-formula>x</ubc-formula>',
    'a comment': '<!-- a --><p>a</p>',
    'a tag that never ends': '<p class="a',
    'a bare <': '<p>a < b</p>',
    'a value with no quotes': '<p class=a>a</p>',
    'a value with a < in it': '<p class="<img>">a</p>',
    'an attribute twice': '<p class="a" class="b">a</p>',
    'a tag that nobody closed': '<div><p>a</p>',
    'an end that closes more than it opened': '<p>a</p></div>',
    'ends in the wrong order': '<b><i>a</i></b></p>',
    'HTML that breaks out of a drawing': '<svg><p>a</p></svg>',
    'a shape with no drawing around it': '<path d="M0 0"/>',
    'HTML that closes itself': '<div/><p>a</p>',
    'annotation-xml, which can hold HTML':
      '<math><annotation-xml encoding="text/html"><p>a</p></annotation-xml></math>',
    'an attribute that moves it to another slot': '<p slot="nav">a</p>',
    'a tag where a browser reads only words': '<svg><title><g></g></title></svg>',
    'a part of a table, which a browser moves': '<tr>a</tr>',
    'a zero byte': '<p>a\0b</p>',
  }
  for (const [what, html] of Object.entries(bad))
    test(`finds ${what}`, () => {
      expect(notAllowed(html)).not.toEqual([])
    })

  test('a drawing can have its size in em, up to the largest of its kind', () => {
    const drawing = (width: string, height: string) =>
      `<svg viewBox="0 0 10 10" width="${width}" height="${height}"><path d="M0 0H9"/></svg>`
    for (const size of ['1em', '26.63em', '1250em'])
      expect(notAllowed(drawing(size, size), 'diagram'), size).toEqual([])
    for (const size of ['1250.1em', '99999em', '-1em', '1e2em', '1 em', 'em', '1rem', '1EM', 'calc(1em)'])
      expect(notAllowed(drawing(size, '1em'), 'diagram'), size).not.toEqual([])
    expect(notAllowed(drawing('200em', '200em'), 'molecule')).toEqual([])
    expect(notAllowed(drawing('201em', '9em'), 'molecule')).not.toEqual([])
    expect(notAllowed(drawing('9em', '201em'), 'molecule')).not.toEqual([])
    expect(notAllowed(drawing('9em', '9em'), 'formula')).not.toEqual([])
    expect(notAllowed(drawing('9em', '9em'))).not.toEqual([])
    // A browser takes the height from the width, when there is no height.
    expect(notAllowed('<svg viewBox="0 0 1 100" width="100em"><path d="M0 0H9"/></svg>', 'diagram')).not.toEqual([])
  })
  test('an item of a list can have its number, and nothing else can', () => {
    for (const value of ['0', '2', '9999'])
      expect(notAllowed(`<ol><li value="${value}">a</li></ol>`), value).toEqual([])
    for (const value of ['', '-1', '1.5', '10000', 'a', ' 1'])
      expect(notAllowed(`<ol><li value="${value}">a</li></ol>`), value).not.toEqual([])
    expect(notAllowed('<p value="2">a</p>')).not.toEqual([])
    expect(inspect('<ol class="ubc-dia-list"><li value="2">a</li></ol>', 'diagram', true).faults).toEqual([])
  })
  test('words of a drawing can be underlined: a static member of a class is', () => {
    expect(notAllowed('<svg width="9" height="9"><text text-decoration="underline">a</text></svg>')).toEqual([])
    for (const each of ['url(/x)', 'underline 99999px', 'underline red', 'blink', '', 'Underline'])
      expect(notAllowed(`<svg width="9" height="9"><text text-decoration="${each}">a</text></svg>`), each).not.toEqual(
        [],
      )
  })
  test('the dashes of a path are counted by its length, and never too few', () => {
    const dashed = (d: string, more = '') =>
      notAllowed(`<svg width="9" height="9"><path stroke="red" stroke-dasharray="1" d="${d}"${more}/></svg>`, 'diagram')
    // Far from the start, and short.
    expect(dashed(`M90000,90000${'L90000,90010L90000,90000'.repeat(100)}`)).toEqual([])
    expect(dashed(`M90000,90000${'A5,5 0 0,1 90005,90005L90000,90000'.repeat(100)}Z`)).toEqual([])
    for (const long of [
      'L0,0L90000,0',
      'l90000,0',
      'H0H90000',
      'L0,0L90000,0Z',
      'Q0,90000 0,0',
      'C0,90000 0,90000 0,0',
      'A90000,90000 0 1,1 1,1',
      'A1,1 0 0,1 90000,0A1,1 0 0,1 0,0',
      'M0,0L90000,0M0,0',
      'T90000,0T0,0',
      'L0 0 90000 0',
    ])
      expect(
        dashed(`M0,0${long.repeat(180)}${long.repeat(180)}`.slice(0, 19_000).replace(/[^\d]*$/, '')),
        long,
      ).not.toEqual([])
  })
  test('codes of harmful characters are taken out, until there are none', () => {
    for (const each of [
      '#8238;',
      '&#8238;',
      '&#8238',
      '&#x202e;',
      '&#X202E',
      '#x202e;',
      '#00008238;',
      '#1;',
      '#13;',
      '#127;',
      '#82#8238;38;',
      '&#82&#8238;38;',
      '#8232;',
      '#82#82#8238;38;38;',
    ])
      expect(withoutCodes(`a${each} b`), each).toBe('a b')
    expect(withoutCodes('%%#1;{init: {}}%%')).toBe('%%{init: {}}%%')
    // Codes that people use stay as they are.
    for (const each of ['#quot;', '#35;', '#160;', '&#233;', '#9829;', '&lt;', '#1'])
      expect(withoutCodes(`a${each} b`), each).toBe(`a${each} b`)
    expect([...withoutCodes(`a${'#769;'.repeat(50)}`)!.matchAll(/\p{M}/gu)].length).toBeLessThanOrEqual(8)
    expect(withoutCodes(`a\n${'#8238;'.repeat(5)}\n\nb`)).toBe('a\n\n\nb')
    expect(withoutCodes('#82'.repeat(200) + '#8238;' + '38;'.repeat(200))).toBeUndefined()
    const start = performance.now()
    withoutCodes(`${'#1'.repeat(3000)}${';'.repeat(3000)}`)
    expect(performance.now() - start).toBeLessThan(100)
  })
  test('a list in groups has their headings', () => {
    for (const each of ['h4', 'h5', 'h6'])
      expect(
        notAllowed(`<details><summary>a</summary><${each}>Server</${each}><ol><li>b</li></ol></details>`),
        each,
      ).toEqual([])
    for (const each of ['h1', 'h2', 'h3'])
      expect(notAllowed(`<details><summary>a</summary><${each}>Server</${each}></details>`), each).not.toEqual([])
    expect(notAllowed('<details><summary><h4>a</h4></summary></details>')).not.toEqual([])
  })
  test('a list can start open, but only draw can say so', () => {
    const list = (open: string) => `<details${open}><summary>a</summary><p>b</p></details>`
    expect(notAllowed(list(' open=""'))).toEqual([])
    expect(notAllowed(list(' open="open"'))).not.toEqual([])
    expect(notAllowed('<div open="">a</div>')).not.toEqual([])
    expect(inspect(list(''), 'diagram', true).faults).toEqual([])
    expect(inspect(list(' open=""'), 'diagram', true).faults).not.toEqual([])
  })
  test('a molecule has a size in em, up to 200, and maths has none', () => {
    const svg = (width: string, height: string, box = '0 0 100 100') =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${width}" height="${height}"><path d="M0 0L1 1"/></svg>`
    for (const [width, height] of [
      ['8.17em', '6.2em'],
      ['200em', '200em'],
      ['0.5em', '1em'],
      ['40px', '40'],
    ] as const)
      expect(notAllowed(svg(width, height), 'molecule'), width).toEqual([])
    for (const [width, height] of [
      ['200.1em', '1em'],
      ['1em', '201em'],
      ['9999em', '1em'],
      ['-1em', '1em'],
      ['1rem', '1em'],
      ['1e2em', '1em'],
      ['1em em', '1em'],
      ['.5em', '1em'],
      ['1ex', '1em'],
      ['calc(1em)', '1em'],
    ] as const)
      expect(notAllowed(svg(width, height), 'molecule'), `${width} ${height}`).not.toEqual([])
    for (const kind of ['formula', undefined] as const)
      expect(notAllowed(svg('8.17em', '6.2em'), kind), kind).not.toEqual([])
    // The browser takes the height from the width and the viewBox, so a thin box is a very tall drawing.
    expect(notAllowed(svg('200em', '1em', '0 0 1 100'), 'molecule')).toContain('a drawing that is too tall')
  })
  test('the list in words can be open, and only with an empty value that we write', () => {
    const list = '<summary>a</summary><p>b</p></details>'
    expect(notAllowed(`<details class="ubc-words" open="">${list}`)).toEqual([])
    expect(inspect(`<details open="">${list}`, 'molecule', true).faults).toEqual(['the attribute open=""'])
    for (const bad of [
      `<details open="open">${list}`,
      `<details open>${list}`,
      '<p open="">a</p>',
      '<svg open=""><path d="M0 0"/></svg>',
      `<details><summary open="">a</summary></details>`,
    ])
      expect(notAllowed(bad), bad).not.toEqual([])
  })

  test('says what it found', () => {
    expect(notAllowed('<p style="a">a</p><script>x</script>').join(' ')).toMatch(/style.*script/s)
  })

  test('is quick with long input that never matches', () => {
    for (const piece of ['<', '<p ', '<p a="', '<p a="b" ', '<p>', '</p>', '&', '"', '<p>a', 'url(']) {
      const start = performance.now()
      notAllowed(piece.repeat(200_000 / piece.length))
      expect(performance.now() - start, piece).toBeLessThan(500)
    }
  })
})

test.describe('words that people wrote', () => {
  test('no character can turn a line round, paint back over other words, or hide a message', () => {
    for (const each of ['\u202e', '\u202d', '\u2066', '\u2069', '\ufffc', '\u{e0041}', '\0', '\u{1d159}']) {
      expect(clean(`a${each}b`), each).toBe('ab')
      expect(cleanSource(`a${each}b`), each).toBe('ab')
    }
  })
  test('joined letters and emoji stay', () => {
    for (const text of ['👩‍🔬', 'क्ष', 'می‌خواهم', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'é']) {
      expect(clean(text)).toBe(text)
      expect(cleanSource(text)).toBe(text)
    }
  })
  test('a letter has at most eight accents, also when an invisible character stands between them', () => {
    for (const each of [
      '\u0301'.repeat(500),
      '\u0301\u200d'.repeat(500),
      '\u0301\u0489\u2060'.repeat(500),
      '\ufe7c'.repeat(500),
      '\ufe7c\u200e'.repeat(500),
    ])
      for (const make of [clean, cleanSource])
        expect(
          [...make(`i${each}`).matchAll(/[\p{M}\ufe70-\ufe7e]/gu)].length,
          JSON.stringify(each.slice(0, 4)),
        ).toBeLessThanOrEqual(8)
    expect(clean(tower).length).toBeLessThan(20)
  })
  test('a long gap is short', () => {
    for (const each of [' ', '\n', '\u00a0', '\u2003', '\u2800', '\u3164', '\u00a0\u200b'])
      expect(clean(`a${each.repeat(900)}b`), JSON.stringify(each)).toBe('a b')
    expect(cleanSource(`a${'\n'.repeat(900)}b`)).toBe('a\n\nb')
    expect(cleanSource(`a${'\n \u2800\u3164'.repeat(900)}b`).split('\n').length).toBeLessThanOrEqual(3)
    expect(cleanSource(`a${'\u00a0'.repeat(900)}b`).length).toBeLessThan(60)
  })
  test('the source keeps its lines and the space at their start', () => {
    expect(cleanSource('flowchart LR\r\n    A --> B\r\n')).toBe('flowchart LR\n    A --> B')
  })
  test('half of a character does not stay, because a server cannot send it', () => {
    expect(cleanSource('a\ud800b')).toBe('a\ufffdb')
  })
  test('words are cut between characters, and say so', () => {
    expect(clean('ab👩‍🔬', 3)).toBe('ab…')
    expect(clean('x'.repeat(500), 200)).toHaveLength(201)
  })
  test('any value becomes words', () => {
    expect(clean(null)).toBe('')
    expect(cleanSource(undefined)).toBe('')
    expect(cleanSource(12)).toBe('12')
  })
  test('it is quick for a long text', () => {
    for (const piece of [
      '\u0301',
      '\ufe7c\u200d',
      ' ',
      '\n',
      '\u00a0\n',
      'a ',
      '\u{e0041}',
      '🏴',
      '\ud800',
      'ع',
      'a\u200b',
    ]) {
      const text = piece.repeat(200_000 / piece.length)
      const start = performance.now()
      clean(text)
      cleanSource(text)
      expect(performance.now() - start, JSON.stringify(piece)).toBeLessThan(600)
    }
  })
})

test.describe('problem', () => {
  test('says one sentence, the line, and what was written', () => {
    const html = problem('diagram', 'A[Ask', 'a box has no closing bracket', { line: 2 })
    expect(html).toContain('We could not draw this diagram.')
    expect(html).toContain('Line 2: a box has no closing bracket.')
    expect(html).toContain('Here is what was written:')
    expect(html).toContain('A[Ask')
    expect(notAllowed(html)).toEqual([])
  })
  test('with no reason, it says that there is a mistake', () => {
    expect(problem('molecule', 'C1', '')).toContain('It has a mistake.')
    expect(problem('diagram', 'A => B', '', { line: 2 })).toContain('</strong> Line 2 has a mistake. Here')
  })
  test('HTML in the source and in the reason stays words', () => {
    for (const isInLine of [true, false]) {
      const html = problem('formula', '<img src=x onerror=a()>', '<b>no</b>', { isInLine })
      expect(html).toContain('&lt;img src=x onerror=a()&gt;')
      expect(html).not.toMatch(/<(img|b)\b/)
      expect(notAllowed(html)).toEqual([])
    }
  })
  test('maths uses only parts that can stand in a paragraph', () => {
    for (const isInLine of [true, false])
      expect(problem('formula', 'x', 'a reason', { isInLine })).not.toMatch(/<(p|div|pre|details|ol|ul)\b/)
  })
  test('a source that is too long is cut, and the words say so', () => {
    const html = problem('formula', 'x'.repeat(100_000), 'it is too long')
    expect(html.length).toBeLessThan(limits.formula + 600)
    expect(html).toContain('Here is how it starts:')
  })
})
