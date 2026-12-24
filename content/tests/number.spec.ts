import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../src/index.ts'
import { notAllowed, numberOf } from '../src/safe.ts'
import { open } from './open.ts'

const { draw, drawIn, formula }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
type Drawn = HTMLElement & { source: string }

/** The HTML that a look needs, exactly. */
const numbered = (number: string, inside: string) => `<span class="ubc-equation"><span class="ubc-number"><span class="ubc-word" lang="en">Equation </span>${number}</span>${inside}</span>`
const line = (math: string) => `<span class="ubc-scroll"><span class="ubc-line">${math}</span></span>`
const x = line('<math display="block"><mrow><mtext>x</mtext></mrow></math>')
const tall = '<p class="tall">Words</p>'.repeat(60)

/** What each shadow root shows, as HTML. */
const drawn = (page: Page) => page.locator('ubc-formula').evaluateAll((all) => all.map((each) => each.shadowRoot!.querySelector('span')!.innerHTML))
const ids = (page: Page) => page.locator('ubc-formula').evaluateAll((all) => all.map((each) => each.getAttribute('id')))
const allDrawn = (page: Page, count: number) => expect(page.locator('ubc-formula .ubc-equation, ubc-formula math:not(.ubc-equation *)')).toHaveCount(count)
/** How far the element is from the top of the window. */
const top = (page: Page, tag = 'ubc-formula') => page.locator(tag).last().evaluate((each) => Math.round(each.getBoundingClientRect().top))

test.describe('on a server', () => {
  test.beforeEach(({ browserName }) => { test.skip(browserName !== 'chromium', 'no page') })
  let said: string[] = []
  const warn = console.warn
  test.beforeEach(() => { said = []; console.warn = (...words) => { said.push(words.join(' ')) } })
  test.afterEach(() => { console.warn = warn })

  test('formula writes the id, the number, the look and the HTML of an equation', async () => {
    expect(await formula('x', { block: true, number: '2.2', look: 'board' })).toBe(`<ubc-formula block="" number="2.2" look="board" id="equation-2.2">${numbered('2.2', x)}</ubc-formula>`)
    expect(await formula('x', { block: true })).toBe(`<ubc-formula block=""><span class="ubc-equation">${x}</span></ubc-formula>`)
    expect(await formula('x')).toBe('<ubc-formula><math><mrow><mtext>x</mtext></mrow></math></ubc-formula>')
    expect(said).toEqual([])
  })

  test('the words for a screen reader come after the equation', async () => {
    expect((await draw('formula', 'x', { block: true, describe: 'an x' })).html).toBe(`<span class="ubc-equation">${x}</span><span class="ubc-voice">an x</span>`)
  })

  test('a wrong source has its number too, whatever is wrong', async () => {
    for (const source of ['!bad', '!throw', '!nothing', '!style', '', 'x'.repeat(2001)]) {
      const { html, ok, number } = await draw('formula', source, { block: true, number: '2.2' })
      expect([ok, number]).toEqual([false, '2.2'])
      expect(html.startsWith(numbered('2.2', '<span class="ubc-problem">').slice(0, -'</span>'.length)), html).toBe(true)
      expect(html.endsWith('</span></span>')).toBe(true)
      expect(notAllowed(html)).toEqual([])
    }
    expect((await draw('formula', '!bad')).html).toMatch(/^<span class="ubc-problem">/)
  })

  test('a \\tag gives the same HTML and the same id, and the attribute wins', async () => {
    const tagged = await draw('formula', '!tagged 2.2', { block: true })
    expect(tagged.html).toBe(numbered('2.2', line('<math><mi>t</mi></math>')))
    expect(tagged.number).toBe('2.2')
    expect(await formula('!tagged 2.2', { block: true })).toBe(`<ubc-formula block="" id="equation-2.2">${tagged.html}</ubc-formula>`)
    expect(await draw('formula', '!tagged 9', { block: true, number: '2.2' })).toEqual(tagged)
    expect((await draw('formula', '!bad-tagged 2.2', { block: true })).number).toBe('2.2')
  })

  test('a number is short, and only letters, digits, points, dashes and primes', () => {
    for (const good of ['2.2', '1', 'A.1', '2-3', '2.2′', 'é1', '٣', '1'.repeat(12)]) expect(numberOf(good)).toBe(good)
    expect([numberOf(' 2.2\n'), numberOf(2.5), numberOf(0)]).toEqual(['2.2', '2.5', '0'])
    for (const bad of ['', ' ', '<b>', '1'.repeat(13), '.1', '-1', '2 2', '2"', "2'", '2&2', '2\u202e2', '2\n2', 'a\u0301', '\u3164', '1\u115f', '\u0e33', '1\u1161', '\ufe7c', '\u200b', '1\u200d2', '\ud800', '█',
      null, undefined, NaN, {}, [], ['2.2'], true, Symbol('a'), { toString: () => '2.2' }]) expect(numberOf(bad), String(bad)).toBe('')
  })

  test('a hostile number shows nothing, and warns, from an attribute and from a \\tag', async () => {
    for (const bad of ['<b>', '1'.repeat(13), '"><script>a()</script>', '2\u31642', '$&', '2\u202e2']) for (const [source, number] of [['x', bad], [`!tagged ${bad}`, undefined]] as const) {
      if (source.includes('\u202e')) continue // `draw` takes it out of a source
      const { html, ok, warnings, number: shown } = await draw('formula', source, { block: true, number })
      expect([ok, shown, warnings.length], bad).toEqual([true, undefined, 1])
      expect(html).not.toContain('ubc-number')
      expect(warnings[0]).toContain('a number that we cannot show')
      expect(warnings[0]).not.toContain('\u202e')
    }
    expect(await formula('x', { block: true, number: '"><b>' })).toMatch(/^<ubc-formula block=""><span class="ubc-equation"><span class="ubc-scroll">/)
  })

  test('a bad number leaves the one of a \\tag, and an empty one says nothing', async () => {
    expect((await draw('formula', '!tagged 2.2', { block: true, number: '<b>' })).number).toBe('2.2')
    expect((await draw('formula', 'x', { block: true, number: '' })).warnings).toEqual([])
  })

  test('a number or a look without block does nothing, and warns', async () => {
    expect(await formula('x', { number: '3.1', look: 'board' })).toBe(await formula('x'))
    expect(said).toEqual([expect.stringMatching(/has a number, but no block/), expect.stringMatching(/has a look, but no block/)])
    expect((await draw('formula', '!tagged 2.2')).html).toBe('<math><mi>t</mi></math>')
  })

  test('a look is one of three names, in any case', async () => {
    expect(await formula('x', { block: true, look: ' Board ' as never })).toContain(' look="board"')
    expect(said).toEqual([])
    for (const look of ['center', 'toString', 'board lines']) expect(await formula('x', { block: true, look: look as never })).not.toContain('look')
    expect(said).toHaveLength(3)
    expect(said[0]).toContain('look="center"')
    expect(said[0]).toContain('lines, textbook or board')
  })

  test('a molecule and a diagram have no number', async () => {
    const { html, number, warnings } = await draw('diagram', 'A', { name: 'n', number: '2.2', block: true })
    expect([html.includes('ubc-number'), number, warnings]).toEqual([false, undefined, []])
  })

  test('drawIn keeps the number and the look, and writes the number and the id', async () => {
    expect(await drawIn('<p>a</p><ubc-formula block number="2.2" look="board">x</ubc-formula>')).toBe(`<p>a</p><ubc-formula block number="2.2" look="board" id="equation-2.2">${numbered('2.2', x)}</ubc-formula>`)
    expect(await drawIn('<ubc-formula block look="Board " id="mine" number="2.2">x</ubc-formula>')).toMatch(/^<ubc-formula block look="board" id="mine" number="2.2"><span/)
    expect(await drawIn('<ubc-formula block>!tagged 7</ubc-formula>')).toMatch(/^<ubc-formula block id="equation-7"><span/)
    expect(await drawIn('<ubc-formula number="7">x</ubc-formula>')).toMatch(/^<ubc-formula number="7"><math/)
    const once = await drawIn('<ubc-formula block number="2.2">x</ubc-formula>')
    expect(await drawIn(once)).toBe(once)
  })

  test('drawIn gives an id once in a text, and warns', async () => {
    const one = '<ubc-formula block number="4.4">x</ubc-formula>'
    expect((await drawIn(one + one)).match(/id="equation-4.4"/g)).toHaveLength(1)
    expect(said).toEqual([expect.stringMatching(/4\.4/)])
    expect((await drawIn(`${one}<h2 id="equation-4.4">b</h2>`)).match(/id="equation-4.4"/g)).toHaveLength(1)
  })

  test('drawIn warns about a wrong look', async () => {
    expect(await drawIn('<ubc-formula block look="middle">x</ubc-formula>')).toMatch(/^<ubc-formula block look="middle"><span/)
    expect(said).toEqual([expect.stringContaining('look="middle"')])
  })

  test('content.js is at most 8 KB, and has nothing of safe.ts', () => {
    const script = readFileSync(new URL('./dist/content/content.js', import.meta.url))
    expect(gzipSync(script, { level: 9 }).length).toBeLessThan(8000)
    expect(script.toString()).not.toContain('mprescripts')
  })
})

test('the browser makes the HTML of the server, and the element gets the id', async ({ page }) => {
  const { said } = await open(page, `<ubc-formula block number="2.2">x</ubc-formula><ubc-formula block>!tagged 2.3</ubc-formula><ubc-formula block number="2.4">!bad</ubc-formula><ubc-formula block id="mine" number="2.5">x</ubc-formula><ubc-formula block>x</ubc-formula>`)
  await allDrawn(page, 5)
  expect(await ids(page)).toEqual(['equation-2.2', 'equation-2.3', 'equation-2.4', 'mine', null])
  const { html: wrong } = await draw('formula', '!bad', { block: true, number: '2.4' })
  expect(await drawn(page)).toEqual([numbered('2.2', x), numbered('2.3', line('<math><mi>t</mi></math>')), wrong, numbered('2.5', x), `<span class="ubc-equation">${x}</span>`])
  expect(said).toEqual([])
})

test('the second element with a number gets no id, and warns', async ({ page }) => {
  const { said } = await open(page, `<h2 id="equation-1">One</h2>${'<ubc-formula block number="2.2">x</ubc-formula>'.repeat(2)}<ubc-formula block>!tagged 1</ubc-formula>`)
  await allDrawn(page, 3)
  expect(await ids(page)).toEqual(['equation-2.2', null, null])
  expect(said).toEqual([expect.stringContaining('equation-2.2'), expect.stringContaining('equation-1')])
})

test('the same from the server: the second loses its id, and warns', async ({ page }) => {
  const { said } = await open(page, (await formula('x', { block: true, number: '2.2' })).repeat(2))
  await expect.poll(() => said.length).toBe(1)
  expect(await ids(page)).toEqual(['equation-2.2', null])
  await expect(page.locator('math')).toHaveCount(2)
})

test('another number changes the id, and no number takes it away', async ({ page }) => {
  await open(page, '<ubc-formula block number="1">x</ubc-formula>' + await formula('!tagged 2', { block: true }))
  await allDrawn(page, 2)
  await page.locator('ubc-formula').evaluateAll(([first, second]) => { first!.setAttribute('number', '3'); (second as Drawn).source = '!tagged 4' })
  await expect.poll(() => ids(page)).toEqual(['equation-3', 'equation-4'])
  await page.locator('ubc-formula').evaluateAll(([first, second]) => { first!.removeAttribute('number'); (second as Drawn).source = 'x' })
  await expect.poll(() => ids(page)).toEqual([null, null])
  await expect(page.locator('.ubc-number')).toHaveCount(0)
})

test('a wrong number or look, or one without block, warns in the page', async ({ page }) => {
  const { said } = await open(page, `<ubc-formula block number="&lt;b&gt;">x</ubc-formula><ubc-formula block number="1234567890123">x</ubc-formula><ubc-formula number="2.2">x</ubc-formula><ubc-formula look="board">x</ubc-formula><ubc-formula block look="center">x</ubc-formula>`)
  await allDrawn(page, 5)
  await expect(page.locator('.ubc-number, b')).toHaveCount(0)
  expect(await ids(page)).toEqual([null, null, null, null, null])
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
  expect(await page.locator('div').evaluate((each) => [...each.shadowRoot!.children].map(({ id }) => id))).toEqual(['equation-1', ''])
  expect(said).toEqual([expect.stringContaining('equation-1')])
})

test('a look gets its exact name, and a wrong one stays unread', async ({ page }) => {
  await open(page, `<div data-formulas="textbook"><ubc-formula block look="Board ">x</ubc-formula><ubc-formula block look="center">x</ubc-formula></div>${(await formula('x', { block: true })).replace('block=""', 'block="" look="LINES"')}`)
  await expect.poll(() => page.locator('ubc-formula').evaluateAll((all) => all.map((each) => each.getAttribute('look')))).toEqual(['board', 'center', 'lines'])
})

for (const from of ['server', 'browser']) test(`a new look draws nothing again, and says that the size is new: ${from}`, async ({ page }) => {
  await open(page, from === 'server' ? await formula('x', { block: true }) : '<ubc-formula block>x</ubc-formula>', { block: /woff2/ })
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

for (const from of ['server', 'browser']) test(`a box that scrolls has the name of its equation: ${from}`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await open(page, from === 'server' ? await formula('!wide', { block: true, number: '2.2' }) + await formula('!wide', { block: true })
    : '<ubc-formula block number="2.2">!wide</ubc-formula><ubc-formula block>!wide</ubc-formula>')
  await expect(page.getByRole('region', { name: 'Equation 2.2', exact: true })).toHaveAttribute('tabindex', '0')
  await expect(page.getByRole('region', { name: 'Equation', exact: true })).toHaveAttribute('tabindex', '0')
})

test('when the part that draws does not load, the number and the id are there', async ({ page }) => {
  await open(page, '<ubc-formula block number="2.2">x</ubc-formula>', { block: /\/draw-/ })
  await expect(page.locator('.ubc-equation > .ubc-number + .ubc-problem')).toBeVisible()
  await expect(page.locator('.ubc-number')).toHaveText('Equation 2.2')
  expect(await ids(page)).toEqual(['equation-2.2'])
})

// ---- The address asks for an equation

for (const [what, body] of [['right', '<ubc-formula block number="2.2">x</ubc-formula>'], ['wrong', '<ubc-formula block number="2.2">!bad</ubc-formula>'], ['a \\tag', '<ubc-formula block>!tagged 2.2</ubc-formula>'], ['late', '<ubc-formula block number="2.2">!slow 700 x</ubc-formula>']] as const)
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
  await open(page, `${tall}${await formula('!bad', { block: true, number: '2.2' })}${tall}`, { hash: '#equation-2.2', script: false })
  await expect.poll(() => top(page)).toBeLessThan(30)
})

test('a reader who moved stays where they are', async ({ page }) => {
  await open(page, `${tall}<ubc-formula block number="2.2">!slow 1500 x</ubc-formula>${tall}`, { hash: '#equation-2.2' })
  await page.evaluate(() => scrollTo(0, 100))
  await allDrawn(page, 1)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBe(100)
})

test('a reader who types stays where they are', async ({ page }) => {
  await open(page, `<input>${tall}<ubc-formula block number="2.2">!slow 1500 x</ubc-formula>${tall}`, { hash: '#equation-2.2' })
  await page.locator('input').focus()
  await page.keyboard.type('a')
  await allDrawn(page, 1)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('a chat that scrolls by itself is not the reader', async ({ page }) => {
  await open(page, `<div class="ubc-scroll" id="chat"><div>${'wide'.repeat(900)}</div></div>${tall}<ubc-formula block number="2.2">!slow 700 x</ubc-formula>${tall}`, { hash: '#equation-2.2' })
  await page.locator('#chat').evaluate((each) => { each.style.overflow = 'auto'; each.scrollLeft = 50 })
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
  await open(page, `<a href="#equation-2.2">equation 2.2</a>${tall}<ubc-formula block number="2.2">!slow 1500 x</ubc-formula>${tall}`)
  await page.locator('a').click()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await expect.poll(() => top(page)).toBeLessThan(30)
})

test('the address with a broken code, and an id that another element has, move nothing', async ({ page }) => {
  const { said } = await open(page, `<h2 id="equation-2.2">Mine</h2>${tall}<ubc-formula block number="2.2">!slow 700 x</ubc-formula>`, { hash: '#equation-%E0%A4%A' })
  await page.evaluate(() => { location.hash = '#equation-2.2' })
  await allDrawn(page, 1)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY)).toBeLessThan(100)
  expect(said).toEqual([expect.stringContaining('equation-2.2')])
})
