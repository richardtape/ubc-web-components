import { execFileSync } from 'node:child_process'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { mathStyles } from '../../src/content/math-styles.ts'
import * as safe from '../../src/content/safe.ts'
import { equations } from './formula-list.ts'
import { equations as good } from './good-list.ts'
import { open } from './open.ts'

// The built package with the real renderer.
const real = new URL('./real/dist/', import.meta.url)
const { draw }: typeof Content = await import(new URL('index.js', real).href)
/** The name has a hash. */
const file = (await readdir(new URL('content/', real))).find((name) => /^formula-(?!part).*\.js$/.test(name)) ?? 'none'
type Render = (
  source: string,
  options: { block: boolean; brief: boolean },
) => Content.Result & { number?: string; mistake?: string }
const render = async (source: string, block = true) =>
  ((await import(new URL(`content/${file}`, real).href)) as { default: Render }).default(source, {
    block,
    brief: false,
  })

const { notAllowed } = safe
const block = { block: true }
const tex = String.raw
const html = async (source: string, options = block) => {
  const { html, ok, warnings } = await draw('formula', source, options)
  expect({ source, ok, warnings }).toEqual({ source, ok: true, warnings: [] })
  await render(source, options.block) // `draw` hides an error of ours, and this does not
  expect(html).not.toMatch(/&(?!(amp|lt|gt|quot|#39);)|<span[^>]*><\/span>/)
  expect(notAllowed(html)).toEqual([])
  return html
}
const message = async (source: string, options = block) => {
  await render(source, options.block)
  const { html, ok, message, warnings } = await draw('formula', source, options)
  expect({ source, ok, warnings, faults: notAllowed(html) }).toEqual({ source, ok: false, warnings: [], faults: [] })
  return message
}
/** What a reader sees: no source, and nothing that is only there to keep a space. */
const seen = (all: string) =>
  all.replace(/<annotation.*?<\/annotation>/gs, '').replace(/<mphantom>(?:(?!<mphantom>).)*?<\/mphantom>/gs, '')
const textsOf = (all: string, tags = 'mo|mn') =>
  [...seen(all).matchAll(new RegExp(`<(${tags})\\b[^>]*>([^<]*)</\\1>`, 'g'))]
    .map(([, , text = '']) => text.replace(/[\u2061-\u2064]/g, ''))
    .filter(Boolean)

test.describe('on a server', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'no page')
  })

  test('the file for a browser stays small', async () => {
    // The plan counts with this command. The zlib of Node makes about 500 bytes more.
    expect(
      execFileSync('gzip', ['-9', '-c', fileURLToPath(new URL(`content/${file}`, real))]).length,
    ).toBeLessThanOrEqual(69_000)
  })

  for (const { name, tex, block } of equations)
    test(`draws ${name}`, async () => {
      const { html, ok, warnings } = await draw('formula', tex, { block })
      expect({ ok, warnings, faults: notAllowed(html), styles: / style=/.test(html) }).toEqual({
        ok: true,
        warnings: [],
        faults: [],
        styles: false,
      })
    })

  // Written by hand from the LaTeX, never from what we drew. A lost sign gives a wrong equation that looks right.
  for (const [source, signs] of [
    [tex`y'' - 3y' + 2y = 0`, '″ − 3 ′ + 2 = 0'],
    [
      tex`\begin{cases} 2x + y - z = 8 \\ -3x - y + 2z = -11 \\ -2x + y + 2z = -3 \end{cases}`,
      '{ 2 + − = 8 − 3 − + 2 = − 11 − 2 + + 2 = − 3',
    ],
    [tex`A^{-1} = \frac{1}{ad - bc} \begin{pmatrix} d & -b \\ -c & a \end{pmatrix}`, '− 1 = 1 − ( − − )'],
    [
      tex`\ce{5Fe^2+(aq) + MnO4^-(aq) + 8H+(aq) -> 5Fe^3+(aq) + Mn^2+(aq) + 4H2O(l)}`,
      '5 2 + ( ) + 4 − ( ) + 8 + ( ) → 5 3 + ( ) + 2 + ( ) + 4 2 ( )',
    ],
    [tex`\ce{^{227}_{90}Th+}`, '90 227 +'],
    [tex`\ce{SO4^2- + Ba^2+ -> BaSO4 v}`, '4 2 − + 2 + → 4 ↓'],
    [tex`x \neq -1 \pm 2 \le 3 \times 4 \ne 5`, '≠ − 1 ± 2 ≤ 3 × 4 ≠ 5'],
  ] as const)
    test(`the signs are all there: ${source}`, async () => {
      expect(textsOf(await html(source)).join(' ')).toBe(signs)
    })

  test('each environment that a model numbers has no number and no empty column', async () => {
    for (const [source, cells] of [
      ['equation}a=b', 1],
      ['align}a&=b', 2],
      ['gather}a=b', 1],
      ['alignat}{1}a&=b', 2],
      ['multline}a=b', 1],
    ] as const) {
      const name = source.slice(0, source.indexOf('}'))
      for (const star of ['', '*']) {
        const all = seen(await html(`\\begin{${name}${star}}${source.slice(name.length + 1)}\\end{${name}${star}}`))
        expect({ name, star, cells: all.match(/<mtd/g)?.length, empty: /<mtd[^>]*><\/mtd>/.test(all) }).toEqual({
          name,
          star,
          cells,
          empty: false,
        })
        expect(textsOf(all, 'mi|mo|mn|mtext').join('')).toBe('a=b')
      }
    }
    expect(
      textsOf(
        await html(tex`\begin{align} a &= b \nonumber \\ c &= d \notag \label{eq:x} \end{align}`),
        'mi|mo|mn|mtext',
      ).join(''),
    ).toBe('a=bc=d')
    // Not an environment: a new line, and words after a %.
    expect(textsOf(await html(tex`a \\begin{align}`), 'mi').join('')).toBe('abeginalign')
    expect(textsOf((await render('a\n% \\tag{1} \\begin{align}\n+ b')).html, 'mi|mo').join('')).toBe('a+b')
  })

  test('an environment that stands alone also draws in a line of words', async () => {
    for (const [source, places] of [
      [tex`\begin{align} a &= b \\ c &= d \end{align}`, '[a=b; c=d]'],
      [tex`\begin{equation} a = b \end{equation}`, '[a=b]'],
      [tex`\begin{gather*} a \\ b \end{gather*}`, '[a; b]'],
      [tex`\begin{alignat}{1} a &= b \end{alignat}`, '[a=b]'],
      [tex`\begin{multline} a \\ b \end{multline}`, '[a; b]'],
    ]) {
      const all = await html(source!, { block: false })
      expect({ source, places: placesOf(all), isWide: /ubc-m-width-100|<math[^>]*display=/.test(all) }).toEqual({
        source,
        places,
        isWide: false,
      })
    }
    expect(await message(tex`\begin{equation}a \\ b\end{equation}`, { block: false })).toBe(
      'A new line works only in aligned, cases or a matrix.',
    )
  })

  test('a bar over a letter has a class of its own, because WebKit draws the sign too high', async () => {
    for (const source of [tex`\bar{x}`, tex`(x_i-\bar x)^2`, tex`\bar{X}_n`])
      expect(await html(source)).toContain('<mover class="ubc-m-bar">')
    for (const source of [tex`\hat{x}`, tex`\overline{x}`, tex`\vec{x}`])
      expect(await html(source)).not.toContain('ubc-m-bar')
    expect(mathStyles).toContain('.ubc-m-bar {')
  })

  test('a tag gives the number, and is not drawn', async () => {
    const plain = await render('a=b')
    for (const source of [
      tex`a=b \tag{2.2}`,
      tex`a=b\tag*{(2.2)}`,
      tex`a=b \tag {2.2} \label{eq:mean}`,
      'a=b \\label{x} \\tag{2.2}\n% the mean',
    ])
      expect({ source, number: (await render(source)).number, html: seen((await render(source)).html) }).toEqual({
        source,
        number: '2.2',
        html: seen(plain.html),
      })
    // The same as an equation whose number is in an attribute.
    expect(await render(tex`a=b \tag{2.2}`)).toEqual({ ...plain, number: '2.2' })
    expect(plain.number).toBeUndefined()
    const { html, number } = await render(tex`\begin{equation} a=b \tag{A.1} \end{equation}`)
    expect({ number, texts: textsOf(html, 'mi|mo|mn|mtext').join('') }).toEqual({ number: 'A.1', texts: 'a=b' })
    expect((await render(tex`a=b \tag{2.2}`, false)).number).toBe('2.2')
    expect((await render(tex`a=b \tag{}`)).number).toBeUndefined()
  })

  test('a tag in another place gives one message', async () => {
    for (const source of [
      tex`a \tag{1} = b`,
      tex`\begin{align} a &= b \tag{1} \\ c &= d \end{align}`,
      tex`{a \tag{1}}`,
      tex`a \tag 1`,
    ])
      expect(await message(source)).toBe(tex`A number goes at the end, as \tag{2.2}.`)
    for (const source of [tex`a \tag{1} \tag{2}`, tex`\begin{align} a &= b \tag{1} \\ c &= d \tag{2} \end{align}`])
      expect(await message(source)).toBe('One equation has one number.')
  })

  test('a tag that cannot be a number is said to the reader, and words around a number are left out', async () => {
    for (const source of [tex`x \tag{*}`, tex`x \tag{$\ast$}`, tex`x \tag{two words}`, tex`x \tag{1234567890.123}`])
      expect(await message(source)).toBe(tex`A number has at most 12 letters and digits, as \tag{2.2}.`)
    for (const [tag, number] of [
      ['Eq 1', '1'],
      ['Eq. 2.2', '2.2'],
      ['Equation 3', '3'],
      ['(Eq. 4)', '4'],
      ['$5$', '5'],
      ["1'", '1′'],
      ['Euler', 'Euler'],
    ])
      expect((await render(`x \\tag{${tag}}`)).number).toBe(number)
  })

  test('the MathML keeps its LaTeX', async () => {
    expect(await html('x^2')).toContain('<annotation encoding="application/x-tex">x^2</annotation>')
    expect(await html('a<b')).toContain('<annotation encoding="application/x-tex">a&lt;b</annotation>')
    expect(await html("f'")).toContain('<annotation encoding="application/x-tex">f&#39;</annotation>')
  })

  test('mistakes have a reason in our words', async () => {
    const wrong: [string, string][] = [
      [tex`\bar{x} \pm t^{*} \frac{s}{\sqrt{n}`, 'A { has no closing }.'],
      [tex`x^{2`, 'A { has no closing }.'],
      [tex`\left(\frac{a\right)`, 'A { has no closing }.'],
      [tex`x + \foo{a}`, tex`It has \foo, a command that we do not know.`],
      [tex`\ce{\foo}`, tex`It has \foo, a command that we do not know.`],
      [tex`\left( \frac{a}{b}`, tex`A \left has no \right.`],
      [tex`\begin{matrix}\left(a&b\end{matrix}`, tex`A \left has no \right.`],
      [tex`{\left(a}`, tex`A \left has no \right.`],
      [tex`\begin{split}a&b&c\end{split}`, 'A row has too many columns.'],
      [tex`\begin{equation}a&b\end{equation}`, 'A row has too many columns.'],
      [tex`\begin{alignat}{1}a&b&c&d\end{alignat}`, 'A row has too many columns.'],
      [tex`\text{50 %}`, tex`It has a "%" that hides the rest of its line. Write \% for a per cent sign.`],
      [tex`x\not{ab}`, tex`A \not goes before one sign.`],
      [tex`\frac a`, 'It has a mistake.'],
      ['a}', 'It has a mistake.'],
      ['x^2^3', 'It has a mistake.'],
      [tex`\{ a`, ''],
    ]
    for (const [source, reason] of wrong) if (reason) expect(await message(source)).toBe(reason)
    expect(textsOf(await html(tex`\{ a`), 'mo|mi').join('')).toBe('{a')
  })

  test('something that has no ink gives the message, and never an empty place', async () => {
    for (const source of [
      '{}',
      tex`\,`,
      '% words',
      tex`\label{a}`,
      tex`\tag{1}`,
      tex`\begin{align}\end{align}`,
      tex`\phantom{x}`,
    ])
      expect(await message(source)).toBe('There is nothing to draw.')
  })

  test('what is not safe, and a macro that calls itself, give the message', async () => {
    for (const source of [
      tex`\href{https://x.example}{a}`,
      tex`\includegraphics{a.png}`,
      tex`\class{a}{b}`,
      tex`\style{color:red}{b}`,
      tex`\id{a}{b}`,
      tex`\data{a=b}{c}`,
      tex`\url{https://x.example}`,
      tex`\ref{a}`,
      tex`\eqref{a}`,
    ])
      expect(await message(source)).toMatch(/^It has /)
    for (const source of [
      tex`\def\a{\a}\a`,
      tex`\def\a{\a\a}\a`,
      tex`\gdef\a{x}\a`,
      tex`\let\a=\b`,
      tex`\newcommand{\a}[1]{#1#1}\a{x}`,
      tex`\noexpand\def\a{x}\a`,
      tex`\global\def\a{x}\a`,
      tex`\futurelet\a\b\c`,
    ])
      expect(await message(source)).toMatch(/^It has \\\w+, and an equation cannot make commands of its own\.$/)
  })

  test('an equation changes nothing for the next one', async () => {
    await draw('formula', tex`\definecolor{red}{HTML}{000000}\textcolor{red}{x}`)
    await draw('formula', tex`\renewcommand{\arraystretch}{2}x`)
    expect(await html(tex`\textcolor{red}{x}`)).toContain('ubc-m-red')
    expect(await html(tex`\begin{matrix}a\\b\end{matrix}`)).not.toContain('padding-top')
  })

  test('each number of each isotope is there', async () => {
    const numbers = async (name: string) =>
      textsOf(await html(equations.find((each) => each.name.endsWith(name))!.tex), 'mn').join(' ')
    expect(await numbers('fission')).toBe('92 235 0 1 56 141 36 92 3 0 1')
    expect(await numbers('decay chain')).toBe('92 238 90 234 91 234 92 234')
  })

  test('240 fractions in each other, and what makes much from little, end in under 250 ms', async () => {
    await html(tex`\frac{a}{b} + \ce{H2O}`)
    const nest = (start: string, end: string, times: number, inside = 'x') =>
      start.repeat(times) + inside + end.repeat(times)
    const hard: Record<string, string> = {
      fractions: nest(tex`\frac1{`, '}', 240),
      powers: nest('x^{', '}', 400),
      braces: nest('{', '}', 990),
      roots: nest(tex`\sqrt{`, '}', 280),
      cancelto: nest(tex`\cancelto1{`, '}', 100),
      llap: nest(tex`\llap{`, '}', 200),
      mathclap: nest(tex`\mathclap{`, '}', 150),
      'a wide row and many rows': tex`\begin{matrix}` + '&'.repeat(900) + '\\\\'.repeat(500) + tex`\end{matrix}`,
      'units over units': `\\pu{${'m//s '.repeat(300)}}`,
      'chemistry in chemistry': nest(tex`\ce{^{`, '}A}', 200),
      'units in units': nest(tex`\pu{`, '}', 300),
      'comments after a number': `a \\tag{1}${' %'.repeat(900)}\nx`,
      'spaces after a number': `a \\tag{1}${' \\, '.repeat(450)}x`,
      'units under units': `\\pu{C${'/C'.repeat(970)}}`,
      isotopes: `\\ce{${'^{227}_{90}Th'.repeat(140)}}`,
      arrows: `\\ce{${'->[a]'.repeat(390)}}`,
      // Temml puts the words of these arrows in its tree twice, so each level doubled the time: 300 characters stopped a server for seconds.
      ...Object.fromEntries(
        ['<=>>', '<<=>'].map((arrow) => [
          `${arrow} in itself`,
          `${`\\ce{A ${arrow}[`.repeat(100)}x${'] B}'.repeat(100)}`,
        ]),
      ),
      ...Object.fromEntries(
        ['Right', 'Left'].map((side) => [
          `arrows to the ${side} in themselves`,
          nest(tex`\equilibrium${side}{`.replace('${side}', side), '}', 85),
        ]),
      ),
    }
    for (const [name, source] of Object.entries(hard)) {
      expect(source.length, name).toBeLessThanOrEqual(2000)
      const start = performance.now()
      const { ok, message } = await draw('formula', source, block)
      expect(performance.now() - start, name).toBeLessThan(250)
      expect(ok || !!message, name).toBe(true)
    }
    expect(await message(hard.cancelto!)).toBe('It makes too many parts.')
  })

  test('the line of a \\not that does not arrive is a mistake', async () => {
    for (const source of [
      tex`\not 1 + a`,
      tex`\not\Gamma = b`,
      tex`a \not= b + \not\Omega`,
      tex`\not 12`,
      tex`\not 1 \le 2`,
      tex`x \approx \not 5`,
      tex`\not\Delta \ne 0`,
    ])
      expect(await message(source), source).toBe('A \\not goes before one sign.')
    for (const source of [
      tex`\not a`,
      tex`a \not= b`,
      tex`a \not\in B`,
      tex`\not\varGamma`,
      tex`a \not\equiv b \not\subset c`,
    ])
      expect((await draw('formula', source, block)).ok, source).toBe(true)
  })

  test('parts inside each other have a limit, because a browser is slow with them', async () => {
    const nest = (start: string, times: number) => `${start.repeat(times)}x${'}'.repeat(times)}`
    const deep = 'It has too many parts inside each other.'
    for (const source of [
      nest(tex`\frac1{`, 240),
      nest(tex`\dfrac1{`, 9),
      nest(tex`\cfrac1{`, 9),
      nest(tex`\sqrt[3]{`, 9),
      nest(tex`\sqrt{`, 40),
      nest(tex`\overline{`, 40),
    ])
      expect(await message(source)).toBe(deep)
    for (const source of [
      nest(tex`\dfrac1{`, 8),
      `\left(${nest(tex`\cfrac{1}{1+`, 8)}\right)`,
      nest(tex`\sqrt{`, 30),
      nest('x^{', 15),
    ]) {
      // Three tags of ours can stand around it, and notAllowed takes 40 in all.
      let deepest = 0
      let depth = 0
      for (const [, end] of (await html(source)).matchAll(/<(\/?)m/g))
        deepest = Math.max(deepest, end ? depth-- : ++depth)
      expect(deepest).toBeLessThanOrEqual(37)
    }
  })

  test('a character that a source cannot have does not come back through a command', async () => {
    const wrong = 'It has a character that we do not show.'
    for (const source of [
      tex`\text{pay at \char"202E moc.elpmaxe}`,
      tex`a\char"2066 b`,
      tex`\char"200F`,
      tex`\text{a${tex`\char"301`.repeat(20)}}`,
      tex`\text{\char"FFFC}`,
      tex`\char"D835`,
      tex`\char"1D159`,
      tex`\char8238 x`,
    ])
      expect(await message(source)).toBe(wrong)
    for (const source of [tex`\char"41`, tex`\text{\'e and \char"E9}`, tex`\hat{x}`]) await html(source)
  })

  test('a line through a letter of two halves goes over the whole letter', async () => {
    expect(seen(await html(tex`\not\varGamma`))).toContain('<mi>\u{1d6e4}\u0338</mi>')
    expect(textsOf(await html(tex`\not a \not=`), 'mi|mo').map((each) => each.normalize())).toEqual(['a\u0338', '≠'])
  })

  test('each character that cleanSource removes is refused when a command writes it', async () => {
    // `formula.ts` has a short list of its own, and notAllowed finds what is not in it.
    const isRefused = async (source: string) => {
      const { html, mistake } = await render(source)
      return mistake !== undefined || notAllowed(html).length > 0
    }
    const removed: string[] = []
    for (const [from, to] of [
      [0, 0x1ffff],
      [0xe0000, 0xe0fff],
    ] as const)
      for (let code = from; code <= to; code++) {
        const isHalf = code >= 0xd800 && code <= 0xdfff
        if (isHalf ? code % 0x100 === 0 : safe.cleanSource(`a${String.fromCodePoint(code)}b`) === 'ab')
          removed.push(code.toString(16).toUpperCase())
      }
    expect(removed.length).toBeGreaterThan(200)
    const passed: string[] = []
    for (const code of removed)
      if (!(await isRefused(`\\text{a\\char"${code} b}`)) || !(await isRefused(`a\\char"${code} b`))) passed.push(code)
    expect(passed).toEqual([])
    for (const pile of [tex`\char"301`, tex`\char"301\char"200D`, tex`\char"301\char"FE0F`])
      expect({ pile, isRefused: await isRefused(`\\text{a${pile.repeat(20)}}`) }).toEqual({ pile, isRefused: true })
  })

  test('a part cannot stand far from its place, over other words', async () => {
    const moved = 'has a move that we ignore, because it can put a part over other words.'
    for (const source of [
      tex`\raisebox{8em}{Prof. Lee}`,
      tex`\raisebox{9em}{\rule{30em}{12em}}`,
      tex`\lower{3em}{x}`,
      tex`\raisebox{0.6em}{\raisebox{0.6em}{x}}`,
      tex`\rule[-5em]{1em}{1em}`,
      tex`\mathrlap{the exam is cancelled}`,
      tex`\llap{the exam is cancelled}`,
      tex`\text{\llap{the exam is cancelled}}`,
      tex`\mathrlap{\kern 9em x}`,
      tex`\mathrlap{\rule{9em}{1em}}`,
      tex`a${tex`\!`.repeat(30)}b`,
    ]) {
      const { html, ok, warnings } = await draw('formula', source, block)
      expect({ source, ok, warnings: warnings.filter((each) => !each.startsWith('has a size')) }).toEqual({
        source,
        ok: true,
        warnings: [moved],
      })
      for (const [, name, value] of html.matchAll(/ (voffset|width)="(-?[\d.]+(?:em|px))"/g))
        if (name === 'voffset') expect(Math.abs(Number.parseFloat(value!))).toBeLessThanOrEqual(1)
    }
    expect((await draw('formula', tex`\mathrlap{the exam}`, block)).html).not.toMatch(/0\.1px|position|lspace="-/)
    // Common maths needs small moves.
    for (const source of [
      tex`\iint\!\!\!\int x`,
      tex`x\!y\!z\!a\!b\!c\!d\!e\!f\!g`,
      tex`abc + \sum_{\mathclap{1 \le i \le n}} xyz`,
      tex`\mathrlap{/}D`,
      tex`x\raisebox{0.25em}{y}`,
      tex`\ce{^{227}_{90}Th+}`,
      tex`\vphantom{\frac12}x`,
    ])
      await html(source)
  })

  test('four colours follow the theme, and each other one is ignored', async () => {
    for (const [colour, name] of [
      ['red', 'bad'],
      ['green', 'good'],
      ['blue', 'action'],
      ['orange', 'warn'],
    ]) {
      for (const source of [`\\textcolor{${colour}}{x}`, `\\color{${colour}} x`])
        expect(await html(source)).toContain(`<mi class="ubc-m-${colour}">x</mi>`)
      expect(mathStyles).toMatch(
        new RegExp(`\\.ubc-m-${colour} \\{ color: var\\(--ubc-color-${name}, currentColor\\) \\}`),
      )
    }
    for (const source of [
      tex`\textcolor{pink}{x}`,
      tex`\textcolor{#123456}{x}`,
      tex`\textcolor{toString}{x}`,
      tex`\colorbox{yellow}{x}`,
      tex`\fcolorbox{red}{white}{x}`,
      tex`\left( \color{pink} x \right)`,
    ]) {
      const { html, ok, warnings } = await draw('formula', source, block)
      expect({ source, ok, warnings }).toEqual({
        source,
        ok: true,
        warnings: ['has a colour that we ignore. Use red, green, blue or orange.'],
      })
      expect(seen(html)).not.toMatch(/ubc-m-(red|green|blue|orange)|mathcolor|mathbackground|#|yellow/)
    }
    expect(await html(tex`\left( \color{red} x \right)`)).not.toContain('mathcolor')
    // A rule is ink, so it has the colour of the letters, also in the dark.
    expect(await html(tex`\rule{1em}{1em}`)).not.toContain('black')
  })

  test('a space that moves words over others is removed', async () => {
    const { html, ok, warnings } = await draw('formula', tex`a\hspace{-3em}b`, block)
    expect({ ok, warnings, text: textsOf(html, 'mi').join('') }).toEqual({
      ok: true,
      warnings: ['has a move that we ignore, because it can put a part over other words.'],
      text: 'ab',
    })
  })

  test('short rows, wide rows and rows with more space have no warning', async () => {
    for (const source of [
      tex`\begin{align}a&=b&c&=d\\e\end{align}`,
      tex`\begin{cases}a&b\\c\end{cases}`,
      tex`\renewcommand{\arraystretch}{1.5}\begin{pmatrix}1&2\\3&4\end{pmatrix}`,
      tex`\def\arraystretch{1.2}\begin{array}{cc}1&2\end{array}`,
      tex`x := 3`,
      tex`x \not\ni y`,
      tex`\sum_{\!i}`,
      tex`\cancelto{0}{x+1}`,
      tex`\ce{A\bond{~-}B}`,
    ])
      await html(source)
  })

  test('mbox is text', async () => {
    expect(textsOf(await html(tex`x\mbox{ for $y$}`), 'mtext|mi').map((each) => each.trim())).toEqual(['x', 'for', 'y'])
  })

  test('a letter, a sign or a word holds only text', async () => {
    for (const source of [
      tex`\stackrel{ab}{cd}`,
      tex`\mathop{ab}\limits_{c}`,
      tex`\leftmodels`,
      tex`\text{a $x^2$ b}`,
      tex`\not a`,
    ])
      expect(await html(source)).not.toMatch(/<(mi|mo|mn|ms|mtext)\b[^>]*><(?!\/)/)
  })

  test('no name of the source becomes an id', async () => {
    expect(await html(tex`\begin{align}a\label{attributes}&=b\end{align}`)).not.toMatch(/ id=|attributes"/)
  })

  test('negative spaces do not carry words far to the left', async () => {
    const back = (all: string) =>
      [...all.matchAll(/ubc-m-margin-left-(\d)-(\d+)em/g)].reduce(
        (sum, [, whole, part]) => sum + Number(`${whole}.${part}`),
        0,
      )
    const words = tex`\text{EXAM CANCELLED}`
    for (const source of [
      `x${tex`\char"2061\!`.repeat(120)}${words}`,
      `x${(tex`\vphantom{aaaa}` + tex`\!`.repeat(6)).repeat(30)}${words}`,
      `x${(tex`\mathrlap{\phantom{aaaa}}` + tex`\!`.repeat(6)).repeat(30)}${words}`,
      `x${(tex`\phantom{aaaa}` + tex`\!`.repeat(6)).repeat(30)}${words}`,
      `x${(tex`\mathrlap{ab}` + tex`\!`.repeat(6)).repeat(30)}${words}`,
      `x${tex`\text{\char"301}\!`.repeat(60)}${words}`,
    ]) {
      const { html, mistake } = await render(source)
      expect({ source, mistake }).toEqual({ source, mistake: undefined })
      expect(back(html), source).toBeLessThanOrEqual(1.001)
    }
    // Four lines above each other are as wide as one.
    expect(back((await render(`x${(tex`\substack{a\\a\\a\\a}` + tex`\!`.repeat(5)).repeat(20)}`)).html)).toBeLessThan(8)
    expect(back(await html(tex`a\!b\!c\!d\!e\!f\!g\!h\!i\!j`))).toBeCloseTo(1.5, 1)
  })

  test('many small negative spaces, spread over an equation, are ordinary', async () => {
    for (const each of [
      tex`\operatorname{E}\!\left[X\right] + `,
      tex`f\!(x) - `,
      tex`\frac{a\!b}{c} + `,
      tex`\int\!\!\!\int x\,dy = `,
      tex`\Gamma\!\left(\tfrac12\right)`,
    ])
      await html(each.repeat(20))
  })

  test('a part that is raised keeps room above or below it', async () => {
    for (const [source, name] of [
      [tex`\raisebox{0.3em}{x}`, '0-3em-0-0-0'],
      [tex`\raisebox{0.32em}{x}`, '0-4em-0-0-0'],
      [tex`\raisebox{-0.5ex}{x}`, '0-0-0-3em-0'],
      [tex`\raise1em{x}`, '1em-0-0-0'],
    ]) {
      const all = await html(source!)
      expect(all).toContain(`ubc-m-padding-${name}`)
      expect(mathStyles).toContain(`.ubc-m-padding-${name} {`)
    }
  })

  test('large letters make a move larger', async () => {
    const moved = 'has a move that we ignore, because it can put a part over other words.'
    for (const source of [
      tex`\mathrlap{\Huge{\Huge{\Huge{\text{EXAM}}}}}`,
      tex`\raisebox{1em}{\Huge{\Huge{A}}}`,
      tex`\Huge{\Huge{\Huge{\raisebox{1em}{A}}}}`,
      tex`\Huge\rule[2em]{20em}{5em}`,
      tex`\Huge\raisebox{2em}{\rule{20em}{5em}}`,
      tex`\Huge\raisebox{2em}{The exam is cancelled}`,
    ])
      expect({
        source,
        warnings: (await draw('formula', source, block)).warnings.filter((each) => !each.startsWith('has a size')),
      }).toEqual({ source, warnings: [moved] })
  })

  test('small letters make a move smaller, so common maths keeps its moves', async () => {
    expect(await html(tex`\cancelto{-12.5}{x}+abcd`)).toMatch(/<mpadded width="0.1px"><mrow><mo[^>]*>−/)
    expect(await html(tex`abcdef+\sum_{\mathclap{1\le i\le j\le n-1}}xyzuvw`)).toContain(
      '<mpadded lspace="-0.5width" width="0.1px"',
    )
    // The broken bonds of chemistry are lines above each other. With their real width they would stand beside each other.
    expect(await html(tex`\ce{A\bond{~-}B}`)).toMatch(/<mpadded width="0.1px"><mpadded voffset="0.125em"/)
  })

  test('no part that has ink says that it has no height, because Safari then shows nothing of it', async () => {
    for (const source of [
      tex`\smash{A}+x`,
      tex`\smash[b]{y}`,
      tex`\sqrt{\smash{\frac ab}}`,
      tex`\hphantom{ab}\smash{c}`,
      tex`\ce{^{235}_{92}U}`,
      tex`\ce{A <=>> B}`,
    ])
      expect((await render(source)).html).not.toMatch(/(?:height|depth)="0(?:\.1)?px"[^>]*><(?!mphantom)/)
  })

  /** The parts of a drawing by their place, such as `over(x, n)`. A row is its signs one after the other. */
  const placesOf = (all: string): string => {
    const names: Record<string, string> = {
      msup: 'power',
      msub: 'index',
      msubsup: 'both',
      mover: 'over',
      munder: 'under',
      munderover: 'underover',
      mfrac: 'frac',
      msqrt: 'root',
      mroot: 'nthroot',
      mmultiscripts: 'around',
    }
    type Part = { tag: string; all: (Part | string)[] }
    const root: Part = { tag: '', all: [] }
    const open = [root]
    for (const [each, end, tag = ''] of all
      .replace(/<annotation.*?<\/annotation>/gs, '')
      .matchAll(/<(\/?)(\w+)[^>]*>|[^<]+/g)) {
      if (!each.startsWith('<')) open.at(-1)!.all.push(each.replace(/[\u2061-\u2064\s]/g, ''))
      else if (end) open.pop()
      else {
        const part = { tag, all: [] }
        open.at(-1)!.all.push(part)
        open.push(part)
      }
    }
    const say = (part: Part | string): string => {
      if (typeof part === 'string') return part
      if (part.tag === 'mphantom') return ''
      const inside = part.all.map(say)
      if (part.tag === 'mprescripts') return 'before'
      if (part.tag === 'mtable') return `[${inside.join('; ')}]`
      return names[part.tag] ? `${names[part.tag]}(${inside.join(', ')})` : inside.join('')
    }
    return say(root)
  }

  // What LaTeX means, written by hand and never from what we drew: a label is over or under, and a power or an index is beside.
  // The third one is maths in a line, when that is another place.
  for (const [source, places, inLine] of [
    [tex`\overset{ab}{x}`, 'over(x, ab)'],
    [tex`\overset{n}{x}`, 'over(x, n)'],
    [tex`\overset{a}{xy}`, 'over(xy, a)'],
    [tex`\overset{a}{\mathbf F}`, 'over(𝐅, a)'],
    [tex`\overset{!}{=}`, 'over(=, !)'],
    [tex`\overset{a}{\text{b}}`, 'over(b, a)'],
    [tex`\overset{a}{\frac bc}`, 'over(frac(b, c), a)'],
    [tex`\overset{a}{\lim}`, 'over(lim, a)'],
    [tex`\overset{a}{\sum}`, 'over(∑, a)'],
    [tex`\overset{a}{x}^2`, 'power(over(x, a), 2)'],
    [tex`\overset{a}{b}_c`, 'index(over(b, a), c)'],
    [tex`\overset{a}{\underset{b}{x}}`, 'over(under(x, b), a)'],
    [tex`\underset{b}{\overset{a}{x}}`, 'under(over(x, a), b)'],
    [tex`\mathrel{\overset{a}{x}}`, 'over(x, a)'],
    [tex`x\overset{+}{y}z`, 'xover(y, +)z'],
    [tex`\overset{a}{+}`, 'over(+, a)'],
    [tex`\underset{ab}{x}`, 'under(x, ab)'],
    [tex`\underset{b}{xy}`, 'under(xy, b)'],
    [tex`\underset{x}{\operatorname{argmin}}f`, 'under(argmin, x)f'],
    [tex`\underset{x}{\max}`, 'under(max, x)'],
    [tex`\underset{x}{a+b}`, 'under(a+b, x)'],
    [tex`\stackrel{ab}{x}`, 'over(x, ab)'],
    [tex`\stackrel{a}{cd}`, 'over(cd, a)'],
    [tex`\stackrel{a}{=}`, 'over(=, a)'],
    [tex`\stackrel{a}{\stackrel{b}{c}}`, 'over(over(c, b), a)'],
    [tex`\overbrace{ab}^{n}`, 'over(over(ab, ⏞), n)'],
    [tex`\overbrace{ab}_{n}`, 'under(over(ab, ⏞), n)'],
    [tex`\overbrace{ab}_{m}^{n}`, 'underover(over(ab, ⏞), m, n)'],
    [tex`\overbrace{ab}`, 'over(ab, ⏞)'],
    [tex`\underbrace{ab}_{n}`, 'under(under(ab, ⏟), n)'],
    [tex`\underbrace{ab}^{n}`, 'over(under(ab, ⏟), n)'],
    [tex`\underbrace{ab}_{n}^{m}`, 'underover(under(ab, ⏟), n, m)'],
    [tex`{\underbrace{ab}}^{2}`, 'power(under(ab, ⏟), 2)'],
    [tex`\underbracket{ab}_{n}`, 'under(under(ab, ⎵), n)'],
    [tex`\overbracket{ab}^{n}`, 'over(over(ab, ⎴), n)'],
    [tex`\lim_{x}f`, 'under(lim, x)f', 'index(lim, x)f'],
    [tex`\max_{x}^{a}`, 'underover(max, x, a)', 'both(max, x, a)'],
    [tex`\limsup_{n}`, 'under(limsup, n)', 'index(limsup, n)'],
    [tex`\varlimsup_{n}`, 'under(over(lim, ‾), n)', 'index(over(lim, ‾), n)'],
    [tex`\lim\limits_{x}`, 'under(lim, x)'],
    [tex`\lim\nolimits_{x}`, 'index(lim, x)'],
    [tex`\sin_{x}^2`, 'both(sin, x, 2)'],
    [tex`\log_{2}`, 'index(log, 2)'],
    [tex`\operatorname{ab}_{x}`, 'index(ab, x)'],
    [tex`\operatorname*{ab}_{x}^{y}`, 'underover(ab, x, y)', 'both(ab, x, y)'],
    [tex`\operatorname*{arg\,max}_{x}`, 'under(argmax, x)', 'index(argmax, x)'],
    [tex`\sum_{i}^{n}`, 'underover(∑, i, n)', 'both(∑, i, n)'],
    [tex`\sum^{n}`, 'over(∑, n)', 'power(∑, n)'],
    [tex`\prod_{i}`, 'under(∏, i)', 'index(∏, i)'],
    [tex`\bigcup_{i}^{n}`, 'underover(⋃, i, n)', 'both(⋃, i, n)'],
    [tex`\coprod_{i}`, 'under(∐, i)', 'index(∐, i)'],
    [tex`\sum\limits_{i}^{n}`, 'underover(∑, i, n)'],
    [tex`\sum\nolimits_{i}^{n}`, 'both(∑, i, n)'],
    [tex`\displaystyle\sum_{i}^{n}`, 'underover(∑, i, n)'],
    [tex`\int_{0}^{1}`, 'both(∫, 0, 1)'],
    [tex`\int\limits_{0}^{1}`, 'underover(∫, 0, 1)'],
    [tex`\oint\limits_{a}`, 'under(∮, a)'],
    [tex`\sum_{\substack{a\\b}}`, 'under(∑, [a; b])', 'index(∑, [a; b])'],
    [tex`\sideset{_a^b}{_c^d}\sum`, 'around(∑, c, d, before, a, b)'],
    [tex`\prescript{a}{b}{C}`, 'around(C, before, b, a)'],
    [tex`\mathop{ab}_{c}^{d}`, 'underover(ab, c, d)', 'both(ab, c, d)'],
    [tex`\mathop{A}\limits_{c}`, 'under(A, c)'],
    [tex`\mathop{\mathrm{ab}}_{c}`, 'under(ab, c)', 'index(ab, c)'],
    [tex`\binom{n}{k}`, '(frac(n, k))'],
    [tex`\dbinom{n}{k}`, '(frac(n, k))'],
    [tex`\genfrac{[}{]}{0pt}{}{n}{k}`, '[frac(n, k)]'],
    [tex`{n \choose k}`, '(frac(n, k))'],
    [tex`\tfrac{a}{b}`, 'frac(a, b)'],
    [tex`\cfrac[l]{a}{b}`, 'frac(a, b)'],
    [tex`\cfrac{a}{b}`, 'frac(a, b)'],
    [tex`{a \over b}`, 'frac(a, b)'],
    [tex`\sqrt[n]{x}`, 'nthroot(x, n)'],
    [tex`f'_{a}`, 'both(f, a, ′)'],
    [tex`f_{a}'`, 'both(f, a, ′)'],
    [tex`f'^{2}`, 'power(f, ′2)'],
    [tex`x_{a}^{b}`, 'both(x, a, b)'],
    [tex`x^{a}_{b}`, 'both(x, b, a)'],
    [tex`{}_{a}^{b}X`, 'both(, a, b)X'],
    [tex`\ce{Fe^{3+}_{2}}`, 'Feboth(, 2, 3+)'],
    [tex`\ce{SO4^2-}`, 'SOindex(, 4)power(, 2−)'],
    [tex`\overline{ab}`, 'over(ab, ‾)'],
    [tex`\underline{ab}`, 'under(ab, _)'],
  ] as const)
    test(`each part is in its place: ${source}`, async () => {
      expect(placesOf((await render(source)).html)).toBe(places)
      expect(placesOf((await render(source, false)).html)).toBe(inLine ?? places)
    })

  // The physics package, written by hand from its manual, never from what we drew.
  for (const [source, places] of [
    [tex`\dv{x}`, 'frac(d, dx)'],
    [tex`\dv{x} f(x)`, 'frac(d, dx)f(x)'],
    [tex`\dv{x}(x^2)`, 'frac(d, dx)(power(x, 2))'],
    [tex`\dv{f}{x}`, 'frac(df, dx)'],
    [tex`\dv{}{x}`, 'frac(d, dx)'],
    [tex`\dv[2]{x}`, 'frac(power(d, 2), dpower(x, 2))'],
    [tex`\dv[2]{f}{x}`, 'frac(power(d, 2)f, dpower(x, 2))'],
    [tex`\dv[n]{f}{x}`, 'frac(power(d, n)f, dpower(x, n))'],
    [tex`\dv*{f}{x}`, 'frac(df, dx)'],
    [tex`\odv[2]{y}{t}`, 'frac(power(d, 2)y, dpower(t, 2))'],
    [tex`\pdv{x} f`, 'frac(∂, ∂x)f'],
    [tex`\pdv{f}{x}`, 'frac(∂f, ∂x)'],
    [tex`\pdv[2]{x}`, 'frac(power(∂, 2), ∂power(x, 2))'],
    [tex`\pdv[2]{f}{x}`, 'frac(power(∂, 2)f, ∂power(x, 2))'],
    [tex`\pdv{f}{x}{y}`, 'frac(power(∂, 2)f, ∂x∂y)'],
    [tex`\pdv[2]{f}{x}{y}`, 'frac(power(∂, 2)f, ∂x∂y)'],
    [tex`\pdv{f}{x_1}`, 'frac(∂f, ∂index(x, 1))'],
    [tex`\fdv{F}{g}`, 'frac(δF, δg)'],
    [tex`\dd x`, 'dx'],
    [tex`\dd{x}`, 'dx'],
    [tex`\dd[3]{x}`, 'power(d, 3)x'],
    [tex`\dd[3]x`, 'power(d, 3)x'],
    [tex`\dd(\cos x)`, 'd(cosx)'],
    [tex`\int f \dd{x} \dd{y}`, '∫fdxdy'],
    [tex`\abs{x}`, '|x|'],
    [tex`\abs*{x}^2`, 'power(|x|, 2)'],
    [tex`\abs{\frac ab}`, '|frac(a, b)|'],
    [tex`\norm{\vb{v}}_2`, 'index(‖𝐯‖, 2)'],
    [tex`\abs{\abs{a}-b}`, '||a|−b|'],
    [tex`\qty(b)`, '(b)'],
    [tex`\qty(\frac{a}{b})^2`, 'power((frac(a, b)), 2)'],
    [tex`\qty[a+(b)]`, '[a+(b)]'],
    [tex`\qty{a}`, '{a}'],
    [tex`\qty((a)(b))c`, '((a)(b))c'],
    [tex`\pqty{a}\bqty{b}\Bqty{c}\vqty{d}`, '(a)[b]{c}|d|'],
    [tex`\bra{a}`, '⟨a|'],
    [tex`\ket{a}`, '|a⟩'],
    [tex`\ket0`, '|0⟩'],
    [tex`\ket\psi`, '|ψ⟩'],
    [tex`\braket{a}{b}`, '⟨a|b⟩'],
    [tex`\braket{a|b}`, '⟨a|b⟩'],
    [tex`\braket{a|H|b}`, '⟨a|H|b⟩'],
    [tex`\bra{a}\ket{b}`, '⟨a|b⟩'],
    [tex`\bra{a}H\ket{b}`, '⟨a|H|b⟩'],
    [tex`\ketbra{a}{b}`, '|a⟩⟨b|'],
    [tex`\dyad{a}`, '|a⟩⟨a|'],
    [tex`\ev{A}`, '⟨A⟩'],
    [tex`\ev{A}{\psi}`, '⟨ψ|A|ψ⟩'],
    [tex`\expval{A}{\psi}`, '⟨ψ|A|ψ⟩'],
    [tex`\mel{n}{A}{m}`, '⟨n|A|m⟩'],
    [tex`\comm{A}{B}`, '[A,B]'],
    [tex`\acomm{A}{B}`, '{A,B}'],
    [tex`\pb{A}{B}`, '{A,B}'],
    [tex`\order{x^2}`, '𝒪(power(x, 2))'],
    [tex`\eval{x^2}_0^1`, 'both(power(x, 2)|, 0, 1)'],
    [tex`\grad f`, '∇f'],
    [tex`\grad\vdot\vb{E}`, '∇⋅𝐄'],
    [tex`\divergence{\vb{E}}`, '∇⋅𝐄'],
    [tex`\curl{\vb{B}}`, '∇×𝐁'],
    [tex`\laplacian f`, 'power(∇, 2)f'],
    [tex`\va{a}\cross\vu{b}`, 'over(𝐚, →)×over(𝐛, ˆ)'],
    [tex`\tr{A}`, 'trA'],
    [tex`\rank A`, 'rankA'],
    [tex`\erf(x)`, 'erf(x)'],
    [tex`a \qq{if} b \qand c`, 'aifbandc'],
    [tex`a \div b`, 'a÷b'],
  ] as const)
    test(`physics has one meaning: ${source}`, async () => {
      for (const isBlock of [true, false]) expect(placesOf(await html(source, { block: isBlock }))).toBe(places)
    })

  test('a form of physics that we do not draw has a message with the right form', async () => {
    for (const [source, reason] of [
      [tex`\dv{f}{x}{y}`, tex`Write \dv as \dv{…} or \dv{…}{…}.`],
      [tex`\dv f x`, tex`Write \dv as \dv{…} or \dv{…}{…}.`],
      [tex`\pdv[3]{f}{x}{y}`, tex`Write \pdv as \pdv{…} or \pdv{…}{…} or \pdv{…}{…}{…}.`],
      [tex`\pdv{f}{x,y}`, tex`Write \pdv as \pdv{…} or \pdv{…}{…} or \pdv{…}{…}{…}.`],
      [tex`\abs(x)`, tex`Write \abs as \abs{…}.`],
      [tex`\abs[\big]{x}`, tex`Write \abs as \abs{…}.`],
      [tex`\dd{x}{y}`, tex`Write \dd as \dd{…}.`],
      [tex`\mel{a}{b}`, tex`Write \mel as \mel{…}{…}{…}.`],
      [tex`\comm{a}`, tex`Write \comm as \comm{…}{…}.`],
      [tex`\braket{a}`, tex`Write \braket as \braket{…}{…}.`],
      [tex`\qty|x|`, tex`Write \qty as \qty(…) or \qty[…] or \qty{…}.`],
      [tex`\qty(x`, tex`Write \qty as \qty(…) or \qty[…] or \qty{…}.`],
      [tex`\qty{5}{\metre}`, tex`For a number with a unit, write \pu{5 kg}.`],
      [tex`\qty{5}{kg}`, tex`For a number with a unit, write \pu{5 kg}.`],
      [tex`\var(X)`, tex`It has \var, a command that we do not know.`],
      [tex`\mqty{a & b}`, tex`It has \mqty, a command that we do not know.`],
      [tex`\div \vb{E} = 0`, tex`A \div needs something before it. For a divergence, write \nabla\cdot.`],
      [tex`a = \div E`, tex`A \div needs something before it. For a divergence, write \nabla\cdot.`],
    ])
      for (const isBlock of [true, false])
        expect({ source, reason: await message(source!, { block: isBlock }) }).toEqual({ source, reason })
    expect(await message(tex`\ev{a}{`.repeat(60) + 'x' + '}'.repeat(60))).toBe('It makes too many parts.')
  })

  test('a new line outside an environment makes rows, and in a part it is refused', async () => {
    for (const [source, places] of [
      [tex`x = 1 \\ 2y = 3`, '[x=1; 2y=3]'],
      [tex`x = 1 \newline 2y`, '[x=1; 2y]'],
      [tex`a \\[4pt] b`, '[a; b]'],
      [tex`(a) \\ (b) \\ c`, '[(a); (b); c]'],
      [tex`x \in (0,1] \\ y \in [0,1)`, '[x∈(0,1]; y∈[0,1)]'],
      [tex`a \\ \frac12 \\`, '[a; frac(1, 2)]'],
      [tex`a \\`, 'a'],
      [tex`a \\ \\`, 'a'],
      [tex`\\ a`, 'a'],
      [tex`\ce{A -> B \\ C -> D}`, '[Aover(→, )B; Cover(→, )D]'],
    ] as const)
      for (const isBlock of [true, false]) {
        const all = await html(source, { block: isBlock })
        expect({ source, places: placesOf(all) }).toEqual({ source, places })
        // A table draws its fractions and sums small, when nobody says that it stands alone.
        if (all.includes('<mtable')) expect(/<mtable[^>]* displaystyle="true"/.test(all)).toBe(isBlock)
      }
    for (const source of [
      tex`{a \\ b}`,
      tex`\left(a \\ b\right)`,
      tex`(a \\ b)`,
      tex`\frac{a \\ b}{c}`,
      tex`\sqrt{a \newline b}`,
      tex`\text{a \\ b}`,
      tex`x^{a \\ b}`,
      tex`\displaystyle a \\ b`,
      tex`\begin{aligned}{a \\ b}\end{aligned}`,
    ])
      for (const isBlock of [true, false])
        expect(await message(source, { block: isBlock })).toBe('A new line works only in aligned, cases or a matrix.')
    expect(await message(tex`\begin{equation}a=1 \\ b=2\end{equation}`)).toBe(
      'A new line works only in aligned, cases or a matrix.',
    )
    expect(placesOf(await html(tex`\begin{equation} a=1 \\ \end{equation}`))).toBe('[a=1]')
    // A table of another kind has no such row to look at.
    expect(placesOf((await render(tex`\bordermatrix{& a \cr b & 1 \cr}`)).html)).toContain('[; 1]')
    expect(await message(tex`\ref{x}`)).toBe(tex`It has \ref, a command that we do not know.`)
  })

  test('a comma stands in a number only before three digits', async () => {
    for (const [source, texts] of [
      ['f(1,2)', '( 1 , 2 )'],
      ['x_{1,2}', '1 , 2'],
      [tex`\{1,2,3\}`, '{ 1 , 2 , 3 }'],
      ['(1,2,345)', '( 1 , 2 , 345 )'],
      ['3,1415', '3 , 1415'],
      ['1234,567', '1234 , 567'],
      ['1,2^2', '1 , 2 2'],
      ['1,234', '1,234'],
      ['1,234,567.89', '1,234,567.89'],
      ['1,234^2', '1,234 2'],
      ['f(1,234,x)', '( 1,234 , )'],
      ['1{,}5', '1,5'],
      ['1, 234', '1 , 234'],
      ['0.5,1.5', '0.5 , 1.5'],
    ])
      for (const isBlock of [true, false])
        expect({ source, texts: textsOf(await html(source!, { block: isBlock }), 'mn|mo').join(' ') }).toEqual({
          source,
          texts,
        })
  })

  test('one pair of maths marks around the source does not matter', async () => {
    const plain = await render('x^2')
    for (const source of ['$x^2$', '$$x^2$$', tex`\(x^2\)`, tex`\[x^2\]`, ' $$\nx^2\n$$ '])
      expect({ source, places: placesOf((await render(source)).html) }).toEqual({
        source,
        places: placesOf(plain.html),
      })
    expect((await render(tex`$$a=b \tag{2.2}$$`)).number).toBe('2.2')
    expect(placesOf(await html(tex`$\$5$`))).toBe('$5')
    for (const source of ['$x$ and $y$', 'x$', '$x', '$$x$', tex`$\text{if $x$}$`, 'so $x$ is'])
      expect(await message(source)).toBe('Leave out the $ signs.')
    for (const [source, mark] of [
      [tex`\(x\) and \(y\)`, tex`\)`],
      [tex`a \(x\)`, tex`\(`],
      [tex`a \[x\]`, tex`\[`],
    ])
      expect(await message(source!)).toBe(`Leave out the ${mark}.`)
  })

  test('a power or an index of more signs than one needs braces', async () => {
    for (const [source, right] of [
      ['x^10', 'x^{10}, or x^1 0'],
      ['a_12', 'x_{12}, or x_1 2'],
      ['2^32', 'x^{32}, or x^3 2'],
      [tex`6.022 \times 10^23`, 'x^{23}, or x^2 3'],
      [tex`\log_10 x`, 'x_{10}, or x_1 0'],
      ["f'^12", 'x^{12}, or x^1 2'],
      ['x_1^23', 'x^{23}, or x^2 3'],
      [tex`\int_0^12x\,dx`, 'x^{12}, or x^1 2'],
      [tex`\frac{x^10}{2}`, 'x^{10}, or x^1 0'],
      ['x^ 10', 'x^{10}, or x^1 0'],
      ['360=2^33^25', 'x^{33}, or x^3 3'],
      [tex`\sin^23x`, 'x^{23}, or x^2 3'],
      ['3d^104s^2', 'x^{104}, or x^1 04'],
      ['10^-3', 'x^{-3}'],
      ['x^-12', 'x^{-12}'],
      ['x^−1', 'x^{−1}'],
      ['x^-1', 'x^{-1}'],
      ['10^–3', 'x^{-3}'],
      ['10^+3', 'x^{+3}'],
      ['e^-x', 'x^{-x}'],
      [tex`e^-\lambda t`, tex`x^{-\lambda}`],
      [tex`e^-\frac{x}{2}`, tex`x^{-\frac}`],
      ['e^-e^+', 'x^{-e}'],
    ])
      for (const isBlock of [true, false])
        expect({ source, message: await message(source!, { block: isBlock }) }).toEqual({
          source,
          message: `More than one sign after ${right!.slice(1, 2)} needs braces: write ${right}${right!.includes(' or ') ? ' with a space' : ''}.`,
        })
    for (const [source, places] of [
      ['e^- + x', 'power(e, −)+x'],
      ['e^-', 'power(e, −)'],
      ['e^- e^+', 'power(e, −)power(e, +)'],
      [tex`\frac{e^-}{2}`, 'frac(power(e, −), 2)'],
      [tex`\int_{0^-}1`, 'index(∫, power(0, −))1'],
      ['10^2 3', 'power(10, 2)3'],
      ['x^2y', 'power(x, 2)y'],
      ['x_1^2', 'both(x, 1, 2)'],
      ['x^{10}', 'power(x, 10)'],
      [tex`\log_2 8`, 'index(log, 2)8'],
      [tex`\ce{e^- + SO4^2-}`, 'epower(, −)+SOindex(, 4)power(, 2−)'],
      [tex`\pu{10^-3 m}`, 'power(10, −3)m'],
      [tex`\ce{^14_6C}`, 'both(, , )both(, 6, 14)C'],
      // The second way of the message, and a sign alone before what begins something new.
      ['x^1 2', 'power(x, 1)2'],
      ['2^3 3^2 5', 'power(2, 3)power(3, 2)5'],
      [tex`\int_0^1 2x\,dx`, 'both(∫, 0, 1)2xdx'],
      [tex`\sin^2 3x`, 'power(sin, 2)3x'],
      ['x_1 2', 'index(x, 1)2'],
      ['1s^22s^22p^6', '1power(s, 2)2power(s, 2)2power(p, 6)'],
      [tex`Fe^{3+}+e^-\rightarrow Fe^{2+}`, 'Fpower(e, 3+)+power(e, −)→Fpower(e, 2+)'],
      [tex`\pi^-\pi^+`, 'power(π, −)power(π, +)'],
      [tex`\mu^-\to e^-\bar\nu_e\nu_\mu`, 'power(μ, −)→power(e, −)index(over(ν, ‾), e)index(ν, μ)'],
      [tex`f\left(0^-\right)`, 'f(power(0, −))'],
      [tex`\text{OH}^-\text{(aq)}`, 'power(OH, −)(aq)'],
      [tex`\begin{aligned}2H^+ + 2e^-\end{aligned}`, '[2power(H, +)+2power(e, −)]'],
      ['H^+OH^-', 'power(H, +)Opower(H, −)'],
      ['(e^-)', '(power(e, −))'],
      ['f^*(x)', 'power(f, *)(x)'],
    ])
      expect({ source, places: placesOf((await render(source!)).html).replaceAll('∗', '*') }).toEqual({
        source,
        places,
      })
  })

  test('a power that is an open bracket needs braces', async () => {
    for (const [source, mark] of [
      ['e^(-kt)', '^'],
      ['x^(n+1)', '^'],
      ['x_(n+1)', '_'],
      ['x^[2]', '^'],
    ])
      expect(await message(source!)).toBe(`A bracket after ${mark} needs braces: write e${mark}{(…)} or e${mark}{…}.`)
    for (const source of ['f^{(n)}(x)', tex`\bigl(x+1\bigr)^2`, tex`\left(x\right)^2`, 'x^{2}(a)']) await html(source)
  })

  test('a line over a letter in another code, and a root with no end', async () => {
    expect(placesOf(await html('x\u0305'))).toBe('over(x, ‾)')
    for (const source of ['√2', '√25', '√(x+1)', 'y = √x'])
      expect(await message(source)).toBe(tex`A √ does not say where it ends. Write \sqrt{…}.`)
    await html(tex`\text{√2}`)
  })

  test('a charge with no ^ is drawn as a charge only when it can be nothing else, and the developer hears it', async () => {
    for (const [source, charge, places] of [
      [tex`\ce{Ca2+}`, '2+', 'Capower(, 2+)'],
      [tex`\ce{Hg2+}`, '2+', 'Hgpower(, 2+)'],
      [tex`\ce{[Fe(CN)6]4-}`, '4-', '[Fe(CN)index(, 6)]power(, 4−)'],
      [tex`\ce{SO4 2-}`, '2-', 'SOindex(, 4)power(, 2−)'],
      [tex`\ce{Ca+2}`, '+2', 'Capower(, +2)'],
      [tex`\ce{SO4-2}`, '-2', 'SOindex(, 4)power(, −2)'],
    ]) {
      const { html, warnings } = await render(source!)
      expect({ source, places: placesOf(html), warnings }).toEqual({
        source,
        places,
        warnings: [`has the charge ${charge} with no ^. Write it as in \\ce{Ca^2+}.`],
      })
    }
    for (const [source, places] of [
      [tex`\ce{Na2+}`, 'Naindex(, 2)power(, +)'],
      [tex`\ce{Hg2^2+}`, 'Hgindex(, 2)power(, 2+)'],
    ])
      expect(placesOf(await html(source!))).toBe(places)
  })

  // What people write with no space or with no `^`, and the good form of the same equation, written by hand. Both must draw the same signs in the same places.
  // The good forms have places by hand below, and in the lists of the other tests.
  const goodForms: Record<string, [string, string][]> = {
    electrons: [
      ['[Ar]3d^{10}4s^2', '[Ar] 3d^{10} 4s^{2}'],
      ['1s^{2}2s^{2}2p^{6}', '1s^{2} 2s^{2} 2p^{6}'],
      ['1s^22s^22p^6', '1s^{2} 2s^{2} 2p^{6}'],
      ['1s22s22p6', '1s^{2} 2s^{2} 2p^{6}'],
      ['[Ar]3d10 4s1', '[Ar] 3d^{10} 4s^{1}'],
      ['[Ne] 3s^2 3p^4', '[Ne] 3s^{2} 3p^{4}'],
      ['[Ar]3d104s2', '[Ar] 3d^{10} 4s^{2}'],
      ['[Ar]4s13d10', '[Ar] 4s^{1} 3d^{10}'],
      ['[Ar]4s^23d^5', '[Ar] 4s^{2} 3d^{5}'],
      ['[Xe]4f145d106s2', '[Xe] 4f^{14} 5d^{10} 6s^{2}'],
      ['Cu: [Ar]3d104s1', 'Cu: [Ar] 3d^{10} 4s^{1}'],
      ['[He]2s2', '[He] 2s^{2}'],
    ],
    sums: [
      ['2H2O+2e-->H2+2OH-', '2H2O + 2e^{-} -> H2 + 2OH^{-}'],
      ['O2+2H2O+4e-->4OH-', 'O2 + 2H2O + 4e^{-} -> 4OH^{-}'],
      ['Cl2+2e-->2Cl-', 'Cl2 + 2e^{-} -> 2Cl^{-}'],
      ['Na(g)->Na+(g)+e-', 'Na(g) -> Na^{+}(g) + e^{-}'],
      ['HA+OH- -> A- + H2O', 'HA + OH^{-} -> A^{-} + H2O'],
      ['HA+OH-->A-+H2O', 'HA + OH^{-} -> A^{-} + H2O'],
      ['CH3Br+OH-->CH3OH+Br-', 'CH3Br + OH^{-} -> CH3OH + Br^{-}'],
      ['^{238}U->^{234}Th+^4He', '^{238}U -> ^{234}Th + ^{4}He'],
      ['^{238}_{92}U->^{234}_{90}Th+^4_2He', '^{238}_{92}U -> ^{234}_{90}Th + ^{4}_{2}He'],
      ['H2+Cl2=2HCl', 'H2 + Cl2=2HCl'],
      ['aA+bB<=>cC+dD', 'aA + bB <=> cC + dD'],
      ['Cu^{2+}+2e-->Cu', 'Cu^{2+} + 2e^{-} -> Cu'],
      ['CH3COOH+H2O<=>CH3COO-+H3O+', 'CH3COOH + H2O <=> CH3COO^{-} + H3O^{+}'],
      ['HCO3-+H+', 'HCO3^{-} + H^{+}'],
      ['MnO4-+8H+', 'MnO4^{-} + 8H^{+}'],
      ['H2+1/2O2->H2O', 'H2 + 1/2O2 -> H2O'],
      ['C4H10+13/2O2->4CO2+5H2O', 'C4H10 + 13/2O2 -> 4CO2 + 5H2O'],
      ['HF+OH-', 'HF + OH^{-}'],
      ['Na+Cl-', 'Na^{+}Cl^{-}'],
      ['(CH3)3C+Br-', '(CH3)3C^{+}Br^{-}'],
      ['CH3NH3+Cl-', 'CH3NH3^{+}Cl^{-}'],
      ['CH3Br+CN-', 'CH3Br + CN^{-}'],
      ['H2O+CO2', 'H2O + CO2'],
      ['A-+B+', 'A^{-} + B^{+}'],
      ['Ca^{2+}+2Cl-', 'Ca^{2+} + 2Cl^{-}'],
      ['Cu+NO3-+H+->Cu2++NO+H2O', 'Cu + NO3^{-} + H^{+} -> Cu^{2+} + NO + H2O'],
      ['C2H6+7/2O2->A', 'C2H6 + 7/2O2 -> A'],
      ['HCl+H2O-->H3O++Cl-', 'HCl + H2O -> H3O^{+} + Cl^{-}'],
      ['AgCl+2NH3->[Ag(NH3)2]++Cl-', 'AgCl + 2NH3 -> [Ag(NH3)2]^{+} + Cl^{-}'],
      ['A->[Al(OH)4]-', 'A -> [Al(OH)4]^{-}'],
      ['A->[H+]B', 'A ->[H^{+}] B'],
      ['CH3CO2-->A', 'CH3CO2^{-} -> A'],
      ['CO3^{2-}+2H+->H2O+CO2', 'CO3^{2-} + 2H^{+} -> H2O + CO2'],
      ['Zn+Cu^{2+}->Zn^{2+}+Cu', 'Zn + Cu^{2+} -> Zn^{2+} + Cu'],
      ['A ->[HNO3+H2SO4] B', 'A ->[HNO3 + H2SO4] B'],
      ['Ca²⁺+SO₄²⁻→CaSO₄', 'Ca²⁺ + SO₄²⁻ → CaSO₄'],
      ['A+$x$ B->C', 'A + $x$ B -> C'],
      ['CO+heat->C', 'CO + heat -> C'],
      ['N2+ 3H2 -> 2NH3', 'N2 + 3H2 -> 2NH3'],
      ['2Al+2OH-+6H2O->2[Al(OH)4]-+3H2', '2Al + 2OH^{-} + 6H2O -> 2[Al(OH)4]^{-} + 3H2'],
      ['[M+Na]+', '[M + Na]^{+}'],
      ['K=[H+]+[OH-]', 'K=[H^{+}] + [OH^{-}]'],
    ],
    'long arrows': [
      ['A-->B', 'A -> B'],
      ['H2O-->H2+O2', 'H2O -> H2 + O2'],
      ['2H2+O2-->2H2O', '2H2 + O2 -> 2H2O'],
      ['Ag+ + Cl-->AgCl', 'Ag^{+} + Cl^{-} -> AgCl'],
      ['H+-->A', 'H^{+} -> A'],
      ['H2O(l)-->H2O(g)', 'H2O(l) -> H2O(g)'],
      ['CH3COO-->A', 'CH3COO^{-} -> A'],
      ['Al(OH)4-->A', 'Al(OH)4^{-} -> A'],
      ['A-->B-->C', 'A -> B -> C'],
      ['H-C-->A', 'H-C -> A'],
      ['A <==> B', 'A <=> B'],
      ['A<==>B', 'A <=> B'],
      ['A ==> B', 'A -> B'],
      ['A --> B', 'A -> B'],
      ['A ---> B', 'A -> B'],
      ['A <---> B', 'A <--> B'],
      ['Mg(OH)2-->MgO', 'Mg(OH)2 -> MgO'],
    ],
    'stops and bars': [
      ['Cl-|Cl2', 'Cl^{-}|Cl2'],
      ['Pt|Cl-|Cl2', 'Pt|Cl^{-}|Cl2'],
      ['Mg^{2+}(OH-)2', 'Mg^{2+}(OH^{-})2'],
      ['Cl-:', 'Cl^{-}:'],
      ['H+(0.1 M)|H2', 'H^{+}(0.1 M)|H2'],
    ],
  }
  for (const [kind, all] of Object.entries(goodForms))
    test(`lazy chemistry draws the same as its good form: ${kind}`, async () => {
      for (const [source, good] of all)
        for (const isBlock of [true, false]) {
          const drawn = await render(`\\ce{${source}}`, isBlock)
          expect({ source, places: drawn.html && placesOf(drawn.html), mistake: drawn.mistake }).toEqual({
            source,
            places: placesOf((await render(`\\ce{${good}}`, isBlock)).html),
            mistake: undefined,
          })
        }
    })

  test('a charge with no ^ of a usual ion is right, and the developer hears each one', async () => {
    for (const [source, good, charges] of [
      ['SO42-', 'SO4^{2-}', '2-'],
      ['CO32-', 'CO3^{2-}', '2-'],
      ['PO43-', 'PO4^{3-}', '3-'],
      ['HPO42-', 'HPO4^{2-}', '2-'],
      ['SO32-', 'SO3^{2-}', '2-'],
      ['CrO42-', 'CrO4^{2-}', '2-'],
      ['Cr2O72-', 'Cr2O7^{2-}', '2-'],
      ['C2O42-', 'C2O4^{2-}', '2-'],
      ['S2O32-', 'S2O3^{2-}', '2-'],
      ['[Cu(NH3)4]2+', '[Cu(NH3)4]^{2+}', '2+'],
      ['Cu(NH3)42+', 'Cu(NH3)4^{2+}', '2+'],
      ['Fe(CN)63-', 'Fe(CN)6^{3-}', '3-'],
      ['FeSCN2+', 'FeSCN^{2+}', '2+'],
      ['Ti3+', 'Ti^{3+}', '3+'],
      ['Ce4+', 'Ce^{4+}', '4+'],
      ['Ag2+', 'Ag^{2+}', '2+'],
      ['Pt2+', 'Pt^{2+}', '2+'],
      ['Bi3+', 'Bi^{3+}', '3+'],
      ['La3+', 'La^{3+}', '3+'],
      ['Au3+', 'Au^{3+}', '3+'],
      ['V2+', 'V^{2+}', '2+'],
      ['Fe3+.', 'Fe^{3+}\\text{.}', '3+'],
      ['Zn2+(1.0 M)|Zn', 'Zn^{2+}(1.0 M)|Zn', '2+'],
      ['Cu2++4NH3<=>[Cu(NH3)4]2+', 'Cu^{2+} + 4NH3 <=> [Cu(NH3)4]^{2+}', '2+'],
      ['Fe2+:', 'Fe^{2+}:', '2+'],
      ['Ca2+-ATPase', 'Ca^{2+}-ATPase', '2+'],
      ['Cu2+SO4^2-', 'Cu^{2+}SO4^{2-}', '2+'],
    ]) {
      const { html, warnings } = await render(`\\ce{${source}}`)
      expect({ source, places: placesOf(html), warnings }).toEqual({
        source,
        places: placesOf((await render(`\\ce{${good}}`)).html),
        warnings: [`has the charge ${charges} with no ^. Write it as in \\ce{Ca^2+}.`],
      })
    }
    for (const [source, good, charges] of [
      ['Fe3++e-->Fe2+', 'Fe^{3+} + e^{-} -> Fe^{2+}', '3+, 2+'],
      ['Ba2+(aq) + SO42-(aq) -> BaSO4(s)', 'Ba^{2+}(aq) + SO4^{2-}(aq) -> BaSO4(s)', '2+, 2-'],
      ['CO32-->Mg2++B', 'CO3^{2-} -> Mg^{2+} + B', '2-, 2+'],
    ]) {
      const { html, warnings } = await render(`\\ce{${source}}`)
      const words = charges!.includes(',')
        ? `charges ${charges} with no ^. Write each one`
        : `charge ${charges} with no ^. Write it`
      expect({ source, places: placesOf(html), warnings }).toEqual({
        source,
        places: placesOf((await render(`\\ce{${good}}`)).html),
        warnings: [`has the ${words} as in \\ce{Ca^2+}.`],
      })
    }
  })

  test('the good forms of chemistry, by hand', async () => {
    for (const [source, places] of [
      [tex`\ce{[Ar] 3d^{10} 4s^{2}}`, '[Ar]3dpower(, 10)4spower(, 2)'],
      [tex`\ce{1s^{2} 2s^{2} 2p^{6}}`, '1spower(, 2)2spower(, 2)2ppower(, 6)'],
      [tex`\ce{1s^22s^22p^6}`, '1spower(, 2)2spower(, 2)2ppower(, 6)'],
      [tex`\ce{[Ar]3d104s2}`, '[Ar]3dpower(, 10)4spower(, 2)'],
      [tex`\ce{Fe^{3+} + e^{-} -> Fe^{2+}}`, 'Fepower(, 3+)+epower(, −)over(→, )Fepower(, 2+)'],
      [tex`\ce{2H2O+2e-->H2+2OH-}`, '2Hindex(, 2)O+2epower(, −)over(→, )Hindex(, 2)+2OHpower(, −)'],
      [tex`\ce{[M+H]+}`, '[M+H]power(, +)'],
      [tex`\ce{A-->B}`, 'Aover(→, )B'],
      [tex`\ce{A <==> B}`, 'Aover(⇌, )B'],
      [tex`\ce{SO42-}`, 'SOindex(, 4)power(, 2−)'],
      [tex`\ce{H2+1/2O2->H2O}`, 'Hindex(, 2)+frac(1, 2)Oindex(, 2)over(→, )Hindex(, 2)O'],
      [tex`\ce{Na+Cl-}`, 'Napower(, +)Clpower(, −)'],
      [
        tex`\ce{^{238}U->^{234}Th+^4He}`,
        'both(, , )both(, , 238)Uover(→, )both(, , )both(, , 234)Th+both(, , )both(, , 4)He',
      ],
    ])
      for (const isBlock of [true, false]) expect(placesOf((await render(source!, isBlock)).html)).toBe(places)
  })

  test('chemistry that can have two meanings is refused, with the right way to write it', async () => {
    for (const source of [
      'Cu2+2e-->Cu',
      'Zn2+2OH-->Zn(OH)2',
      'Fe3+e-->Fe2+',
      'Ca2+2Cl-',
      'Ca2+CO32-->CaCO3',
      'Fe^2+Cl2->A',
      'Cu^2+2e-->Cu',
      'HNO3->H+NO3-',
      'NaCl->Na+Cl-',
      'Na->Na+e-',
      'NH4+OH-->NH3+H2O',
      'Mg->Mg+2e-',
      'RNH3+Cl-->A',
      'A->C5H5NH+Cl-',
      '(CH3)3CBr->(CH3)3C+Br-',
      'A->H3N+CH2COO-',
      'HA+B-->A-+HB',
      'H^+2OH^-',
      '2NO2-->N2O4',
      'Mg2++O2-->MgO',
      '2Al3++3O2-->Al2O3',
      'Mg^2+ + O2-->MgO',
      '[Cu(NH3)4]2+2Cl-',
      'Cu++ 2OH- -> A',
      'Zn2++S2-->ZnS',
      '2H-->H2',
      '[Al(OH)4]-->A',
      'Fe22+',
      'NH42+',
      'SO412-',
      '[Fe(CN)6]42-',
    ])
      for (const isBlock of [true, false])
        expect({ source, message: await message(`\\ce{${source}}`, { block: isBlock }) }).toEqual({
          source,
          message: expect.stringMatching(
            /^It has .+, which can have two meanings\. Write a charge with \^, and put a space at each side of a plus, as in \\ce\{SO4\^2- \+ 2H\^\+\}\.$/,
          ),
        })
    await html(tex`\ce{SO4^2- + 2H^+}`)
  })

  test('the ion of sulphur is S²⁻, and what mhchem reads in its own way has a warning', async () => {
    const sulphur = 'has the charge 2- with no ^. Write it as in \\ce{Ca^2+}.'
    const oxygen = 'has O2-, which is read as O₂⁻. For the oxide ion, write O^2-.'
    const arrow = (word: string) =>
      `has --> after ${word}, which is read as an arrow. A charge needs ^-, as in \\ce{OH^- -> A}.`
    const both = (word: string) =>
      `has ${word}-->, which is read as a charge and an arrow. For an arrow alone, write ->.`
    for (const [source, good, warnings] of [
      ['S2-', 'S^{2-}', [sulphur]],
      ['H2S<=>2H++S2-', 'H2S <=> 2H^{+} + S^{2-}', [sulphur]],
      ['Zn^2+ + S2-(aq) -> ZnS', 'Zn^{2+} + S^{2-}(aq) -> ZnS', [sulphur]],
      ['[S2-]', '[S^{2-}]', [sulphur]],
      ['O2-', 'O2^{-}', [oxygen]],
      ['Mg^2+ + O2- -> MgO', 'Mg^{2+} + O2^{-} -> MgO', [oxygen]],
      ['O2^-', 'O2^{-}', []],
      ['O^2-', 'O^{2-}', []],
      ['S2^2-', 'S2^{2-}', []],
      ['CrO2-->A', 'CrO2 -> A', [arrow('CrO2')]],
      ['2H2O-->2H2+O2', '2H2O -> 2H2 + O2', [arrow('H2O')]],
      ['A-->B', 'A -> B', [arrow('A')]],
      // Nothing can be lost here.
      ['A --> B', 'A -> B', []],
      ['OH-->A+Cl-', 'OH^{-} -> A + Cl^{-}', []],
      ['H2+Cl-->HCl+H', 'H2 + Cl^{-} -> HCl + H', [both('Cl')]],
      ['CH4+OH-->CH3+H2O', 'CH4 + OH^{-} -> CH3 + H2O', [both('OH')]],
      ['Cl2+2e-->A', 'Cl2 + 2e^{-} -> A', []],
      ['H+-->A', 'H^{+} -> A', []],
      ['OH^--->A', 'OH^{-} -> A', []],
      ['H2O(l)-->A', 'H2O(l) -> A', []],
    ] as [string, string, string[]][]) {
      const drawn = await render(`\\ce{${source}}`)
      expect({ source, places: placesOf(drawn.html), warnings: drawn.warnings }).toEqual({
        source,
        places: placesOf((await render(`\\ce{${good}}`)).html),
        warnings,
      })
    }
    expect(await message(tex`\ce{AgCl+e-->Ag+Cl-}`)).toBe(
      tex`It has Ag+Cl-, which can have two meanings. Write a charge with ^, and put a space at each side of a plus, as in \ce{SO4^2- + 2H^+}.`,
    )
    expect(placesOf(await html(tex`\ce{AgCl + e- -> Ag + Cl-}`))).toBe('AgCl+epower(, −)over(→, )Ag+Clpower(, −)')
  })

  test('a digit and a sign at the end of a formula: a charge, a known ion, or a warning', async () => {
    const drawn = async (source: string) => {
      const { html, warnings } = await render(`\\ce{${source}}`)
      return { places: placesOf(html), warnings }
    }
    // The digit can only be a charge.
    for (const word of [
      'ATP4-',
      'ADP3-',
      'EDTA4-',
      'HEDTA3-',
      'MgATP2-',
      'Y4-',
      'MgY2-',
      'HA2-',
      'H2Y2-',
      'M2+',
      'A2-',
      'X2-',
      'L2-',
      'P3-',
      'Se2-',
      'Si4+',
      'Ge4+',
      'As3+',
      'Sb3+',
      'Nb5+',
      'Mo6+',
      'W6+',
      'Na1+',
      'Cl1-',
    ]) {
      const [, name, charge] = /^(.*)(\d.)$/.exec(word)!
      expect({ word, ...(await drawn(word)) }).toEqual({
        word,
        places: (await drawn(`${name}^{${charge}}`)).places,
        warnings: [`has the charge ${charge} with no ^. Write it as in \\ce{Ca^2+}.`],
      })
    }
    // Known ions, as mhchem has them.
    for (const word of [
      'NO3-',
      'NO2-',
      'NO2+',
      'NH4+',
      'I3-',
      'H2+',
      'H3+',
      'N2+',
      'Cl2-',
      'Na2+',
      'N3-',
      'MnO4-',
      'H3O+',
      'HCO3-',
      'HSO4-',
      'HSO3-',
      'H2PO4-',
      'ClO4-',
      'BrO3-',
      'IO3-',
      'BF4-',
      'PF6-',
      'BH4-',
      'AlCl4-',
      'CH3+',
      'CH3-',
      'NH2-',
      'CH3NH3+',
      'C2H3O2-',
      'CH3CO2-',
      'HC2O4-',
      'Al(OH)4-',
      'Ag(NH3)2+',
      'VO2+',
      'PH4+',
      'PCl4+',
      'ICl2-',
      'N(CH3)4+',
      'R-OH2+',
      'CH3OH2+',
      'AuCl4-',
      'HF2-',
      'O2+',
      'HO2-',
      'HCO2-',
    ]) {
      const good = word.replace(/([+-])$/, '^{$1}')
      expect({ word, ...(await drawn(word)) }).toEqual({ word, places: (await drawn(good)).places, warnings: [] })
    }
    // All others are as mhchem has them, and the developer hears how.
    for (const [word, read, other] of [
      ['CrO2-', 'CrO₂⁻', 'CrO^2-'],
      ['SO4-', 'SO₄⁻', 'SO^4-'],
      ['CO3-', 'CO₃⁻', 'CO^3-'],
      ['FeOH2+', 'FeOH₂⁺', 'FeOH^2+'],
      ['B3+', 'B₃⁺', 'B^3+'],
      ['H2AsO4-', 'H₂AsO₄⁻', 'H2AsO^4-'],
      ['Fe(CN)6-', 'Fe(CN)₆⁻', 'Fe(CN)^6-'],
    ]) {
      const digit = /\d(?=.$)/.exec(word!)![0]
      expect({ word, ...(await drawn(word!)) }).toEqual({
        word,
        places: (await drawn(word!.replace(/([+-])$/, '^{$1}'))).places,
        warnings: [
          `has ${word}, which is read as ${read}. For a charge of ${digit}${word!.endsWith('+') ? '+' : '−'}, write ${other}.`,
        ],
      })
    }
  })

  test('two ions in brackets, charges of two signs, and other short forms', async () => {
    for (const [source, good] of [
      ['[PCl4]+[PCl6]-', '[PCl4]^{+}[PCl6]^{-}'],
      ['2PCl5 <=> [PCl4]+[PCl6]-', '2PCl5 <=> [PCl4]^{+}[PCl6]^{-}'],
      ['[NMe4]+[BF4]-', '[NMe4]^{+}[BF4]^{-}'],
      ['[Ag(NH3)2]+[NO3]-', '[Ag(NH3)2]^{+}[NO3]^{-}'],
      ['[H3O]+[OH]-', '[H3O]^{+}[OH]^{-}'],
      ['[PCl4]+[PCl6]^-', '[PCl4]^{+}[PCl6]^{-}'],
      ['[Cu(NH3)4]2+[PtCl4]2-', '[Cu(NH3)4]^{2+}[PtCl4]^{2-}'],
      ['[Co(NH3)6]3+[Fe(CN)6]3-', '[Co(NH3)6]^{3+}[Fe(CN)6]^{3-}'],
      ['[Cu(NH3)4]2+SO42-', '[Cu(NH3)4]^{2+}SO4^{2-}'],
      ['[Co(NH3)6]3+NO3-', '[Co(NH3)6]^{3+}NO3^{-}'],
      ['AgCl + 2NH3 -> [Ag(NH3)2]+Cl-', 'AgCl + 2NH3 -> [Ag(NH3)2]^{+}Cl^{-}'],
      ['[HA]+[A-]', '[HA] + [A^{-}]'],
      ['[H+]+[Na+]=[OH-]+[Cl-]', '[H^{+}] + [Na^{+}]=[OH^{-}] + [Cl^{-}]'],
      ['A2+B2->2AB', 'A2 + B2 -> 2AB'],
      ['A2+ B2 -> 2AB', 'A2 + B2 -> 2AB'],
      ['M+e-->M+', 'M + e^{-} -> M^{+}'],
      ['SO4--', 'SO4^{2-}'],
      ['CO3--+2H+->A', 'CO3^{2-} + 2H^{+} -> A'],
      ['Ca++', 'Ca^{2+}'],
      ['Ca++ + CO3-- -> CaCO3', 'Ca^{2+} + CO3^{2-} -> CaCO3'],
      ['Ca+++2F-', 'Ca^{2+} + 2F^{-}'],
      ['Fe+++', 'Fe^{3+}'],
      ['C22-', 'C2^{2-}'],
      ['S22-', 'S2^{2-}'],
      ['H++ OH- -> H2O', 'H^{+} + OH^{-} -> H2O'],
      ['6.02x10^23', '6.02 \\times 10^{23}'],
      ['K = 1.8x10^-5', 'K = 1.8 \\times 10^{-5}'],
      ['2 x 10^-3 M', '2 \\times 10^{-3} M'],
      ['sp3', 'sp^{3}'],
      ['sp3d2', 'sp^{3}d^{2}'],
      ['dsp2', 'dsp^{2}'],
      ['d2sp3', 'd^{2}sp^{3}'],
      ['[Ru(bpy)3]2+*', '[Ru(bpy)3]^{2+}^{*}'],
      ['n -> p + e- + \\bar\\nu', 'n -> p + e^{-} + \\bar{\\nu}'],
      ['A + \\bar\\nu_e', 'A + \\bar{\\nu}_e'],
    ])
      expect({ source, places: placesOf((await render(`\\ce{${source}}`)).html ?? '') }).toEqual({
        source,
        places: placesOf((await render(`\\ce{${good}}`)).html),
      })
  })

  test('chemistry that is already right does not change', async () => {
    const { chemistry } = await import('../../src/content/chemistry.ts')
    const list = [
      'H2O',
      '6.02 \\times 10^{23}',
      'Sb2O3',
      'H+',
      'CrO4^2-',
      '[AgCl2]-',
      'Y^99+',
      'Y^{99+}',
      '2H2O',
      '2 H2O',
      '0.5H2O',
      '1/2H2O',
      '(1/2)H2O',
      '$n$ H2O',
      '^{227}_{90}Th+',
      '^227_90Th+',
      '^{0}_{-1}n^{-}',
      '^0_-1n-',
      'H{}^3HO',
      'H^3HO',
      'A -> B',
      'A <- B',
      'A <-> B',
      'A <--> B',
      'A <=> B',
      'A <=>> B',
      'A <<=> B',
      'A ->[H2O] B',
      'A ->[{text above}][{text below}] B',
      'A ->[$x$][$x_i$] B',
      '(NH4)2S',
      '[\\{(X2)3\\}2]^3+',
      'CH4 + 2 $\\left( \\ce{O2 + 79/21 N2} \\right)$',
      'H2(aq)',
      'CO3^2-_{(aq)}',
      'NaOH(aq,$\\infty$)',
      'ZnS($c$)',
      'ZnS(\\ca$c$)',
      'OCO^{.-}',
      'NO^{(2.)-}',
      "Li^x_{Li,1-2x}Mg^._{Li,x}$V$'_{Li,x}Cl^x_{Cl}",
      "O''_{i,x}",
      'M^{..}_i',
      "$V$^{4'}_{Ti}",
      'V_{V,1}C_{C,0.8}$V$_{C,0.2}',
      'NO_x',
      'Fe^n+',
      'x Na(NH4)HPO4 ->[\\Delta] (NaPO3)_x + x NH3 ^ + x H2O',
      'Fe^{II}Fe^{III}2O4',
      '\\mu\\hyphen Cl',
      '[Pt(\\eta^2-C2H4)Cl3]-',
      '\\beta +',
      '^40_18Ar + \\gamma{} + \\nu_e',
      'NaOH(aq,$\\infty$)',
      'Fe(CN)_{$\\frac{6}{2}$}',
      'X_{$i$}^{$x$}',
      'X_$i$^$x$',
      '$cis${-}[PtCl2(NH3)2]',
      'CuS($hP12$)',
      '{Gluconic Acid} + H2O2',
      'X_{{red}}',
      '{(+)}_589{-}[Co(en)3]Cl3',
      'C6H5-CHO',
      'A-B=C#D',
      'A\\bond{-}B\\bond{=}C\\bond{#}D',
      'A\\bond{~}B\\bond{~-}C',
      'A\\bond{...}B\\bond{....}C',
      'A\\bond{->}B\\bond{<-}C',
      'KCr(SO4)2*12H2O',
      'KCr(SO4)2.12H2O',
      'KCr(SO4)2 * 12 H2O',
      'Fe^{VI}O_4^{2-}',
      'SO4^2- + Ba^2+ -> BaSO4 v',
      'A v B (v) -> B ^ B (^)',
      'NO^*',
      '1s^2-N',
      'n-Pr',
      'iPr',
      '\\ca Fe',
      'A, B, C; F',
      '{and others}',
      'Zn^2+ <=>[+ 2OH-][+ 2H+] $\\underset{\\text{amphoteres Hydroxid}}{\\ce{Zn(OH)2 v}}$ <=>[+ 2OH-][+ 2H+] $\\underset{\\text{Hydroxozikat}}{\\ce{[Zn(OH)4]^2-}}$',
      'NO3-',
      'NH4+ + OH- -> NH3 + H2O',
      'Ag+ + Cl- -> AgCl v',
      '2Na + Cl2 -> 2NaCl',
      'Na+Cl-',
      'CH3COO-',
      'CH3COO- + H2O <=> CH3COOH + OH-',
      'CH3-CH2-OH',
      'HO-CH2-CH2-OH',
      'CH2=CH-CH3',
      'H-C#C-H',
      'O2^-',
      'S^2-',
      'I3-',
      'Na2+',
      'H2+',
      'N2+',
      'He2+',
      'Hg2^2+',
      'Hg2Cl2',
      'R-NH2',
      "R'OH",
      'sp^3',
      'sp^3d^2',
      '1s',
      '2p_x',
      'U-235',
      'C-14',
      'H2SO4 + 2NaOH -> Na2SO4 + 2H2O',
      'Fe^3+ + SCN- <=> FeSCN^2+',
      '4Fe + 3O2 -> 2Fe2O3',
      'HCl(aq) + NaOH(aq) -> NaCl(aq) + H2O(l)',
      '2 e-',
      'e- + H+',
      'C12H22O11',
      'C4H10+',
      '[Cu(H2O)6]^2+',
      '[Fe(CN)6]^4-',
      'CaCO3 ->[\\Delta] CaO + CO2 ^',
      'Cu^2+|Cu',
      'Fe^3+/Fe^2+',
      '^14_6C',
      '^{131}_{53}I -> ^{131}_{54}Xe + ^{0}_{-1}e',
      'H3N^+-CH2-COO^-',
      '(-CH2-CH2-)_n',
      '\\text{Fe}^{2+}',
      'A + B ->[k_1] C',
      'A ->T[heat] B',
      'A ->C[H2O] B',
      'A ->[25 °C, 1 atm] B',
      'A + B',
      'A = B',
      'pH = 7',
      '\\Delta H',
      'Li+ + e- -> Li',
      '2H+ + 2e- -> H2',
      'CuSO4.5H2O',
      'CuSO4 * 5H2O',
    ]
    const inLists = [...good, ...equations.map(({ tex }) => tex)].flatMap((each) =>
      [...each.matchAll(/\\ce\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g)].map(([, words]) => words!),
    )
    expect(list.length + inLists.length).toBeGreaterThan(150)
    for (const words of [...list, ...inLists]) {
      let read = ''
      const warnings: string[] = []
      chemistry(
        '\\ce',
        words,
        (all) => (read = all),
        (warning) => warnings.push(warning),
      )
      const isSame =
        read === words ||
        placesOf((await render(`\\ce{${read}}`)).html) === placesOf((await render(`\\ce{${words}}`)).html)
      expect({ words, read: isSame ? words : read, warnings }).toEqual({ words, read: words, warnings: [] })
    }
  })

  test('a long source of chemistry takes no more than its length', async () => {
    const { chemistry } = await import('../../src/content/chemistry.ts')
    for (const name of ['\\ce', '\\pu'])
      for (const part of [
        '+',
        '-',
        '1',
        '1s',
        '1s2',
        '1s^2',
        '^',
        '_',
        '(',
        ')',
        '[',
        ']',
        '{}',
        'H',
        'H+',
        'H-',
        'OH-',
        '(a',
        '(aq)',
        '(aq,',
        '$',
        '$x$',
        ' ',
        '->',
        '-->',
        '->[',
        '->[a]',
        '<',
        '=',
        '.',
        '1.',
        '1,',
        '1,111',
        '1 111',
        ' 111',
        '1n',
        '1n+',
        '1e',
        '1e-',
        'a',
        '\\a',
        '\\',
        '/',
        '+(',
        '+[',
        'Fe3+',
        'SO42-',
        '^{',
        "'",
        '~',
        '±',
        '1.111 ',
        'C',
        'C1',
        'COO',
        'Al(OH)4',
        '²',
        '₂',
        'NH3',
        '-)',
        '+-',
      ]) {
        const words = part.repeat(Math.floor(2000 / part.length))
        const begin = performance.now()
        try {
          chemistry(
            name,
            words,
            (all) => all,
            () => {},
          )
        } catch (error) {
          if (!(error as { mistake?: string }).mistake) throw error
        }
        expect({ name, part, isFast: performance.now() - begin < 50 }).toEqual({ name, part, isFast: true })
      }
  })

  // Units and chemistry, by hand. A reader must see each sign, at its place.
  for (const [source, places] of [
    [tex`\pu{1,234.5 kg}`, '1,234.5kg'],
    [tex`\pu{12,345.6 kg}`, '12,345.6kg'],
    [tex`\pu{1,000,000 Pa}`, '1,000,000Pa'],
    [tex`\pu{1 000 000 Pa}`, '1000000Pa'],
    [tex`\pu{1,234 kg}`, '1,234kg'],
    [tex`\pu{1.602 176 634e-19 C}`, '1.602176634⋅power(10, −19)C'],
    [tex`\pu{6.022 140 76e23 mol-1}`, '6.02214076⋅power(10, 23)mopower(l, −1)'],
    [tex`\pu{≈5 kg}`, '≈5kg'],
    [tex`\pu{~5 kg}`, '∼5kg'],
    [tex`\pu{8.314 J K-1 mol-1}`, '8.314Jpower(K, −1)mopower(l, −1)'],
    [tex`\pu{5.67e-8 W m-2 K-4}`, '5.67⋅power(10, −8)Wpower(m, −2)power(K, −4)'],
    [tex`\pu{0,5 L}`, '0,5L'],
    [tex`\pu{1,234.5e3 J}`, '1,234.5⋅power(10, 3)J'],
    [tex`\ce{1,234.5 H2O}`, '1,234.5Hindex(, 2)O'],
    [tex`\pu{1.5e3 J}`, '1.5⋅power(10, 3)J'],
    [tex`\pu{1.5 e-3 J}`, '1.5⋅power(10, −3)J'],
    [tex`\pu{10^-3 m}`, 'power(10, −3)m'],
    [tex`\pu{1.0 x 10-3 m}`, '1.0×power(10, −3)m'],
    [tex`\pu{5--10 kg}`, '5−10kg'],
    [tex`\pu{5±1 V}`, '5±1V'],
    [tex`\pu{5 ± 1 V}`, '5±1V'],
    [tex`\pu{25 °C}`, '25power(, ∘)C'],
    [tex`\pu{9.8 m/s^2}`, '9.8m/power(s, 2)'],
    [tex`\pu{m s^-1}`, 'mpower(s, −1)'],
    [tex`\pu{8.314 J//mol K}`, '8.314frac(J, molK)'],
    [tex`\ce{SO4^-2}`, 'SOindex(, 4)power(, −2)'],
    [tex`\ce{SO4-2}`, 'SOindex(, 4)power(, −2)'],
    [tex`\ce{Ca+2}`, 'Capower(, +2)'],
    [tex`\ce{Mg+2(aq) + 2OH-}`, 'Mgpower(, +2)(aq)+2OHpower(, −)'],
    [tex`\ce{Ca2+}`, 'Capower(, 2+)'],
    [tex`\ce{Fe3+(aq)}`, 'Fepower(, 3+)(aq)'],
    [tex`\ce{[Fe(CN)6]4-}`, '[Fe(CN)index(, 6)]power(, 4−)'],
    [tex`\ce{NH4+}`, 'NHindex(, 4)power(, +)'],
    [tex`\ce{O2-}`, 'Oindex(, 2)power(, −)'],
    [tex`\ce{He2+}`, 'Heindex(, 2)power(, +)'],
    [tex`\ce{Fe^III}`, 'Fepower(, III)'],
    [tex`\ce{U-235}`, 'U-235'],
    [tex`\ce{Na+Cl-}`, 'Napower(, +)Clpower(, −)'],
    [tex`\ce{N2+3H2->2NH3}`, 'Nindex(, 2)+3Hindex(, 2)over(→, )2NHindex(, 3)'],
    [tex`\ce{HCl+NaOH->NaCl+H2O}`, 'HCl+NaOHover(→, )NaCl+Hindex(, 2)O'],
    [tex`\ce{H+(aq)+OH-(aq)->H2O(l)}`, 'Hpower(, +)(aq)+OHpower(, −)(aq)over(→, )Hindex(, 2)O(l)'],
    [tex`\ce{H++OH-->H2O}`, 'Hpower(, +)+OHpower(, −)over(→, )Hindex(, 2)O'],
    [tex`\ce{Zn+Cu^2+->Zn^2++Cu}`, 'Zn+Cupower(, 2+)over(→, )Znpower(, 2+)+Cu'],
    [tex`\ce{Na+Cl^-}`, 'Napower(, +)Clpower(, −)'],
    [tex`\ce{Fe3+/Fe2+}`, 'Fepower(, 3+)/Fepower(, 2+)'],
    [tex`\ce{HA<=>H++A-<=>B}`, 'HAover(⇌, )Hpower(, +)+Apower(, −)over(⇌, )B'],
    [tex`\ce{K2-}`, 'Kindex(, 2)power(, −)'],
    [tex`\ce{H2(g)+O2(g)}`, 'Hindex(, 2)(g)+Oindex(, 2)(g)'],
    [tex`\ce{Fe^2+Cl2}`, 'Fepower(, 2+)Clindex(, 2)'],
    [tex`\ce{A --> B}`, 'Aover(→, )B'],
    [tex`\ce{A => B}`, 'Aover(→, )B'],
    [tex`\ce{A <--> B}`, 'Aover(⇄, )B'],
    [tex`\ce{H2^}`, 'Hindex(, 2)↑'],
    [tex`\ce{H2O_(g)}`, 'Hindex(, 2)Oindex(, (g))'],
    [tex`\ce{A ->[1. NaOH][2. HCl] B}`, 'Aunderover(→, under(2.HCl, ), over(1.NaOH, ))B'],
    [tex`\ce{CnH2n+2}`, 'CnHindex(, 2n+2)'],
    [tex`\ce{[Ar]3d10 4s1}`, '[Ar]3dpower(, 10)4spower(, 1)'],
    [tex`\ce{1.5e3 H2O}`, '1.5×10power(, 3)Hindex(, 2)O'],
    [tex`\ce{H₂O(l) ⇌ H⁺(aq)}`, 'index(H, 2)O(l)over(⇌, )power(H, +)(aq)'],
    [tex`\ce{^14_6C}`, 'both(, , )both(, 6, 14)C'],
    [tex`\ce{A ->[25 °C, 1 atm] B}`, 'Aover(→, over(25°C,1atm, ))B'],
  ] as const)
    test(`each sign of chemistry and of units is in its place: ${source}`, async () => {
      for (const isBlock of [true, false]) expect(placesOf((await render(source, isBlock)).html)).toBe(places)
    })

  test('a number of a unit that we cannot read has a message', async () => {
    for (const source of [tex`\pu{1/2 kg}`, tex`\pu{12:30 h}`, tex`\pu{\$5}`])
      expect(await message(source)).toBe(tex`It has a number that \pu does not know. Write the number before it.`)
  })

  test('a formula in a unit has a message', async () => {
    for (const source of [tex`\pu{5.0 g H2O}`, tex`\pu{2 mol H2}`, tex`\pu{5 g CO2/km}`, tex`\pu{3 mol Al(OH)3}`])
      expect(await message(source)).toBe(tex`It has a formula in \pu. Write \pu{5.0 g} \ce{H2O}.`)
    for (const source of [tex`\pu{5 N m2 C-2}`, tex`\pu{5 MPa2}`, tex`\pu{5 V2}`, tex`\pu{5.0 g} \ce{H2O}`])
      await html(source)
  })

  test('units with a space between them stay apart', async () => {
    const isApart = (all: string) => /<mspace[^>]*width="0\.1667em"/.test(all)
    for (const source of [tex`\mathrm{m s^{-2}}`, tex`\mathrm{kg m}`]) expect(isApart(await html(source))).toBe(true)
    for (const source of [tex`\mathrm{km/h}`, tex`\mathrm{ x }`, tex`\mathrm{a + b}`])
      expect(isApart(await html(source))).toBe(false)
    expect(placesOf(await html(tex`K_\mathrm{a}`))).toBe('index(K, a)')
  })

  // What people write, with places by hand from the LaTeX.
  for (const [source, places] of [
    [tex`\left. \frac{x}{2} \right|_0^1`, 'both(frac(x, 2)|, 0, 1)'],
    [tex`\left[ 0, 1 \right)`, '[0,1)'],
    [tex`\left\{ x \right.`, '{x'],
    [tex`\left( x \middle| y \right)`, '(x|y)'],
    [tex`\left\| x \right\|`, '‖x‖'],
    [tex`\sqrt[3]{x}^2`, 'power(nthroot(x, 3), 2)'],
    [tex`f'(x)^2`, 'power(f, ′)power((x), 2)'],
    [tex`{y'}^2`, 'power(power(y, ′), 2)'],
    [tex`x_1'^2`, 'both(x, 1, ′2)'],
    [tex`f''^{2}`, 'power(f, ″2)'],
    [tex`\bar{xy}`, 'over(xy, ‾)'],
    [tex`\overline{AB}^2`, 'power(over(AB, ‾), 2)'],
    [tex`\text{a $x^2$ b}`, 'apower(x, 2)b'],
    [tex`\mathrm{sin}x`, 'sinx'],
    ['a − b', 'a−b'],
    ['2 × 3 · 4', '2×3·4'],
    ['a ≤ b ≠ c', 'a≤b≠c'],
    ['x²y₂', 'power(x, 2)index(y, 2)'],
    ['x₁²', 'both(x, 1, 2)'],
    ['10⁻³', 'power(10, −3)'],
    ["f'²(x)", 'power(f, ′2)(x)'],
    ["f'⁻¹", 'power(f, ′−1)'],
    ['½x', '½x'],
    ['πr²', 'πpower(r, 2)'],
    ['a → b', 'a→b'],
    ['x̄', 'over(x, ‾)'],
    ['25 °C', '25°C'],
  ] as const)
    test(`what people write keeps its meaning: ${source}`, async () => {
      for (const isBlock of [true, false]) expect(placesOf(await html(source, { block: isBlock }))).toBe(places)
    })

  test('the words over and under an arrow, and the numbers of an isotope, are in their places', async () => {
    // An arrow has a box as wide as its words over or under it, so each label stands in one more part. The words in it come first.
    for (const [source, over, under] of [
      [tex`\xrightarrow[b]{a}`, 'a', 'b'],
      [tex`\xleftarrow[b]{a}`, 'a', 'b'],
      [tex`\xrightleftharpoons[b]{a}`, 'a', 'b'],
      [tex`\ce{A ->[a][b] B}`, 'a', 'b'],
    ] as const)
      expect(placesOf((await render(source)).html), source).toMatch(
        new RegExp(`underover\\([→←⇌], under\\(${under}, \\), over\\(${over}, \\)\\)`),
      )
    expect(placesOf((await render(tex`\xrightarrow{a}`)).html)).toBe('over(→, over(a, ))')
    expect(placesOf((await render(tex`\ce{^{14}_{6}C}`)).html)).toBe('both(, , )both(, 6, 14)C')
  })

  test('a name with a label under it keeps the label under it', async () => {
    for (const source of [
      tex`\underset{\mathclap{\theta\in\Theta,\,x>0}}{\operatorname{argmin}}f`,
      tex`\underset{\theta}{\operatorname{argmin}}f`,
      tex`\overset{a}{\operatorname{argmin}}f`,
    ])
      for (const isBlock of [true, false]) {
        const { html } = await render(source, isBlock)
        expect(placesOf(html)).toMatch(/^(?:under\(argmin, θ∈Θ,x&gt;0\)|under\(argmin, θ\)|over\(argmin, a\))f$/)
      }
  })

  test('a CD diagram has its own message', async () => {
    expect(await message(tex`\begin{CD}A@>f>>B\end{CD}`)).toBe('A CD diagram does not work here.')
    expect(await render(tex`A+\raise0.3em{\begin{matrix}1&2&3\end{matrix}}-B`)).toMatchObject({
      warnings: [],
      html: expect.not.stringContaining('mphantom'),
    })
    expect((await render(tex`x=\mathrlap{\begin{matrix}a\\b\end{matrix}}+cdef`)).html).toContain(
      '<mpadded width="0.1px">',
    )
  })

  test('a move in a part with no width is looked at first', async () => {
    const { html } = await render(tex`\mathllap{\mathrlap{abc}}g`)
    expect(html.replace(/<mpadded[^>]*><mphantom>.*?<\/mphantom><\/mpadded>/, '')).not.toMatch(
      /0\.1px|position|lspace="-/,
    )
  })

  test('smash has its own sentence, and what draws as people expect has none', async () => {
    for (const source of [
      tex`\smash{A}+x`,
      tex`\smash{\rule[1em]{30em}{12em}}`,
      tex`\smash{\begin{matrix}1\\2\\3\end{matrix}}`,
      tex`\smash{\Huge A}`,
      tex`\smash[b]{y}`,
    ])
      expect({ source, warnings: (await render(source)).warnings }).toMatchObject({
        source,
        warnings: expect.arrayContaining(['has \\smash, which we ignore.']),
      })
    for (const source of [
      tex`\sum_{\mathclap{1\le i\le n}} x_i`,
      tex`\!f(x)`,
      tex`f(x)\!`,
      tex`\underbrace{x}_{\mathclap{\text{noise}}}+1`,
    ]) {
      await html(source)
      await html(source, { block: false })
    }
  })

  test('where to put the lines of aligned is not maths', async () => {
    for (const place of 'tbc')
      for (const [name, count] of [
        ['aligned', ''],
        ['gathered', ''],
        ['alignedat', '{1}'],
        ['array', '{c}'],
      ])
        expect(textsOf(await html(`\\begin{${name}}[${place}]${count}a\\end{${name}}`), 'mi|mo').join('')).toBe('a')
    expect(textsOf(await html(tex`\begin{matrix}[t]\end{matrix}`), 'mi|mo').join('')).toBe('[t]')
    // The letters of `bmatrix*` after `bmatrix`. A first entry in brackets stays.
    for (const [source, texts] of [
      [tex`\begin{bmatrix}[r] 1 \\ -2 \end{bmatrix}`, '[1−2]'],
      [tex`\begin{pmatrix}[cc] a & b \end{pmatrix}`, '(ab)'],
      [tex`\begin{matrix}[c] & 1\end{matrix}`, '[c]1'],
      [tex`\begin{matrix}[r]^2\end{matrix}`, '[r]2'],
    ])
      expect(textsOf(await html(source!), 'mi|mo|mn').join('')).toBe(texts)
    expect(await message(tex`\begin{bmatrix}[cc|c] 1 & 2 & 3 \end{bmatrix}`)).toBe(
      tex`A line in a matrix works only in \begin{array}{c|c}.`,
    )
    expect(await html(tex`\verb|\begin{aligned}[t]|`)).toContain(tex`\begin{aligned}[t]</mtext>`)
  })

  test('what stands around a tag does not matter', async () => {
    const same = async (source: string, number: string, as: string) =>
      expect({ source, ...(await render(source)) }).toEqual({ source, ...(await render(as)), number })
    await same(tex`a=b\ \tag{1}`, '1', 'a=b\\ ')
    expect((await render('a=b\\ ')).mistake).toBeUndefined()
    for (const after of [' ', '\\ ', tex`\quad`, tex`\qquad `, '\\\\', '\\\\ ', tex`\, `, '~'])
      await same(`a=b \\tag{1}${after}`, '1', 'a=b')
    await same(tex`\begin{align}a&=b \tag{1} \\ \end{align}`, '1', tex`\begin{align}a&=b \end{align}`)
    for (const [tag, number] of [
      ['(1)-(2)', '1-2'],
      ['(2.2)', '2.2'],
      ['(2(a))', '2a'],
      ['2(a)', '2a'],
    ])
      expect((await render(`a \\tag{${tag}}`)).number).toBe(number)
    expect(await message(tex`a \tag{1} \quad b`)).toBe(tex`A number goes at the end, as \tag{2.2}.`)
  })

  test('wrong maths keeps its number, so a link to it arrives', async () => {
    for (const [source, mistake] of [
      [tex`\frac{1}{2 \tag{2.2}`, 'a { has no closing }'],
      [tex`x + \foo{a} \tag{2.2}`, tex`it has \foo, a command that we do not know`],
    ])
      expect(await render(source!)).toEqual({ mistake, number: '2.2' })
    expect(await render(tex`\frac{1}{2`)).toEqual({ mistake: 'a { has no closing }' })
  })

  test('a % that hides words gives a warning', async () => {
    const hides = 'has a "%" that hides the rest of its line. Write \\% for a per cent sign.'
    for (const source of ['% words\na', '  % words\na', 'a\n% words\n+ b'])
      expect({ source, warnings: (await render(source)).warnings }).toEqual({ source, warnings: [hides] })
    // After the end of a row or a number, nobody writes a per cent.
    for (const [source, places, number] of [
      [tex`a \tag{1} % words`, 'a', '1'],
      [tex`a \tag{1}% words`, 'a', '1'],
      [tex`a \tag{1} \label{x} % words`, 'a', '1'],
      ['a \\\\ % words\nb', '[a; b]'],
      ['a \\\\[4pt] % words\nb', '[a; b]'],
      ['\\begin{aligned}a&=b \\\\ % words\nc&=d\\end{aligned}', '[a=b; c=d]'],
    ]) {
      const drawn = await render(source!)
      expect({ source, places: placesOf(drawn.html), number: drawn.number }).toEqual({ source, places, number })
    }
    // After maths on its line it is a per cent sign that has lost its backslash.
    for (const source of [
      'a % words\n+ b',
      'P = 5 % words',
      '5 % + 3',
      'x% of 80',
      tex`a \tag{1} b % words`,
      tex`a \\ b % words`,
      'P = 50% - 3',
      '5% + 3',
      tex`95% CI: \bar{x}`,
      tex`\text{50% off` + '\n}',
      'x = 50%',
      'x = 50% \n',
      tex`\ce{NaCl 5%}`,
    ])
      expect(await message(source)).toBe(`It ${hides}`)
    for (const source of [tex`P = 50\% - 3`, 'a %\n + b', 'a_1%\n + b', 'a %', tex`\verb|50% a|`]) await html(source)
  })

  test('each class that a drawing can have has a rule', async () => {
    expect(mathStyles).not.toMatch(/@font-face|counter|url\(|\bbody\b|#[0-9a-f]{3}|:root/)
    const all = [
      ...equations.map(({ tex }) => tex),
      tex`\cancelto{0}{x+1}\cancelto{0}{x}\bcancel{a}\xcancel{a}\sout{a}\fbox{a}\fcolorbox{red}{white}{a}\colorbox{red}{a}`,
      tex`\phase{3}\angl{n}\longdiv{1}\textcircled{a}`,
      tex`\underline{a}\overline{a}\widehat{a}\widehat{ab}\widehat{abc}\widehat{abcdef}\widetilde{ab}\widetilde{abcd}\widetilde{abcdefgh}`,
      tex`\acute{f}\tilde{F}\hat{p}\hat{x}\dot{F}\dot{p}\dot{x}\vec{x}\vec{p}\vec{F}\vec{1}\bar{1}\dot{1}\AA`,
      tex`\mathcal{L}\mathscr{L}\mathit{12}\pmb{\alpha}\boldsymbol{x}\vu{a}`,
      tex`\llap{/}D\mathrlap{/}D\mathclap{/}D\reflectbox{a}\rule{1em}{1em}\not a`,
      tex`a'b''F'p'x\!\negmedspace\negthickspace`,
      tex`\begin{smallmatrix}1&2\end{smallmatrix}\substack{a\\b}`,
      tex`\begin{multline}a\\b\\c\end{multline}`,
      tex`\bordermatrix{a&b\cr c&d}`,
      tex`\sideset{_1^2}{_3^4}\sum`,
      tex`\textcolor{red}{a}\textcolor{green}{a}\textcolor{blue}{a}\textcolor{orange}{a}`,
      tex`\ce{A\bond{~-}B\bond{~}C\bond{~=}D\bond{-~-}E}`,
      tex`\frac{\frac{\frac{\frac12}{3}}{4}}{x^{x^{\frac12}}}`,
      tex`x\vcentcolon y_{\vcentcolon}`,
      tex`\hphantom{ab}c`,
    ]
    const found = new Set<string>()
    for (const source of all)
      for (const [, names = ''] of ((await render(source)).html ?? '').matchAll(/ class="([^"]*)"/g))
        names.split(' ').forEach((name) => found.add(name))
    const without = [...found].filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(mathStyles)).sort()
    expect(without).toEqual([
      'tml-mathcal', // the letters of `\mathcal` are right in the font; only `\mathscr` needs another form
      'tml-phasor-angle', // the slope of `\phase` is a ground of the part around it
      'tml-wbk-vec', // a sign on a letter that needs no move
    ])
    expect(found.size).toBeGreaterThan(80)
  })
})

/** Opens a page with server drawings, the styles of maths and the font, all as files that the policy accepts. */
async function show(page: Page, body: string) {
  const { said } = await open(page, body, { real: true, script: false })
  await page.route('**/math.css', (route) =>
    route.fulfill({
      contentType: 'text/css',
      body: `@font-face { font-family: "STIX Two Math"; src: url(/stix.woff2) } body { font: 20px/1.5 Arial, sans-serif } ${mathStyles}`,
    }),
  )
  await page.route('**/stix.woff2', async (route) =>
    route.fulfill({
      contentType: 'font/woff2',
      body: await readFile(
        new URL(
          '../../node_modules/@fontsource/stix-two-math/files/stix-two-math-latin-400-normal.woff2',
          import.meta.url,
        ),
      ),
    }),
  )
  await page.evaluate(async () => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/math.css' })
    await new Promise((done, failed) => {
      link.onload = done
      link.onerror = failed
      document.head.append(link)
    })
    await document.fonts.load('20px "STIX Two Math"')
  })
  return said
}

test('Node and the browser give the same text for all of them', async ({ page }) => {
  await open(page, '', { real: true })
  const inBrowser = await page.evaluate(
    async ({ file, equations }) => {
      const { default: render } = (await import(`/ui/content/${file}`)) as {
        default: (source: string, options: object) => { html: string }
      }
      return equations.map(({ tex, block }) => render(tex, { block, brief: false }).html)
    },
    { file, equations },
  )
  expect(inBrowser).toEqual(await Promise.all(equations.map(async ({ tex, block }) => (await render(tex, block)).html)))
})

test('the rules of a table, a box, a line through a term and an isotope are in their places', async ({
  page,
  browserName,
}) => {
  const all = await Promise.all(
    [
      tex`\begin{array}{|c||r:l|} \hline 1 & 2 & 3 \\ \hline\hline 4 \\ \hdashline 5 & 6 & 7 \\ \hline \end{array}`,
      tex`\boxed{x}`,
      tex`a \cancel{xyz} b`,
      tex`\ce{^{227}_{90}Th+}`,
      tex`\begin{array}{c|c|c} 1 \\ \hline 2 & 3 & 4 \end{array}`,
    ].map((source) => html(source)),
  )
  const said = await show(page, all.map((each) => `<div>${each}</div>`).join(''))
  const found = await page.evaluate(() => {
    const [table, box, cancel, isotope, short] = [...document.querySelectorAll('main > div')] as HTMLElement[]
    const sides = (each: Element) =>
      [...each.querySelectorAll('mtr')].map((row) =>
        [...row.children]
          .map((cell) => {
            const all = getComputedStyle(cell)
            return ['Top', 'Right', 'Bottom', 'Left']
              .map((side) => all.getPropertyValue(`border-${side.toLowerCase()}-style`)[0])
              .join('')
          })
          .join(' '),
      )
    const boxOf = (each: Element) => each.getBoundingClientRect()
    const texts = [...isotope!.querySelectorAll('mn, mi, mo')].filter((each) => !each.closest('mphantom'))
    const [low, high, atom, plus] = ['90', '227', 'Th', '+'].map((text) =>
      boxOf(texts.find((each) => each.textContent === text)!),
    )
    const terms = boxOf(cancel!.querySelector('menclose')!)
    const line = cancel!.querySelector('.tml-cancel')
    return {
      table: sides(table!),
      short: sides(short!),
      box: getComputedStyle(box!.querySelector('mrow[class]')!).borderTopWidth,
      line:
        !line || getComputedStyle(line).position !== 'absolute'
          ? 'the browser draws it'
          : Math.abs(boxOf(line).width - terms.width) < 2,
      isotope: [
        low!.right <= atom!.left + 1,
        high!.right <= atom!.left + 1,
        high!.bottom <= low!.top + 3,
        plus!.left >= atom!.right - 2,
      ],
    }
  })
  expect(found).toEqual({
    // Each cell: top, right, bottom, left. s is solid, d is double or dashed, n is none.
    table: ['sdds sddn ssdn', 'ndds nddn nsdn', 'ndss ndsn nssn'],
    short: ['nssn nssn nnsn', 'nsnn nsnn nnnn'],
    box: '1px',
    line: browserName === 'chromium' ? true : 'the browser draws it',
    isotope: [true, true, true, true],
  })
  expect(said).toEqual([])
})

test('our rules add no space after maths in a line', async ({ page, browserName }) => {
  // Chromium makes a small root wider than its ink, because it takes the widest root sign of the font. Our rules must not add to that.
  const [root, letter] = await Promise.all(['\\sqrt{4n}', 'n'].map((source) => html(source, { block: false })))
  await show(
    page,
    [root, '<math><msqrt><mn>4</mn><mi>n</mi></msqrt></math>', letter]
      .map((each) => `<p>What does ${each}<b>.</b></p>`)
      .join(''),
  )
  const [ours, bare, one] = await page.evaluate(() =>
    [...document.querySelectorAll('main p')].map((each) => {
      const right = (name: string) =>
        Math.max(...[...each.querySelectorAll(name)].map((part) => part.getBoundingClientRect().right))
      return each.querySelector('b')!.getBoundingClientRect().left - right('mi')
    }),
  )
  expect(ours).toBeCloseTo(bare!, 1)
  expect(one).toBeCloseTo(0, 1)
  if (browserName !== 'chromium') expect(ours).toBeCloseTo(0, 1)
})
