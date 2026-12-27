// What a student sees on a phone or a laptop when they join: the box for the code, a wrong code, and "You are in".
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { open } from './open.ts'
import { contrast } from './look.ts'
import {
  adjust,
  axe,
  background,
  checkExamples,
  listen,
  pass,
  settle,
  sideways,
  stopClock,
  visit,
  words,
} from './pages.ts'

const folder = 'examples/join'
const type = `${folder}/type.html`,
  wrong = `${folder}/wrong.html`,
  plain = `${folder}/plain.html`
const inPages = [`${folder}/in.html`, `${folder}/plain-in.html`]
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const theme = (name: string) => read(`examples/themes/${name}.css`)

checkExamples([type, wrong, plain])

/** Opens a page of the waiting room with an app behind it, which says if the question is open. */
async function wait(page: Page, path: string, { open: isOpen = false, width = 390, height = 844, script = true } = {}) {
  const app = {
    open: isOpen,
    joined: undefined as undefined | boolean,
    asked: 0,
    hold: undefined as undefined | Promise<void>,
  }
  await page.setViewportSize({ width, height })
  // `open` serves the files, and a route that comes later goes first. So it opens one page before the app is there.
  await open(page, type, { script })
  await page.route('**/question.json', async (route) => {
    app.asked++
    await app.hold
    await route.fulfill({ json: { open: app.open, joined: app.joined } })
  })
  await page.route('http://ubc.test/question', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Question</title><h1>Question</h1>' }),
  )
  await page.goto(`http://ubc.test/${path}`)
  await settle(page)
  return app
}

for (const path of inPages)
  test.describe(path, () => {
    for (const colorScheme of ['light', 'dark'] as const)
      test(`axe finds nothing, ${colorScheme}, at 1440 and at 320 px`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        for (const width of [1440, 320]) {
          await wait(page, path, { width })
          expect(await axe(page)).toEqual([])
        }
      })

    test('it is a page to copy, with one main landmark and nothing in the console', async ({ page }) => {
      const said = listen(page)
      const app = await wait(page, path)
      await expect.poll(() => app.asked).toBeGreaterThan(0)
      const html = read(path)
      expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
      expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      await expect(page.getByRole('main')).toHaveCount(1)
      expect(said).toEqual([])
    })

    test('at 320 px nothing scrolls sideways or is cut, also with large text, text spacing, and without the script', async ({
      page,
    }) => {
      for (const script of [true, false]) {
        await wait(page, path, { width: 320, height: 640, script })
        await expect(page.getByRole('heading', { name: 'You are in' })).toBeVisible()
        for (const css of ['', ':root { font-size: 200% }', spacing]) {
          await adjust(page, css)
          await settle(page)
          expect(await sideways(page), css).toBe(0)
          expect(
            (await words(page)).filter(({ left, right }) => left < 0 || right > 320),
            css,
          ).toEqual([])
        }
      }
    })
  })

const spacing =
  '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }'

/** The width of the words in the box, as the box draws them, and the room that the box has for them. */
const fit = (page: Page) =>
  page.locator('input').evaluate((input: HTMLInputElement) => {
    const style = getComputedStyle(input)
    const copy = document.createElement('span')
    copy.textContent = style.textTransform === 'uppercase' ? input.value.toUpperCase() : input.value
    for (const name of ['font-family', 'font-size', 'font-weight', 'letter-spacing'])
      copy.style.setProperty(name, style.getPropertyValue(name))
    copy.style.whiteSpace = 'pre'
    document.body.append(copy)
    const wide = copy.getBoundingClientRect().width
    copy.remove()
    return {
      wide,
      room: input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      size: parseFloat(style.fontSize),
    }
  })

const sizeOf = (page: Page, size: number | null) =>
  page
    .locator('input')
    .evaluate((input: HTMLInputElement, size) => (size ? (input.size = size) : input.removeAttribute('size')), size)

const box = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
    return { left, right, top, bottom, width, height }
  })

test.describe('the box for the code', () => {
  test('is very large, with one button of the same width, in the middle of the screen', async ({ page }) => {
    await visit(page, type, 390, 844)
    const input = await box(page, 'input'),
      button = await box(page, 'button'),
      form = await box(page, 'form')
    expect(input.height).toBeGreaterThanOrEqual(128)
    expect(input.width).toBeCloseTo(350, 0)
    expect(button.width).toBeCloseTo(input.width, 0)
    expect(button.height).toBeGreaterThanOrEqual(56)
    expect(Math.abs((form.top + form.bottom) / 2 - 422)).toBeLessThan(20)
    await expect(page.locator('input')).toHaveCSS('text-transform', 'uppercase')
    await expect(page.locator('input')).toHaveCSS('text-align', 'center')
    await page.locator('input').fill('kmpt')
    expect((await fit(page)).size, 'as large as the approved picture, about').toBeGreaterThanOrEqual(72)
    const large = (await fit(page)).size
    await sizeOf(page, 6)
    expect((await fit(page)).size).toBeGreaterThanOrEqual(48)
    expect((await fit(page)).size).toBeLessThan(large)
  })

  test('on a laptop it is a narrow column in the middle', async ({ page }) => {
    await visit(page, type, 1280, 800)
    const input = await box(page, 'input')
    expect(input.width).toBeLessThanOrEqual(512)
    expect(input.width).toBeGreaterThanOrEqual(448)
    expect(Math.abs((input.left + input.right) / 2 - 640)).toBeLessThan(2)
  })

  // The size of the box, not its most letters, chooses the size of the letters. Spaces also count as letters for `maxlength`.
  for (const [letters, size, width] of (
    [
      [4, 4],
      [5, 5],
      [6, 6],
      [6, null],
    ] as const
  ).flatMap(([letters, size]) => [320, 390, 1280].map((width) => [letters, size, width] as const)))
    test(`holds ${letters} of the widest letter at ${width} px with ${size ? `size="${size}"` : 'no size'}, also with text spacing, large text and each theme`, async ({
      page,
    }) => {
      await visit(page, type, width, 844)
      await sizeOf(page, size)
      await page.locator('input').fill('w'.repeat(letters))
      await expect(page.locator('input')).toHaveValue('w'.repeat(letters)) // none is cut
      for (const css of ['', spacing, ':root { font-size: 200% }', ...themes.map(theme)]) {
        await adjust(page, css)
        await settle(page)
        const { wide, room } = await fit(page)
        expect(wide, css.slice(0, 60)).toBeLessThanOrEqual(room)
        expect(await sideways(page), css.slice(0, 60)).toBe(0)
      }
    })

  for (const path of [type, wrong, plain])
    test(`${path} keeps all the letters of a code with spaces, typed or pasted`, async ({ page }) => {
      await visit(page, path, 390, 844)
      const input = page.locator('input')
      await expect(input).toHaveAttribute('maxlength', '12')
      if (path !== plain) await expect(input).toHaveAttribute('size', '4') // the codes of the examples have 4 letters
      for (const code of [' KMPT', 'KM PT']) {
        await input.fill('')
        await input.pressSequentially(code)
        await expect(input, 'typed').toHaveValue(code)
        await page.evaluate((code) => {
          const from = document.body.appendChild(document.createElement('textarea'))
          from.value = code
          from.select()
        }, code)
        await page.keyboard.press('ControlOrMeta+c')
        await page.evaluate(() => document.querySelector('textarea')!.remove())
        await input.fill('')
        await input.focus()
        await page.keyboard.press('ControlOrMeta+v')
        await expect(input, 'pasted').toHaveValue(code)
      }
    })

  test('works by keyboard alone, and the form posts the code, also without the script', async ({ page }) => {
    for (const script of [true, false]) {
      await page.setViewportSize({ width: 390, height: 844 })
      await open(page, type, { script })
      let sent = ''
      await page.route('http://ubc.test/join', (route) => {
        sent = `${route.request().method()} ${route.request().postData()}`
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sent</title>' })
      })
      await page.keyboard.press('Tab')
      await expect(page.getByRole('textbox', { name: 'Type the code on the wall' })).toBeFocused()
      await expect(page.locator('input')).toHaveCSS('outline-style', 'solid')
      await page.keyboard.type('kmpt')
      await page.keyboard.press('Enter')
      await expect.poll(() => sent).toBe('POST code=kmpt')
      await page.unrouteAll()
    }
  })
})

test.describe('a wrong code', () => {
  test('without the script the box does not take the focus, and the title says it', async ({ page }) => {
    await visit(page, wrong, 390, 844, false)
    await expect(page.getByRole('textbox')).not.toBeFocused()
    await expect(page).toHaveTitle(/^Wrong code/)
  })

  const message =
    'No open poll has the code KMPF. Check the letters on the wall. If they are right, the class may have ended.'

  test('the box has the focus, keeps the letters, is invalid, and is described by the message', async ({ page }) => {
    await visit(page, wrong, 390, 844)
    const input = page.getByRole('textbox', { name: 'Type the code on the wall' })
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('KMPF')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveAccessibleDescription(message)
    await expect(page).toHaveTitle(/^Wrong code/)
  })

  test('the kept letters are selected, so that typing replaces them', async ({ page }) => {
    await visit(page, wrong, 390, 844)
    await expect
      .poll(() =>
        page
          .locator('input')
          .evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart!, input.selectionEnd!)),
      )
      .toBe('KMPF')
    await page.keyboard.type('kmpt')
    await expect(page.locator('input')).toHaveValue('kmpt')
  })

  test('the message is words above the box, in the colour of what failed, and it all fits a small phone', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, wrong, 320, 568)
      const said = page.locator('.join-wrong')
      await expect(said).toHaveCSS('color', colorScheme === 'light' ? 'rgb(179, 38, 30)' : 'rgb(255, 176, 168)')
      await expect(page.locator('input')).toHaveCSS(
        'border-top-color',
        colorScheme === 'light' ? 'rgb(179, 38, 30)' : 'rgb(255, 176, 168)',
      )
      expect((await box(page, '.join-wrong')).bottom).toBeLessThanOrEqual((await box(page, 'input')).top)
      expect((await box(page, '.join-wrong')).top).toBeGreaterThanOrEqual(0)
      expect((await box(page, 'button')).bottom).toBeLessThanOrEqual(568)
    }
  })
})

test('forced colours keep the box, the button and the words', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, wrong, 390, 844)
  await expect(page.locator('input')).toHaveCSS('border-top-style', 'solid')
  await expect(page.locator('button')).toHaveCSS('border-top-style', 'solid')
  expect(await axe(page)).toEqual([])
})

test.describe('You are in', () => {
  /** The background and the colour of the words of the header of ubc-app, and of the screen after joining. */
  const colours = async (page: Page) => {
    const look = (el: Element) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]
    await open(page, plain)
    await adjust(page, sheet)
    await expect(page.locator('ubc-app header')).toBeVisible()
    const header = await page.locator('ubc-app header').evaluate(look)
    await page.goto(`http://ubc.test/${inPages[0]}`)
    await adjust(page, sheet)
    await settle(page)
    return {
      header,
      screen: await page.locator('main').evaluate(look),
      body: await page.locator('body').evaluate(look),
    }
  }
  let sheet = ''

  for (const colorScheme of ['light', 'dark'] as const)
    test(`the whole screen has the colours of the header of ubc-app, ${colorScheme}, in each theme and with its values`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme })
      for (const css of [
        '',
        ...themes.map(theme),
        ':root { --ubc-header-background: rgb(80, 0, 80); --ubc-header-text: rgb(255, 250, 240) }',
      ]) {
        sheet = css
        const { header, screen, body } = await colours(page)
        expect(screen, css.slice(0, 60)).toEqual(header)
        expect(body[0], css.slice(0, 60)).toBe(header[0])
      }
    })

  test('on paper the words are dark, with backgrounds printed and without them', async ({ page }) => {
    await page.emulateMedia({ media: 'print', colorScheme: 'light' })
    for (const css of ['', ...themes.map(theme)]) {
      await wait(page, inPages[0]!)
      await adjust(page, css)
      // With backgrounds printed, the words are on the first one behind them. Without, they are on the white paper.
      const { color, behind } = await page.locator('h1').evaluate((el) => {
        let behind = 'rgb(255, 255, 255)'
        for (let at: Element | null = el; at; at = at.parentElement) {
          const { backgroundColor } = getComputedStyle(at)
          if (backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
            behind = backgroundColor
            break
          }
        }
        return { color: getComputedStyle(el).color, behind }
      })
      for (const paper of [behind, 'rgb(255, 255, 255)'])
        expect(contrast(color, paper), css.slice(0, 60)).toBeGreaterThanOrEqual(4.5)
    }
  })

  test("an app's own background of the body does not take the background from the words", async ({ page }) => {
    await wait(page, inPages[0]!)
    const main = page.locator('main')
    const before = await main.evaluate((el) => getComputedStyle(el).backgroundColor)
    await adjust(page, 'body { background: rgb(255, 255, 255) }')
    await expect(main).toHaveCSS('background-color', before)
  })

  test('fills the window, with very large words', async ({ page }) => {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [1280, 800],
    ] as const) {
      await wait(page, inPages[0]!, { width, height })
      expect(await box(page, 'main')).toMatchObject({ left: 0, top: 0, width, height })
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
      expect(
        parseFloat(await page.locator('h1').evaluate((el) => getComputedStyle(el).fontSize)),
      ).toBeGreaterThanOrEqual(Math.min(width * 0.18, 96))
    }
  })
})

test.describe('the link for a page whose script did not run', () => {
  for (const path of inPages) {
    test(`${path} has a link to the question, which a keyboard reaches`, async ({ page }) => {
      await wait(page, path, { script: false })
      const link = page.getByRole('link', { name: 'Look for the question' })
      await expect(link).toBeVisible()
      expect(await axe(page)).toEqual([])
      await page.keyboard.press(test.info().project.name === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari tabs to links with Alt
      await expect(link).toBeFocused()
      await expect(link).toHaveCSS('outline-style', 'solid')
      await page.keyboard.press('Enter')
      await page.waitForURL('http://ubc.test/question')
    })

    test(`${path} hides the link when the script starts`, async ({ page }) => {
      await wait(page, path)
      await expect(page.locator('#now')).toBeHidden()
    })
  }

  test('on the dark screen the link has the colour of the words and is 44 px high, in each theme and dark', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await wait(page, inPages[0]!, { width: 320, height: 568, script: false })
      const link = page.getByRole('link', { name: 'Look for the question' })
      for (const css of ['', ...themes.map(theme)]) {
        await adjust(page, css)
        await link.focus()
        const words = await page.locator('main').evaluate((el) => getComputedStyle(el).color)
        await expect(link).toHaveCSS('color', words)
        await expect(link).toHaveCSS('outline-color', words)
        expect((await box(page, '#now > a')).height, css.slice(0, 60)).toBeGreaterThanOrEqual(44)
        expect(await sideways(page)).toBe(0)
      }
      // The size of the link does not come from the id, which is only for the script.
      await page.locator('#now').evaluate((el) => el.removeAttribute('id'))
      expect((await box(page, 'main p > a')).height).toBeGreaterThanOrEqual(44)
    }
  })
})

test.describe('in.js asks the app, politely', () => {
  const path = inPages[0]!

  test('it asks at once, then each 3 seconds, and opens the question when it is open', async ({ page }) => {
    await stopClock(page)
    const app = await wait(page, path)
    await expect.poll(() => app.asked).toBe(1)
    for (const asked of [2, 3]) {
      await pass(page, 3000)
      await expect.poll(() => app.asked).toBe(asked)
    }
    expect(page.url()).toContain(path)
    app.open = true
    await settle(page)
    await page.clock.runFor(3000) // the page goes away, so there are no frames to wait for
    await page.waitForURL('http://ubc.test/question')
    expect(app.asked).toBe(4)
  })

  test('a phone that is no longer in the class goes back to the box for the code', async ({ page }) => {
    await stopClock(page)
    const app = await wait(page, path)
    await page.route('http://ubc.test/?ended', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Join</title><h1>Join</h1>' }),
    )
    await expect.poll(() => app.asked).toBe(1)
    app.joined = true
    await pass(page, 3000)
    await expect.poll(() => app.asked).toBe(2)
    expect(page.url()).toContain(path)
    app.joined = false
    await settle(page)
    await page.clock.runFor(3000) // the page goes away, so there are no frames to wait for
    await page.waitForURL('http://ubc.test/?ended')
  })

  test('it asks nothing while the page is hidden, and at once when it is shown', async ({ page }) => {
    await stopClock(page)
    const app = await wait(page, path)
    await expect.poll(() => app.asked).toBe(1)
    await settle(page)
    await background(page, true)
    await pass(page, 60_000)
    expect(app.asked).toBe(1)
    await background(page, false)
    await expect.poll(() => app.asked).toBe(2)
    await settle(page)
    await pass(page, 3000)
    await expect.poll(() => app.asked, 'and then each 3 seconds again, once').toBe(3)
    await settle(page)
    expect(app.asked).toBe(3)
  })

  test('one question at a time, and a request with no answer ends after 10 seconds', async ({ page }) => {
    await stopClock(page)
    const app = await wait(page, path)
    await expect.poll(() => app.asked).toBe(1)
    app.hold = new Promise(() => {})
    await pass(page, 3000)
    await expect.poll(() => app.asked).toBe(2)
    await pass(page, 6000)
    await background(page, true)
    await background(page, false)
    await pass(page, 1000)
    expect(app.asked, 'it still waits for the answer').toBe(2)
    app.hold = undefined
    await pass(page, 3000) // the end of the 10 seconds
    await pass(page, 3000)
    await expect.poll(() => app.asked).toBe(3)
  })

  test('it goes on after the connection is gone for a moment', async ({ page }) => {
    await stopClock(page)
    const app = await wait(page, path)
    await expect.poll(() => app.asked).toBe(1)
    let failed = 0
    await page.route('**/question.json', (route) => (failed++ ? route.fallback() : route.abort()))
    await pass(page, 3000)
    await expect.poll(() => failed).toBe(1)
    await settle(page)
    await pass(page, 3000)
    await expect.poll(() => app.asked).toBe(2)
  })
})
