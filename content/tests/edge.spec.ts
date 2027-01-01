import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { pageStyles } from '../../src/content/page-styles.ts'
import { equations } from './formula-list.ts'
import { equations as good } from './good-list.ts'

// The styles cut what a drawing paints outside its box. A part of an equation that is cut is a wrong equation that looks right. So this
// draws each equation with that wall and without it, in a line and alone, and no ink may be missing.
const { draw }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)
const own = String.raw`\sqrt{\smash{\frac ab}}
\smash{\frac ab}
\smash{\int_0^1 f}
\llap{xyz}=1
\rlap{xyz}
\underbrace{x}_{\mathclap{\text{noise}}}
\underbrace{x}_{\mathclap{\text{the noise}}}+1
a+b+\sum_{\mathclap{1\le i<j\le n}}x_{ij}+c
a+\sum_{\mathclap{1\le i<j\le n}}x
\sum_{\mathclap{i=1}}^{\mathclap{n+1}}x
\overset{\mathclap{\text{def}}}{=}
f(x)\mathrlap{\text{ if}}
f(x)\mathrlap{,}
\mathllap{-}x
x\mathllap{MMM}y
\mathrlap{MMM}iii
\frac{\mathrlap{abc}}{x}
\frac{\mathllap{abc}}{xyzuvw}
\begin{aligned}a&=\sum_{\mathclap{1\le i<j\le n}}x\\&=\mathrlap{long}b\end{aligned}
\begin{pmatrix}\mathllap{-}1&2\\3&4\mathrlap{xy}\end{pmatrix}
\boxed{\mathrlap{abc}}
\cancelto{0}{x}
\cancelto{-12.5}{x}
\cancelto{0}{x}+\cancelto{\infty}{y+1}
\smash{x}
\smash{A}+x
\smash{y}x
\smash[t]{\hat A}
\smash[b]{\frac{a}{b}}
\sqrt{\smash[b]{\frac ab}}
\frac{\smash{x}}{b}
\frac{a}{\smash{y}}
x^{\smash{\frac12}}
\smash{\underbrace{a+b}_{n}}
\smash{\begin{matrix}a\\b\end{matrix}}
\smash{\raisebox{0.4em}{x}}
\raisebox{1em}{\smash{x}}
\raisebox{1em}{x}
\raisebox{-1em}{x}
\Huge\raisebox{0.4em}{x}
\rule[-0.3em]{1em}{1em}
\rule[0.5em]{1em}{0.5em}
\!x
x\!
\!\int\!\!\!\int f
f\!\!\!
x^{\!2}
\left(\frac ab\right)^{\!\!2}
M\!\!\!\!i
\Huge fjQ
f
j
\hat{\mathbf F}\ddddot x\vec{\hat x}
\vec j
\mathscr{LFJ}\mathfrak{j}
\overline{\overline{\overline{x}}}
\not\in\not\subset\not=
\widetilde{xyz}\widehat{xyzuvw}
\widehat{ab}
\ce{^{235}_{92}U}
\ce{^{0}_{-1}e-}
\prescript{14}{6}{C}
\phase{45}
\mbox{for $x$ in }X
\underset{\mathclap{\theta\in\Theta,\,x>0}}{\operatorname{argmin}}f
\underset{\theta\in\Theta}{\operatorname{argmin}}f
\underset{\mathclap{\text{long words}}}{\operatorname{argmin}}f
\overset{ab}{x}
\overset{\mathclap{\text{long words}}}{x}
\underbrace{ab}^{\text{long words}}
\mathllap{\mathrlap{abc}}g
f\mathrlap{f}
W\mathrlap{\!\!\!\!f}
xxxxxx\mathllap{a+b=c}
\frac{\cancelto{12}{x}}{y}
A+\raise0.3em{\begin{matrix}1&2&3\end{matrix}}-B
x=\mathrlap{\begin{matrix}a\\b\end{matrix}}+c
\ce{A <=>> B <<=> C}
\ce{A\bond{~-}B\bond{~=}C\bond{-~-}D\bond{~}}
x\!\!\!\!\!\!\!\!aaaa\!\!\!\!\!\!aaaa\!\!\!\!\!\!i
f=\frac{1}{2}\\j\\\sum_{i=1}^nf_j
\dv[2]{f}{x}+\pdv{f}{x}{y}\ev{\hat A}{\psi}
\braket{f|j}\ket{\frac12}\qty(\frac ab)^2\comm{f}{j}
\va{F}=\vu{f}\cross\vb{j}
\pu{1,234.5 kJ//mol}
\ce{N2+3H2->[1. Fe]2NH3^}
\mathrm{f j^{-2}}`.split('\n')
const all = [...new Set([...equations.map(({ tex }) => tex), ...good, ...own])]
/** What we refuse, each for a reason that the reader sees. Another one here is a good equation that we lost. */
const refused = String.raw`\begin{align}a&=b\tag{2}\\c&=d\end{align}
\qty{5}{\metre}
\begin{array}{rl}2x+3y&=6\\\cline{1-2}x&=1\end{array}
\def\R{\mathbb R}x\in\R
\newcommand{\norm}[1]{\lVert#1\rVert}\norm x
\text{a & b}
\begin{CD}A@>f>>B\\@VgVV@VVhV\\C@>>k>D\end{CD}
\href{https://ubc.ca}{x}
\url{https://ubc.ca}
\includegraphics{a.png}
\label{eq:1}x\ref{eq:1}
\mathstrut x\strut
\enclose{circle}{x}
\ce{RNO2 &<=>[+e] RNO2^{-.} \\ RNO2^{-.} &<=>[+e] RNO2^2-}`.split('\n')
const perPage = 45

test('the wall cuts nothing of any equation, in a line and alone', async ({ page, browserName }) => {
  test.setTimeout(90_000)
  const font = (await readFile(new URL('../fonts/stix-two-math.woff2', import.meta.url))).toString('base64')
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${pageStyles('none.woff2').replace('url("none.woff2")', `url(data:font/woff2;base64,${font})`)}
    body { margin: 0; background: #fff; color: #000; font: 17px/1.5 Arial }
    section { display: grid; grid-template-columns: 700px max-content; padding: 45px 60px }
    /* An equation alone at the left edge, in a box that is as wide as the equation: the hardest place. */
    .alone { inline-size: fit-content }
    .alone .ubc-equation { max-inline-size: none !important } /* the widest equation does not scroll, because that cuts it too */
    .ubc-scroll { scrollbar-width: none }</style><main></main>`)
  const rows: { source: string; html: string }[] = []
  const skipped: string[] = []
  for (const source of all) {
    const [line, alone] = [await draw('formula', source), await draw('formula', source, { block: true })]
    if (!line.ok && !alone.ok) skipped.push(source)
    else
      rows.push({
        source,
        html: `<div>${line.ok ? `ab <ubc-formula>${line.html}</ubc-formula>, cd` : ''}</div><div class="alone" data-formulas="${['lines', 'textbook', 'board'][rows.length % 3]}">${alone.ok ? `<ubc-formula block>${alone.html}</ubc-formula>` : ''}</div>`,
      })
  }
  expect(skipped).toEqual(refused)
  const settle = () =>
    page.evaluate(async () => {
      await document.fonts.load('17px "STIX Two Math"')
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50)))
    })
  // A line of a root at half a pixel is drawn in another way as soon as there is any clip. So the open wall is a very wide one.
  const open = `math:not(.ubc-line > math)${browserName === 'firefox' ? ' > *' : ''} { clip-path: inset(-9em) !important } .ubc-scroll, .ubc-line { overflow: visible !important }`
  const cut: string[] = []
  for (let from = 0; from < rows.length; from += perPage) {
    const part = rows.slice(from, from + perPage)
    await page.evaluate(
      (html) => {
        document.querySelector('main')!.innerHTML = html
      },
      part.map(({ html }) => `<section>${html}</section>`).join(''),
    )
    await settle()
    const walled = (await page.screenshot({ fullPage: true, scale: 'css' })).toString('base64')
    const style = await page.addStyleTag({ content: open })
    await settle()
    const free = (await page.screenshot({ fullPage: true, scale: 'css' })).toString('base64')
    await style.evaluate((each) => (each as HTMLElement).remove())
    const found = await page.evaluate(
      async (pictures) => {
        const [a, b] = await Promise.all(
          pictures.map(async (each) => {
            const image = new Image()
            image.src = `data:image/png;base64,${each}`
            await image.decode()
            const context = Object.assign(document.createElement('canvas'), {
              width: image.width,
              height: image.height,
            }).getContext('2d')!
            context.drawImage(image, 0, 0)
            return context.getImageData(0, 0, image.width, image.height)
          }),
        )
        const tops = [...document.querySelectorAll('section')].map(
          (each) => each.getBoundingClientRect().bottom + scrollY,
        )
        const counts = new Map<string, number>()
        const width = b!.width
        /** Ink that the wall takes away: a dark pixel, and nothing dark at its place or beside it. The edges of letters differ a little in two pictures of one page. */
        const isCut = (i: number) => {
          if (b!.data[i]! > 150) return false
          for (const y of [-width, 0, width])
            for (const x of [-1, 0, 1]) if ((a!.data[i + 4 * (y + x)] ?? 0) < 200) return false
          return true
        }
        for (let i = 0; i < b!.data.length; i += 4)
          if (isCut(i)) {
            const y = Math.floor(i / 4 / width),
              x = (i / 4) % width
            const key = `${tops.findIndex((bottom) => y < bottom)} ${x < 740 ? 'in a line' : 'alone'}`
            counts.set(key, (counts.get(key) ?? 0) + 1)
          }
        return [...counts]
      },
      [walled, free],
    )
    // Four pixels are the soft edge of a letter that stands on another one, as in f\mathrlap{f}: one on a Mac, and four on Linux.
    for (const [key, count] of found)
      if (count > 4)
        cut.push(`${part[Number.parseInt(key)]?.source} ${key.slice(key.indexOf(' ') + 1)}: ${count} pixels`)
  }
  expect(cut).toEqual([])
})

// Chromium drew a long brace too short, so the brace left out the last part of a sum: a wrong equation that looks right. Its box said
// nothing about that: it is as small for a brace that is drawn whole. So this looks at the ink. The letters are there, and nobody sees them.
test('a brace or an arrow is drawn as long as what it covers', async ({ page }) => {
  const forms: Record<string, (inner: string) => string> = {
    brace: (inner) => String.raw`\underbrace{${inner}}_{n}`,
    'brace over': (inner) => String.raw`\overbrace{${inner}}^{n}`,
    'arrow over': (inner) => String.raw`\overrightarrow{${inner}}`,
    'arrow back over': (inner) => String.raw`\overleftarrow{${inner}}`,
    'arrow with words': (inner) => String.raw`A \xrightarrow{${inner}} B`,
    'arrow of a reaction': (inner) => String.raw`\ce{A ->[$${inner}$] B}`,
  }
  const cells: string[] = []
  for (const [name, form] of Object.entries(forms))
    for (const count of [3, 5, 8, 12, 20, 30])
      for (const inner of [Array(count).fill('m').join('+'), 'm'.repeat(count)]) {
        const { ok, html } = await draw('formula', form(inner), { block: true })
        expect(ok, form(inner)).toBe(true)
        cells.push(
          `<div data-name="${name}, ${inner[1] === '+' ? 'sum' : 'letters'} ${count}"><ubc-formula block>${html}</ubc-formula></div>`,
        )
      }
  const font = (await readFile(new URL('../fonts/stix-two-math.woff2', import.meta.url))).toString('base64')
  await page.setViewportSize({ width: 1300, height: 900 })
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${pageStyles('none.woff2').replace('url("none.woff2")', `url(data:font/woff2;base64,${font})`)}
    body { margin: 20px; background: #fff } [data-name] { padding: 6px; color: #0000 } [data-sign] { color: #000 }</style>${cells.join('')}`)
  await page.evaluate(async () => {
    for (const each of document.querySelectorAll('mo')) if (/[⏟⏞→←⟶]/.test(each.textContent)) each.dataset.sign = ''
    await document.fonts.load('17px "STIX Two Math"')
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 100)))
  })
  const shot = (await page.screenshot({ fullPage: true, scale: 'css' })).toString('base64')
  const wrong = await page.evaluate(async (shot) => {
    const image = new Image()
    image.src = `data:image/png;base64,${shot}`
    await image.decode()
    const context = Object.assign(document.createElement('canvas'), {
      width: image.width,
      height: image.height,
    }).getContext('2d')!
    context.drawImage(image, 0, 0)
    return [...document.querySelectorAll<HTMLElement>('[data-name]')].flatMap((cell) => {
      const { top, height } = cell.getBoundingClientRect()
      const { data } = context.getImageData(0, Math.round(top + scrollY), image.width, Math.round(height))
      let [from, to] = [Infinity, -Infinity]
      for (let i = 0; i < data.length; i += 4)
        if (data[i]! < 140) {
          const x = (i / 4) % image.width
          from = Math.min(from, x)
          to = Math.max(to, x)
        }
      const letters = [...cell.querySelectorAll('mi')]
        .filter((each) => each.textContent === 'm')
        .map((each) => each.getBoundingClientRect())
      const [left, right] = [
        Math.min(...letters.map((each) => each.left)),
        Math.max(...letters.map((each) => each.right)),
      ]
      // The end of a brace is thin, and a little inside: 5 px.
      return from <= left + 5 && to >= right - 5
        ? []
        : [`${cell.dataset.name}: ink ${from} to ${to}, letters ${Math.round(left)} to ${Math.round(right)}`]
    })
  }, shot)
  expect(wrong).toEqual([])
})

test.describe('on an ordinary screen', () => {
  // WebKit loses thin lines only there, and Playwright gives it a screen with two pixels for one.
  test.use({ deviceScaleFactor: 1 })
  test('each line of a fraction shows, also a small one', async ({ page }) => {
    // The letters keep their place, and nobody sees them. So all ink in a fraction is its line.
    const letters = (tex: string) => tex.replace(/\{([a-d])\}/g, String.raw`{\phantom{xx}}`)
    const sources = [
      String.raw`1\frac{a}{b}`,
      String.raw`1\frac{a}{\frac{b}{c}}`,
      String.raw`1\frac{a}{\frac{b}{\frac{c}{d}}}`,
      String.raw`1^{\frac{a}{b}}`,
      String.raw`1^{1^{\frac{a}{b}}}`,
      String.raw`1\tfrac{a}{b}`,
    ]
    const all = (
      await Promise.all(
        sources.flatMap((source) =>
          [true, false].map(async (block) => (await draw('formula', letters(source), { block })).html),
        ),
      )
    ).join(' ')
    const font = (await readFile(new URL('../fonts/stix-two-math.woff2', import.meta.url))).toString('base64')
    await page.setViewportSize({ width: 1200, height: 1500 })
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${pageStyles('none.woff2').replace('url("none.woff2")', `url(data:font/woff2;base64,${font})`)} body { background: #fff; color: #000 }</style>
      ${[15, 16, 17, 18, 20, 24].map((size) => `<div style="font-size: ${size}px"><ubc-formula>${all}</ubc-formula></div>`).join('')}`)
    /** The fractions with no line, and how many fractions there are. */
    const look = async () => {
      await page.evaluate(() =>
        document.fonts.load('17px "STIX Two Math"').then(() => new Promise((done) => setTimeout(done, 100))),
      )
      const shot = (await page.screenshot({ fullPage: true })).toString('base64')
      return page.evaluate(async (shot) => {
        const image = new Image()
        image.src = `data:image/png;base64,${shot}`
        await image.decode()
        const context = Object.assign(document.createElement('canvas'), {
          width: image.width,
          height: image.height,
        }).getContext('2d')!
        context.drawImage(image, 0, 0)
        const { data } = context.getImageData(0, 0, image.width, image.height)
        const fractions = [...document.querySelectorAll('mfrac')]
        const missing = fractions.filter((each) => {
          const { left, right } = each.getBoundingClientRect()
          const [over, under] = [...each.children].map((part) => part.getBoundingClientRect())
          const x = Math.round((left + right) / 2)
          for (let y = Math.floor(over!.bottom) - 2; y <= under!.top + 2; y++)
            if (data[(y * image.width + x) * 4]! < 190) return false
          return true
        })
        return {
          count: fractions.length,
          missing: missing.map(
            (each) =>
              `${getComputedStyle(each.closest('div')!).fontSize}: ${each.closest('math')!.querySelector('annotation')!.textContent}`,
          ),
        }
      }, shot)
    }
    // Nine fractions in the six sources, alone and in a line, in six sizes.
    expect(await look()).toEqual({ count: 108, missing: [] })
    // The same look finds each line that is not there.
    await page.addStyleTag({ content: 'mfrac { color: #fff !important }' })
    expect((await look()).missing.length).toBe(108)
  })
})
