import { createRequire } from 'node:module'
import { expect, test, type Page } from '@playwright/test'
import { pageStyles } from '../../src/content/page-styles.ts'
import { open } from './open.ts'

// The wall in the styles: nothing of a drawing paints, or takes a click, outside its own box and a small margin. This file puts HTML in
// the page that `notAllowed` would refuse, because the wall must hold for a trick that nobody has thought of yet.
const math = (inside: string) => `<math>${inside}</math>`
const ink = (more: string) => `<mspace mathbackground="red" ${more}></mspace>`
const big =
  '<svg width="10" height="10" transform="translate(-100,-100) scale(200)" overflow="visible"><rect x="-50" y="-50" width="500" height="500" fill="red"/></svg>'
const tricks: Record<string, string> = {
  'a rule that is raised': math(
    `<mstyle mathsize="5em"><mpadded voffset="2em">${ink('width="20em" height="5em"')}</mpadded></mstyle>`,
  ),
  'a rule in a box of no height': math(`<mpadded height="0" depth="0">${ink('width="20em" height="20em"')}</mpadded>`),
  'words that are raised': math(
    '<mstyle mathsize="5em"><mpadded voffset="2em"><mtext>The exam is cancelled</mtext></mpadded></mstyle>',
  ),
  'words that are low': math(
    '<mstyle mathsize="5em"><mpadded voffset="-2em"><mtext>The exam is cancelled</mtext></mpadded></mstyle>',
  ),
  'a tall table in a small box': math(
    `<mpadded height="3em" depth="3em"><mtable>${'<mtr><mtd><mtext>The exam is off</mtext></mtd></mtr>'.repeat(40)}</mtable></mpadded>`,
  ),
  'words with no width': math(`<mpadded width="0"><mtext>${'long words '.repeat(9)}</mtext></mpadded>`),
  'words that go back': math(`<mpadded lspace="-1width" width="0"><mtext>${'long words '.repeat(9)}</mtext></mpadded>`),
}
/** Firefox gives maths in a line the box of one line of words. Its child has the real one. */
const boxOfMaths = (browser: string) => (browser === 'firefox' ? 'math > *' : 'math')
/** Points of the page that belong to the drawing, and are more than a small margin outside its box. */
const outside = (page: Page, box: string) =>
  page.evaluate((box) => {
    const host = document.querySelector('.one')!
    const inside =
      host.querySelector(box) ?? host.querySelector('ubc-formula, ubc-diagram')!.shadowRoot?.querySelector(box)
    const { left, right, top, bottom } = inside!.getBoundingClientRect()
    const margin = 0.5 * parseFloat(getComputedStyle(inside!).fontSize) + 2
    const found: number[][] = []
    /** The parts of the drawing. The element around it, and `math` in Firefox, have a line box of their own, with nothing in it. */
    const isDrawing = (x: number, y: number) => {
      const at = document.elementFromPoint(x, y)
      const part = at?.shadowRoot?.elementFromPoint(x, y) ?? at
      return host.contains(at) && !!part?.closest('math, svg') && part.localName !== 'math'
    }
    for (let y = 1; y < innerHeight; y += 4)
      for (let x = 1; x < innerWidth; x += 4)
        if ((x < left - margin || x > right + margin || y < top - margin || y > bottom + margin) && isDrawing(x, y))
          found.push([x, y])
    return found.length
  }, box)
const redOutside = async (page: Page, box: string) => {
  const shot = (await page.screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(
    async ([box, shot]) => {
      const host = document.querySelector('.one')!
      const { left, right, top, bottom } = host.querySelector(box!)!.getBoundingClientRect()
      const margin = 0.5 * parseFloat(getComputedStyle(host.querySelector(box!)!).fontSize) + 2
      const image = new Image()
      image.src = `data:image/png;base64,${shot}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      let red = 0
      for (let i = 0; i < data.length; i += 4) {
        const x = (i / 4) % image.width,
          y = Math.floor(i / 4 / image.width)
        if (
          data[i]! > 150 &&
          data[i + 1]! < 90 &&
          data[i + 2]! < 90 &&
          (x < left - margin || x > right + margin || y < top - margin || y > bottom + margin)
        )
          red++
      }
      return red
    },
    [box, shot],
  )
}
/** The picture is read with a data: address, so this page has no policy. Its own words are blue: on Linux, black letters have red edges. */
const put = async (page: Page, html: string) => {
  await page.setViewportSize({ width: 700, height: 600 })
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{color:blue;font:17px/1.5 Arial;margin:0;padding:200px 150px;overflow-x:hidden} math{color:red} mspace{background:red}</style><style>${pageStyles('none.woff2')}</style>
    <p>Words of somebody else</p><div class="one"><p>The answer ${html} and more</p></div><p>Words below</p>`)
}

for (const [what, html] of Object.entries(tricks)) {
  test(`in a line, ${what} stays in its box`, async ({ page, browserName }) => {
    await put(page, `<ubc-formula>${html}</ubc-formula>`)
    expect(await redOutside(page, boxOfMaths(browserName))).toBe(0)
    expect(await outside(page, boxOfMaths(browserName))).toBe(0)
  })
  test(`on its own line, ${what} stays in its box`, async ({ page }) => {
    await put(page, `<ubc-formula block><span class="ubc-scroll">${html}</span></ubc-formula>`)
    expect(await redOutside(page, '.ubc-scroll')).toBe(0)
    expect(await outside(page, '.ubc-scroll')).toBe(0)
  })
}
test('a drawing stays in its box, also a brief one', async ({ page }) => {
  for (const html of [
    `<div class="ubc-drawing" role="img">${big}</div>`,
    `<div class="ubc-scroll"><div class="ubc-drawing" role="img">${big}</div></div>`,
  ]) {
    await put(page, '')
    await page.locator('.one').evaluate((one, html) => {
      one.innerHTML = `<ubc-diagram>${html}</ubc-diagram>`
    }, html)
    expect(await redOutside(page, '.ubc-drawing')).toBe(0)
    expect(await outside(page, '.ubc-drawing')).toBe(0)
  }
})
test('in a shadow root the wall is the same', async ({ page, browserName }) => {
  await open(
    page,
    '<p>Words</p><p>Words</p><div class="one"><ubc-formula>x</ubc-formula></div><div class="two"><ubc-diagram brief describe="d" name="n">A</ubc-diagram></div>',
  )
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  const replace = (tag: string, part: string, html: string) =>
    page.evaluate(
      ([tag, part, html]) => {
        document.querySelector(tag!)!.shadowRoot!.querySelector(part!)!.outerHTML = html!
      },
      [tag, part, html],
    )
  await replace('ubc-formula', 'math', tricks['a rule in a box of no height']!)
  expect(await outside(page, boxOfMaths(browserName))).toBe(0)
  await page.evaluate(() => {
    document.querySelector('.one')!.remove()
    document.querySelector('.two')!.className = 'one'
  })
  await replace('ubc-diagram', 'svg', big)
  expect(await outside(page, '.ubc-drawing')).toBe(0)
})
const temml = createRequire(import.meta.url)('temml') as { renderToString(tex: string, options: object): string }
const R = String.raw
const good = [
  R`f'`,
  R`\vec{F}`,
  R`\sqrt{\frac{a}{b}}`,
  R`\sqrt[3]{x}`,
  R`\hat{\bar{x}}`,
  R`\widehat{ABC}`,
  R`\int_0^\infty f\,dx`,
  R`\sum\limits_{i=1}^{n}x_i`,
  R`\underbrace{a+b}_{n}`,
  R`\begin{pmatrix}1\\2\\3\\4\\5\\6\\7\\8\end{pmatrix}`,
  R`\ce{^{227}_{90}Th+}`,
  R`\ce{A <=>[\Delta] B}`,
  R`\mathscr{L}f`,
  R`\dddot{y}`,
  R`\begin{cases}x\\y\end{cases}`,
  R`\Huge j`,
  R`\frac{\frac{a}{b}}{\frac{c}{d}}`,
  R`\ce{N#N}`,
]
const places: Record<string, (html: string) => string> = {
  'a line': (html) => `<p>The words fj ${html}, and gj ${html}.</p>`,
  'lines that wrap': (html) => `<p style="width:150px">Some words before it so that (${html}) wraps, then ${html}.</p>`,
  'a line from right to left': (html) => `<p dir="rtl">מילים ${html}, ועוד (${html}).</p>`,
  'a label': (html) => `<label><input type="radio"> ${html} and</label>`,
  'a button': (html) => `<button>Send ${html}</button>`,
  'a cell': (html) => `<table border><tr><td>${html}<td>b ${html}<td>c</table>`,
  'a heading': (html) => `<h2>About ${html} now</h2>`,
}
for (const [place, make] of Object.entries(places))
  test(`the wall moves and cuts nothing of good maths in ${place}`, async ({ page, browserName }) => {
    await put(page, '')
    await page.setViewportSize({ width: 700, height: 2600 })
    await page.evaluate(
      (html) => {
        document.body.innerHTML = html
        document.body.style.padding = '60px'
      },
      good
        .map((tex) =>
          make(
            `<ubc-formula>${temml.renderToString(tex, { throwOnError: true, annotate: true }).replace(/ (?:style|id)="[^"]*"/g, '')}</ubc-formula>`,
          ),
        )
        .join(''),
    )
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 100))))
    const walled = await page.screenshot()
    const wordsAt = () =>
      page.evaluate(() => {
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        const found: number[][] = []
        for (let each = walk.nextNode(); each; each = walk.nextNode()) {
          const range = document.createRange()
          range.selectNodeContents(each)
          for (const { x, y, width, height } of range.getClientRects()) found.push([x, y, width, height])
        }
        return found
      })
    const before = await wordsAt()
    const wall = await page.addStyleTag({ content: 'math, math * { clip-path: none !important }' })
    expect(before).toEqual(await wordsAt())
    // A line of a root at half a pixel is drawn in another way as soon as there is any clip. So the picture is compared with a very wide one.
    await wall.evaluate((style, box) => {
      style.textContent = `${box} { clip-path: inset(-9em) !important }`
    }, boxOfMaths(browserName))
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 100))))
    const open = await page.screenshot()
    expect(
      open.equals(walled)
        ? []
        : await page.evaluate(
            async ({ all, good }) => {
              const [a, b] = await Promise.all(
                all.map(async (each) => {
                  const image = new Image()
                  image.src = `data:image/png;base64,${each}`
                  await image.decode()
                  const canvas = Object.assign(document.createElement('canvas'), {
                    width: image.width,
                    height: image.height,
                  })
                  canvas.getContext('2d')!.drawImage(image, 0, 0)
                  return canvas.getContext('2d')!.getImageData(0, 0, image.width, image.height).data
                }),
              )
              /** The equations with a pixel that is really another one. The edges of letters differ a little also between two pictures of one page. */
              const found = new Map<string, number>()
              const boxes = [...document.querySelectorAll('ubc-formula')].map((each) =>
                (each.querySelector('math')!.firstElementChild ?? each).getBoundingClientRect(),
              )
              const scale = Math.round(a!.length / 4 / innerWidth / innerHeight) >= 4 ? 2 : 1
              for (let i = 0; i < a!.length; i += 4)
                if (
                  Math.abs(a![i]! - b![i]!) + Math.abs(a![i + 1]! - b![i + 1]!) + Math.abs(a![i + 2]! - b![i + 2]!) >
                  120
                ) {
                  const y = Math.floor(i / 4 / (innerWidth * scale)) / scale,
                    x = ((i / 4) % (innerWidth * scale)) / scale
                  const far = boxes.map(
                    (box) => Math.max(box.left - x, x - box.right, 0) + Math.max(box.top - y, y - box.bottom, 0),
                  )
                  const name = good[Math.floor(far.indexOf(Math.min(...far)) / (boxes.length / good.length))]!
                  found.set(name, (found.get(name) ?? 0) + 1)
                }
              return [...found].map(([name, count]) => `${name}: ${count}`)
            },
            { all: [walled.toString('base64'), open.toString('base64')], good },
          ),
    ).toEqual([])
  })
test('a wide drawing still scrolls to its end', async ({ page }) => {
  await put(page, '')
  const seen = await page.locator('.one').evaluate((one) => {
    one.innerHTML =
      '<ubc-diagram><div class="ubc-scroll"><div class="ubc-drawing" role="img"><svg width="2000" height="40"><rect x="1990" width="10" height="40"/></svg></div></div></ubc-diagram>'
    const box = one.querySelector('.ubc-scroll')!
    box.scrollLeft = 5000
    const { right, top } = box.getBoundingClientRect()
    return [box.scrollWidth, document.elementFromPoint(right - 5, top + 20)?.localName]
  })
  expect(seen).toEqual([2000, 'rect'])
})
test('long words of a name or a source never make the page wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 500 })
  await open(page, '')
  for (const each of [
    '\u1100\ud7b0',
    'క్',
    'ಕ್',
    'ക്',
    'ক্',
    'क्',
    '\uff9e',
    '👩\u200d',
    'a\u200d',
    '\u{1f3fd}',
    '\u1100',
    '\u{13000}\u{13430}',
  ]) {
    const words = each.repeat(600)
    const wide = await page.evaluate((words) => {
      const main = document.querySelector('main')!
      main.innerHTML =
        '<ubc-diagram><p class="ubc-describe"></p><details class="ubc-words" open><summary></summary><ol><li></li></ol></details></ubc-diagram><ubc-diagram><span class="ubc-problem"><code class="ubc-source ubc-alone"></code></span></ubc-diagram>'
      for (const part of main.querySelectorAll('.ubc-describe, summary, li, code')) part.textContent = words // not cleaned: this is the wall
      return document.documentElement.scrollWidth
    }, words)
    expect(wide, JSON.stringify(each)).toBe(320)
  }
})
