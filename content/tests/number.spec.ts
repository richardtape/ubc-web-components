import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { notAllowed, numberOf } from '../../src/content/safe.ts'
import { open } from './open.ts'

const { draw, drawIn, formula }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
type Drawn = HTMLElement & { source: string }

/** The HTML that a look needs, exactly. */
const numbered = (number: string, inside: string) =>
  `<span class="ubc-equation"><span class="ubc-number"><span class="ubc-word" lang="en">Equation </span>${number}</span>${inside}</span>`
const line = (math: string) => `<span class="ubc-scroll"><span class="ubc-line">${math}</span></span>`
const x = line('<math display="block"><semantics><mrow><mtext>x</mtext></mrow></semantics></math>')
/** An `id` that we made has a mark, so a clone and a saved page know it as ours. */
const made = (number: string) => ` id="equation-${number}" data-ubc-id="equation-${number}"`
const f = (number: string, source = 'x', more = '') =>
  `<ubc-formula block number="${number}"${more}>${source}</ubc-formula>`
const tall = '<p class="tall">Words</p>'.repeat(60)

/** What each shadow root shows, as HTML. */
const drawn = (page: Page) =>
  page.locator('ubc-formula').evaluateAll((all) => all.map((each) => each.shadowRoot!.querySelector('span')!.innerHTML))
const ids = (page: Page) => page.locator('ubc-formula').evaluateAll((all) => all.map((each) => each.getAttribute('id')))
const allDrawn = (page: Page, count: number) =>
  expect(page.locator('ubc-formula .ubc-equation, ubc-formula math:not(.ubc-equation *)')).toHaveCount(count)
/** How far the element is from the top of the window. */
const top = (page: Page, tag = 'ubc-formula') =>
  page
    .locator(tag)
    .last()
    .evaluate((each) => Math.round(each.getBoundingClientRect().top))

test.describe('on a server', () => {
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

  test('formula writes the id, the number, the look and the HTML of an equation', async () => {
    expect(await formula('x', { block: true, number: '2.2', look: 'board' })).toBe(
      `<ubc-formula block="" number="2.2" look="board"${made('2.2')}>${numbered('2.2', x)}</ubc-formula>`,
    )
    expect(await formula('x', { block: true })).toBe(
      `<ubc-formula block=""><span class="ubc-equation">${x}</span></ubc-formula>`,
    )
    expect(await formula('x')).toBe(
      '<ubc-formula><math><semantics><mrow><mtext>x</mtext></mrow></semantics></math></ubc-formula>',
    )
    expect(said).toEqual([])
  })

  test('the words for a screen reader come after the equation', async () => {
    expect((await draw('formula', 'x', { block: true, describe: 'an x' })).html).toBe(
      `<span class="ubc-equation">${x}</span><span class="ubc-voice">an x</span>`,
    )
  })

  test('a wrong source has its number too, whatever is wrong', async () => {
    for (const source of ['!bad', '!throw', '!nothing', '!style', '', 'x'.repeat(2001)]) {
      const { html, ok, number } = await draw('formula', source, { block: true, number: '2.2' })
      expect([ok, number]).toEqual([false, '2.2'])
      expect(html.startsWith(numbered('2.2', '<span class="ubc-problem">').slice(0, -'</span>'.length)), html).toBe(
        true,
      )
      expect(html.endsWith('</span></span>')).toBe(true)
      expect(notAllowed(html)).toEqual([])
    }
    expect((await draw('formula', '!bad')).html).toMatch(/^<span class="ubc-problem">/)
  })

  test('a \\tag gives the same HTML and the same id, and the attribute wins', async () => {
    const tagged = await draw('formula', '!tagged 2.2', { block: true })
    expect(tagged.html).toBe(numbered('2.2', line('<math><semantics><mi>t</mi></semantics></math>')))
    expect(tagged.number).toBe('2.2')
    expect(await formula('!tagged 2.2', { block: true })).toBe(
      `<ubc-formula block=""${made('2.2')}>${tagged.html}</ubc-formula>`,
    )
    expect(await draw('formula', '!tagged 9', { block: true, number: '2.2' })).toEqual(tagged)
    expect((await draw('formula', '!bad-tagged 2.2', { block: true })).number).toBe('2.2')
  })

  test('a number is short, and only letters, digits, points, dashes and primes', () => {
    for (const good of ['2.2', '1', 'A.1', '2-3', '2.2′', 'é1', '٣', '1'.repeat(12)]) expect(numberOf(good)).toBe(good)
    expect([numberOf(' 2.2\n'), numberOf(2.5), numberOf(0)]).toEqual(['2.2', '2.5', '0'])
    for (const bad of [
      '',
      ' ',
      '<b>',
      '1'.repeat(13),
      '.1',
      '-1',
      '2 2',
      '2"',
      "2'",
      '2&2',
      '2\u202e2',
      '2\n2',
      'a\u0301',
      '\u3164',
      '1\u115f',
      '\u0e33',
      '1\u1161',
      '\ufe7c',
      '\u200b',
      '1\u200d2',
      '\ud800',
      '█',
      null,
      undefined,
      NaN,
      {},
      [],
      ['2.2'],
      true,
      Symbol('a'),
      { toString: () => '2.2' },
    ])
      expect(numberOf(bad), String(bad)).toBe('')
  })

  test('a hostile number shows nothing, and warns, from an attribute and from a \\tag', async () => {
    for (const bad of ['<b>', '1'.repeat(13), '"><script>a()</script>', '2\u31642', '$&', '2\u202e2'])
      for (const [source, number] of [
        ['x', bad],
        [`!tagged ${bad}`, undefined],
      ] as const) {
        if (source.includes('\u202e')) continue // `draw` takes it out of a source
        const { html, ok, warnings, number: shown } = await draw('formula', source, { block: true, number })
        expect([ok, shown, warnings.length], bad).toEqual([true, undefined, 1])
        expect(html).not.toContain('ubc-number')
        expect(warnings[0]).toContain('a number that we cannot show')
        expect(warnings[0]).not.toContain('\u202e')
      }
    expect(await formula('x', { block: true, number: '"><b>' })).toMatch(
      /^<ubc-formula block=""><span class="ubc-equation"><span class="ubc-scroll">/,
    )
  })

  test('a bad number leaves the one of a \\tag, and an empty one says nothing', async () => {
    expect((await draw('formula', '!tagged 2.2', { block: true, number: '<b>' })).number).toBe('2.2')
    expect((await draw('formula', 'x', { block: true, number: '' })).warnings).toEqual([])
  })

  test('a number or a look without block does nothing, and warns', async () => {
    expect(await formula('x', { number: '3.1', look: 'board' })).toBe(await formula('x'))
    expect(said).toEqual([
      expect.stringMatching(/has a number, but no block/),
      expect.stringMatching(/has a look, but no block/),
    ])
    expect((await draw('formula', '!tagged 2.2')).html).toBe('<math><semantics><mi>t</mi></semantics></math>')
  })

  test('a look is one of three names, in any case', async () => {
    expect(await formula('x', { block: true, look: ' Board ' as never })).toContain(' look="board"')
    expect(said).toEqual([])
    for (const look of ['center', 'toString', 'board lines'])
      expect(await formula('x', { block: true, look: look as never })).not.toContain('look')
    expect(said).toHaveLength(3)
    expect(said[0]).toContain('look="center"')
    expect(said[0]).toContain('lines, textbook or board')
  })

  test('a molecule and a diagram have no number', async () => {
    const { html, number, warnings } = await draw('diagram', 'A', { name: 'n', number: '2.2', block: true })
    expect([html.includes('ubc-number'), number, warnings]).toEqual([false, undefined, []])
  })

  test('drawIn keeps the number and the look, and writes the number and the id', async () => {
    expect(await drawIn('<p>a</p><ubc-formula block number="2.2" look="board">x</ubc-formula>')).toBe(
      `<p>a</p><ubc-formula block number="2.2" look="board"${made('2.2')}>${numbered('2.2', x)}</ubc-formula>`,
    )
    expect(await drawIn('<ubc-formula block look="Board " id="mine" number="2.2">x</ubc-formula>')).toMatch(
      /^<ubc-formula block look="board" id="mine" number="2.2"><span/,
    )
    expect(await drawIn('<ubc-formula block>!tagged 7</ubc-formula>')).toMatch(
      /^<ubc-formula block id="equation-7" data-ubc-id="equation-7"><span/,
    )
    expect(await drawIn('<ubc-formula number="7">x</ubc-formula>')).toMatch(/^<ubc-formula number="7"><math/)
    const once = await drawIn('<ubc-formula block number="2.2">x</ubc-formula>')
    expect(await drawIn(once)).toBe(once)
  })

  test('drawIn gives an id once in a text, and warns', async () => {
    const one = '<ubc-formula block number="4.4">x</ubc-formula>'
    expect((await drawIn(one + one)).match(/ id="equation-4.4"/g)).toHaveLength(1)
    expect(said).toEqual([expect.stringMatching(/4\.4/)])
    expect((await drawIn(`${one}<h2 id="equation-4.4">b</h2>`)).match(/ id="equation-4.4"/g)).toHaveLength(1)
  })

  test('drawIn looks at all numbers first: the attribute, then the first, and an id of the author stays', async () => {
    const idsIn = async (html: string) =>
      [...(await drawIn(html)).matchAll(/<(?:ubc-formula|h2)([^>]*)>/g)].map(
        ([, all = '']) => / id="([^"]*)"/.exec(all)?.[1] ?? '',
      )
    const tagged = '<ubc-formula block>!tagged 1</ubc-formula>'
    expect(await idsIn(tagged + f('1') + f('1'))).toEqual(['', 'equation-1', ''])
    expect(await idsIn(tagged + tagged)).toEqual(['equation-1', ''])
    expect(await idsIn(`<ubc-formula number="1">x</ubc-formula>${f('&lt;b&gt;')}${tagged}`)).toEqual([
      '',
      '',
      'equation-1',
    ])
    expect(await idsIn(f('1') + f('2', 'x', ' id="equation-1"') + '<h2 id="equation-3">a</h2>' + f('3'))).toEqual([
      '',
      'equation-1',
      'equation-3',
      '',
    ])
    // It was in a page, and has an id of ours from there.
    expect(await idsIn(f('2', 'x', made('1')) + f('1'))).toEqual(['equation-2', 'equation-1'])
    for (const tag of ['molecule', 'diagram'])
      expect(
        (await drawIn(`<ubc-${tag} name="n" id="equation-1">C</ubc-${tag}>${f('1')}`)).match(/ id="equation-1"/g),
        tag,
      ).toHaveLength(1)
    const once = await drawIn(f('1'))
    expect(await idsIn(f('1') + once)).toEqual(['', 'equation-1'])
  })

  test('an element that stays as source holds no id', async () => {
    const many = '<ubc-diagram name="n">!raw ' + '&lt;b&gt;a&lt;/b&gt;'.repeat(700) + '</ubc-diagram>'
    const html = await drawIn(many.repeat(31) + f('1'))
    expect(html.endsWith(f('1'))).toBe(true)
  })

  test('drawIn warns about a wrong look', async () => {
    expect(await drawIn('<ubc-formula block look="middle">x</ubc-formula>')).toMatch(
      /^<ubc-formula block look="middle"><span/,
    )
    expect(said).toEqual([expect.stringContaining('look="middle"')])
  })

  // 10,000 and not 8,000 since 2026-12-24: the settings of maths, molecules and diagrams are all in it. Each kind keeps its share.
  test('content.js is at most 10,000 bytes, and has nothing of safe.ts', () => {
    const script = readFileSync(new URL('./dist/content/content.js', import.meta.url))
    expect(gzipSync(script, { level: 9 }).length).toBeLessThan(10_000)
    expect(script.toString()).not.toContain('mprescripts')
  })
})

test('the browser makes the HTML of the server, and the element gets the id', async ({ page }) => {
  const { said } = await open(
    page,
    `<ubc-formula block number="2.2">x</ubc-formula><ubc-formula block>!tagged 2.3</ubc-formula><ubc-formula block number="2.4">!bad</ubc-formula><ubc-formula block id="mine" number="2.5">x</ubc-formula><ubc-formula block>x</ubc-formula>`,
  )
  await allDrawn(page, 5)
  await expect.poll(() => ids(page)).toEqual(['equation-2.2', 'equation-2.3', 'equation-2.4', 'mine', null])
  const { html: wrong } = await draw('formula', '!bad', { block: true, number: '2.4' })
  expect(await drawn(page)).toEqual([
    numbered('2.2', x),
    numbered('2.3', line('<math><semantics><mi>t</mi></semantics></math>')),
    wrong,
    numbered('2.5', x),
    `<span class="ubc-equation">${x}</span>`,
  ])
  expect(said).toEqual([])
})

test('the second element with a number gets no id, and warns', async ({ page }) => {
  const { said } = await open(
    page,
    `<h2 id="equation-1">One</h2>${'<ubc-formula block number="2.2">x</ubc-formula>'.repeat(2)}<ubc-formula block>!tagged 1</ubc-formula>`,
  )
  await allDrawn(page, 3)
  await expect.poll(() => ids(page)).toEqual(['equation-2.2', null, null])
  expect(said).toEqual([expect.stringContaining('equation-2.2'), expect.stringContaining('equation-1')])
})

test('the same from the server: the second loses its id, and warns', async ({ page }) => {
  const { said } = await open(page, (await formula('x', { block: true, number: '2.2' })).repeat(2))
  await expect.poll(() => said.length).toBe(1)
  await expect.poll(() => ids(page)).toEqual(['equation-2.2', null])
  await expect(page.locator('math')).toHaveCount(2)
})

test('another number changes the id, and no number takes it away', async ({ page }) => {
  await open(page, '<ubc-formula block number="1">x</ubc-formula>' + (await formula('!tagged 2', { block: true })))
  await allDrawn(page, 2)
  await page.locator('ubc-formula').evaluateAll(([first, second]) => {
    first!.setAttribute('number', '3')
    ;(second as Drawn).source = '!tagged 4'
  })
  await expect.poll(() => ids(page)).toEqual(['equation-3', 'equation-4'])
  await page.locator('ubc-formula').evaluateAll(([first, second]) => {
    first!.removeAttribute('number')
    ;(second as Drawn).source = 'x'
  })
  await expect.poll(() => ids(page)).toEqual([null, null])
  await expect(page.locator('.ubc-number')).toHaveCount(0)
})

test('a wrong number or look, or one without block, warns in the page', async ({ page }) => {
  const { said } = await open(
    page,
    `<ubc-formula block number="&lt;b&gt;">x</ubc-formula><ubc-formula block number="1234567890123">x</ubc-formula><ubc-formula number="2.2">x</ubc-formula><ubc-formula look="board">x</ubc-formula><ubc-formula block look="center">x</ubc-formula>`,
  )
  await allDrawn(page, 5)
  await expect(page.locator('.ubc-number, b')).toHaveCount(0)
  await expect.poll(() => ids(page)).toEqual([null, null, null, null, null])
  expect(said.filter((each) => each.includes('cannot show'))).toHaveLength(2)
  expect(said.filter((each) => each.includes('but no block'))).toHaveLength(2)
  expect(said.filter((each) => each.includes('lines, textbook or board'))).toHaveLength(1)
  expect(said).toHaveLength(5)
})

test('in a shadow root of an app, and taken out before its drawing comes, nothing breaks', async ({ page }) => {
  const { said } = await open(page, '<div></div>')
  await page.evaluate(async () => {
    const root = document.querySelector('div')!.attachShadow({ mode: 'open' })
    root.innerHTML = '<ubc-formula block number="1">x</ubc-formula><ubc-formula block number="1">x</ubc-formula>'
    const out = Object.assign(document.createElement('ubc-formula'), { textContent: '!slow 300 !x' })
    for (const name of ['block', 'number']) out.setAttribute(name, '5')
    document.querySelector('main')!.append(out)
    await new Promise((done) => setTimeout(done, 150))
    out.remove()
    await new Promise((done) => setTimeout(done, 400))
  })
  expect(await page.locator('div').evaluate((each) => [...each.shadowRoot!.children].map(({ id }) => id))).toEqual([
    'equation-1',
    '',
  ])
  expect(said).toEqual([expect.stringContaining('equation-1')])
})

test('a look gets its exact name, and a wrong one stays unread', async ({ page }) => {
  await open(
    page,
    `<div data-formulas="textbook"><ubc-formula block look="Board ">x</ubc-formula><ubc-formula block look="center">x</ubc-formula></div>${(await formula('x', { block: true })).replace('block=""', 'block="" look="LINES"')}`,
  )
  await expect
    .poll(() => page.locator('ubc-formula').evaluateAll((all) => all.map((each) => each.getAttribute('look'))))
    .toEqual(['board', 'center', 'lines'])
})

for (const from of ['server', 'browser'])
  test(`a new look draws nothing again, and says that the size is new: ${from}`, async ({ page }) => {
    await open(page, from === 'server' ? await formula('x', { block: true }) : '<ubc-formula block>x</ubc-formula>', {
      block: /woff2/,
    })
    await allDrawn(page, 1)
    const heard = await page.locator('ubc-formula').evaluate(async (element) => {
      const all: string[] = []
      const math = element.shadowRoot!.querySelector('math') ?? element.querySelector('math')
      for (const name of ['ubc-drawn', 'ubc-refit']) element.addEventListener(name, () => all.push(name))
      const wait = () => new Promise((done) => setTimeout(done, 150))
      await wait()
      all.length = 0
      element.setAttribute('look', 'board')
      await wait()
      element.setAttribute('look', 'BOARD') // the same one
      await wait()
      return [...all, math!.isConnected]
    })
    expect(heard).toEqual(['ubc-refit', true])
  })

for (const from of ['server', 'browser'])
  test(`a box that scrolls has the name of its equation: ${from}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 600 })
    await open(
      page,
      from === 'server'
        ? (await formula('!wide', { block: true, number: '2.2' })) + (await formula('!wide', { block: true }))
        : '<ubc-formula block number="2.2">!wide</ubc-formula><ubc-formula block>!wide</ubc-formula>',
    )
    await expect(page.getByRole('region', { name: 'Equation 2.2', exact: true })).toHaveAttribute('tabindex', '0')
    await expect(page.getByRole('region', { name: 'Equation', exact: true })).toHaveAttribute('tabindex', '0')
  })

test('when the part that draws does not load, the number and the id are there', async ({ page }) => {
  await open(page, '<ubc-formula block number="2.2">x</ubc-formula>', { block: /\/draw-/ })
  await expect(page.locator('.ubc-equation > .ubc-number + .ubc-problem')).toBeVisible()
  expect(await drawn(page)).toEqual([
    numbered(
      '2.2',
      ' <span class="ubc-problem" lang="en">We could not read this maths. The part that draws it did not load. Here is what was written: </span>',
    ),
  ])
  await expect.poll(() => ids(page)).toEqual(['equation-2.2'])
})

// ---- The address asks for an equation

for (const [what, body] of [
  ['right', '<ubc-formula block number="2.2">x</ubc-formula>'],
  ['wrong', '<ubc-formula block number="2.2">!bad</ubc-formula>'],
  ['a \\tag', '<ubc-formula block>!tagged 2.2</ubc-formula>'],
  ['late', '<ubc-formula block number="2.2">!slow 700 x</ubc-formula>'],
] as const)
  test(`the page goes to the equation in its address: ${what}`, async ({ page }) => {
    await open(page, `${tall}${body}${tall}`, { hash: '#equation-2.2' })
    await expect.poll(() => top(page)).toBeLessThan(30)
    expect(await top(page)).toBeGreaterThan(-30)
  })

test('a number with other letters is found too', async ({ page }) => {
  await open(page, `${tall}<ubc-formula block number="é2′">!slow 700 x</ubc-formula>${tall}`, { hash: '#equation-é2′' })
  await expect.poll(() => top(page)).toBeLessThan(30)
})

test('on a server page the browser goes there alone', async ({ page }) => {
  await open(page, `${tall}${await formula('!bad', { block: true, number: '2.2' })}${tall}`, {
    hash: '#equation-2.2',
    script: false,
  })
  await expect.poll(() => top(page)).toBeLessThan(30)
})

test('a reader who moved stays where they are', async ({ page }) => {
  await open(page, `${tall}<ubc-formula block number="2.2">!slow 1500 x</ubc-formula>${tall}`, {
    hash: '#equation-2.2',
  })
  await page.evaluate(() => scrollTo(0, 100))
  await allDrawn(page, 1)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBe(100)
})

test('a reader who types stays where they are', async ({ page }) => {
  await open(page, `<input>${tall}<ubc-formula block number="2.2">!slow 1500 x</ubc-formula>${tall}`, {
    hash: '#equation-2.2',
  })
  await page.locator('input').focus()
  await page.keyboard.type('a')
  await allDrawn(page, 1)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('a chat that scrolls by itself is not the reader', async ({ page }) => {
  await open(
    page,
    `<div class="ubc-scroll" id="chat"><div>${'wide'.repeat(900)}</div></div>${tall}<ubc-formula block number="2.2">!slow 700 x</ubc-formula>${tall}`,
    { hash: '#equation-2.2' },
  )
  await page.locator('#chat').evaluate((each) => {
    each.style.overflow = 'auto'
    each.scrollLeft = 50
  })
  await expect.poll(() => top(page)).toBeLessThan(30)
})

test('it goes there once, and an address of something else moves nothing', async ({ page }) => {
  await open(page, `${tall}<ubc-formula block number="2.2">!slow 700 x</ubc-formula>${tall}`, { hash: '#equation-2.2' })
  await expect.poll(() => top(page)).toBeLessThan(30)
  await page.evaluate(() => scrollTo(0, 0))
  await page.locator('ubc-formula').evaluate((element) => element.setAttribute('number', '2.3'))
  await expect.poll(() => ids(page)).toEqual(['equation-2.3'])
  await page.locator('ubc-formula').evaluate((element) => element.setAttribute('number', '2.2'))
  await expect.poll(() => ids(page)).toEqual(['equation-2.2'])
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('a link that a reader follows before the drawing is there works too', async ({ page }) => {
  await open(page, `<a href="#equation-2.2">equation 2.2</a>${tall}<div id="late"></div>${tall}`)
  await page.locator('a').click()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.locator('#late').evaluate((late) => {
    late.innerHTML = '<ubc-formula block>!tagged 2.2</ubc-formula>'
  })
  await expect.poll(() => top(page)).toBeLessThan(30)
})

test('an address with codes for its letters is the same address', async ({ page }) => {
  await open(page, `${tall}<ubc-formula block number="2.2">!slow 700 x</ubc-formula>${tall}`, {
    hash: '#%65quation-2%2E2',
  })
  await expect.poll(() => top(page)).toBeLessThan(30)
})

for (const hasMoved of [false, true])
  test(`when the id goes from a \\tag to the reading, the page follows once${hasMoved ? ', but not after the reader did something' : ''}`, async ({
    page,
  }) => {
    await open(
      page,
      `<div id="early"></div>${tall}<ubc-formula block>!tagged 2.2</ubc-formula>${tall}<div id="late"></div>${tall}`,
      { hash: '#equation-2.2' },
    )
    await expect.poll(() => top(page)).toBeLessThan(30)
    await page.waitForTimeout(100)
    const before = await page.evaluate(() => scrollY)
    if (hasMoved) await page.keyboard.press('a')
    await page.locator('#late').evaluate((late, html) => {
      late.innerHTML = html
    }, f('2.2'))
    await expect.poll(() => ids(page)).toEqual([null, 'equation-2.2'])
    await page.waitForTimeout(100)
    const after = await page.evaluate(() => scrollY)
    if (hasMoved) return expect(after).toBe(before)
    expect(Math.abs(await top(page))).toBeLessThan(30)
    await page.locator('#early').evaluate((early, html) => {
      early.style.position = 'absolute'
      early.innerHTML = html
    }, f('2.2'))
    await expect.poll(() => ids(page)).toEqual(['equation-2.2', null, null])
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => scrollY)).toBe(after)
  })

test('back and forward leave the reader where the browser puts them', async ({ page }) => {
  await open(page, `<a href="#equation-2.2">equation 2.2</a>${tall}${f('2.2')}${tall}`)
  await expect.poll(() => ids(page)).toEqual(['equation-2.2'])
  await page.locator('a').click()
  await expect.poll(() => top(page)).toBeLessThan(30)
  await page.evaluate(() => scrollBy(0, 300))
  await page.waitForTimeout(100)
  await page.evaluate(() => history.back())
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('')
  await page.waitForTimeout(200)
  await page.evaluate(() => history.forward())
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#equation-2.2')
  await page.waitForTimeout(200)
  const place = await page.evaluate(() => scrollY)
  for (const number of ['3', '2.2']) {
    await page.locator('ubc-formula').evaluate((element, number) => element.setAttribute('number', number), number)
    await expect.poll(() => ids(page)).toEqual([`equation-${number}`])
  }
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => scrollY)).toBe(place)
})

// ---- A page that changes: all ids are decided together

type Change = (all: Drawn[], main: HTMLElement) => unknown
const changes: Record<string, { body: string; change: Change; want: (string | null)[]; warns?: number }> = {
  'three get the next number': {
    body: f('1') + f('2') + f('3'),
    change: (all) => all.forEach((each, i) => each.setAttribute('number', `${i + 2}`)),
    want: ['equation-2', 'equation-3', 'equation-4'],
  },
  'three \\tags get the next number': {
    body: ['1', '2', '3'].map((n) => `<ubc-formula block>!tagged ${n}</ubc-formula>`).join(''),
    change: (all) =>
      all.forEach((each, i) => {
        each.source = `!tagged ${i + 2}`
      }),
    want: ['equation-2', 'equation-3', 'equation-4'],
  },
  'two change places': {
    body: f('1') + f('2'),
    change: (all) => all.forEach((each, i) => each.setAttribute('number', `${2 - i}`)),
    want: ['equation-2', 'equation-1'],
  },
  'a clone gets a new number': {
    body: f('1'),
    change: ([one], main) => {
      const two = one!.cloneNode(true) as Drawn
      two.setAttribute('number', '2')
      main.append(two)
    },
    want: ['equation-1', 'equation-2'],
  },
  'a clone has the same number': {
    body: f('1'),
    change: ([one], main) => main.append(one!.cloneNode(true)),
    want: ['equation-1', null],
    warns: 1,
  },
  'a clone gets no number': {
    body: f('1'),
    change: ([one], main) => {
      const two = one!.cloneNode(true) as Drawn
      two.removeAttribute('number')
      main.append(two)
    },
    want: ['equation-1', null],
  },
  'one goes out, another takes its number, and it comes back': {
    body: f('1'),
    change: async ([one], main) => {
      one!.remove()
      main.innerHTML = '<ubc-formula block number="1">x</ubc-formula>'
      await new Promise((done) => setTimeout(done, 200))
      main.append(one!)
    },
    want: ['equation-1', null],
    warns: 1,
  },
  'one moves to the end': {
    body: f('1') + f('2'),
    change: ([one], main) => main.append(one!),
    want: ['equation-2', 'equation-1'],
  },
  'the first of two goes': { body: f('1') + f('1'), change: ([one]) => one!.remove(), want: ['equation-1'], warns: 1 },
  'the new one comes before the old one goes': {
    body: f('1'),
    change: async ([one]) => {
      one!.insertAdjacentHTML('beforebegin', '<ubc-formula block number="1">x</ubc-formula>')
      await new Promise((done) => setTimeout(done, 200))
      one!.remove()
    },
    want: ['equation-1'],
    warns: 1,
  },
  'an id of the author stays when the number changes': {
    body: f('1', 'x', ' id="equation-1"') + f('1'),
    change: ([one]) => one!.setAttribute('number', '2'),
    want: ['equation-1', null],
    warns: 1,
  },
  'an app writes its own id': {
    body: f('1'),
    change: ([one]) => {
      one!.id = 'mine'
      one!.setAttribute('number', '2')
    },
    want: ['mine'],
  },
  'a \\tag comes first, then the attribute': {
    body: `<ubc-formula block>!tagged 1</ubc-formula>${f('1')}`,
    change: () => {},
    want: [null, 'equation-1'],
    warns: 1,
  },
  'one goes out, and comes back with another number': {
    body: f('1'),
    change: async ([one], main) => {
      one!.remove()
      main.innerHTML = '<ubc-formula block number="1">x</ubc-formula>'
      await new Promise((done) => setTimeout(done, 200))
      one!.setAttribute('number', '2')
      main.append(one!)
    },
    want: ['equation-1', 'equation-2'],
  },
  'one with a \\tag goes out, and comes back with another': {
    body: '<ubc-formula block>!tagged 1</ubc-formula>',
    change: async ([one], main) => {
      one!.remove()
      main.innerHTML = '<ubc-formula block number="1">x</ubc-formula>'
      await new Promise((done) => setTimeout(done, 200))
      one!.textContent = '!tagged 2'
      main.append(one!)
    },
    want: ['equation-1', 'equation-2'],
  },
  'one with a \\tag goes out, and comes back as it was': {
    body: '<ubc-formula block>!tagged 1</ubc-formula>',
    change: async ([one], main) => {
      one!.remove()
      main.innerHTML = '<ubc-formula block number="1">x</ubc-formula>'
      await new Promise((done) => setTimeout(done, 200))
      main.append(one!)
    },
    want: ['equation-1', null],
    warns: 1,
  },
  'a tool takes the id and the mark away': {
    body: f('1') + '<ubc-formula block>!tagged 2</ubc-formula>',
    change: (all) =>
      all.forEach((each) => {
        each.removeAttribute('id')
        each.removeAttribute('data-ubc-id')
      }),
    want: ['equation-1', 'equation-2'],
  },
  'an app writes its own id, and takes it away later': {
    body: f('1'),
    change: async ([one]) => {
      one!.id = 'mine'
      await new Promise((done) => setTimeout(done, 200))
      one!.removeAttribute('id')
    },
    want: ['equation-1'],
  },
  'an app writes its own id, and the next one with the number gets ours': {
    body: f('1') + f('1'),
    change: ([one]) => {
      one!.id = 'mine'
    },
    want: ['mine', 'equation-1'],
    warns: 1,
  },
  'a heading gets the id, and then an equation changes': {
    body: f('1') + f('2'),
    change: ([, two], main) => {
      main.insertAdjacentHTML('beforeend', '<h2 id="equation-1">One</h2>')
      two!.setAttribute('number', '3')
    },
    want: [null, 'equation-3'],
    warns: 1,
  },
  'the first one is slow': {
    body: f('1', '!slow 300 x') + f('1'),
    change: () => {},
    want: ['equation-1', null],
    warns: 1,
  },
}
for (const [what, { body, change, want, warns = 0 }] of Object.entries(changes))
  test(`ids: ${what}`, async ({ page }) => {
    const { said } = await open(page, body)
    await page.waitForTimeout(250)
    await page.evaluate(`(${change})([...document.querySelectorAll('ubc-formula')], document.querySelector('main'))`)
    await expect.poll(() => ids(page)).toEqual(want)
    await page.waitForTimeout(400)
    expect(await ids(page)).toEqual(want)
    expect(said.filter((each) => each.includes('is there already'))).toHaveLength(warns)
    expect(said).toHaveLength(warns)
  })

test('ids: a clone of a drawing of the server gets another number', async ({ page }) => {
  await open(page, await formula('x', { block: true, number: '1' }))
  await page.locator('ubc-formula').evaluate((one) => {
    const two = one.cloneNode() as Drawn
    two.setAttribute('number', '2')
    two.textContent = 'x'
    one.after(two)
  })
  await expect.poll(() => ids(page)).toEqual(['equation-1', 'equation-2'])
})

test('ids: a tool makes a drawing of the server as it was without our id', async ({ page }) => {
  await open(page, await formula('x', { block: true, number: '1' }))
  await page.waitForTimeout(200)
  for (let i = 0; i < 2; i++) {
    await page.locator('ubc-formula').evaluate((one) => {
      one.removeAttribute('data-ubc-id')
      one.removeAttribute('id')
    })
    await expect.poll(() => ids(page)).toEqual(['equation-1'])
  }
})

test('ids: with a tool that takes the id away each time, there is no fast loop', async ({ page }) => {
  await open(page, f('1'))
  await expect.poll(() => ids(page)).toEqual(['equation-1'])
  const count = await page.locator('ubc-formula').evaluate(async (one) => {
    let count = 0
    const tool = new MutationObserver(() => {
      if (one.id) {
        count++
        one.removeAttribute('id')
        one.removeAttribute('data-ubc-id')
      }
    })
    tool.observe(one, { attributes: true })
    one.removeAttribute('id')
    await new Promise((done) => setTimeout(done, 1500))
    tool.disconnect()
    return count
  })
  expect(count).toBeGreaterThan(0)
  expect(count).toBeLessThan(4)
  await expect.poll(() => ids(page)).toEqual(['equation-1'])
})

test('ids: the id is there when ubc-drawn comes', async ({ page }) => {
  await open(page, '<p>Words</p>')
  const seen = await page.evaluate(
    async (html) => {
      const seen: string[] = []
      document.addEventListener('ubc-drawn', ({ target }) => seen.push((target as Element).id))
      const main = document.querySelector('main')!
      main.innerHTML = html
      await new Promise((done) => setTimeout(done, 400))
      ;(main.firstElementChild as Drawn).source = '!tagged 9'
      await new Promise((done) => setTimeout(done, 200))
      return seen
    },
    `<ubc-formula block>!tagged 1</ubc-formula>${f('2')}<ubc-formula block id="mine">!tagged 3</ubc-formula>`,
  )
  expect(seen).toEqual(['equation-1', 'equation-2', 'mine', 'equation-9'])
})

for (const [what, css, after] of [
  ['a sticky header', 'html { scroll-padding-top: 80px } ubc-formula { scroll-margin-top: 20px }', tall],
  [
    'a header in percent of the window',
    'html { scroll-padding-top: 12.5% } ubc-formula { scroll-margin-top: 10px }',
    tall,
  ],
  ['the end of the page', '', ''],
] as const)
  test(`the browser goes to the equation first, and then things above it grow: ${what}`, async ({ page }) => {
    await open(page, `<div id="above"></div>${tall}<div id="late"></div>${after}`, { hash: '#equation-2.2' })
    const place = await page.evaluate(async (css) => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`${css} * { overflow-anchor: none }`)
      document.adoptedStyleSheets = [sheet]
      // As a browser does at the end of loading: the id is there, and the drawing is not.
      document.querySelector('#late')!.innerHTML = '<ubc-formula block number="2.2">!slow 600 x</ubc-formula>'
      const one = document.querySelector('ubc-formula')!
      while (!one.id) await new Promise((done) => setTimeout(done, 5))
      one.scrollIntoView()
      await new Promise((done) => setTimeout(done, 150))
      document.querySelector<HTMLElement>('#above')!.style.height = '500px'
      while (!one.shadowRoot!.querySelector('math')) await new Promise((done) => setTimeout(done, 20))
      await new Promise((done) => setTimeout(done, 100))
      const { top, bottom } = one.getBoundingClientRect()
      return { top, isSeen: top >= 0 && bottom <= innerHeight }
    }, css)
    expect(place.isSeen).toBe(true)
    if (css) expect(Math.abs(place.top - 100)).toBeLessThan(3)
  })

test('ids: a page that lost its last equation is not watched any more, and one that comes back is', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const live = new Set<MutationObserver>()
    Object.assign(window, { live })
    const { observe, disconnect } = MutationObserver.prototype
    MutationObserver.prototype.observe = function (target, options) {
      if (options?.attributeFilter?.join() === 'id') live.add(this)
      return observe.call(this, target, options)
    }
    MutationObserver.prototype.disconnect = function () {
      live.delete(this)
      return disconnect.call(this)
    }
  })
  await open(page, '<div id="old"></div><div id="new"></div>')
  const live = () => page.evaluate(() => (window as unknown as { live: Set<unknown> }).live.size)
  await page.evaluate((html) => {
    document.querySelector('#old')!.attachShadow({ mode: 'open' }).innerHTML = html
  }, f('1') + f('2'))
  await expect
    .poll(() => page.evaluate(() => [...document.querySelector('#old')!.shadowRoot!.children].map(({ id }) => id)))
    .toEqual(['equation-1', 'equation-2'])
  expect(await live()).toBe(1)
  const move = (from: string, to: string) =>
    page.evaluate(
      ([from, to]) => {
        const of = (id: string) => document.querySelector(id)!.shadowRoot ?? document.querySelector(id)!
        of(to!).append(of(from!).firstElementChild!)
      },
      [from, to],
    )
  await move('#old', '#new')
  await page.waitForTimeout(100)
  expect(await live(), 'one is there still').toBe(2)
  await move('#old', '#new')
  await page.waitForTimeout(100)
  expect(await live(), 'the old root is empty').toBe(1)
  await move('#new', '#old')
  await page.waitForTimeout(100)
  expect(await live()).toBe(2)
  // The answer to a tool works again there.
  await page.evaluate(() => {
    const one = document.querySelector('#old')!.shadowRoot!.firstElementChild!
    one.removeAttribute('id')
    one.removeAttribute('data-ubc-id')
  })
  await expect
    .poll(() => page.evaluate(() => document.querySelector('#old')!.shadowRoot!.firstElementChild!.id))
    .toBe('equation-1')
})

test('ids: 1,000 elements decide once', async ({ page }) => {
  await open(page, '')
  const { count, time, all } = await page.evaluate(
    async (html) => {
      let count = 0
      let time = 0
      const find = document.querySelectorAll
      document.querySelectorAll = function (this: Document, names: string) {
        if (names.includes('equation-')) {
          count++
          const start = performance.now()
          queueMicrotask(() => {
            time += performance.now() - start
          }) // all of one decision, because it is one step
        }
        return find.call(this, names)
      }
      const main = document.querySelector('main')!
      main.innerHTML = html
      while (main.querySelectorAll('[id]').length < 1000) await new Promise((done) => setTimeout(done, 20))
      await new Promise((done) => setTimeout(done, 500))
      return { count, time, all: main.lastElementChild!.id }
    },
    Array.from({ length: 1000 }, (_, i) => f(`${i + 1}`)).join(''),
  )
  test.info().annotations.push({ type: 'time', description: `${time} ms` })
  console.log(`1,000 numbers: ${count} decision, ${time.toFixed(1)} ms`)
  expect([count, all]).toEqual([1, 'equation-1000'])
  expect(time).toBeLessThan(200)
})

test('the address with a broken code, and an id that another element has, move nothing', async ({ page }) => {
  const { said } = await open(
    page,
    `<h2 id="equation-2.2">Mine</h2>${tall}<ubc-formula block number="2.2">!slow 700 x</ubc-formula>`,
    { hash: '#equation-%E0%A4%A' },
  )
  await page.evaluate(() => {
    location.hash = '#equation-2.2'
  })
  await allDrawn(page, 1)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBeLessThan(100)
  expect(said).toEqual([expect.stringContaining('equation-2.2')])
})

/** The attributes of a start tag, read letter by letter as the HTML standard says, and not by our own expression. */
function attributesOf(html: string): [string, string][] {
  const found: [string, string][] = []
  let at = html.search(/[\s>]/)
  while (at < html.length && html[at] !== '>') {
    if (/[\s/]/.test(html[at]!)) {
      at++
      continue
    }
    let name = html[at++]!
    while (!/[\s/>=]/.test(html[at]!)) name += html[at++]
    while (/\s/.test(html[at]!)) at++
    let value = ''
    if (html[at] === '=') {
      at++
      while (/\s/.test(html[at]!)) at++
      const mark = /["']/.test(html[at]!) ? html[at++] : undefined
      while (mark ? html[at] !== mark : !/[\s>]/.test(html[at]!)) value += html[at++]
      if (mark) at++
    }
    found.push([name, value])
  }
  return found
}
const allowed = [
  'name',
  'describe',
  'id',
  'class',
  'lang',
  'dir',
  'title',
  'slot',
  'hidden',
  'block',
  'number',
  'look',
  'data-formulas',
  'brief',
  'data-ubc-id',
]
const attack = 'x onclick=alert(1) y'

test.describe('drawIn writes each tag new, so a value never becomes an attribute', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'no page')
  })
  const orders = <T>(all: T[]): T[][] =>
    all.length < 2
      ? [all]
      : all.flatMap((each, i) => orders(all.filter((_, at) => at !== i)).map((rest) => [each, ...rest]))
  for (const trap of ['look', 'id', 'data-ubc-id', 'number', 'class'])
    test(`a value that ends with ${trap}=, in each order`, async () => {
      for (const order of orders([
        ` describe="my ${trap}="`,
        ` title="${attack}"`,
        ' look="board"',
        ' id="equation-1" data-ubc-id="equation-1"',
        ' number="1"',
      ])) {
        const html = await drawIn(`<ubc-formula block${order.join('')}>x</ubc-formula>`)
        const found = new Map(attributesOf(html))
        expect([...found.keys()].sort(), html.slice(0, 200)).toEqual([
          'block',
          'data-ubc-id',
          'describe',
          'id',
          'look',
          'number',
          'title',
        ])
        expect([found.get('describe'), found.get('title'), found.get('look')]).toEqual([`my ${trap}=`, attack, 'board'])
      }
    })
  test('the input that was reported', async () => {
    const html = await drawIn(`<ubc-formula block describe="my look=" number="${attack}" look="board">x</ubc-formula>`)
    expect(attributesOf(html)).toEqual([
      ['block', ''],
      ['describe', 'my look='],
      ['number', attack],
      ['look', 'board'],
    ])
  })
  test('a name that is not in the list goes, and of two with one name the first stays', async () => {
    for (const kind of ['formula', 'molecule', 'diagram'])
      expect(
        attributesOf(
          await drawIn(
            `<ubc-${kind} onclick="a()" style="color:red" hx-get="/a" slot="aside" hidden name="A" name="B">x</ubc-${kind}>`,
          ),
        ),
      ).toEqual([
        ['slot', 'aside'],
        ['hidden', ''],
        ['name', 'A'],
      ])
  })
  test('20,000 random tags have only names of the list, and their own values', async () => {
    const { warn } = console
    console.warn = () => {} // it says something about most of these
    let seed = 7
    const next = (most: number) => (seed = (seed * 48271) % 2147483647) % most
    const words = [
      ...allowed,
      'onclick',
      'onfocus',
      'style',
      'autofocus',
      '=',
      ' ',
      "'",
      '&quot;',
      '&#39;',
      '&amp;quot;',
      '&lt;',
      '&gt;',
      'x',
      '/',
      '`',
      '$1',
      '$&',
      'equation-1',
      'board',
      '1',
    ]
    const value = () => Array.from({ length: next(7) }, () => words[next(words.length)]).join('')
    const values = Array.from({ length: 20_000 }, () =>
      Array.from(
        { length: 1 + next(6) },
        () => [[...allowed, 'onclick', 'style'][next(allowed.length + 2)]!, value()] as const,
      ),
    )
    const wrong: string[] = []
    for (const attributes of values) {
      const kind = ['formula', 'molecule', 'diagram'][next(3)]
      const html = await drawIn(
        `<ubc-${kind}${attributes.map(([name, text]) => ` ${name}="${text}"`).join('')}>x</ubc-${kind}>`,
      )
      const found = attributesOf(html)
      const read = (text: string) =>
        text.replace(
          /&(amp|lt|gt|quot|#39);/g,
          (_, code: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[code]!,
        )
      const isWrong =
        new Set(found.map(([name]) => name)).size < found.length ||
        found.some(
          ([name, text]) =>
            !allowed.includes(name) ||
            (!['id', 'data-ubc-id', 'look'].includes(name) &&
              read(text) !== read(attributes.find(([each]) => each === name)?.[1] ?? '?')),
        )
      if (isWrong) wrong.push(html.slice(0, 300))
    }
    console.warn = warn
    expect(wrong).toEqual([])
  })
})
