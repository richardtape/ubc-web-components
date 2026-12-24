import { readFile, readdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../src/index.ts'
import { mathStyles } from '../src/math-styles.ts'
import { notAllowed } from '../src/safe.ts'
import { equations } from './formula-list.ts'
import { open } from './open.ts'

// The built package with the real renderer.
const real = new URL('./real/dist/', import.meta.url)
const { draw }: typeof Content = await import(new URL('index.js', real).href)
/** The name has a hash. */
const file = (await readdir(new URL('content/', real))).find((name) => /^formula-(?!part).*\.js$/.test(name)) ?? 'none'
type Render = (source: string, options: { block: boolean; brief: boolean }) => Content.Result & { number?: string; mistake?: string }
const render = async (source: string, block = true) => ((await import(new URL(`content/${file}`, real).href)) as { default: Render }).default(source, { block, brief: false })

const block = { block: true }
const tex = String.raw
const html = async (source: string, options = block) => {
  const { html, ok, warnings } = await draw('formula', source, options)
  expect({ source, ok, warnings }).toEqual({ source, ok: true, warnings: [] })
  expect(html).not.toMatch(/&(?!(amp|lt|gt|quot|#39);)|<span[^>]*><\/span>/)
  expect(notAllowed(html)).toEqual([])
  return html
}
const message = async (source: string, options = block) => {
  const { html, ok, message, warnings } = await draw('formula', source, options)
  expect({ source, ok, warnings, faults: notAllowed(html) }).toEqual({ source, ok: false, warnings: [], faults: [] })
  return message
}
/** What a reader sees: no source, and nothing that is only there to keep a space. */
const seen = (all: string) => all.replace(/<annotation.*?<\/annotation>/gs, '').replace(/<mphantom>(?:(?!<mphantom>).)*?<\/mphantom>/gs, '')
const textsOf = (all: string, tags = 'mo|mn') => [...seen(all).matchAll(new RegExp(`<(${tags})\\b[^>]*>([^<]*)</\\1>`, 'g'))]
  .map(([, , text = '']) => text.replace(/[\u2061-\u2064]/g, '')).filter(Boolean)

test.describe('on a server', () => {
  test.beforeEach(({ browserName }) => { test.skip(browserName !== 'chromium', 'no page') })

  for (const { name, tex, block } of equations) test(`draws ${name}`, async () => {
    const { html, ok, warnings } = await draw('formula', tex, { block })
    expect({ ok, warnings, faults: notAllowed(html), styles: / style=/.test(html) }).toEqual({ ok: true, warnings: [], faults: [], styles: false })
  })

  // Written by hand from the LaTeX, never from what we drew. A lost sign gives a wrong equation that looks right.
  for (const [source, signs] of [
    [tex`y'' - 3y' + 2y = 0`, '″ − 3 ′ + 2 = 0'],
    [tex`\begin{cases} 2x + y - z = 8 \\ -3x - y + 2z = -11 \\ -2x + y + 2z = -3 \end{cases}`, '{ 2 + − = 8 − 3 − + 2 = − 11 − 2 + + 2 = − 3'],
    [tex`A^{-1} = \frac{1}{ad - bc} \begin{pmatrix} d & -b \\ -c & a \end{pmatrix}`, '− 1 = 1 − ( − − )'],
    [tex`\ce{5Fe^2+(aq) + MnO4^-(aq) + 8H+(aq) -> 5Fe^3+(aq) + Mn^2+(aq) + 4H2O(l)}`,
      '5 2 + ( ) + 4 − ( ) + 8 + ( ) → 5 3 + ( ) + 2 + ( ) + 4 2 ( )'],
    [tex`\ce{^{227}_{90}Th+}`, '90 227 +'],
    [tex`\ce{SO4^2- + Ba^2+ -> BaSO4 v}`, '4 2 − + 2 + → 4 ↓'],
    [tex`x \neq -1 \pm 2 \le 3 \times 4 \ne 5`, '≠ − 1 ± 2 ≤ 3 × 4 ≠ 5'],
  ] as const) test(`the signs are all there: ${source}`, async () => {
    expect(textsOf(await html(source)).join(' ')).toBe(signs)
  })

  test('each environment that a model numbers has no number and no empty column', async () => {
    for (const [source, cells] of [['equation}a=b', 1], ['align}a&=b', 2], ['gather}a=b', 1], ['alignat}{1}a&=b', 2], ['multline}a=b', 1]] as const) {
      const name = source.slice(0, source.indexOf('}'))
      for (const star of ['', '*']) {
        const all = seen(await html(`\\begin{${name}${star}}${source.slice(name.length + 1)}\\end{${name}${star}}`))
        expect({ name, star, cells: all.match(/<mtd/g)?.length, empty: /<mtd[^>]*><\/mtd>/.test(all) }).toEqual({ name, star, cells, empty: false })
        expect(textsOf(all, 'mi|mo|mn|mtext').join('')).toBe('a=b')
      }
    }
    expect(textsOf(await html(tex`\begin{align} a &= b \nonumber \\ c &= d \notag \label{eq:x} \end{align}`), 'mi|mo|mn|mtext').join('')).toBe('a=bc=d')
    // Not an environment: a new line, and words after a %.
    expect(textsOf(await html(tex`a \\begin{align}`), 'mi').join('')).toBe('abeginalign')
    expect(textsOf(await html('a % \\tag{1} \\begin{align}\n+ b'), 'mi|mo').join('')).toBe('a+b')
  })

  test('a tag gives the number, and is not drawn', async () => {
    const plain = await render('a=b')
    for (const source of [tex`a=b \tag{2.2}`, tex`a=b\tag*{(2.2)}`, tex`a=b \tag {2.2} \label{eq:mean}`, tex`a=b \label{x} \tag{2.2} % the mean`])
      expect({ source, number: (await render(source)).number, html: seen((await render(source)).html) }).toEqual({ source, number: '2.2', html: seen(plain.html) })
    // The same as an equation whose number is in an attribute.
    expect(await render(tex`a=b \tag{2.2}`)).toEqual({ ...plain, number: '2.2' })
    expect(plain.number).toBeUndefined()
    const { html, number } = await render(tex`\begin{equation} a=b \tag{A.1} \end{equation}`)
    expect({ number, texts: textsOf(html, 'mi|mo|mn|mtext').join('') }).toEqual({ number: 'A.1', texts: 'a=b' })
    expect((await render(tex`a=b \tag{2.2}`, false)).number).toBe('2.2')
    expect((await render(tex`a=b \tag{}`)).number).toBeUndefined()
  })

  test('a tag in another place gives one message', async () => {
    for (const source of [tex`a \tag{1} = b`, tex`a \tag{1} \tag{2}`, tex`\begin{align} a &= b \tag{1} \\ c &= d \end{align}`, tex`{a \tag{1}}`, tex`a \tag 1`])
      expect(await message(source)).toBe(tex`A number goes at the end, as \tag{2.2}.`)
  })

  test('the MathML keeps its LaTeX', async () => {
    expect(await html('x^2')).toContain('<annotation encoding="application/x-tex">x^2</annotation>')
    expect(await html('a<b')).toContain('<annotation encoding="application/x-tex">a&lt;b</annotation>')
    expect(await html("f'")).toContain('<annotation encoding="application/x-tex">f&#39;</annotation>')
  })

  test('mistakes have a reason in our words', async () => {
    const wrong: [string, string][] = [
      [tex`\bar{x} \pm t^{*} \frac{s}{\sqrt{n}`, 'A { has no closing }.'], [tex`x^{2`, 'A { has no closing }.'], [tex`\left(\frac{a\right)`, 'A { has no closing }.'],
      [tex`x + \foo{a}`, tex`It has \foo, a command that we do not know.`], [tex`\ce{\foo}`, tex`It has \foo, a command that we do not know.`],
      [tex`\left( \frac{a}{b}`, tex`A \left has no \right.`], [tex`\begin{matrix}\left(a&b\end{matrix}`, tex`A \left has no \right.`], [tex`{\left(a}`, tex`A \left has no \right.`],
      [tex`\begin{split}a&b&c\end{split}`, 'A row has too many columns.'], [tex`\begin{equation}a&b\end{equation}`, 'A row has too many columns.'],
      [tex`\begin{alignat}{1}a&b&c&d\end{alignat}`, 'A row has too many columns.'],
      [tex`\frac a`, 'It has a mistake.'], ['a}', 'It has a mistake.'], ['x^2^3', 'It has a mistake.'], [tex`\{ a`, ''],
    ]
    for (const [source, reason] of wrong) if (reason) expect(await message(source)).toBe(reason)
    expect(textsOf(await html(tex`\{ a`), 'mo|mi').join('')).toBe('{a')
  })

  test('something that has no ink gives the message, and never an empty place', async () => {
    for (const source of ['{}', tex`\,`, '% words', tex`\label{a}`, tex`\tag{1}`, tex`\begin{align}\end{align}`, tex`\phantom{x}`]) expect(await message(source)).toBe('There is nothing to draw.')
  })

  test('what is not safe, and a macro that calls itself, give the message', async () => {
    for (const source of [tex`\href{https://x.example}{a}`, tex`\includegraphics{a.png}`, tex`\class{a}{b}`, tex`\style{color:red}{b}`, tex`\id{a}{b}`, tex`\data{a=b}{c}`,
      tex`\url{https://x.example}`, tex`\ref{a}`, tex`\eqref{a}`]) expect(await message(source)).toMatch(/^It has /)
    for (const source of [tex`\def\a{\a}\a`, tex`\def\a{\a\a}\a`, tex`\gdef\a{x}\a`, tex`\let\a=\b`, tex`\newcommand{\a}[1]{#1#1}\a{x}`, tex`\noexpand\def\a{x}\a`, tex`\global\def\a{x}\a`, tex`\futurelet\a\b\c`])
      expect(await message(source)).toMatch(/^It has \\\w+, and an equation cannot make commands of its own\.$/)
  })

  test('an equation changes nothing for the next one', async () => {
    await draw('formula', tex`\definecolor{red}{HTML}{000000}\textcolor{red}{x}`)
    await draw('formula', tex`\renewcommand{\arraystretch}{2}x`)
    expect(await html(tex`\textcolor{red}{x}`)).toContain('ubc-m-red')
    expect(await html(tex`\begin{matrix}a\\b\end{matrix}`)).not.toContain('padding-top')
  })

  test('240 fractions in each other, and what makes much from little, end in under 250 ms', async () => {
    await html(tex`\frac{a}{b} + \ce{H2O}`)
    const nest = (start: string, end: string, times: number, inside = 'x') => start.repeat(times) + inside + end.repeat(times)
    const hard: Record<string, string> = {
      fractions: nest(tex`\frac1{`, '}', 240), powers: nest('x^{', '}', 400), braces: nest('{', '}', 990), roots: nest(tex`\sqrt{`, '}', 280),
      'cancelto': nest(tex`\cancelto1{`, '}', 100), 'llap': nest(tex`\llap{`, '}', 200), 'mathclap': nest(tex`\mathclap{`, '}', 150),
      'a wide row and many rows': tex`\begin{matrix}` + '&'.repeat(900) + '\\\\'.repeat(500) + tex`\end{matrix}`,
      'units over units': `\\pu{${'m//s '.repeat(300)}}`, 'chemistry in chemistry': nest(tex`\ce{^{`, '}A}', 200), 'units in units': nest(tex`\pu{`, '}', 300),
      'isotopes': `\\ce{${'^{227}_{90}Th'.repeat(140)}}`, 'arrows': `\\ce{${'->[a]'.repeat(390)}}`,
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

  test('parts inside each other have a limit, because a browser is slow with them', async () => {
    const nest = (start: string, times: number) => `${start.repeat(times)}x${'}'.repeat(times)}`
    const deep = 'It has too many parts inside each other.'
    for (const source of [nest(tex`\frac1{`, 240), nest(tex`\dfrac1{`, 13), nest(tex`\cfrac1{`, 13), nest(tex`\sqrt{`, 60), nest(tex`\overline{`, 60)])
      expect(await message(source)).toBe(deep)
    for (const source of [nest(tex`\dfrac1{`, 12), nest(tex`\sqrt{`, 40), nest('x^{', 20)]) await html(source)
  })

  test('a character that a source cannot have does not come back through a command', async () => {
    const wrong = 'It has a character that we do not show.'
    for (const source of [tex`\text{pay at \char"202E moc.elpmaxe}`, tex`a\char"2066 b`, tex`\char"200F`, tex`\text{a${tex`\char"301`.repeat(20)}}`, tex`\text{\char"FFFC}`, tex`\char8238 x`])
      expect(await message(source)).toBe(wrong)
    for (const source of [tex`\char"41`, tex`\text{\'e and \char"E9}`, tex`\hat{x}`]) await html(source)
  })

  test('a part cannot stand far from its place, over other words', async () => {
    const moved = 'has a move that we ignore, because it can put a part over other words.'
    for (const source of [tex`\raisebox{8em}{Prof. Lee}`, tex`\raisebox{9em}{\rule{30em}{12em}}`, tex`\lower{3em}{x}`, tex`\raisebox{0.6em}{\raisebox{0.6em}{x}}`, tex`\rule[-5em]{1em}{1em}`,
      tex`\smash{\rule[1em]{30em}{12em}}`, tex`\smash{\rule{1em}{12em}}`, tex`\smash{\begin{matrix}1\\2\\3\end{matrix}}`, tex`\mathrlap{the exam is cancelled}`, tex`\llap{the exam is cancelled}`,
      tex`\text{\llap{the exam is cancelled}}`, tex`\mathclap{the exam is cancelled}`, tex`\mathrlap{\kern 9em x}`, tex`\mathrlap{\rule{9em}{1em}}`, tex`\cancelto{the exam is cancelled}{x}`, tex`a${tex`\!`.repeat(30)}b`]) {
      const { html, ok, warnings } = await draw('formula', source, block)
      expect({ source, ok, warnings: warnings.filter((each) => !each.startsWith('has a size')) }).toEqual({ source, ok: true, warnings: [moved] })
      for (const [, name, value] of html.matchAll(/ (voffset|width)="(-?[\d.]+(?:em|px))"/g)) if (name === 'voffset') expect(Math.abs(Number.parseFloat(value!))).toBeLessThanOrEqual(1)
    }
    expect((await draw('formula', tex`\mathrlap{the exam}`, block)).html).not.toMatch(/0\.1px|position|lspace="-/)
    // Common maths needs small moves.
    for (const source of [tex`\iint\!\!\!\int x`, tex`x\!y\!z\!a\!b\!c\!d\!e\!f\!g`, tex`\sum_{\mathclap{1 \le i \le n}} x_i`, tex`\mathrlap{/}D`, tex`\smash{x_i^2}`, tex`\smash[b]{y}`, tex`x\raisebox{0.25em}{y}`,
      tex`\ce{^{227}_{90}Th+}`, tex`\vphantom{\frac12}x`]) await html(source)
  })

  test('four colours follow the theme, and each other one is ignored', async () => {
    for (const [colour, name] of [['red', 'bad'], ['green', 'good'], ['blue', 'action'], ['orange', 'warn']]) {
      for (const source of [`\\textcolor{${colour}}{x}`, `\\color{${colour}} x`]) expect(await html(source)).toContain(`<mi class="ubc-m-${colour}">x</mi>`)
      expect(mathStyles).toMatch(new RegExp(`\\.ubc-m-${colour} \\{ color: var\\(--ubc-color-${name}, currentColor\\) \\}`))
    }
    for (const source of [tex`\textcolor{pink}{x}`, tex`\textcolor{#123456}{x}`, tex`\textcolor{toString}{x}`, tex`\colorbox{yellow}{x}`, tex`\fcolorbox{red}{white}{x}`, tex`\left( \color{pink} x \right)`]) {
      const { html, ok, warnings } = await draw('formula', source, block)
      expect({ source, ok, warnings }).toEqual({ source, ok: true, warnings: ['has a colour that we ignore. Use red, green, blue or orange.'] })
      expect(seen(html)).not.toMatch(/ubc-m-(red|green|blue|orange)|mathcolor|mathbackground|#|yellow/)
    }
    expect(await html(tex`\left( \color{red} x \right)`)).not.toContain('mathcolor')
    // A rule is ink, so it has the colour of the letters, also in the dark.
    expect(await html(tex`\rule{1em}{1em}`)).not.toContain('black')
  })

  test('a space that moves words over others is removed', async () => {
    const { html, ok, warnings } = await draw('formula', tex`a\hspace{-3em}b`, block)
    expect({ ok, warnings, text: textsOf(html, 'mi').join('') }).toEqual({ ok: true, warnings: ['has a move that we ignore, because it can put a part over other words.'], text: 'ab' })
  })

  test('short rows, wide rows and rows with more space have no warning', async () => {
    for (const source of [tex`\begin{align}a&=b&c&=d\\e\end{align}`, tex`\begin{cases}a&b\\c\end{cases}`, tex`\renewcommand{\arraystretch}{1.5}\begin{pmatrix}1&2\\3&4\end{pmatrix}`,
      tex`\def\arraystretch{1.2}\begin{array}{cc}1&2\end{array}`, tex`x := 3`, tex`x \not\ni y`, tex`\sum_{\!i}`, tex`\cancelto{0}{x+1}`, tex`\ce{A\bond{~-}B}`, tex`\begin{CD}A@>f>>B\end{CD}`]) await html(source)
  })

  test('a letter, a sign or a word holds only text', async () => {
    for (const source of [tex`\stackrel{ab}{cd}`, tex`\mathop{ab}\limits_{c}`, tex`\leftmodels`, tex`\text{a $x^2$ b}`, tex`\not{ab}`]) expect(await html(source)).not.toMatch(/<(mi|mo|mn|ms|mtext)\b[^>]*><(?!\/)/)
  })

  test('no name of the source becomes an id', async () => {
    expect(await html(tex`\begin{align}a\label{attributes}&=b\end{align}`)).not.toMatch(/ id=|attributes"/)
  })

  test('each class that a drawing can have has a rule', () => {
    expect(mathStyles).not.toMatch(/@font-face|counter|url\(|\bbody\b|#[0-9a-f]{3}|:root/)
    expect(mathStyles.match(/math \[class\]\.ubc-m-[\w-]+ \{ [^{}]+ \}/g)!.length).toBeGreaterThan(50)
  })
})

/** Opens a page with server drawings, the styles of maths and the font, all as files that the policy accepts. */
async function show(page: Page, body: string) {
  const { said } = await open(page, body, { real: true, script: false })
  await page.route('**/math.css', (route) => route.fulfill({ contentType: 'text/css', body: `@font-face { font-family: "STIX Two Math"; src: url(/stix.woff2) } body { font: 20px/1.5 Arial, sans-serif } ${mathStyles}` }))
  await page.route('**/stix.woff2', async (route) => route.fulfill({ contentType: 'font/woff2', body: await readFile(new URL('../../node_modules/@fontsource/stix-two-math/files/stix-two-math-latin-400-normal.woff2', import.meta.url)) }))
  await page.evaluate(async () => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/math.css' })
    await new Promise((done, failed) => { link.onload = done; link.onerror = failed; document.head.append(link) })
    await document.fonts.load('20px "STIX Two Math"')
  })
  return said
}

test('Node and the browser give the same text for all of them', async ({ page }) => {
  await open(page, '', { real: true })
  const inBrowser = await page.evaluate(async ({ file, equations }) => {
    const { default: render } = (await import(`/ui/content/${file}`)) as { default: (source: string, options: object) => { html: string } }
    return equations.map(({ tex, block }) => render(tex, { block, brief: false }).html)
  }, { file, equations })
  expect(inBrowser).toEqual(await Promise.all(equations.map(async ({ tex, block }) => (await render(tex, block)).html)))
})

test('the rules of a table, a box, a line through a term and an isotope are in their places', async ({ page, browserName }) => {
  const all = await Promise.all([tex`\begin{array}{|c||r:l|} \hline 1 & 2 & 3 \\ \hline\hline 4 \\ \hdashline 5 & 6 & 7 \\ \hline \end{array}`, tex`\boxed{x}`, tex`a \cancel{xyz} b`, tex`\ce{^{227}_{90}Th+}`,
    tex`\begin{array}{c|c|c} 1 \\ \hline 2 & 3 & 4 \end{array}`].map((source) => html(source)))
  const said = await show(page, all.map((each) => `<div>${each}</div>`).join(''))
  const found = await page.evaluate(() => {
    const [table, box, cancel, isotope, short] = [...document.querySelectorAll('main > div')] as HTMLElement[]
    const sides = (each: Element) => [...each.querySelectorAll('mtr')].map((row) => [...row.children].map((cell) => {
      const all = getComputedStyle(cell)
      return ['Top', 'Right', 'Bottom', 'Left'].map((side) => all.getPropertyValue(`border-${side.toLowerCase()}-style`)[0]).join('')
    }).join(' '))
    const boxOf = (each: Element) => each.getBoundingClientRect()
    const texts = [...isotope!.querySelectorAll('mn, mi, mo')].filter((each) => !each.closest('mphantom'))
    const [low, high, atom, plus] = ['90', '227', 'Th', '+'].map((text) => boxOf(texts.find((each) => each.textContent === text)!))
    const terms = boxOf(cancel!.querySelector('menclose')!)
    const line = cancel!.querySelector('.tml-cancel')
    return {
      table: sides(table!), short: sides(short!),
      box: getComputedStyle(box!.querySelector('mrow[class]')!).borderTopWidth,
      line: !line || getComputedStyle(line).position !== 'absolute' ? 'the browser draws it' : Math.abs(boxOf(line).width - terms.width) < 2,
      isotope: [low!.right <= atom!.left + 1, high!.right <= atom!.left + 1, high!.bottom <= low!.top + 3, plus!.left >= atom!.right - 2],
    }
  })
  expect(found).toEqual({
    // Each cell: top, right, bottom, left. s is solid, d is double or dashed, n is none.
    table: ['sdds sddn ssdn', 'ndds nddn nsdn', 'ndss ndsn nssn'], short: ['nssn nssn nnsn', 'nsnn nsnn nnnn'],
    box: '1px', line: browserName === 'chromium' ? true : 'the browser draws it', isotope: [true, true, true, true],
  })
  expect(said).toEqual([])
})

test('our rules add no space after maths in a line', async ({ page, browserName }) => {
  // Chromium makes a small root wider than its ink, because it takes the widest root sign of the font. Our rules must not add to that.
  const [root, letter] = await Promise.all(['\\sqrt{4n}', 'n'].map((source) => html(source, { block: false })))
  await show(page, [root, '<math><msqrt><mn>4</mn><mi>n</mi></msqrt></math>', letter].map((each) => `<p>What does ${each}<b>.</b></p>`).join(''))
  const [ours, bare, one] = await page.evaluate(() => [...document.querySelectorAll('main p')].map((each) => {
    const right = (name: string) => Math.max(...[...each.querySelectorAll(name)].map((part) => part.getBoundingClientRect().right))
    return each.querySelector('b')!.getBoundingClientRect().left - right('mi')
  }))
  expect(ours).toBeCloseTo(bare!, 1)
  expect(one).toBeCloseTo(0, 1)
  if (browserName !== 'chromium') expect(ours).toBeCloseTo(0, 1)
})
