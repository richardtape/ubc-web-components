// The page that a room sees while people join: join-picture, join-letters and join-both.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { themeSource } from '../scripts/theme.ts'
import { readCode } from './join-read.ts'
import { adjust, contrast, pageScroll, settle, shown, spacing, visit, wcag, windows, words } from './look.ts'

const at = (name: string) => `examples/join/${name}.html`
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const [picture, letters, both] = ['before', 'letters', 'both'].map(at) as [string, string, string]
const every = ['before', 'dark', 'long', 'letters', 'both'].map(at)
const schemes = ['light', 'dark'] as const

const box = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    })
/** How many lines the words of an element take. */
const lines = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const tops = [...range.getClientRects()]
      .filter(({ width }) => width > 1)
      .map(({ bottom }) => bottom)
      .sort((a, b) => a - b)
    return tops.filter((top, i) => !i || top - tops[i - 1]! > 12).length
  })
const style = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property)
/** All is on the screen and large enough, and nothing is on top of another thing. The lines of the code are closer than its
 * typeface asks for, so the browser gives a box for its letters that is taller than them: this takes the box of the element. */
const expectFitted = async (page: Page, what: string) => {
  expect(await pageScroll(page), `${what}: the page scrolls`).toEqual([0, 0])
  await expect(page.locator('ubc-stage .more:visible'), `${what}: it scrolls`).toHaveCount(0)
  const { width, height } = page.viewportSize()!
  const code = await page.locator('.join-code').textContent()
  const { top, bottom } = await box(page, '.join-code')
  const all = (await words(page)).map((each) => (each.text === code ? { ...each, top, bottom } : each))
  expect(all.length).toBeGreaterThan(5)
  expect(
    all.filter(({ size }) => size < 24),
    `${what}: under 24 px`,
  ).toEqual([])
  const svg = await box(page, '.join > svg')
  const parts = [...all, { text: 'the picture', ...svg }]
  expect(
    parts.filter((each) => each.left < -1 || each.top < -1 || each.right > width + 1 || each.bottom > height + 1),
    `${what}: off the screen`,
  ).toEqual([])
  const blocks = await page
    .locator('.join > svg, .join-address, .join-code, .join-count, .join-note, [slot=title]')
    .evaluateAll((every) =>
      every.map((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect()
        return { name: el.getAttribute('class') ?? el.localName, left, right, top, bottom }
      }),
    )
  const over = blocks.flatMap((a, i) =>
    blocks
      .slice(i + 1)
      .filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
      .map((b) => `${a.name}, ${b.name}`),
  )
  expect(over, `${what}: one covers another`).toEqual([])
}
/** The colour of one pixel of the window. */
const pixel = async (page: Page, x: number, y: number) =>
  (await page.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString('base64')
const setScheme = async (page: Page, scheme: string) => {
  await page.locator('ubc-stage').evaluate((el, value) => el.setAttribute('scheme', value), scheme)
  await settle(page)
}
/** Another address and code, as an app writes them: a place to break after each dot and hyphen. */
const put = async (page: Page, address: string, code: string) => {
  await page.evaluate(
    ([address, code]) => {
      const place = document.querySelector('.join-address')!
      place.replaceChildren(
        ...address!.split(/(?<=[.-])/).flatMap((part, i) => (i ? [document.createElement('wbr'), part] : [part])),
      )
      document.querySelector('.join-code')!.textContent = code!
    },
    [address, code],
  )
  await settle(page)
}
/** The stage does not see a new sheet, so the window tells it. */
const refit = async (page: Page) => {
  await page.evaluate(() => {
    dispatchEvent(new Event('resize'))
  })
  await settle(page)
}

for (const path of every)
  test(`${path}: two decoders read it, and it fits, at each size, light and dark`, async ({ page }) => {
    test.setTimeout(90_000)
    await visit(page, path)
    const [, host, code] = (await page.locator('.join > svg').getAttribute('aria-label'))!.match(
      /^QR code for (\S+), code (\w+)$/,
    )!
    await expect(page.locator('.join-address')).toHaveText(host!)
    await expect(page.locator('.join-code')).toHaveText(code!)
    for (const scheme of schemes) {
      await setScheme(page, scheme)
      for (const [width, height] of windows) {
        await page.setViewportSize({ width, height })
        await settle(page)
        const what = `${scheme}, ${width}`
        expect(await readCode(page), what).toEqual({
          jsqr: `https://${host}/${code}`,
          zxing: `https://${host}/${code}`,
        })
        await expectFitted(page, what)
        expect(await lines(page, '.join-code'), what).toBe(1)
      }
    }
  })

// This takes no screenshot: for one, Playwright adds a style of its own in WebKit, and the policy says so in the console.
for (const path of every)
  test(`${path}: no console message, and no request to another site`, async ({ page }) => {
    const said: string[] = []
    page.on('console', (message) => said.push(message.text()))
    page.on('pageerror', (error) => said.push(error.message))
    page.on('request', (request) => {
      if (!request.url().startsWith('http://ubc.test/')) said.push(request.url())
    })
    await visit(page, path)
    for (const scheme of schemes) {
      await setScheme(page, scheme)
      for (const [width, height] of [...windows, [320, 640]] as const) {
        await page.setViewportSize({ width, height })
        await settle(page)
      }
    }
    expect(said).toEqual([])
  })

test('join-picture: the picture has the height of the window, and at most 57% of its width', async ({ page }) => {
  for (const [width, height] of [...windows, [1280, 720], [2560, 1080]] as const) {
    await visit(page, picture, width, height)
    const svg = await box(page, '.join > svg')
    const side = Math.min(svg.width, svg.height)
    expect(side, `${width}`).toBeCloseTo(Math.min(height, width * 0.57), 0)
    if (width / height > 1.7) expect(side).toBeGreaterThanOrEqual(0.85 * height)
    expect((await box(page, '.join-words')).left).toBeGreaterThan(svg.right + 20)
  }
})

test('join-picture: the dark panel and the white reach the edges of the window, light and dark, in each theme', async ({
  page,
}) => {
  await visit(page, picture, 1024, 768)
  for (const name of ['default', ...themes]) {
    await adjust(page, name === 'default' ? '' : read(`examples/themes/${name}.css`))
    for (const scheme of schemes) {
      await setScheme(page, scheme)
      const [white, panel] = [await pixel(page, 0, 0), await pixel(page, 1023, 0)]
      expect(white, `${name}, ${scheme}`).not.toBe(panel)
      for (const [x, y] of [
        [0, 767],
        [570, 767],
      ] as const)
        expect(await pixel(page, x, y), `${name}, ${scheme}, ${x} ${y}`).toBe(white)
      for (const [x, y] of [
        [1023, 767],
        [600, 0],
        [600, 767],
      ] as const)
        expect(await pixel(page, x, y), `${name}, ${scheme}, ${x} ${y}`).toBe(panel)
    }
  }
})

test('join-letters: the address is one line above, the code has the width, and the picture is a third of the height', async ({
  page,
}) => {
  for (const [width, height] of windows) {
    await visit(page, letters, width, height)
    const [head, code, svg, count, note] = [
      await box(page, '.join h1'),
      await box(page, '.join-code'),
      await box(page, '.join > svg'),
      await box(page, '.join-count'),
      await box(page, '.join-note'),
    ]
    expect(await lines(page, '.join h1')).toBe(1)
    expect(head.bottom).toBeLessThanOrEqual(code.top + 1)
    const drawn = (await words(page)).find(({ text }) => text === 'KMPT')!
    expect(drawn.right - drawn.left, `${width}`).toBeGreaterThan(0.8 * width)
    expect(svg.height / height).toBeCloseTo(0.33, 2)
    expect(svg.top).toBeGreaterThanOrEqual(code.bottom - 1)
    expect(width - svg.right).toBeLessThan(0.05 * width)
    expect(count.top).toBeGreaterThan(code.bottom)
    expect(note.top).toBeGreaterThanOrEqual(count.bottom)
  }
})

test('join-both: below the title, the picture at the left and the words at the right, each in its half', async ({
  page,
}) => {
  for (const [width, height] of windows) {
    await visit(page, both, width, height)
    const [title, svg, address, code, note] = [
      await box(page, 'h1'),
      await box(page, '.join > svg'),
      await box(page, '.join-address'),
      await box(page, '.join-code'),
      await box(page, '.join-note'),
    ]
    expect(svg.top).toBeGreaterThan(title.bottom)
    expect(Math.min(svg.width, svg.height) / height, `${width}`).toBeGreaterThan(0.5)
    expect(svg.left, 'it starts where the title starts').toBeLessThan(title.left + 1)
    expect(svg.right).toBeLessThan(width / 2)
    expect(address.left).toBeGreaterThan(width / 2)
    expect(code.top).toBeGreaterThan(address.bottom)
    expect(note.top).toBeGreaterThanOrEqual(svg.bottom)
  }
})

// 15 to 40 letters. The code with six of the widest letter is the hardest.
const addresses = [
  'join.example.ca',
  'biogeochemistry.example.ca',
  'climate-feedbacks.apps.example.ca',
  'climate-feedbacks-27.teaching.example.ca',
]
const codes = ['KMPT', 'WWWW', 'KMPTR', 'KMPTRW', 'WWWWWW']
for (const path of [picture, letters, both])
  test(`${path}: each length of address and code fits, and the code is on one line`, async ({ page }) => {
    test.setTimeout(90_000)
    expect(addresses.map(({ length }) => length)).toEqual([15, 26, 33, 40])
    await visit(page, path)
    for (const [width, height] of windows) {
      await page.setViewportSize({ width, height })
      for (const address of addresses)
        for (const code of codes) {
          await put(page, address, code)
          const what = `${width}, ${address}, ${code}`
          await expectFitted(page, what)
          expect(await lines(page, '.join-code'), what).toBe(1)
          // An address goes to a new line only after a dot or a hyphen, and in join-letters never.
          const pieces = (await words(page)).filter(({ text }) => address.includes(text) && text.length > 1)
          expect(
            pieces.every(({ top, bottom, size }) => bottom - top < 1.7 * size),
            what,
          ).toBe(true)
          if (path === letters) expect(await lines(page, '.join-address'), what).toBe(1)
          else
            for (const each of ['.join-address', '.join-code'])
              expect((await box(page, each)).left, what).toBeGreaterThanOrEqual((await box(page, '.join > svg')).right)
        }
    }
  })

test('the count and the note can be absent', async ({ page }) => {
  for (const path of [picture, letters, both])
    for (const gone of ['.join-count', '.join-note', '.join-count, .join-note']) {
      await visit(page, path, 1024, 768)
      await page.locator(gone).evaluateAll((all) => all.forEach((el) => el.remove()))
      await settle(page)
      expect(await pageScroll(page), `${path}, no ${gone}`).toEqual([0, 0])
      await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0)
      expect((await box(page, '.join-code')).bottom).toBeLessThan(768)
    }
})

test('join-picture is what join does alone', async ({ page }) => {
  await visit(page, picture)
  const alone = (await page.screenshot()).toString('base64')
  await page.locator('.join').evaluate((el) => el.classList.add('join-picture'))
  await settle(page)
  expect((await page.screenshot()).toString('base64')).toBe(alone)
})

for (const path of every) {
  test(`${path}: axe finds nothing, wide and at 320 px, light and dark`, async ({ page }) => {
    await visit(page, path)
    for (const scheme of schemes) {
      await setScheme(page, scheme)
      for (const [width, height] of [
        [1440, 900],
        [320, 640],
      ] as const) {
        await page.setViewportSize({ width, height })
        await settle(page)
        expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, `${scheme}, ${width}`).toEqual([])
      }
    }
  })

  test(`${path}: 320 px, and the text spacing of WCAG 1.4.12`, async ({ page }) => {
    await visit(page, path, 320, 640)
    const check = async (what: string) => {
      expect((await pageScroll(page))[0], what).toBe(0)
      expect(
        (await words(page)).filter(({ left, right }) => left < 0 || right > 320),
        what,
      ).toEqual([])
      expect(await lines(page, '.join-code'), what).toBe(1)
      const svg = await box(page, '.join > svg')
      expect(svg.left, what).toBeGreaterThanOrEqual(0)
      expect(svg.width, what).toBeGreaterThan(200)
    }
    await check('320 px')
    await put(page, 'climate-feedbacks-27.teaching.example.ca', 'WWWWWW')
    await check('a wide code')
    await adjust(page, spacing)
    await refit(page)
    await check('spacing')
    for (const [width, height] of windows) {
      await visit(page, path, width, height)
      await adjust(page, spacing)
      await refit(page)
      await expectFitted(page, `spacing, ${width}`)
    }
  })

  test(`${path}: in forced colours the picture stays black on white`, async ({ page }) => {
    for (const colorScheme of schemes) {
      await page.emulateMedia({ forcedColors: 'active', colorScheme })
      await visit(page, path)
      const [, host, code] = (await page.locator('.join > svg').getAttribute('aria-label'))!.match(
        /for (\S+), code (\w+)/,
      )!
      expect(await readCode(page)).toEqual({ jsqr: `https://${host}/${code}`, zxing: `https://${host}/${code}` })
      await expectFitted(page, colorScheme)
    }
  })

  test(`${path}: without the script it is readable, and the picture is there`, async ({ page }) => {
    for (const [width, height] of [...windows, [320, 640]] as const) {
      await visit(page, path, width, height, false)
      expect((await pageScroll(page))[0], `${width}`).toBe(0)
      const all = await words(page)
      expect(
        all.filter((each) => each.left < 0 || each.right > width),
        `${width}`,
      ).toEqual([])
      expect(
        all.filter(({ size }) => size < (width === 320 ? 20 : 24)),
        `${width}`,
      ).toEqual([])
      expect(await lines(page, '.join-code')).toBe(1)
    }
    await visit(page, path, 1440, 900, false)
    const { jsqr, zxing } = await readCode(page)
    expect(jsqr).toMatch(/^https:/)
    expect(zxing).toBe(jsqr)
  })

  test(`${path}: in each theme it fits, and the decoders read it`, async ({ page }) => {
    test.setTimeout(120_000)
    await visit(page, path)
    for (const name of themes) {
      await adjust(page, read(`examples/themes/${name}.css`))
      for (const scheme of schemes) {
        await setScheme(page, scheme)
        for (const [width, height] of windows) {
          await page.setViewportSize({ width, height })
          await refit(page)
          await expectFitted(page, `${name}, ${scheme}, ${width}`)
        }
        const { jsqr, zxing } = await readCode(page)
        expect(jsqr, `${name}, ${scheme}`).toMatch(/^https:/)
        expect(zxing, `${name}, ${scheme}`).toBe(jsqr)
        const behind = await style(page, /both|letters/.test(path) ? 'ubc-stage' : '.join-words', 'background-color')
        for (const each of ['.join-address', '.join-code', '.join-note'])
          expect(
            contrast(await style(page, each, 'color'), behind),
            `${name}, ${scheme}, ${each}`,
          ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
}

for (const [value, path, selector, property] of [
  ['join-panel-background', picture, '.join-words', 'background-color'],
  ['join-panel-text', picture, '.join-code', 'color'],
  ['join-code-text', letters, '.join-code', 'color'],
] as const)
  test(`--ubc-${value} changes its part`, async ({ page }) => {
    await visit(page, path)
    await adjust(page, `:root { --ubc-${value}: rgb(1, 2, 3) }`)
    expect(shown(await style(page, selector, property))).toEqual([1, 2, 3])
  })

test('200% text at 1440 px still fits, and the rule of an app wins', async ({ page }) => {
  for (const path of [picture, letters, both]) {
    await visit(page, path)
    await adjust(page, ':root { font-size: 200% }')
    await refit(page)
    await expectFitted(page, path)
    await adjust(page, '.join-code { color: rgb(1, 2, 3); font-size: 60px }')
    expect(await style(page, '.join-code', 'color')).toBe('rgb(1, 2, 3)')
    expect(await style(page, '.join-code', 'font-size')).toBe('60px')
  }
})

test('no rule for this page reaches a join code in the line at the bottom', async ({ page }) => {
  const block = themeSource()
    .split('/* join: the page before the activity */')[1]!
    .split('/* join: the end of the page before')[0]!
  const selectors = [...block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?<=^|[{};])\s*(ubc-stage[^{}]+?)\s*\{/g)].map(
    (found) => found[1]!.replace(/::before/g, ''),
  )
  expect(selectors.length).toBeGreaterThan(30)
  for (const name of ['join', 'join join-line', 'join join-corner', 'join join-side']) {
    await visit(page, picture)
    expect(
      await page.locator('.join').evaluate(
        (el, [name, selectors]) => {
          Object.assign(el, { className: name, slot: 'aside' })
          return [el.parentElement!, el, ...el.querySelectorAll('*')].flatMap((each) =>
            selectors.filter((selector) => each.matches(selector)),
          )
        },
        [name, selectors] as const,
      ),
      name,
    ).toEqual([])
  }
})
