import { readFileSync, readdirSync } from 'node:fs'
import { brotliDecompressSync, gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../src/index.ts'
import { open } from './open.ts'

const { formula }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
type Drawn = HTMLElement & { source: string }

const dist = new URL('./dist/content/', import.meta.url)
const fontsOf = (asked: string[]) => asked.filter((each) => each.endsWith('.woff2'))
const renderersOf = (asked: string[]) => asked.filter((each) => /\/formula-/.test(each))
/** The state of each face with our name. `document.fonts.check` also says yes when there is no such face. */
const faces = (page: Page) =>
  page.evaluate(() =>
    [...document.fonts].filter((face) => face.family.includes('STIX Two Math')).map((face) => face.status),
  )
const isReady = (page: Page) => page.evaluate(() => document.fonts.check('16px "STIX Two Math"'))
/** Counts the events of the page, with the width of the maths at that moment. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const heard: [string, number][] = []
    for (const name of ['ubc-drawn', 'ubc-refit'])
      document.addEventListener(name, (event) => {
        const element = event.target as HTMLElement
        heard.push([
          name,
          (element.shadowRoot!.querySelector('math') ?? element.querySelector('math'))!.getBoundingClientRect().width,
        ])
      })
    Object.assign(window, { heard })
  })
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: [string, number][] }).heard)
/** Holds the font back until the test calls `release`. `asks` counts the requests. */
async function holdFont(page: Page) {
  let release = () => {}
  let count = 0
  const held = new Promise<void>((done) => {
    release = done
  })
  await page.route('**/*.woff2', async (route) => {
    count++
    await held
    await route.fallback()
  })
  return { release, asks: () => count }
}
/** Maths that shows in another typeface while the font is on its way, so the width changes on every computer. */
const add = (page: Page, html: string) =>
  page.evaluate((html) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('math { font-family: "STIX Two Math", monospace !important }')
    document.adoptedStyleSheets = [sheet]
    document.querySelector('main')!.innerHTML = html
    for (const each of document.querySelectorAll('ubc-formula')) each.shadowRoot!.adoptedStyleSheets.push(sheet)
  }, html)

test('a page with no maths asks for no font', async ({ page }) => {
  const { asked, said } = await open(
    page,
    '<p>Words</p><ubc-formula></ubc-formula><ubc-molecule name="Ethanol">CCO</ubc-molecule>',
  )
  await expect(page.locator('ubc-molecule svg')).toBeVisible()
  await page.waitForTimeout(200)
  expect([...fontsOf(asked), ...renderersOf(asked)]).toEqual([])
  expect(said).toEqual([])
})

test('maths that the page draws asks for the font once, and uses it in the shadow root', async ({ page }) => {
  const { asked, said } = await open(page, '<p><ubc-formula>x</ubc-formula></p>'.repeat(10))
  await expect(page.locator('ubc-formula math')).toHaveCount(10)
  await expect.poll(() => faces(page)).toEqual(['loaded'])
  expect(await isReady(page)).toBe(true)
  expect(fontsOf(asked)).toHaveLength(1)
  expect(renderersOf(asked)).toHaveLength(1)
  expect(said).toEqual([])
})

test('a drawing of the server gets the font with no script', async ({ page }) => {
  const { asked, said } = await open(page, `<p>${await formula('x')}</p>`, { script: false })
  await expect.poll(() => fontsOf(asked)).toHaveLength(1)
  await expect.poll(() => faces(page)).toEqual(['loaded'])
  expect(said).toEqual([])
})

test('a page with both kinds of drawing asks for the font once', async ({ page }) => {
  const { asked, said } = await open(page, `<p>${await formula('x')} <ubc-formula>y</ubc-formula></p>`)
  await expect(page.locator('math')).toHaveCount(2)
  await expect.poll(() => faces(page)).toEqual(['loaded'])
  await page.waitForTimeout(200)
  expect(fontsOf(asked)).toHaveLength(1)
  expect(said).toEqual([])
})

test('without content.css, the script brings the font', async ({ page }) => {
  const { asked } = await open(page, '<p><ubc-formula>x</ubc-formula> <ubc-formula>y</ubc-formula></p>', {
    block: /content\.css/,
  })
  await expect(page.locator('math')).toHaveCount(2)
  await expect.poll(() => faces(page)).toEqual(['loaded'])
  expect(fontsOf(asked)).toHaveLength(1)
})

test('with the font blocked, the maths shows in another one', async ({ page }) => {
  const { said, errors } = await open(page, `<p>${await formula('x')} <ubc-formula>y</ubc-formula></p>`, {
    block: /woff2/,
  })
  await expect(page.locator('math')).toHaveCount(2)
  await expect.poll(() => faces(page)).toEqual(['error'])
  for (const math of await page.locator('math').all()) expect((await math.boundingBox())!.width).toBeGreaterThan(4)
  expect(errors).toEqual([])
  expect(said.filter((each) => !/404|woff2|font/i.test(each))).toEqual([])
})

for (const from of ['server', 'browser'])
  test(`a late font says that the size is new, once: ${from}`, async ({ page, browserName }) => {
    await open(page, '<p>Words</p>')
    const { release, asks } = await holdFont(page)
    await listen(page)
    await add(page, from === 'server' ? await formula('wide words') : '<ubc-formula>x</ubc-formula>')
    const first = from === 'server' ? [] : ['ubc-drawn', 'ubc-refit']
    if (from === 'browser') {
      await expect.poll(async () => (await heard(page)).map(([name]) => name)).toEqual(first)
      // A second drawing before the font comes. The font still says it once.
      await page.locator('ubc-formula').evaluate((element: Drawn) => {
        element.source = 'wide words'
      })
      first.push('ubc-drawn', 'ubc-refit')
      await expect.poll(async () => (await heard(page)).length).toBe(4)
    }
    await expect.poll(asks).toBe(1) // WebKit says "error" while a font with `swap` is on its way, so this does not look at the state
    await page.waitForTimeout(100)
    const before = await page.locator('math').evaluate((math) => math.getBoundingClientRect().width)
    release()
    await expect.poll(() => faces(page)).toEqual(['loaded'])
    await page.waitForTimeout(200)
    const after = await page.locator('math').evaluate((math) => math.getBoundingClientRect().width)
    // While it waits, WebKit takes a font of the computer with the same name, and a Mac has one. Then the size is the same, and nobody says anything.
    expect((await heard(page)).map(([name]) => name)).toEqual(before === after ? first : [...first, 'ubc-refit'])
    if (browserName !== 'webkit') expect(Math.abs(after - before)).toBeGreaterThan(2)
    if (before !== after) expect((await heard(page)).at(-1)![1]).toBe(after)
  })

test('a page can have another face with our name, and the maths hears when that one comes', async ({
  page,
  browserName,
}) => {
  await open(page, '<p>Words</p>')
  const file = `/ui/content/${readdirSync(dist).find((each) => each.endsWith('.woff2'))!}`
  // The face of the page never comes. The one of the app comes late.
  let release = () => {}
  const held = new Promise<void>((done) => {
    release = done
  })
  await page.route('**/*.woff2*', async (route) => {
    if (!route.request().url().endsWith('?app')) return
    await held
    await route.fallback()
  })
  await page.evaluate((file) => {
    document.fonts.add(new FontFace('STIX Two Math', `url("${file}?app")`, { display: 'swap' }))
  }, file)
  await listen(page)
  await add(page, await formula('wide words'))
  await page.evaluate(() => {
    for (const face of document.fonts) void face.load()
  })
  await page.waitForTimeout(100)
  const width = () => page.locator('math').evaluate((math) => math.getBoundingClientRect().width)
  const before = await width()
  release()
  await expect.poll(() => faces(page)).toContain('loaded')
  await page.waitForTimeout(200)
  const after = await width()
  if (browserName !== 'webkit') expect(after).not.toBe(before)
  expect(await heard(page)).toEqual(before === after ? [] : [['ubc-refit', after]])
})

test('a font that changes no size says nothing', async ({ page }) => {
  await open(page, '<p>Words</p>')
  const { release } = await holdFont(page)
  await listen(page)
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('math { font-family: serif !important }')
    document.adoptedStyleSheets = [sheet]
  })
  await page.locator('main').evaluate(
    (main, html) => {
      main.innerHTML = html
    },
    await formula('wide words'),
  )
  await page.waitForTimeout(100)
  release()
  await page.evaluate(() => Promise.all([...document.fonts].map((face) => face.load())))
  await page.waitForTimeout(200)
  expect(await heard(page)).toEqual([])
})

test('an element that is gone is not held by a font that never comes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test clear the memory')
  await open(page, '')
  await page.evaluate(
    async (html) => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('math { font-family: serif !important }')
      document.adoptedStyleSheets = [sheet]
      const main = document.querySelector('main')!
      const gone: WeakRef<Element>[] = []
      for (let i = 0; i < 50; i++) {
        main.innerHTML = html
        gone.push(new WeakRef(main.firstElementChild!))
        await new Promise(requestAnimationFrame)
      }
      main.innerHTML = ''
      Object.assign(window, { gone })
    },
    await formula('x'),
  )
  const session = await page.context().newCDPSession(page)
  await expect
    .poll(async () => {
      await session.send('HeapProfiler.collectGarbage')
      return page.evaluate(
        () => (window as unknown as { gone: WeakRef<Element>[] }).gone.filter((each) => each.deref()).length,
      )
    })
    .toBeLessThan(5)
})

test('maths that comes after the font says it once', async ({ page }) => {
  await open(page, '<ubc-formula>x</ubc-formula>')
  await expect.poll(() => faces(page)).toEqual(['loaded'])
  await listen(page)
  await page.locator('main').evaluate((main) => {
    main.innerHTML = '<ubc-formula>y</ubc-formula>'
  })
  await expect(page.locator('math')).toHaveText('y')
  await page.waitForTimeout(100)
  expect((await heard(page)).map(([name]) => name)).toEqual(['ubc-drawn', 'ubc-refit'])
})

test('the elements of one kind share one sheet of their renderer, also those that come later', async ({ page }) => {
  await open(page, '<ubc-formula>x</ubc-formula>'.repeat(10) + '<ubc-molecule name="Ethanol">CCO</ubc-molecule>')
  await expect(page.locator('ubc-formula math')).toHaveCount(10)
  await expect(page.locator('ubc-molecule svg')).toBeVisible()
  await page.locator('main').evaluate((main) => main.insertAdjacentHTML('beforeend', '<ubc-formula>late</ubc-formula>'))
  await expect(page.locator('ubc-formula math')).toHaveCount(11)
  await page
    .locator('ubc-formula')
    .first()
    .evaluate((element: Drawn) => {
      element.source = 'again'
    })
  await expect(page.locator('ubc-formula math').first()).toHaveText('again')
  expect(
    await page.evaluate(() => {
      const all = [...document.querySelectorAll('ubc-formula')].map((element) => element.shadowRoot!.adoptedStyleSheets)
      const [molecule] = [...document.querySelectorAll('ubc-molecule')].map(
        (element) => element.shadowRoot!.adoptedStyleSheets,
      )
      return {
        counts: [...new Set(all.map((each) => each.length))],
        different: new Set(all.map((each) => each[1])).size,
        molecule: molecule!.length,
        isShared: molecule!.includes(all[0]![1]!),
      }
    }),
  ).toEqual({ counts: [2], different: 1, molecule: 2, isShared: false })
})

test('the rules are there when the drawing comes', async ({ page }) => {
  await open(page, '<p>Words</p>')
  expect(
    await page.evaluate(
      () =>
        new Promise((done) => {
          const element = document.createElement('ubc-formula')
          element.setAttribute('block', '')
          element.textContent = 'x'
          new MutationObserver(() => {
            const math = element.shadowRoot!.querySelector('math')
            if (math) done(getComputedStyle(math).fontFamily.includes('STIX Two Math'))
          }).observe(element.shadowRoot!, { childList: true, subtree: true })
          document.querySelector('main')!.append(element)
        }),
    ),
  ).toBe(true)
})

test('content.js is small and holds no rule for maths, and the font has its licence beside it', () => {
  const script = readFileSync(new URL('content.js', dist))
  expect(gzipSync(script, { level: 9 }).length).toBeLessThanOrEqual(10_000)
  expect(script.toString()).not.toMatch(/math\s*\{|ubc-m-/)
  const [font, ...others] = readdirSync(dist).filter((file) => file.endsWith('.woff2'))
  expect(others).toEqual([])
  expect(font).toMatch(/^stix-two-math-[0-9A-Z]{8}\.woff2$/)
  expect(readFileSync(new URL(font!, dist)).length).toBeLessThanOrEqual(260_000)
  expect(readFileSync(new URL('content.css', dist), 'utf8')).toContain(`url("${font}")`)
  expect(readFileSync(new URL('stix-two-math-OFL.txt', dist), 'utf8')).toContain('SIL OPEN FONT LICENSE Version 1.1')
})

test('maths in an iframe that is gone is not held either', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test clear the memory')
  await open(page, '')
  const { release } = await holdFont(page)
  await page.evaluate(
    async (html) => {
      const main = document.querySelector('main')!
      const gone: WeakRef<Element>[] = []
      for (let i = 0; i < 10; i++) {
        const frame = document.createElement('iframe')
        main.append(frame)
        main.insertAdjacentHTML('beforeend', html)
        const element = main.lastElementChild!
        frame.contentDocument!.body.append(element)
        gone.push(new WeakRef(element))
        await new Promise((done) => setTimeout(done, 50))
        frame.remove()
      }
      main.innerHTML = html // a new one comes, and the list forgets the others
      Object.assign(window, { gone })
    },
    await formula('x'),
  )
  const session = await page.context().newCDPSession(page)
  await expect
    .poll(async () => {
      await session.send('HeapProfiler.collectGarbage')
      return page.evaluate(
        () => (window as unknown as { gone: WeakRef<Element>[] }).gone.filter((each) => each.deref()).length,
      )
    })
    .toBeLessThan(3)
  release()
})

/** The signs that a WOFF2 file has: it reads the list of tables, and then the table `cmap`, in its format 12. */
function signsOf(file: Buffer): Set<number> {
  let at = 48
  const number = () => {
    let value = 0
    for (;;) {
      const byte = file[at++]!
      value = value * 128 + (byte & 127)
      if (byte < 128) return value
    }
  }
  let start = 0
  let cmap = -1
  for (let i = file.readUInt16BE(12); i > 0; i--) {
    const flags = file[at++]!
    const tag = flags & 63 // 0 is cmap, 10 is glyf, 11 is loca, and 63 has its name after it
    if (tag === 63) at += 4
    const length = number()
    const isChanged = tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0
    if (tag === 0) cmap = start
    start += isChanged ? number() : length
  }
  const table = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20))).subarray(cmap)
  const signs = new Set<number>()
  for (let i = 0; i < table.readUInt16BE(2); i++) {
    const part = table.subarray(table.readUInt32BE(8 + i * 8))
    if (part.readUInt16BE(0) !== 12) continue
    for (let group = 0; group < part.readUInt32BE(12); group++)
      for (let sign = part.readUInt32BE(16 + group * 12); sign <= part.readUInt32BE(20 + group * 12); sign++)
        signs.add(sign)
  }
  return signs
}

test('the font has all letters of \\mathscr, and the signs that people type or paste in place of a command', () => {
  const signs = signsOf(readFileSync(new URL('../fonts/stix-two-math.woff2', import.meta.url)))
  expect(signs.size).toBeGreaterThan(2000)
  expect([...'ℯℊℴ⅋⧟∆○●◦℃\u212b\u00b5−′″‴'].filter((sign) => !signs.has(sign.codePointAt(0)!))).toEqual([])
})

test('the prime of a derivative is easy to see: tall, and beside the top of the letter', async ({ page }) => {
  await open(
    page,
    '<ubc-formula><math><msup><mi>f</mi><mo class="tml-prime" lspace="0em" rspace="0em">′</mo></msup><mo>(</mo><mi>x</mi><mo>)</mo></math></ubc-formula>',
  )
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    // The letter is blue and the prime is red, so their ink can be measured. `ss04` is the rule of math-styles.ts.
    sheet.replaceSync(
      'main { background: white; padding: 40px } math { font-size: 100px; color: white } mi:first-child { color: blue } .tml-prime { color: red; font-feature-settings: "ss04" }',
    )
    document.adoptedStyleSheets = [sheet]
  })
  await expect.poll(() => faces(page)).toEqual(['loaded'])
  const picture = [...(await page.locator('main').screenshot())]
  const { letter, prime } = await page.evaluate(async (picture) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(picture)]))
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    const rows = (isInk: (red: number, blue: number) => boolean) => {
      const found = Array.from({ length: image.height }, (_, y) => y).filter((y) => {
        for (let x = 0; x < image.width; x++)
          if (isInk(data[(y * image.width + x) * 4]!, data[(y * image.width + x) * 4 + 2]!)) return true
        return false
      })
      return { top: found[0]!, bottom: found.at(-1)!, height: found.length }
    }
    return { letter: rows((red, blue) => blue - red > 128), prime: rows((red, blue) => red - blue > 128) }
  }, picture)
  // It is 0.33 in Firefox and 0.41 in the others. In the font of @fontsource it is 0.23, and higher up.
  expect(prime.height / letter.height).toBeGreaterThan(0.28)
  expect((prime.bottom - letter.top) / letter.height).toBeGreaterThan(0.15)
})
