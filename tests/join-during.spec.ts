// The join code that stays on a stage during a question: join-line, which is the default, join-corner and join-side.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { joinCode } from '../src/join.ts'
import { readCode } from './join-read.ts'
import { adjust, expectFitted, pageScroll, settle, spacing, visit, wcag, windows, words } from './look.ts'

const line = 'examples/join/during.html',
  long = 'examples/join/during-long.html',
  corner = 'examples/join/corner.html'
const schemes = ['light', 'dark'] as const
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const setScheme = async (page: Page, scheme: string) => {
  await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), scheme)
  await settle(page)
}

/** Puts another address and code in the page, with the picture that joinCode makes for them. */
const put = async (page: Page, address: string, code: string, layout = '') => {
  await page.locator('.join').evaluate(
    (el, { svg, address, code, layout }) => {
      el.setAttribute('class', `join ${layout}`)
      el.querySelector('svg')!.outerHTML = svg
      el.querySelector('.join-address')!.innerHTML = address.replace(/[.-](?=.)/g, '$&<wbr>')
      el.querySelector('.join-code')!.textContent = code
    },
    { svg: joinCode(`https://${address}/${code}`, `QR code for ${address}, code ${code}`), address, code, layout },
  )
  await settle(page)
}

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!

/** The picture and the words are apart from each other, from the question and from the chart. */
const expectApart = async (page: Page, what: string) => {
  const boxes = await page.evaluate(() => {
    const of = (el: Element) => {
      const { left, right, top, bottom } = el.getBoundingClientRect()
      return { left, right, top, bottom }
    }
    const lines = (selector: string) => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(selector)!)
      return of(range as unknown as Element)
    }
    return {
      question: of(document.querySelector('h1')!),
      chart: of(document.querySelector('ubc-chart')!),
      picture: of(document.querySelector('.join > svg')!),
      address: lines('.join-address'),
      code: lines('.join-code'),
    }
  })
  const all = Object.entries(boxes)
  // The box of the letters is taller than the letters. So the lines of the address and of the code, one above the other,
  // can share a little of their height.
  const slack = 0.25 * Math.min(boxes.address.bottom - boxes.address.top, boxes.code.bottom - boxes.code.top)
  const over = all.flatMap(([a, one], i) =>
    all
      .slice(i + 1)
      .filter(([b, two]) => {
        const room = a === 'address' && b === 'code' ? slack : 1
        return (
          one.left < two.right - 1 &&
          two.left < one.right - 1 &&
          one.top < two.bottom - room &&
          two.top < one.bottom - room
        )
      })
      .map(([b]) => `${a} and ${b}`),
  )
  expect(over, what).toEqual([])
}

const oneLine = (page: Page) =>
  page.locator('.join-code').evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return range.getClientRects().length
  })

/** The parts of the address, from one dot or hyphen to the next, that are not on one line. */
const brokenParts = (page: Page) =>
  page.locator('.join-address').evaluate((el) =>
    [...el.childNodes]
      .filter((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return node instanceof Text && range.getClientRects().length > 1
      })
      .map((node) => node.textContent),
  )

for (const path of [line, long, corner])
  test(`${path} fits, and both decoders read it, at each window size, in light and dark`, async ({ page }) => {
    test.setTimeout(90_000)
    const address = path === long ? 'https://climate-feedbacks.apps.example.ca/KMPTRW' : 'https://poll.example.ca/KMPT'
    for (const [width, height] of windows) {
      await visit(page, path, width, height)
      for (const scheme of schemes) {
        const what = `${width}, ${scheme}`
        await setScheme(page, scheme)
        await expectFitted(page, what)
        await expectApart(page, what)
        expect(await readCode(page), what).toEqual({ jsqr: address, zxing: address })
      }
    }
  })

test('the address and the code are text of 24 px or more, and larger than the words before them', async ({ page }) => {
  for (const path of [line, long, corner])
    for (const [width, height] of windows) {
      await visit(page, path, width, height)
      const size = async (text: RegExp) =>
        (await words(page)).filter((each) => each.part === 'aside' && text.test(each.text)).map((each) => each.size)
      const label = Math.max(...(await size(/^(Join at|Code)$/)))
      expect(label).toBeGreaterThanOrEqual(24)
      expect(Math.min(...(await size(/^(poll\.|KMPT|KMPTRW|climate-)$/))), `${path}, ${width}`).toBeGreaterThan(label)
    }
})

test('join-line is a band across the bottom, with the picture at the end', async ({ page }) => {
  await visit(page, line, 1920, 1080)
  const [picture, address, code, chart] = [
    await box(page, '.join > svg'),
    await box(page, '.join-address'),
    await box(page, '.join-code'),
    await box(page, 'ubc-chart'),
  ]
  expect(picture.height / 1080).toBeCloseTo(0.15, 2)
  expect(picture.width).toBeCloseTo(picture.height, 0)
  expect(address.x).toBeLessThan(code.x)
  expect(code.x).toBeLessThan(picture.x)
  expect(picture.x + picture.width).toBeCloseTo(chart.x + chart.width, 0)
  const at = async (x: number, y: number) =>
    (await page.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString('base64')
  const band = await at(1, 1078)
  expect(await at(1918, 1078)).toBe(band)
  expect(await at(1, Math.round(picture.y))).toBe(band)
  expect(await at(1, Math.round(chart.y + chart.height))).not.toBe(band)
  await adjust(page, ':root { --ubc-join-line-background: #ffcd00; --ubc-join-line-text: rgb(1, 2, 3) }')
  expect(await at(1, 1078)).not.toBe(band)
  expect(await page.locator('.join-code').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(1, 2, 3)')
})

test('join-corner has no band: a picture of a fifth of the height, and two lines beside it', async ({ page }) => {
  await visit(page, corner, 1920, 1080)
  const [picture, first, second] = [
    await box(page, '.join > svg'),
    await box(page, '.join > p'),
    await box(page, '.join > p:last-child'),
  ]
  expect(picture.height / 1080).toBeCloseTo(0.2, 2)
  expect(first.x).toBeGreaterThan(picture.x + picture.width)
  expect(second.x).toBe(first.x)
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height)
  expect(first.y).toBeGreaterThan(picture.y)
  expect(second.y + second.height).toBeLessThan(picture.y + picture.height)
  expect(await page.locator('.join').evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none')
})

test('the names of the defaults work, and an app rule of one class wins', async ({ page }) => {
  await visit(page, line)
  const before = await page.screenshot()
  await page.locator('.join').evaluate((el) => el.classList.add('join-line'))
  await settle(page)
  expect((await page.screenshot()).equals(before)).toBe(true)
  await adjust(page, '.join-code { font-size: 50px } .join-address { font-size: 40px }')
  expect(await page.locator('.join-code').evaluate((el) => getComputedStyle(el).fontSize)).toBe('50px')
})

const addresses = [
  'poll.ubc.ca/abc',
  'poll.example.ca',
  'feedback.example.ca',
  'climatefeedback.apps.ubc.ca',
  'climatefeedbackapp.example.ca',
  'climate-feedbacks.apps.example.ca',
  'participation-tool.geography.example.edu',
  'participationtoolforgeography.example.ca',
]
for (const layout of ['join-line', 'join-corner'])
  test(`${layout}: addresses of 15 to 40 letters and codes of 4 to 6 fit, in each theme`, async ({ page }) => {
    test.setTimeout(240_000)
    expect(addresses.map((each) => each.length)).toEqual(expect.arrayContaining([15, 40]))
    for (const [width, height] of windows) {
      await visit(page, line, width, height)
      for (const name of ['default', ...themes]) {
        await adjust(page, name === 'default' ? '' : read(`examples/themes/${name}.css`))
        for (const address of addresses)
          for (const code of ['KMPT', 'KMPTRW', 'WWWWWW']) {
            const what = `${name}, ${width}, ${address}, ${code}`
            await put(page, address, code, layout)
            await expectFitted(page, what)
            await expectApart(page, what)
            expect(await oneLine(page), what).toBe(1)
            if (code !== 'WWWWWW') expect(await brokenParts(page), what).toEqual([])
          }
      }
    }
  })

for (const path of [line, corner])
  test(`${path}: a small window is an ordinary page, and nothing goes past its side, also with the text spacing of WCAG 1.4.12`, async ({
    page,
  }) => {
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [1440, 400],
    ] as const) {
      await visit(page, path, width, height)
      for (const [address, code] of [
        ['poll.example.ca', 'KMPT'],
        ['participationtoolforgeography.example.ca', 'WWWWWW'],
      ] as const)
        for (const css of ['', spacing]) {
          await adjust(page, css)
          await put(page, address, code, path === corner ? 'join-corner' : '')
          const what = `${width}, ${address}, ${css && 'spacing'}`
          expect((await pageScroll(page))[0], what).toBe(0)
          expect(
            (await words(page)).filter((each) => each.right > width + 1 || each.left < 0),
            what,
          ).toEqual([])
          expect(await oneLine(page), what).toBe(1)
          await expectApart(page, what)
        }
    }
  })

test('with the text spacing of WCAG 1.4.12 a projector loses nothing', async ({ page }) => {
  for (const [path, layout] of [
    [line, 'join-line'],
    [long, 'join-line'],
    [corner, 'join-corner'],
    [long, 'join-corner'],
  ] as const)
    for (const [width, height] of windows) {
      await visit(page, path, width, height)
      await page.locator('.join').evaluate((el, layout) => {
        el.setAttribute('class', `join ${layout}`)
      }, layout)
      await adjust(page, spacing)
      await settle(page)
      const what = `${path}, ${layout}, ${width}`
      expect(await pageScroll(page), what).toEqual([0, 0])
      // The answers can scroll in their own area, so only the words and the picture of the code are measured here.
      const aside = page.locator('ubc-stage .aside')
      // The space of 2em below each line is too much for join-corner. Its area scrolls, says so, and is a stop for the keyboard.
      if (layout === 'join-corner') {
        await expect(aside.locator('.more'), what).toHaveText(/Scroll to see it/)
        const scroller = page.getByRole('region', { name: 'Details' })
        await expect(scroller, what).toHaveAttribute('tabindex', '0')
        await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight))
        await expect(page.locator('.join-code'), what).toBeInViewport({ ratio: 0.9 })
        continue
      }
      await expect(aside.locator('.more'), what).toBeHidden()
      const [area, picture, address, code] = [
        (await aside.boundingBox())!,
        await box(page, '.join > svg'),
        await box(page, '.join-address'),
        await box(page, '.join-code'),
      ]
      for (const each of [picture, address, code]) {
        expect(each.y, what).toBeGreaterThanOrEqual(area.y)
        expect(each.y + each.height, what).toBeLessThanOrEqual(height)
        expect(each.x + each.width, what).toBeLessThanOrEqual(width)
      }
    }
})

test('axe finds nothing, in light and dark, wide and at 320 px', async ({ page }) => {
  for (const path of [line, long, corner])
    for (const [width, height] of [
      [1440, 900],
      [320, 640],
    ] as const) {
      await visit(page, path, width, height)
      for (const scheme of schemes) {
        await setScheme(page, scheme)
        expect(
          (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations,
          `${path}, ${width}, ${scheme}`,
        ).toEqual([])
      }
    }
})

test('in forced colours the picture is still black on white, and a line takes the place of the band', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'it has no forced colours')
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  for (const path of [line, long, corner]) {
    await visit(page, path)
    const found = await readCode(page)
    expect(found.zxing).toMatch(/^https:/)
    expect(found.jsqr).toBe(found.zxing)
    await expectFitted(page, path)
  }
  await visit(page, line)
  expect(await page.locator('.join').evaluate((el) => getComputedStyle(el, '::before').borderBlockStartWidth)).toBe(
    '2px',
  )
})

test('without the script the words and the picture are in the page, and nothing scrolls sideways', async ({ page }) => {
  for (const path of [line, corner])
    for (const [width, height] of [
      [1440, 900],
      [320, 640],
    ] as const) {
      await visit(page, path, width, height, false)
      await expect(page.getByRole('img', { name: 'QR code for poll.example.ca, code KMPT' })).toBeVisible()
      await expect(page.locator('.join-address')).toBeVisible()
      await expect(page.locator('.join-code')).toBeVisible()
      expect((await pageScroll(page))[0]).toBe(0)
    }
})

test('the page says nothing in the console and asks no other site', async ({ page }) => {
  const said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://ubc.test') said.push(request.url())
  })
  for (const path of [line, long, corner]) await visit(page, path)
  expect(said).toEqual([])
})

test('a code in an aside with no class="join" looks as before', async ({ page }) => {
  const look = (selector: string) =>
    page.locator(selector).evaluate((el) => {
      const { display, fontSize, letterSpacing, marginInlineStart, color } = getComputedStyle(el)
      return {
        display,
        fontSize,
        letterSpacing,
        marginInlineStart,
        color: color === getComputedStyle(el.parentElement!).color,
      }
    })
  await visit(page, 'examples/stage/light.html')
  await page
    .locator('ubc-stage')
    .evaluate((el) =>
      el.insertAdjacentHTML('beforeend', '<p slot="aside" id="here">Code <strong class="join-code">KMPT</strong></p>'),
    )
  await settle(page)
  expect(await look('#here .join-code')).toMatchObject({ display: 'inline', marginInlineStart: '4.32px', color: true })
  const [size, space] = await page
    .locator('#here .join-code')
    .evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(el).letterSpacing)])
  expect(size).toBeCloseTo(43.2, 1) // 1.5 times the 28.8 px of the line at the bottom
  expect(space).toBeCloseTo(2.592, 2)
  await visit(page, 'examples/app/course.html')
  await page
    .locator('ubc-app')
    .evaluate((el) =>
      el.insertAdjacentHTML('beforeend', '<p slot="aside" id="here">Code <strong class="join-code">KMPT</strong></p>'),
    )
  await settle(page)
  expect(await look('#here .join-code')).toMatchObject({ display: 'block', fontSize: '52px', marginInlineStart: '0px' })
})

test.describe('join-side: the code in the column at the side', () => {
  const side = 'examples/join/side.html'
  /** The box of the picture, or null when it is hidden, and the place where the words end. */
  const inside = (page: Page) =>
    page.evaluate(() => {
      const picture = document.querySelector('.join > svg')!.getBoundingClientRect()
      const code = document.querySelector('.join-code')!
      const range = document.createRange()
      range.selectNodeContents(code)
      return {
        picture: picture.width && { width: picture.width, height: picture.height },
        codeRight: range.getBoundingClientRect().right,
        codeBottom: code.getBoundingClientRect().bottom,
        size: parseFloat(getComputedStyle(code).fontSize),
      }
    })

  test('it fits, both decoders read it, and axe finds nothing, at each window size, in light and dark', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const address = 'https://poll.example.ca/KMPT'
    for (const [width, height] of windows) {
      await visit(page, side, width, height)
      for (const scheme of schemes) {
        await setScheme(page, scheme)
        await expectFitted(page, `${width}, ${scheme}`)
        await expectApart(page, `${width}, ${scheme}`)
        expect(await readCode(page), `${width}, ${scheme}`).toEqual({ jsqr: address, zxing: address })
        expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
      }
      const { picture, size } = await inside(page)
      if (width >= 1440) {
        expect(size, 'the code grows with the window').toBeGreaterThan(0.055 * width)
        expect(
          await page.locator('.join-address').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
          'the address too',
        ).toBeGreaterThan(0.022 * width)
      }
      expect(picture && picture.width / width, 'the picture that was approved').toBeCloseTo(0.19, 2)
    }
  })

  test('long addresses and wide codes: the words stay whole in the column, in each theme', async ({ page }) => {
    test.setTimeout(240_000)
    for (const [width, height] of windows) {
      await visit(page, side, width, height)
      for (const theme of ['', ...themes]) {
        await adjust(page, theme && read(`examples/themes/${theme}.css`))
        for (const address of addresses)
          for (const code of ['KMPT', 'KMPTRW', 'WWWWWW']) {
            await put(page, address, code, 'join-side')
            const what = `${width}, ${theme}, ${address}, ${code}`
            const { picture, codeRight, codeBottom, size } = await inside(page)
            expect(await oneLine(page), what).toBe(1)
            expect(codeRight, what).toBeLessThanOrEqual(width)
            expect(codeBottom, what).toBeLessThanOrEqual(height)
            expect(size, what).toBeGreaterThanOrEqual(24)
            await expect(page.locator('ubc-stage .more:visible'), what).toHaveCount(0)
            if (code !== 'WWWWWW')
              expect(picture && Math.min(picture.width, picture.height) / width, what).toBeGreaterThan(0.149)
          }
      }
    }
  })

  test('below a clock, the words stay whole at each window size, and an ordinary address keeps its picture', async ({
    page,
  }) => {
    for (const [width, height] of windows) {
      await visit(page, side, width, height)
      await page
        .locator('ubc-stage')
        .evaluate((el) => el.insertAdjacentHTML('beforeend', '<ubc-timer slot="timer"><p>5 minutes</p></ubc-timer>'))
      for (const [address, code] of [
        ['poll.example.ca', 'KMPT'],
        ['climate-feedbacks.apps.example.ca', 'KMPTRW'],
        ['participation-tool.geography.example.edu', 'WWWWWW'],
      ] as const) {
        await put(page, address, code, 'join-side')
        const what = `${width}, ${address}`
        const { picture, codeRight, codeBottom } = await inside(page)
        expect(await oneLine(page), what).toBe(1)
        expect(await brokenParts(page), what).toEqual([])
        expect(codeRight, what).toBeLessThanOrEqual(width)
        expect(codeBottom, what).toBeLessThanOrEqual(height)
        await expect(page.locator('ubc-stage .more:visible'), what).toHaveCount(0)
        if (code !== 'WWWWWW') {
          expect(picture && Math.min(picture.width, picture.height) / width, what).toBeGreaterThan(0.149)
          expect((await readCode(page)).zxing, what).toBe(`https://${address}/${code}`)
        }
      }
    }
  })

  test('with the text spacing of WCAG 1.4.12, below a clock, the code stays on the screen', async ({ page }) => {
    for (const [width, height] of windows) {
      await visit(page, side, width, height)
      await page
        .locator('ubc-stage')
        .evaluate((el) => el.insertAdjacentHTML('beforeend', '<ubc-timer slot="timer"><p>5 minutes</p></ubc-timer>'))
      await adjust(page, spacing)
      await put(page, 'climate-feedbacks.apps.example.ca', 'KMPTRW', 'join-side')
      expect((await inside(page)).codeBottom, `${width}`).toBeLessThanOrEqual(height)
    }
  })

  test('a part of the address of 15 letters stays whole alone, and one of 10 below a clock', async ({ page }) => {
    for (const [width, height] of windows) {
      await visit(page, side, width, height)
      await put(page, 'climatefeedbac.example.ca', 'KMPT', 'join-side') // 14 letters and the dot
      expect(await brokenParts(page), `${width}, alone`).toEqual([])
      await page
        .locator('ubc-stage')
        .evaluate((el) => el.insertAdjacentHTML('beforeend', '<ubc-timer slot="timer"><p>5 minutes</p></ubc-timer>'))
      await put(page, 'feedbacks.example.ca', 'KMPT', 'join-side') // 9 letters and the dot
      expect(await brokenParts(page), `${width}, below a clock`).toEqual([])
      expect((await inside(page)).picture, `${width}, below a clock`).not.toBe(0)
    }
  })

  test('when the side is too full, the picture goes and the words stay', async ({ page }) => {
    await visit(page, side, 1280, 500)
    expect((await inside(page)).picture).not.toBe(0)
    await page
      .locator('.join')
      .evaluate((el) =>
        el.insertAdjacentHTML(
          'beforeend',
          '<p>The class ends at 11:20, and the poll stays open until noon for people who need more time.</p>',
        ),
      )
    await settle(page)
    const { picture, codeBottom } = await inside(page)
    expect(picture).toBe(0)
    expect(codeBottom).toBeLessThan(500)
  })

  test('320 px, with the text spacing of WCAG 1.4.12, and without the script: nothing scrolls sideways', async ({
    page,
  }) => {
    for (const script of [true, false]) {
      await visit(page, side, 320, 640, script)
      await put(page, 'participation-tool.geography.example.edu', 'KMPTRW', 'join-side')
      expect((await pageScroll(page))[0]).toBe(0)
      await adjust(page, spacing)
      await settle(page)
      expect((await pageScroll(page))[0]).toBe(0)
      await expect(page.locator('.join > svg')).toBeVisible()
    }
  })
})
