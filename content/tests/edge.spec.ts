import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type * as Content from '../src/index.ts'
import { mathStyles } from '../src/math-styles.ts'
import { pageStyles } from '../src/page-styles.ts'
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
\begin{CD}A@>f>>B\\@V\text{restriction}VV@VVbV\\C@>>g>D\end{CD}
\begin{CD}A\\@V a V b V\\B\end{CD}
\mbox{for $x$ in }X
\ce{A <=>> B <<=> C}
\ce{A\bond{~-}B\bond{~=}C\bond{-~-}D\bond{~}}
x\!\!\!\!\!\!\!\!aaaa\!\!\!\!\!\!aaaa\!\!\!\!\!\!i`.split('\n')
const all = [...new Set([...equations.map(({ tex }) => tex), ...good, ...own])]
const perPage = 45

test('the wall cuts nothing of any equation, in a line and alone', async ({ page, browserName }) => {
  test.setTimeout(90_000)
  const font = (await readFile(new URL('../fonts/stix-two-math.woff2', import.meta.url))).toString('base64')
  await page.setViewportSize({ width: 1500, height: 900 })
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${pageStyles('none.woff2').replace('url("none.woff2")', `url(data:font/woff2;base64,${font})`)}
    ubc-formula { ${mathStyles} }
    body { margin: 0; background: #fff; color: #000; font: 17px/1.5 Arial }
    section { display: grid; grid-template-columns: 700px max-content; padding: 45px 60px }
    /* An equation alone at the left edge, in a box that is as wide as the equation: the hardest place. */
    .alone { inline-size: fit-content }
    /* Firefox and Safari say that maths with a stretched sign is a little narrower than they draw it: 0.13em to 0.2em for each sum with
       limits, each long arrow and each wide accent. So the box of a line needs some room at its end. */
    .ubc-line { display: block; inline-size: max-content; padding-inline-end: 0.75em }
    .ubc-scroll { scrollbar-width: none }</style><main></main>`)
  const rows: { source: string; html: string }[] = []
  for (const source of all) {
    const [line, alone] = [await draw('formula', source), await draw('formula', source, { block: true })]
    if (line.ok || alone.ok) rows.push({ source, html: `<div>${line.ok ? `ab <ubc-formula>${line.html}</ubc-formula>, cd` : ''}</div><div class="alone">${alone.ok ? `<ubc-formula block>${alone.html}</ubc-formula>` : ''}</div>` })
  }
  expect(rows.length).toBeGreaterThan(330)
  const settle = () => page.evaluate(async () => {
    await document.fonts.load('17px "STIX Two Math"')
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50)))
  })
  // A line of a root at half a pixel is drawn in another way as soon as there is any clip. So the open wall is a very wide one.
  const open = `math:not(.ubc-line > math)${browserName === 'firefox' ? ' > *' : ''} { clip-path: inset(-9em) !important } .ubc-scroll, .ubc-line { overflow: visible !important }`
  const cut: string[] = []
  for (let from = 0; from < rows.length; from += perPage) {
    const part = rows.slice(from, from + perPage)
    await page.evaluate((html) => { document.querySelector('main')!.innerHTML = html }, part.map(({ html }) => `<section>${html}</section>`).join(''))
    await settle()
    const walled = (await page.screenshot({ fullPage: true, scale: 'css' })).toString('base64')
    const style = await page.addStyleTag({ content: open })
    await settle()
    const free = (await page.screenshot({ fullPage: true, scale: 'css' })).toString('base64')
    await style.evaluate((each) => (each as HTMLElement).remove())
    const found = await page.evaluate(async (pictures) => {
      const [a, b] = await Promise.all(pictures.map(async (each) => {
        const image = new Image()
        image.src = `data:image/png;base64,${each}`
        await image.decode()
        const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, image.width, image.height)
      }))
      const tops = [...document.querySelectorAll('section')].map((each) => each.getBoundingClientRect().bottom + scrollY)
      const counts = new Map<string, number>()
      const width = b!.width
      /** Ink that the wall takes away: a dark pixel, and nothing dark at its place or beside it. The edges of letters differ a little in two pictures of one page. */
      const isCut = (i: number) => {
        if (b!.data[i]! > 150) return false
        for (const y of [-width, 0, width]) for (const x of [-1, 0, 1]) if ((a!.data[i + 4 * (y + x)] ?? 0) < 200) return false
        return true
      }
      for (let i = 0; i < b!.data.length; i += 4) if (isCut(i)) {
        const y = Math.floor(i / 4 / width), x = (i / 4) % width
        const key = `${tops.findIndex((bottom) => y < bottom)} ${x < 740 ? 'in a line' : 'alone'}`
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      return [...counts]
    }, [walled, free])
    for (const [key, count] of found) cut.push(`${part[Number.parseInt(key)]?.source} ${key.slice(key.indexOf(' ') + 1)}: ${count} pixels`)
  }
  expect(cut).toEqual([])
})
