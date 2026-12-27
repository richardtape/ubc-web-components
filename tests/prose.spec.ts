import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { contrast, spacing } from './look.ts'
import { adjust, axe, checkExamples, settle, sideways, visit } from './pages.ts'

const reading = 'examples/prose/reading.html'
const parts = [
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'blockquote',
  'q',
  'code',
  'pre',
  'kbd',
  'img',
  'figure',
  'figcaption',
  'hr',
  'mark',
  'del',
  'aside.callout',
  'aside.callout.warn',
]

const styles = (page: Page, selector: string, ...names: string[]) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, names) => names.map((name) => getComputedStyle(el).getPropertyValue(name)), names)

checkExamples([reading, 'examples/prose/feedback.html'])

test('the reading has every part, with lists three deep and a table that scrolls in its own box', async ({ page }) => {
  await visit(page, reading, 320)
  for (const part of [...parts, 'ul ul ul', '.table-scroll > table'])
    expect(await page.locator(part).count(), part).toBeGreaterThan(0)
  expect(await page.locator('.table-scroll').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0)
  expect(await page.locator('img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(720)
})

test('no sideways scroll at 320 px, also with the text spacing of 1.4.12 and one word of 2,000 characters', async ({
  page,
}) => {
  await visit(page, reading, 320, 640)
  expect(await sideways(page)).toBe(0)
  await page.evaluate(() => {
    for (const el of document.querySelectorAll(
      'h1, h2, h3, h4, h5, h6, p, li, dt, dd, blockquote, q, code, kbd, figcaption, mark, del',
    ))
      el.append('w'.repeat(2000))
  })
  expect(await sideways(page)).toBe(0)
  await adjust(page, spacing)
  expect(await sideways(page)).toBe(0)
  // Code goes to a new line, so it is no extra stop for the keyboard.
  expect(await page.locator('pre').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('axe finds nothing, in light and in dark', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await visit(page, reading)
    expect(await axe(page), colorScheme).toEqual([])
  }
})

test('it looks the same with the scripts blocked', async ({ page }) => {
  await visit(page, reading)
  const withScripts = await page.screenshot({ fullPage: true })
  await page.unroute('http://ubc.test/**')
  await visit(page, reading, 1440, 900, false)
  expect(await page.evaluate(() => customElements.get('ubc-app'))).toBeUndefined()
  expect((await page.screenshot({ fullPage: true })).equals(withScripts)).toBe(true)
})

test('an app rule with one class wins over every prose rule', async ({ page }) => {
  await visit(page, reading)
  // In the same layer, so only the weight of the selectors decides. An app has its rules outside the layer, and those always win.
  const wanted = {
    'margin-top': '7px',
    'margin-bottom': '7px',
    'padding-left': '7px',
    'max-width': '777px',
    'font-size': '17px',
    color: 'rgb(1, 2, 3)',
    'background-color': 'rgb(4, 5, 6)',
    'border-left-width': '5px',
  }
  await adjust(
    page,
    `@layer ubc { .own { ${Object.entries({ ...wanted, 'border-left-style': 'solid' })
      .map(([name, value]) => `${name}: ${value}`)
      .join(';')} } }`,
  )
  const wrong = await page.evaluate(
    ([parts, wanted]) =>
      parts.flatMap((part) =>
        [...document.querySelectorAll(part)].flatMap((el) => {
          el.classList.add('own')
          const style = getComputedStyle(el)
          return Object.entries(wanted)
            .filter(([name, value]) => style.getPropertyValue(name) !== value)
            .map(([name]) => `${part} ${name}: ${style.getPropertyValue(name)}`)
        }),
      ),
    [parts, wanted] as const,
  )
  expect(wrong).toEqual([])
})

test('forced colours: a quote, a callout and code each keep an edge or an indent', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, reading)
  const back = (await styles(page, 'body', 'background-color'))[0]
  for (const part of ['blockquote', '.callout', '.callout.warn', 'pre', 'kbd']) {
    const [width, line, color] = await styles(page, part, 'border-left-width', 'border-left-style', 'border-left-color')
    expect(parseFloat(width!), part).toBeGreaterThanOrEqual(1)
    expect(line, part).toBe('solid')
    expect(color, part).not.toBe(back)
    expect(color, part).not.toMatch(/^rgba\(.*, 0\)$/)
  }
  expect((await styles(page, 'mark', 'background-color'))[0], 'a mark').not.toBe(back)
})

test('check-theme tests text, muted, action and bad on code and on a callout', ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'the command chooses its own browser')
  const sheet = join(mkdtempSync(join(tmpdir(), 'prose-')), 'own.css')
  for (const [value, where] of [
    ['--ubc-code-background', 'code'],
    ['--ubc-callout-background', 'a callout'],
  ]) {
    writeFileSync(sheet, `:root { ${value}: #777777 }`)
    const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/check-theme.ts', sheet], {
      cwd: join(import.meta.dirname, '..'),
      encoding: 'utf8',
    })
    expect(status).toBe(1)
    for (const what of ['words', 'muted words', 'a link', 'bad news'])
      expect(stdout + stderr).toContain(`${what} on ${where}`)
  }
})

test('each named value changes its part, and a line of text is never wider than its value', async ({ page }) => {
  await visit(page, reading)
  await adjust(
    page,
    `:root { --ubc-prose-width: 300px; --ubc-code-font: serif; --ubc-code-background: rgb(1, 1, 1); --ubc-quote-edge: rgb(2, 2, 2);
    --ubc-callout-background: rgb(3, 3, 3); --ubc-callout-edge: rgb(4, 4, 4) }`,
  )
  const widths = await page
    .locator('p, li, dd, blockquote, pre, figure, hr, .callout')
    .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width))
  expect(Math.max(...widths)).toBeLessThanOrEqual(300)
  expect(await styles(page, 'p > code', 'font-family', 'background-color')).toEqual(['serif', 'rgba(0, 0, 0, 0)']) // the background is for pre alone
  expect(await styles(page, 'pre', 'background-color')).toEqual(['rgb(1, 1, 1)'])
  expect(await styles(page, 'pre > code', 'font-family')).toEqual(['serif'])
  expect(await styles(page, 'blockquote', 'border-left-color')).toEqual(['rgb(2, 2, 2)'])
  expect(await styles(page, '.callout', 'background-color', 'border-left-color')).toEqual([
    'rgb(3, 3, 3)',
    'rgb(4, 4, 4)',
  ])
})

test('lists that are not text keep their own look: links in ubc-app, and cards that the server wrote', async ({
  page,
}) => {
  await visit(page, 'examples/app/everything.html', 1440, 900, false)
  expect(await styles(page, '[slot="nav"] li:last-child', 'margin-top', 'padding-left', 'list-style-type')).toEqual([
    '0px',
    '0px',
    'none',
  ])
  await page.locator('ubc-app').evaluate((el) => {
    el.innerHTML = '<ubc-cards><ul><li>One</li><li>Two</li></ul></ubc-cards>'
  })
  expect(await styles(page, 'ubc-cards li:last-child', 'margin-top', 'max-width')).toEqual(['0px', 'none'])
})

test('paragraphs in an item of a list have a space between them, and none at its start or its end', async ({
  page,
}) => {
  await visit(page, reading)
  const list = (items: string) =>
    page.evaluate((items) => {
      document.querySelector('main')!.innerHTML = `<p>Before</p><ul>${items}</ul><p>After</p>`
      // The space between each line of text and the next one.
      const lines = [...document.querySelectorAll('main > p, li, li > p')]
        .flatMap((el) => [...el.childNodes])
        .filter((node) => node.nodeType === 3 && node.textContent!.trim())
        .map((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getBoundingClientRect().top
        })
        .sort((a, b) => a - b)
      return lines.slice(1).map((top, i) => top - lines[i]!)
    }, items)
  const [before, between, after] = await list('<li>One</li><li>Two</li>')
  /** The same spaces, to 1 px: a line can start at a part of a pixel. */
  const expectSame = (found: (number | undefined)[]) => {
    for (const [i, space] of [before, between, after].entries())
      expect(Math.abs(found[i]! - space!), `space ${i}: ${found[i]} and ${space}`).toBeLessThanOrEqual(1)
  }
  const oneLine = await page
    .locator('li')
    .first()
    .evaluate((el) => el.getBoundingClientRect().height)
  // As the Markdown reader writes it: words, then paragraphs.
  const [start, first, second, next, , , end] = await list(
    '<li>One<p>More</p><p>Last</p></li><li>Two<p>More</p><p>Last</p></li>',
  )
  expectSame([start, next, end])
  for (const space of [first!, second!]) expect(Math.abs(space - oneLine - 8)).toBeLessThanOrEqual(1)
  // As other tools write it: paragraphs alone.
  const [start2, first2, next2, , end2] = await list('<li><p>One</p><p>Last</p></li><li><p>Two</p><p>Last</p></li>')
  expectSame([start2, next2, end2])
  expect(Math.abs(first2! - oneLine - 8)).toBeLessThanOrEqual(1)
})

/** Puts HTML in the page of the reading, in the place of its text. */
const write = (page: Page, html: string) =>
  page.evaluate((html) => {
    document.body.innerHTML = html
  }, html)

/** The contrast of the words of an element with all that is painted behind them. */
const contrastOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      const colours: string[] = [getComputedStyle(el).color]
      for (
        let each: Element | null = el;
        each;
        each = each.assignedSlot ?? each.parentElement ?? (each.getRootNode() as ShadowRoot).host ?? null
      )
        colours.unshift(...[getComputedStyle(each).backgroundColor])
      colours.splice(colours.length - 1, 1)
      const paint = (all: string[]) => {
        for (const colour of all) {
          canvas.fillStyle = colour
          canvas.fillRect(0, 0, 1, 1)
        }
        return `rgb(${[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ')})`
      }
      // From the page to the element, then its words.
      const behind = paint(colours)
      return [behind, paint([getComputedStyle(el).color])] as const
    })
    .then(([behind, words]) => contrast(behind, words))

test('code, small headings, removed words and captions are easy to read on a button, a choice, a header and a colour of an app', async ({
  page,
}) => {
  const parts = '<code>x = 1</code> <del>old</del>'
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await visit(page, reading)
    await write(
      page,
      `<ubc-app name="Quiz"><a slot="nav" href="#a" class="in nav">${parts}</a>
      <button class="in button">${parts}</button><button class="in danger">${parts}</button>
      <ubc-choice><fieldset><legend>Which?</legend><label class="in choice"><input type="radio" name="a" checked> ${parts}</label></fieldset></ubc-choice>
      <div class="in banner">${parts}<h4>Small</h4><h6>Smaller</h6><pre>x = 1</pre><figure><pre><code>x</code></pre><figcaption>Caption</figcaption></figure><kbd>A</kbd></div>
      <p><mark class="in mark"><a href="#a">A link</a></mark></p>
      <p slot="footer" class="in footer">${parts}</p></ubc-app>`,
    )
    await adjust(page, '.banner { background: #00796b; color: #ffffff }')
    for (const place of ['nav', 'button', 'danger', 'choice', 'banner', 'mark', 'footer'])
      for (const part of await page
        .locator(`.in.${place} > *:not(input, figure), .in.${place} > figure > *`)
        .evaluateAll((all) =>
          all.map((el, i) => {
            el.id = `${el.closest('.in')!.classList[1]}-${i}`
            return el.id
          }),
        ))
        expect(await contrastOf(page, `#${part}`), `${part}, ${colorScheme}`).toBeGreaterThanOrEqual(4.5)
  }
})

const brands =
  `0055b7 002145 00703c c8102e e4002b f47920 ffc72c ffe600 78be20 00796b 009688 00bcd4 40b4e5 1976d2 3f51b5 6a1b9a 9c27b0 e91e63 ff00ff 767676 cccccc
  000000 ffffff 795548 2e7d32 00ff00 0000ff 0d6efd 198754 dc3545 6b7280 c2410c 7c3aed 2563eb 059669`
    .split(/\s+/)
    .map((hex) => `#${hex}`)

test('code in a line has the contrast of the words around it, with any brand and on any colour of an app', async ({
  page,
}) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await visit(page, reading)
    await write(
      page,
      `<ubc-message kind="info"><p><a href="#a">A link <code id="link">x</code></a></p></ubc-message>
      <p class="brand">Words <code id="brand">x</code></p><div class="brand"><pre id="pre">x</pre></div>`,
    )
    await settle(page) // the message draws its surface
    for (const brand of brands) {
      await adjust(page, `:root { --ubc-color-brand: ${brand} } .brand { background: ${brand}; color: #ffffff }`)
      for (const [code, around] of [
        ['#link', 'a'],
        ['#brand', 'p.brand'],
      ] as const)
        expect(await contrastOf(page, code), `${code}, ${brand}, ${colorScheme}`).toBe(await contrastOf(page, around))
      // The words and the box of pre are both ours.
      expect(await contrastOf(page, '#pre'), `pre, ${brand}, ${colorScheme}`).toBeGreaterThanOrEqual(7)
    }
  }
})

test('code in a line has no box, and pre has one that shows on the page, on a surface and in a callout', async ({
  page,
}) => {
  await visit(page, reading)
  await write(
    page,
    '<p>A <code class="line">x</code></p><pre>x</pre><aside class="callout"><pre>x</pre></aside><ubc-message kind="info"><pre>x</pre></ubc-message>',
  )
  expect(await styles(page, '.line', 'background-color', 'padding-left', 'border-left-width')).toEqual([
    'rgba(0, 0, 0, 0)',
    '0px',
    '0px',
  ])
  for (const place of ['body', '.callout', 'ubc-message']) {
    const [width, colour] = await styles(page, `${place} > pre`, 'border-left-width', 'border-left-color')
    expect(width, place).toBe('1px')
    expect(colour, place).not.toMatch(/^rgba\(.*, 0\)$/)
  }
})

test('each level of heading looks different from the next one, in every theme, and keeps the weight of the theme', async ({
  page,
}) => {
  await visit(page, reading)
  await write(page, [1, 2, 3, 4, 5, 6].map((level) => `<h${level}>Heading</h${level}>`).join(''))
  for (const theme of [
    '',
    ...themes.map((name) => readFileSync(join(import.meta.dirname, `../examples/themes/${name}.css`), 'utf8')),
    ':root { --ubc-heading-weight: bold }',
  ]) {
    await adjust(page, theme)
    const looks = await Promise.all(
      [1, 2, 3, 4, 5, 6].map((level) => styles(page, `h${level}`, 'font-size', 'font-style', 'font-weight')),
    )
    for (let i = 1; i < 6; i++)
      expect(looks[i]!.slice(0, 2), `h${i} and h${i + 1}, ${theme.slice(0, 60)}`).not.toEqual(looks[i - 1]!.slice(0, 2))
    expect(new Set(looks.slice(1).map(([, , weight]) => weight)).size, theme.slice(0, 60)).toBe(1)
  }
  expect((await styles(page, 'h6', 'font-weight'))[0]).toBe('700')
})

test('groups of terms have a space between them', async ({ page }) => {
  await visit(page, reading)
  await write(page, '<dl><div><dt>A</dt><dd>One</dd></div><div><dt>B</dt><dd>Two</dd></div></dl>')
  expect(await styles(page, 'dl > div:first-child > dd', 'margin-bottom')).toEqual(['13.5px']) // 0.75em
  expect(await styles(page, 'dl > div:last-child > dd', 'margin-bottom')).toEqual(['0px'])
})

test('a quotation, code or a figure with a class is as wide as its place', async ({ page }) => {
  await visit(page, reading)
  await write(
    page,
    '<pre class="a">x</pre><figure class="a">x</figure><blockquote class="a">x</blockquote><pre>x</pre><figure>x</figure><blockquote>x</blockquote><aside class="callout">x</aside>',
  )
  for (const tag of ['pre', 'figure', 'blockquote']) {
    expect(await styles(page, `${tag}.a`, 'max-width'), tag).toEqual(['none'])
    expect((await styles(page, `${tag}:not(.a)`, 'max-width'))[0], tag).not.toBe('none')
  }
  expect((await styles(page, '.callout', 'max-width'))[0]).not.toBe('none')
})

test('a list that belongs to the app keeps its shape: a row, a grid, and links in the header and the footer', async ({
  page,
}) => {
  await visit(page, reading)
  const items = '<li>One</li><li>Two</li><li>Three</li>'
  await write(
    page,
    `<ul class="row">${items}</ul><ul class="grid">${items.replaceAll('<li>', '<li><p>').replaceAll('</li>', '</p></li>')}</ul><nav><ul>${items}</ul></nav>
    <ubc-app name="Quiz"><ul slot="nav">${items}</ul><div slot="footer"><ul>${items}</ul></div></ubc-app>`,
  )
  await adjust(
    page,
    'ul { margin: 0; padding: 0; list-style: none } .row, nav ul, [slot] ul { display: flex } .grid { display: grid; grid-template-columns: repeat(3, 1fr) } .grid li { padding: 10px }',
  )
  for (const list of ['.row', '.grid', 'nav ul', '[slot="footer"] ul']) {
    const tops = await page
      .locator(`${list} > li`)
      .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top))
    expect(new Set(tops).size, list).toBe(1)
  }
  for (const list of ['.row', '.grid', 'nav ul', '[slot="nav"]', '[slot="footer"] ul'])
    expect(await styles(page, `${list} > li:last-child`, 'margin-top', 'max-width'), list).toEqual(['0px', 'none'])
  expect(await styles(page, '.grid p', 'margin-top')).toEqual(['0px'])
})

test('a picture keeps the height that it asks for, and its shape when it has a width', async ({ page }) => {
  await visit(page, reading)
  const size = async (html: string) => {
    await write(page, html)
    return page.locator('img').evaluate(async (img: HTMLImageElement) => {
      await img.decode()
      return [img.width, img.height]
    })
  }
  expect(await size('<img src="ice.svg" alt="" height="32">')).toEqual([64, 32])
  expect(await size('<div class="box"><img src="ice.svg" alt="" width="720" height="360"></div>')).toEqual([576, 288])
})

test('on a stage, a caption and small headings can be read from the back row', async ({ page }) => {
  for (const [width, height] of [
    [1024, 768],
    [1920, 1080],
  ] as const) {
    await visit(page, 'examples/stage/light.html', width, height)
    await page.locator('ubc-stage').evaluate((el) => {
      el.innerHTML =
        '<h1 slot="title">Ice</h1><div><h4>A</h4><h5>B</h5><h6>C</h6><figure><p>Words</p><figcaption>Caption</figcaption></figure></div>'
    })
    for (const part of ['h4', 'h5', 'h6', 'figcaption'])
      expect(parseFloat((await styles(page, part, 'font-size'))[0]!), `${part}, ${width}`).toBeGreaterThanOrEqual(24)
  }
})

test('the gaps between parts', async ({ page }) => {
  await visit(page, reading)
  const p = '<p>Words</p>',
    code = '<pre><code>x</code></pre>',
    quote = '<blockquote>Q</blockquote>',
    table = '<table><tr><td>T</td></tr></table>'
  const box = (html: string) => `<aside class="callout"><p><strong>Note</strong></p>${html}</aside>`
  // The gap is from the bottom of A to the top of B, or, inside a box, from B to the bottom of the box.
  for (const [what, html, a, b, gap] of [
    ['paragraph, paragraph', `${p}<p class="b">B</p>`, 'p', '.b', 16],
    ['paragraph, list', `${p}<ul><li>One</li></ul>`, 'p', 'ul', 16],
    ['list, paragraph', `<ul><li>One</li></ul>${p}`, 'ul', 'p', 16],
    ['paragraph, code', `${p}${code}`, 'p', 'pre', 24],
    ['code, paragraph', `${code}${p}`, 'pre', 'p', 24],
    ['paragraph, quotation', `${p}${quote}`, 'p', 'blockquote', 24],
    ['paragraph, figure', `${p}<figure>${p}</figure>`, 'p', 'figure', 24],
    ['paragraph, callout', `${p}${box(p)}`, 'p', '.callout', 24],
    ['paragraph, line', `${p}<hr>`, 'p', 'hr', 40],
    ['paragraph, h2', `${p}<h2>H</h2>`, 'p', 'h2', 40],
    ['paragraph, h4', `${p}<h4>H</h4>`, 'p', 'h4', 24],
    ['h4, paragraph', `<h4>H</h4>${p}`, 'h4', 'p', 8],
    ['the title of a callout, its words', box('<p class="b">B</p>'), '.callout > p', '.b', 4],
  ] as const) {
    await write(page, `<main>${html}</main>`)
    const found = await page.evaluate(
      ([a, b]) =>
        document.querySelector(b)!.getBoundingClientRect().top -
        document.querySelector(a)!.getBoundingClientRect().bottom,
      [a, b] as const,
    )
    expect(Math.round(found), what).toBe(gap)
  }
  // The last part of a box adds no space of its own.
  for (const [what, open, close, space] of [
    ['a callout', '<aside class="callout box"><p>Note</p>', '</aside>', 16],
    ['a quotation', '<blockquote class="box">', '</blockquote>', 0],
    ['a cell', '<table><tr><td class="box">', '</td></tr></table>', 13],
  ] as const)
    for (const [last, html] of Object.entries({
      p,
      list: '<ul><li>One</li></ul>',
      code,
      quote,
      table,
      terms: '<dl><dt>A</dt><dd>B</dd></dl>',
      figure: `<figure>${p}</figure>`,
    })) {
      await write(page, `<main>${open}${html}${close}</main>`)
      const [top, bottom] = await page.evaluate(() => {
        const box = document.querySelector('.box')!,
          last = box.lastElementChild!
        return [
          last.getBoundingClientRect().top - box.getBoundingClientRect().top,
          box.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom,
        ]
      })
      expect(Math.abs(bottom - space), `${last}, the last part of ${what}: ${bottom}`).toBeLessThanOrEqual(1)
      if (what === 'a cell')
        expect(Math.abs(top - space), `${last}, the first part of ${what}: ${top}`).toBeLessThanOrEqual(1)
    }
})

test('code goes from left to right in a page that goes from right to left', async ({ page }) => {
  await visit(page, reading)
  await write(
    page,
    '<main dir="rtl"><p>نص <code class="line">f(x):</code></p><pre><code>def f(x):</code></pre><pre class="words">نص</pre></main>',
  )
  expect(await styles(page, '.line', 'direction', 'unicode-bidi')).toEqual(['ltr', 'isolate'])
  const left = await page.locator('pre > code').evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el.firstChild!)
    return range.getBoundingClientRect().left - el.getBoundingClientRect().left
  })
  expect(left).toBeLessThanOrEqual(1)
  expect(await styles(page, '.words', 'direction')).toEqual(['rtl']) // words with no <code> can be a poem
})

test('on paper, a mark keeps its colour and code keeps an edge', async ({ page }) => {
  await visit(page, reading)
  await page.emulateMedia({ media: 'print' })
  expect(await styles(page, 'mark', 'print-color-adjust')).toEqual(['exact'])
  expect((await styles(page, 'pre', 'border-left-color'))[0]).not.toMatch(/rgba\(.*, 0\)/)
})

test('only an aside is a callout, because an app can have a class of that name', async ({ page }) => {
  await visit(page, reading)
  await write(page, '<div class="callout">An app</div>')
  expect(await styles(page, '.callout', 'padding-left', 'border-left-width', 'background-color')).toEqual([
    '0px',
    '0px',
    'rgba(0, 0, 0, 0)',
  ])
})

test('a join code has no background and no space around it', async ({ page }) => {
  for (const [path, code] of [
    ['examples/app/presenter.html', 'code.join-code'],
    ['examples/themes/default/projector.html', '[slot="aside"] code'],
  ] as const) {
    await visit(page, path)
    expect(await styles(page, code, 'background-color', 'padding-left', 'border-left-width'), path).toEqual([
      'rgba(0, 0, 0, 0)',
      '0px',
      '0px',
    ])
  }
})

test('the examples show no filler and no numbers in front of headings', () => {
  for (const path of [reading, 'examples/prose/feedback.html'])
    expect(readFileSync(path, 'utf8')).not.toMatch(/lorem|<h\d>\d/i)
})
