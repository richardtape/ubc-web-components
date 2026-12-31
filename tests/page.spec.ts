import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  adjust,
  contrast,
  expectFitted,
  pageScroll,
  settle,
  shown,
  spacing,
  visit,
  wcag,
  windows,
  words,
} from './look.ts'
import { open } from './open.ts'

const apps = ['signed-in', 'grades', 'signed-out'].map((name) => `examples/app/${name}.html`)
const [light, dark, beside, longList] = ['light', 'dark', 'beside', 'long-list'].map(
  (name) => `examples/stage/${name}.html`,
) as [string, string, string, string]
const stages = [light, dark, beside, longList]
const charts = ['presenter', 'phone', 'none-yet', 'long-answers', 'live', 'line-below'].map(
  (name) => `examples/chart/${name}.html`,
)
const signedIn = apps[0]!
const signedOut = apps[2]!

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  // Playwright does not report the error of an endless resize loop in every browser.
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
})

/** The answers on a stage: a chart, or a plain table. */
const answersOf = (page: Page) => page.locator('ubc-stage > :is(ubc-chart, table)')
const contentSize = (page: Page) => answersOf(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))

/** Opens a stage with the plain table of its chart, as an app that does not use ubc-chart has it. */
const visitTable = async (page: Page, path: string, width?: number, height?: number, script?: boolean) => {
  await visit(page, path, width, height, script)
  await page.locator('ubc-chart').evaluate((chart) => chart.replaceWith(chart.querySelector('table')!))
  await settle(page)
}

const active = (page: Page) =>
  page.evaluate(() => {
    let el = document.activeElement
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    return el?.localName === 'main' || el?.getAttribute('role') === 'main' ? 'main' : el?.textContent?.trim()
  })

for (const path of [...apps, ...stages, ...charts])
  test.describe(path, () => {
    for (const colorScheme of ['light', 'dark'] as const)
      test(`axe finds nothing, ${colorScheme}, wide and at 320 px`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await visit(page, path)
        await expect(page.locator('ubc-app, ubc-stage')).toHaveCount(1)
        for (const width of [1440, 320]) {
          await page.setViewportSize({ width, height: 900 })
          await settle(page)
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
        }
      })

    test('it is a page to copy: no style or script of its own, one main landmark, nothing in the console', async ({
      page,
    }) => {
      await visit(page, path)
      const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
      expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
      expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      await expect(page.getByRole('main')).toHaveCount(1)
      expect(said).toEqual([])
    })

    test('it starts at the edge of the window, with the script and without it', async ({ page }) => {
      const padding = () => page.evaluate(() => getComputedStyle(document.body).padding)
      await visit(page, path)
      expect(await padding()).toBe('0px')
      expect(await page.locator('ubc-app, ubc-stage').boundingBox()).toMatchObject({ x: 0, y: 0, width: 1440 })
      await visit(page, path, 1440, 900, false)
      expect(await padding()).toBe('0px')
    })

    test('without the script it is readable, in light and dark, wide and at 320 px', async ({ page }) => {
      const all = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
        .split('<body>')[1]!
        .match(/(?<=>)[^<>]*\w[^<>]*(?=<)/g)!
        .map((text) => text.trim())
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        for (const width of [1440, 320]) {
          await visit(page, path, width, 900, false)
          const seen = await words(page)
          for (const text of all) expect(seen.map((each) => each.text)).toContain(text)
          expect(seen.filter(({ left, right }) => left < 8 || right > width - 8)).toEqual([])
          expect((await pageScroll(page))[0]).toBe(0)
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
        }
      }
    })

    test('at 320 px nothing scrolls sideways or is cut, also with the text spacing of WCAG 1.4.12', async ({
      page,
    }) => {
      await visit(page, path, 320, 640)
      for (const isSpaced of [false, true]) {
        if (isSpaced) {
          await adjust(page, spacing)
          await settle(page)
        }
        expect((await pageScroll(page))[0]).toBe(0)
        expect((await words(page)).filter(({ left, right }) => left < 0 || right > 320)).toEqual([])
      }
    })
  })

test.describe('ubc-app', () => {
  test('signed in, it shows who you are and Sign out', async ({ page }) => {
    await visit(page, signedIn)
    const header = page.getByRole('banner')
    await expect(header.getByText('Weekly quiz', { exact: true })).toBeVisible()
    await expect(header.getByText('Ada Lee')).toBeVisible()
    await expect(header.getByRole('link', { name: 'Sign out' })).toHaveAttribute('href', 'signed-out.html')
    await expect(header.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  })

  test('signed out, it shows Sign in, also when person is empty', async ({ page }) => {
    await visit(page, signedOut)
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', 'signed-in.html')
    await expect(header.getByRole('link', { name: 'Sign out' })).toHaveCount(0)
    await expect(page.getByRole('navigation')).toHaveCount(0) // there are no links for it
    const app = page.locator('ubc-app')
    await app.evaluate((el) => {
      el.setAttribute('person', 'Sam')
      el.setAttribute('sign-out', '/out')
    })
    await expect(header.getByRole('link')).toHaveText(['Sign out'])
    await app.evaluate((el) => el.setAttribute('person', ' '))
    await expect(header.getByRole('link')).toHaveText(['Sign in'])
  })

  test('with no address there is no link that goes nowhere', async ({ page }) => {
    await visit(page, signedIn)
    await page.locator('ubc-app').evaluate((el) => {
      el.removeAttribute('sign-out')
    })
    await expect(page.getByRole('banner').getByText('Ada Lee')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sign out' })).toHaveCount(0)
  })

  test('the keyboard goes to the skip link first, then through the header, then the content', async ({
    page,
    browserName,
  }) => {
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab' // Safari goes to a link only with Option
    await visit(page, signedIn, 390, 500)
    const skip = page.getByRole('link', { name: 'Skip to the content' })
    expect((await skip.boundingBox())!.width).toBeLessThanOrEqual(1)
    const order = []
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press(tab)
      order.push(await active(page))
    }
    expect(order).toEqual(['Skip to the content', 'Menu', 'Start the quiz'])
  })

  test('the skip link shows when it has the focus, and moves the focus into the content', async ({
    page,
    browserName,
  }) => {
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
    await visit(page, signedIn, 390, 500)
    await page.keyboard.press(tab)
    const skip = page.getByRole('link', { name: 'Skip to the content' })
    const box = (await skip.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.width).toBeGreaterThan(100)
    expect(
      await skip.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return (el.getRootNode() as ShadowRoot).elementFromPoint(x + width / 2, y + height / 2) === el
      }),
    ).toBe(true)
    await page.keyboard.press('Enter')
    expect(await active(page)).toBe('main')
    expect(new URL(page.url()).hash).toBe('')
    await page.keyboard.press(tab)
    expect(await active(page)).toBe('Start the quiz')
  })

  test('the focus is never hidden, and its ring in the header is 3 to 1', async ({ page, browserName }) => {
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, signedIn, 390, 400)
      await page.locator('ubc-app').evaluate((el) => {
        for (let i = 0; i < 12; i++)
          el.append(Object.assign(document.createElement('p'), { innerHTML: `<a href="#${i}">Reading ${i}</a>` }))
      })
      const background = await page.locator('ubc-app header').evaluate((el) => getComputedStyle(el).backgroundColor)
      for (const key of [...Array<string>(15).fill(tab), ...Array<string>(13).fill(tab.replace('Tab', 'Shift+Tab'))]) {
        await page.keyboard.press(key)
        const seen = await page.evaluate(() => {
          let el = document.activeElement!
          while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
          const { left, top, width, height } = el.getClientRects()[0]!
          const hit = (el.getRootNode() as Document).elementFromPoint(left + width / 2, top + height / 2)
          const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
          const inHeader = el.matches('header a, .skip, [slot="nav"]')
          return {
            name: el.textContent,
            clear: hit === el,
            ring: `${outlineStyle} ${outlineWidth}`,
            outlineColor,
            inHeader,
          }
        })
        expect(seen).toMatchObject({ clear: true, ring: 'solid 3px' })
        if (seen.inHeader) expect(contrast(seen.outlineColor, background), seen.name).toBeGreaterThanOrEqual(3)
      }
    }
  })

  test('the link to this page is marked, in more ways than colour', async ({ page }) => {
    await visit(page, signedIn)
    const current = page.locator('[slot="nav"][aria-current]')
    await expect(current).toHaveText(['This week'])
    await expect(current).toHaveAttribute('aria-current', 'page')
    const look = (name: string) =>
      page.getByRole('link', { name }).evaluate((el) => {
        const { fontWeight, textDecorationThickness } = getComputedStyle(el)
        return { fontWeight, textDecorationThickness }
      })
    const [here, there] = [await look('This week'), await look('Grades')]
    expect(here.fontWeight).not.toBe(there.fontWeight)
    expect(here.textDecorationThickness).not.toBe(there.textDecorationThickness)
    await visit(page, apps[1]!)
    await expect(current).toHaveText(['Grades'])
  })

  test('only a link with the same address is marked, and links can arrive late', async ({ page }) => {
    await open(page, `${signedIn}?week=3#top`)
    const mark = async (...links: string[]) => {
      await page.locator('ubc-app').evaluate((el, all) => {
        el.querySelectorAll('[slot="nav"]').forEach((each) => each.remove())
        for (const href of all)
          el.append(Object.assign(document.createElement('a'), { slot: 'nav', href, textContent: href }))
      }, links)
      await settle(page)
      return page.locator('[aria-current="page"]').allTextContents()
    }
    expect(await mark('signed-in.html', 'grades.html')).toEqual(['signed-in.html'])
    expect(await mark('signed-in.html?week=2', 'signed-in.html?week=3', 'signed-in.html')).toEqual([
      'signed-in.html?week=3',
    ])
    expect(
      await mark('signed-in.html?week=2', '#top', 'https://poll.example.ca/examples/app/signed-in.html', '/examples'),
    ).toEqual([])
  })

  test('an app that marks its own link keeps it, also when it does so later', async ({ page }) => {
    await visit(page, signedIn)
    const marks = () =>
      page.locator('[slot="nav"]').evaluateAll((all) => all.map((el) => el.getAttribute('aria-current')))
    expect(await marks()).toEqual(['page', null])
    await page.getByRole('link', { name: 'Grades' }).evaluate((el) => el.setAttribute('aria-current', 'true'))
    await settle(page)
    expect(await marks()).toEqual([null, 'true'])
  })

  test('an app that changes the mark on the link that we marked keeps its own value', async ({ page }) => {
    await visit(page, signedIn)
    const link = page.getByRole('link', { name: 'This week' })
    await expect(link).toHaveAttribute('aria-current', 'page')
    await link.evaluate((el) => el.setAttribute('aria-current', 'step'))
    await settle(page)
    await expect(link).toHaveAttribute('aria-current', 'step')
  })

  test('an app that changes its address without a new page moves the mark', async ({ page }) => {
    await visit(page, signedIn)
    await page.evaluate(() => history.pushState(null, '', 'grades.html'))
    await expect(page.locator('[aria-current="page"]')).toHaveText(['Grades'])
    await page.evaluate(() => history.back())
    await expect(page.locator('[aria-current="page"]')).toHaveText(['This week'])
  })

  test('there is one main landmark when the page has its own', async ({ page, browserName }) => {
    await visit(page, signedIn)
    await page.locator('ubc-app').evaluate((el) => {
      const main = document.createElement('main')
      main.append(...[...el.children].filter((child) => !child.slot))
      el.append(main)
    })
    await settle(page)
    await expect(page.getByRole('main')).toHaveCount(1)
    await page.getByRole('link', { name: 'Skip to the content' }).press('Enter')
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    expect(await active(page)).toBe('Start the quiz')
  })

  test('a main element that arrives late, or goes, deep in the content, keeps one main landmark', async ({ page }) => {
    await visit(page, signedIn)
    const change = async (act: (box: Element) => void) => {
      await page.locator('#late').evaluate(act)
      await settle(page)
      await expect(page.getByRole('main')).toHaveCount(1)
      return page.locator('ubc-app .content').getAttribute('role')
    }
    await page.locator('ubc-app').evaluate((el) => {
      el.append(Object.assign(document.createElement('div'), { id: 'late', innerHTML: '<section></section>' }))
    })
    await page.waitForTimeout(200)
    expect(await change((box) => box.firstElementChild!.append(document.createElement('main')))).toBeNull()
    expect(await change((box) => box.querySelector('main')!.remove())).toBe('main')
    expect(
      await change((box) => {
        box.innerHTML = '<div><main>Words</main></div>'
      }),
    ).toBeNull()
    expect(
      await change((box) => {
        box.innerHTML = ''
      }),
    ).toBe('main')
    expect(await change((box) => box.setAttribute('role', 'main'))).toBeNull()
    expect(await change((box) => box.removeAttribute('role'))).toBe('main')
  })

  test('content that updates often does not make the frame draw again', async ({ page }) => {
    await visit(page, signedIn)
    const draws = await page.locator('ubc-app').evaluate(async (app) => {
      const list = app.appendChild(document.createElement('ul'))
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      let count = 0
      const original = app.getAttribute.bind(app)
      app.getAttribute = (name: string) => {
        if (name === 'name') count++
        return original(name)
      } // each drawing reads the name
      for (let i = 0; i < 30; i++) {
        list.append(Object.assign(document.createElement('li'), { innerHTML: `<a href="#${i}">Answer ${i}</a>` }))
        list.querySelector('a')!.href = `#changed-${i}`
        await new Promise((done) => requestAnimationFrame(done))
      }
      const during = count
      app.setAttribute('person', 'Sam')
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return { during, after: count }
    })
    expect(draws).toEqual({ during: 0, after: 1 })
  })

  test('without the Navigation API, going back moves the mark, and an app that leaves the page stops listening', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'navigation', { value: undefined, configurable: true })
      const listeners = new Set<unknown>()
      const { addEventListener: add, removeEventListener: remove } = window
      Object.assign(window, {
        listeners,
        addEventListener(name: string, listener: EventListener) {
          if (name === 'popstate') listeners.add(listener)
          add.call(window, name, listener)
        },
        removeEventListener(name: string, listener: EventListener) {
          if (name === 'popstate') listeners.delete(listener)
          remove.call(window, name, listener)
        },
      })
    })
    await visit(page, signedIn)
    expect(await page.evaluate(() => window.navigation)).toBeUndefined()
    await page.evaluate(() => {
      history.pushState(null, '', 'grades.html')
      document.querySelector('ubc-app')!.setAttribute('name', 'Weekly quiz 2') // the app draws its new page
    })
    await expect(page.locator('[aria-current="page"]')).toHaveText(['Grades'])
    await page.evaluate(() => history.back())
    await expect(page.locator('[aria-current="page"]')).toHaveText(['This week'])
    const listening = () => page.evaluate(() => (window as unknown as { listeners: Set<unknown> }).listeners.size)
    expect(await listening()).toBe(1)
    await page.locator('ubc-app').evaluate((el) => el.remove())
    expect(await listening()).toBe(0)
  })

  test('an app that leaves the page stops listening to the window, and one that comes back listens once', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const heard: string[] = []
      const { addEventListener: add, removeEventListener: remove } = EventTarget.prototype
      const wanted = ['resize', 'popstate', 'currententrychange']
      Object.assign(window, { heard })
      Object.assign(EventTarget.prototype, {
        addEventListener(this: EventTarget, name: string, ...rest: [EventListener]) {
          if (wanted.includes(name)) heard.push(name)
          add.call(this ?? window, name, ...rest)
        },
        removeEventListener(this: EventTarget, name: string, ...rest: [EventListener]) {
          if (wanted.includes(name)) heard.splice(heard.indexOf(name), 1)
          remove.call(this ?? window, name, ...rest)
        },
      })
    })
    await visit(page, signedIn)
    const listening = () => page.evaluate(() => [...(window as unknown as { heard: string[] }).heard].sort())
    const all = await listening()
    expect(all).toEqual(expect.arrayContaining(['popstate', 'resize']))
    expect(new Set(all).size, 'one of each').toBe(all.length)
    const app = await page.locator('ubc-app').elementHandle()
    await app!.evaluate((el) => el.remove())
    expect(await listening()).toEqual([])
    await app!.evaluate((el) => document.body.append(el))
    expect(await listening()).toEqual(all)
  })

  test('long names and many links stay in view at 320 px, and everything to press is 44 px high', async ({ page }) => {
    for (const [name, person] of [
      ['Introduction to Climate Science and Society weekly quiz', 'Maximiliana Konstantinopoulou-Featherstonehaugh'],
      ['w'.repeat(2000), 'm'.repeat(2000)],
    ] as const) {
      await visit(page, signedIn, 320, 640)
      await page.locator('ubc-app').evaluate(
        (el, [name, person]) => {
          el.setAttribute('name', name!)
          el.setAttribute('person', person!)
          for (const text of ['Question sets', 'Reports for the department', 'Groups', name!])
            el.append(Object.assign(document.createElement('a'), { slot: 'nav', href: '/x', textContent: text }))
        },
        [name, person],
      )
      await settle(page)
      await page.getByRole('button', { name: 'Menu', exact: true }).click()
      expect((await pageScroll(page))[0]).toBe(0)
      const boxes = await page.locator('ubc-app .who a, ubc-app > [slot="nav"]').evaluateAll((all) =>
        all.map((el) => {
          const { left, right, height } = el.getBoundingClientRect()
          return { left, right, height, text: el.textContent.slice(0, 20) }
        }),
      )
      expect(boxes).toHaveLength(7)
      expect(boxes.filter(({ left, right, height }) => left < 0 || right > 320 || height < 44)).toEqual([])
      const cut = await page
        .locator('ubc-app header, ubc-app header *')
        .evaluateAll((all) =>
          all.filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).map((el) => el.className),
        )
      expect(cut, 'the open menu has all of the name').toEqual(['name'])
    }
  })

  test('names are words, never HTML', async ({ page }) => {
    await visit(page, signedIn)
    await page.locator('ubc-app').evaluate((el) => {
      for (const each of ['name', 'person']) el.setAttribute(each, `<img src=x onerror=alert(1)>${each}`)
    })
    await expect(page.getByRole('banner')).toContainText('<img src=x onerror=alert(1)>person')
    await expect(page.locator('ubc-app img')).toHaveCount(0)
  })
})

test.describe('ubc-stage', () => {
  test('maths in the title makes no words smaller', async ({ page }) => {
    const maths = '<math><msub><mi>x</mi><mn>2</mn></msub></math>'
    const sizes = () =>
      page
        .locator('ubc-stage')
        .evaluate((el) =>
          ['[slot="title"]', 'ubc-chart'].map((part) =>
            Math.round(parseFloat(getComputedStyle(el.querySelector(part)!).fontSize)),
          ),
        )
    await visit(page, light, 1280, 720)
    const setTitle = async (html: string) => {
      await page.locator('ubc-stage > h1').evaluate((el, html) => {
        el.innerHTML = html
      }, html)
      await settle(page)
      await settle(page)
    }
    await setTitle('What is the value of y here?')
    const before = await sizes()
    expect(before[0]).toBeGreaterThan(40)
    await setTitle(`What is the value of ${maths} here?`)
    // A line with maths can be a little higher, so the words can be a little smaller, but never the least size.
    for (const [i, size] of (await sizes()).entries()) expect(size).toBeGreaterThan(before[i]! * 0.9)
    await expect(page.locator('ubc-stage [role="region"]')).toHaveCount(0)
  })

  for (const path of [...stages, ...charts.filter((path) => /none-yet|live|line-below/.test(path))])
    test(`${path} fits its window, at 24 px or more, and fills it`, async ({ page }) => {
      await visit(page, path)
      for (const [width, height] of windows) {
        await page.setViewportSize({ width, height })
        await settle(page)
        const what = `${width} x ${height}`
        if (path === longList && height < 1000) continue // tested below
        if (path === longList) {
          await page.locator('tr').evaluateAll((all) => all.slice(12).forEach((row) => row.remove()))
          await settle(page)
        }
        await expectFitted(page, what)
        const [answers, aside] = [
          await answersOf(page).boundingBox(),
          await page.locator('ubc-stage .aside').boundingBox(),
        ]
        expect(aside!.y - (answers!.y + answers!.height), `${what}: empty space below the answers`).toBeLessThan(
          height * 0.06,
        )
      }
    })

  test('a long question and eight bars fit beside each other too', async ({ page }) => {
    await visit(page, dark)
    await adjust(page, ':root { --ubc-stage-columns: minmax(0, 5fr) minmax(0, 6fr) }')
    for (const [width, height] of windows) {
      await page.setViewportSize({ width, height })
      await settle(page)
      await expectFitted(page, `${width} x ${height}`)
    }
  })

  test('the question is the largest thing, and all of it is readable from the back row', async ({ page }) => {
    await visit(page, light, 1920, 1080)
    const all = await words(page)
    const size = (part: string) => Math.max(...all.filter((each) => each.part === part).map((each) => each.size))
    expect(size('title')).toBeGreaterThanOrEqual(90)
    expect(size('content')).toBeGreaterThanOrEqual(48)
    expect(size('content')).toBeLessThan(size('title'))
    expect(size('aside')).toBeGreaterThanOrEqual(48)
  })

  test('the columns put the question above its answers, or beside them', async ({ page }) => {
    const boxes = async () =>
      [(await page.locator('h1').boundingBox())!, (await answersOf(page).boundingBox())!] as const
    await visit(page, light)
    let [question, answers] = await boxes()
    expect(question.y + question.height).toBeLessThan(answers.y)
    expect(answers.width).toBeGreaterThan(1200)
    await visit(page, beside)
    ;[question, answers] = await boxes()
    expect(question.x + question.width).toBeLessThan(answers.x)
    expect(Math.abs(question.y - answers.y)).toBeLessThan(40)
    // Two columns have no room on a phone, or when a person zooms in.
    await visit(page, beside, 390, 844)
    ;[question, answers] = await boxes()
    expect(question.y + question.height).toBeLessThan(answers.y)
  })

  test('it fits again when the content changes, with no frame that shows it wrong', async ({ page }) => {
    await visitTable(page, light, 1024, 768)
    const before = await contentSize(page)
    const frames = await page.evaluate(async () => {
      const stage = document.querySelector('ubc-stage')!
      const table = stage.querySelector('table')!
      const html = [stage.querySelector('h1')!.textContent, table.innerHTML]
      const seen: string[] = []
      // A timer that starts in a frame runs after the browser has drawn that frame.
      const look = () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() =>
            setTimeout(() => {
              const aside = stage.shadowRoot.querySelector('.aside')!.getBoundingClientRect()
              seen.push(
                `${table.getBoundingClientRect().bottom < aside.top + 0.5 && aside.bottom < innerHeight + 0.5} ${getComputedStyle(table).fontSize}`,
              )
              done()
            }),
          ),
        )
      const long = 'Which of these feedbacks do you expect to change the temperature most in the ten years that follow?'
      for (const [question, rows] of [
        [long, html[1]!.repeat(2)],
        [html[0]!, html[1]!],
      ]) {
        stage.querySelector('h1')!.textContent = question!
        table.innerHTML = rows!
        for (let i = 0; i < 5; i++) await look()
      }
      return seen
    })
    expect(frames.filter((each) => each.startsWith('false'))).toEqual([])
    expect(new Set(frames.slice(0, 5)).size, frames.join()).toBe(1)
    expect(new Set(frames.slice(5)).size, frames.join()).toBe(1)
    expect(await contentSize(page)).toBe(before)
    expect(said).toEqual([])
  })

  test('a window that changes size ends at the size of a new page, and then nothing moves', async ({ page }) => {
    await visit(page, dark, 1100, 800)
    const fresh = await contentSize(page)
    for (const [width, height] of [
      [1920, 1080],
      [1024, 768],
      [700, 900],
      [1440, 900],
      [1100, 800],
    ] as const)
      await page.setViewportSize({ width, height })
    await settle(page)
    expect(await contentSize(page)).toBe(fresh)
    const changes = await page.locator('ubc-stage').evaluate(async (stage) => {
      let count = 0
      new MutationObserver((records) => {
        count += records.length
      }).observe(stage.shadowRoot!, { subtree: true, childList: true, attributes: true, characterData: true })
      await new Promise((done) => setTimeout(done, 500))
      return count
    })
    expect(changes).toBe(0)
    expect(said).toEqual([])
  })

  test('while a window changes size, no frame shows the content wrong', async ({ page }) => {
    await visit(page, dark, 1920, 1080)
    await page.evaluate(() => {
      const seen: boolean[] = []
      let height = innerHeight
      addEventListener('resize', () => {
        height = innerHeight
      })
      const look = () =>
        requestAnimationFrame(() => {
          setTimeout(() => {
            const aside = document
              .querySelector('ubc-stage')!
              .shadowRoot.querySelector('.aside')!
              .getBoundingClientRect()
            // Between a change and its event, the browser has not drawn the new size.
            // The fit allows for the browser's rounding to whole pixels, which can be a little over 1 px.
            if (height === innerHeight)
              seen.push(
                document.querySelector('ubc-stage > ubc-chart')!.getBoundingClientRect().bottom < aside.top + 1.5,
              )
          })
          look()
        })
      look()
      Object.assign(window, { seen })
    })
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [1920, 1080],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height })
      await settle(page)
    }
    const seen = await page.evaluate(() => (window as unknown as { seen: boolean[] }).seen)
    expect(seen.length).toBeGreaterThan(4)
    expect(seen).not.toContain(false)
  })

  test('content that cannot fit at 24 px scrolls alone, by keyboard, and words say how much more there is', async ({
    page,
    browserName,
  }) => {
    await visit(page, longList, 1024, 768)
    expect(await pageScroll(page)).toEqual([0, 0])
    expect(await contentSize(page)).toBe(24)
    expect((await words(page)).filter(({ size }) => size < 24)).toEqual([])
    expect(
      Math.max(...(await words(page)).filter(({ part }) => part === 'title').map(({ size }) => size)),
      'the question is still the largest',
    ).toBeGreaterThan(36)
    const below = () =>
      page.locator('ubc-stage').evaluate((stage) => {
        const edge = stage.shadowRoot!.querySelector('.content .scroller')!.getBoundingClientRect().bottom
        return [...stage.querySelectorAll('tr')].filter((row) => row.getBoundingClientRect().bottom > edge + 8).length
      })
    const more = page.locator('ubc-stage .content .more')
    const count = await below()
    expect(count).toBeGreaterThan(0)
    await expect(more).toHaveText(`${count} more below. Scroll to see them.`)
    const [h1, moreBox, aside] = [
      await page.locator('h1').boundingBox(),
      await more.boundingBox(),
      await page.locator('ubc-stage .aside').boundingBox(),
    ]
    expect(moreBox!.y + moreBox!.height).toBeLessThanOrEqual(aside!.y)

    for (const [width, height] of [
      [1920, 1080],
      [1280, 720],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height })
      await settle(page)
      await expect(more).toHaveText(`${await below()} more below. Scroll to see them.`)
    }

    await page.keyboard.press('Tab')
    const scroller = page.getByRole('region', { name: 'Content' })
    await expect(scroller).toBeFocused()
    await expect(scroller).toHaveAccessibleDescription(/more below/)
    expect(await scroller.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
    // WebKit needs Option for this, also on a page with no styles.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+ArrowDown' : 'ArrowDown')
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    // The browser can still be moving after the key. So this sets the place again until it stays.
    await expect(async () => {
      await scroller.evaluate((el) => el.scrollTo(0, 200))
      await page.waitForTimeout(100)
      expect(await scroller.evaluate((el) => el.scrollTop)).toBe(200)
    }).toPass()
    await expect(more).toHaveText(`${await below()} more below. Scroll to see them.`)
    expect(await below()).toBeLessThan(count)
    await page.keyboard.press(browserName === 'webkit' ? 'Meta+ArrowDown' : 'End')
    await expect(more).toHaveText('This is the end. There is more above.')
    expect(await page.locator('h1').boundingBox()).toEqual(h1)
    expect(await page.locator('ubc-stage .aside').boundingBox()).toEqual(aside)

    // An update of the content keeps the place of the person who reads it.
    await page
      .locator('td')
      .last()
      .evaluate((td) => {
        td.textContent = 'Room 300'
      })
    await settle(page)
    await expect(more).toHaveText('This is the end. There is more above.')

    await page.locator('tr').evaluateAll((all) => all.slice(4).forEach((row) => row.remove()))
    await settle(page)
    await expectFitted(page, 'four rows')
    await expect(page.getByRole('region')).toHaveCount(0)
    expect(await page.locator('ubc-stage [tabindex]').count()).toBe(0)
  })

  test('for content with no rows to count, the words give the part that is below', async ({ page }) => {
    await visit(page, light, 1024, 768)
    await page.locator('ubc-chart').evaluate((el) => {
      el.replaceWith(
        ...Array.from({ length: 9 }, () =>
          Object.assign(document.createElement('p'), {
            textContent: 'Say how you decided, and what would change your mind. '.repeat(6),
          }),
        ),
      )
    })
    await expect(page.locator('ubc-stage .content .more')).toHaveText(/^The last \d\d% is below\. Scroll to see it\.$/)
    expect(await pageScroll(page)).toEqual([0, 0])
  })

  test('2,000 characters with no space, in each part, never scroll the page', async ({ page }) => {
    for (const [width, height] of [
      [1024, 768],
      [320, 640],
    ] as const)
      for (const part of ['h1', 'p[slot="title"]', 'th', 'td', 'p[slot="aside"]']) {
        await visitTable(page, light, width, height)
        await page
          .locator(part)
          .first()
          .evaluate((el) => {
            el.textContent = 'w'.repeat(2000)
          })
        await settle(page)
        const [sideways, down] = await pageScroll(page)
        expect(sideways, `${part} at ${width}`).toBe(0)
        if (width > 1000) expect(down, `${part} at ${width}`).toBe(0)
        // The answers and the join code are still on the screen.
        const box = (await page.locator('ubc-stage .content').boundingBox())!
        expect(box.height, `${part} at ${width}`).toBeGreaterThan(90)
        if (width > 1000) expect((await page.locator('ubc-stage .aside').boundingBox())!.y).toBeLessThan(height - 40)
      }
  })

  for (const script of [true, false])
    test(`a last cell that holds a sentence, or 2,000 characters, wraps, and short numbers stay whole, ${script ? 'with' : 'without'} the script`, async ({
      page,
    }) => {
      const lines = (selector: string) =>
        page.locator(selector).evaluateAll((cells) =>
          cells.map((cell) => {
            const range = document.createRange()
            range.selectNodeContents(cell)
            return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size
          }),
        )
      for (const [width, height] of [
        [320, 640],
        [1024, 768],
      ] as const) {
        for (const text of ['Because water vapour is the most abundant of these gases in the air', 'w'.repeat(2000)]) {
          await visitTable(page, light, width, height, script)
          await page
            .locator('td')
            .first()
            .evaluate((el, words) => {
              el.textContent = words
            }, text)
          await settle(page)
          expect((await pageScroll(page))[0], `${text.slice(0, 9)} at ${width}`).toBe(0)
          expect((await words(page)).filter(({ left, right }) => left < 0 || right > width)).toEqual([])
          expect((await lines('tr:not(:first-child) td')).every((count) => count === 1)).toBe(true)
        }
        // A long name must not break its number.
        await visitTable(page, light, width, height, script)
        await page
          .locator('tr')
          .first()
          .evaluate((row) => {
            row.querySelector('th')!.textContent = 'Water vapour that rises from a warmer ocean. '.repeat(8)
            row.querySelector('td')!.textContent = '12,345'
          })
        await settle(page)
        expect(
          (await lines('td')).every((count) => count === 1),
          `a number at ${width}`,
        ).toBe(true)
      }
    })

  for (const script of [true, false])
    test(`a word or a number of ordinary length stays whole beside a name at 320 px, ${script ? 'with' : 'without'} the script`, async ({
      page,
    }) => {
      await visitTable(page, light, 320, 640, script)
      const broken = await page.evaluate(() => {
        const [name, cell] = [document.querySelector('ubc-stage th')!, document.querySelector('ubc-stage td')!]
        const found: string[] = []
        for (const label of ['Water vapour', 'Carbon dioxide', 'Methane', 'Ozone from a warmer city'])
          for (const words of [
            '5',
            'Undecided',
            '100,000',
            '1,234,567.89',
            '100000000000',
            'Disagreement',
            'Occasionally',
            'Room 201',
          ]) {
            name.textContent = label
            cell.textContent = words
            // Each word is on one line.
            for (const part of [name, cell])
              for (const { 0: word, index } of part.textContent.matchAll(/\S+/g)) {
                const range = document.createRange()
                range.setStart(part.firstChild!, index)
                range.setEnd(part.firstChild!, index + word.length)
                if (range.getClientRects().length > 1) found.push(`${word} in "${label}" and "${words}"`)
              }
            if (document.documentElement.scrollWidth > innerWidth)
              found.push(`"${label}" and "${words}" scroll sideways`)
          }
        return found
      })
      expect(broken).toEqual([])
    })

  test('a join line that is too long scrolls in its own part, and the code can be reached by keyboard', async ({
    page,
    browserName,
  }) => {
    await visit(page, light, 1024, 768)
    await page
      .locator('p[slot="aside"]')
      .first()
      .evaluate((el) => {
        el.textContent = 'w'.repeat(2000)
      })
    await settle(page)
    expect(await pageScroll(page)).toEqual([0, 0])
    const more = page.locator('ubc-stage .aside .more')
    await expect(more).toHaveText(/^The last \d+% is below\. Scroll to see it\.$/)
    const last = await more.boundingBox()
    expect(last!.y + last!.height).toBeLessThanOrEqual(768)
    const scroller = page.getByRole('region', { name: 'Details' })
    await page.keyboard.press('Tab')
    await expect(scroller).toBeFocused()
    await expect(scroller).toHaveAccessibleDescription(/is below/)
    await page.keyboard.press(browserName === 'webkit' ? 'Meta+ArrowDown' : 'End')
    await expect(more).toHaveText('This is the end. There is more above.')
    const [code, area] = [(await page.locator('code').boundingBox())!, (await scroller.boundingBox())!]
    expect(code.y).toBeGreaterThanOrEqual(area.y)
    expect(code.y + code.height).toBeLessThanOrEqual(area.y + area.height + 1)
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])

    await page
      .locator('p[slot="aside"]')
      .first()
      .evaluate((el) => {
        el.textContent = 'Join at poll.example.ca'
      })
    await settle(page)
    await expectFitted(page, 'a short line again')
    await expect(page.locator('ubc-stage [tabindex]')).toHaveCount(0)
  })

  test('content that is too tall and too wide says both, and a part that does not scroll has no name', async ({
    page,
  }) => {
    await visit(page, longList, 1024, 768)
    await expect(page.locator('ubc-stage .scroller[aria-label]')).toHaveCount(1)
    await adjust(page, 'pre { max-inline-size: none; white-space: pre; overflow-wrap: normal }') // without this, code goes to a new line
    await page
      .locator('td')
      .first()
      .evaluate((td) => {
        td.replaceChildren(Object.assign(document.createElement('pre'), { textContent: 'w'.repeat(200) }))
      })
    const more = page.locator('ubc-stage .content .more')
    const scroller = page.locator('ubc-stage .content .scroller')
    await expect(more).toHaveText(/^\d+ more below, and there is more to the right\. Scroll to see all of it\.$/)
    await scroller.evaluate((el) => el.scrollTo(0, 99999))
    await expect(more).toHaveText('There is more to the right. Scroll to see it.')
    await scroller.evaluate((el) => el.scrollTo(99999, 99999))
    await expect(more).toHaveText('This is the end. There is more above and to the left.')
    await page.locator('tr').evaluateAll((all) => all.slice(0, -4).forEach((row) => row.remove()))
    await settle(page)
    await expect(page.locator('ubc-stage .scroller[aria-label]')).toHaveCount(0)
  })

  test('a stage inside ubc-app warns once, and adds no second main landmark', async ({ page }) => {
    await visit(page, signedIn)
    await page.locator('ubc-app').evaluate((app) => {
      const stage = document.createElement('ubc-stage')
      stage.innerHTML = '<h1 slot="title">A question</h1><p>An answer</p>'
      app.append(stage)
    })
    await settle(page)
    await page.locator('ubc-stage > p').evaluate((el) => {
      el.textContent = 'Another answer'
    })
    await settle(page)
    await expect(page.getByRole('main')).toHaveCount(1)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('is a whole page, so it does not work inside <ubc-app>')
  })

  test('a very long question scrolls in its own part, and its answers stay', async ({ page }) => {
    await visit(page, light, 1024, 768)
    await page.locator('h1').evaluate((el) => {
      el.textContent = 'Read this case and decide what you would do first. '.repeat(40)
    })
    await settle(page)
    await expect(page.getByRole('region', { name: 'Question' })).toHaveAttribute('tabindex', '0')
    await expect(page.locator('ubc-stage .title .more')).toHaveText(/^The last \d\d% is below/)
    expect((await words(page)).filter(({ size }) => size < 24)).toEqual([])
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
  })

  test('a question alone uses the whole page', async ({ page }) => {
    await visit(page, light, 1024, 768)
    await page.locator('ubc-chart').evaluate((el) => el.remove())
    await page.locator('h1').evaluate((el) => {
      el.textContent = 'Read this case and decide what you would do first. '.repeat(7)
    })
    await settle(page)
    await expectFitted(page, 'a question alone')
    expect((await page.locator('h1').boundingBox())!.height).toBeGreaterThan(400)
  })

  test('its content reads the fitted size, at any depth, and asks for a new fit with ubc-refit', async ({ page }) => {
    await visitTable(page, light, 1440, 900)
    const size = await contentSize(page)
    const result = await page.evaluate(async () => {
      const make = (parent: Element) => {
        const box = parent.appendChild(document.createElement('div'))
        const root = box.attachShadow({ mode: 'open' })
        const sheet = new CSSStyleSheet()
        sheet.replaceSync('p { margin: 0; font-size: var(--ubc-stage-size, var(--ubc-text-m)) }')
        root.adoptedStyleSheets = [sheet]
        root.append(Object.assign(document.createElement('p'), { textContent: 'Read by an element' }))
        return root
      }
      const read = (root: ShadowRoot) => parseFloat(getComputedStyle(root.querySelector('p')!).fontSize)
      const outside = read(make(document.body))
      document.body.lastElementChild!.remove()
      const stage = document.querySelector('ubc-stage')!
      const cell = make(stage.querySelector('td')!)
      const inside = read(cell)
      stage.querySelector('table')!.remove()
      const alone = make(stage)
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const few = read(alone)
      // The stage cannot see this change: it is in another shadow root.
      for (let i = 0; i < 14; i++) alone.append(alone.querySelector('p')!.cloneNode(true))
      alone.dispatchEvent(new CustomEvent('ubc-refit', { bubbles: true, composed: true }))
      const many = read(alone) // in the same frame
      return { outside, inside, few, many, scroll: document.documentElement.scrollHeight - innerHeight }
    })
    expect(result.outside).toBe(16)
    expect(result.inside).toBeGreaterThanOrEqual(size - 1)
    expect(result.few).toBeGreaterThan(40)
    expect(result.many).toBeLessThan(result.few)
    expect(result.many).toBeGreaterThanOrEqual(24)
    expect(result.scroll).toBe(0)
  })

  test('it is light unless the page says dark, whatever the computer uses', async ({ page }) => {
    const back = () =>
      page.evaluate(() =>
        [document.querySelector('ubc-stage')!, document.body].map((el) => getComputedStyle(el).backgroundColor),
      )
    for (const script of [true, false])
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        await visit(page, light, 1440, 900, script)
        expect((await back()).map(shown)).toEqual([
          [255, 255, 255],
          [255, 255, 255],
        ])
        await visit(page, dark, 1440, 900, script)
        expect((await back()).map(shown)).toEqual([
          [0, 33, 69],
          [0, 33, 69],
        ])
      }
  })

  test('a scheme that is not light or dark warns, and light does not', async ({ page }) => {
    await visit(page, light)
    const set = async (value: string) => {
      await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), value)
      await settle(page)
    }
    await set('light')
    expect(said).toEqual([])
    await set('navy')
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('scheme is "light" or "dark"')
  })

  test('a person who zooms in or has a small window scrolls the page as usual', async ({ page }) => {
    for (const [width, height] of [
      [320, 256],
      [390, 844],
      [1280, 400],
    ] as const) {
      await visit(page, dark, width, height)
      const [sideways, down] = await pageScroll(page)
      expect(sideways).toBe(0)
      expect(down).toBeGreaterThan(0)
      await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0)
      await page.locator('code').scrollIntoViewIfNeeded()
      await expect(page.locator('code')).toBeInViewport()
    }
  })

  // A zoom of 200% gives a page half of the pixels, each two times as large.
  for (const [width, height] of [
    [1920, 1080],
    [1280, 800],
    [1280, 720],
  ] as const)
    test(`from a window of ${width} by ${height}, one zoom up to 500% makes all words at least twice as large, above and beside`, async ({
      page,
    }) => {
      test.slow()
      for (const path of [
        'examples/stage/smallest.html',
        light,
        'examples/stage/beside.html',
        'examples/stage/table.html',
        'examples/cards/projector.html',
        'examples/chart/places.html',
      ]) {
        const sizes = async (zoom: number) => {
          await visit(page, path, Math.round(width / zoom), Math.round(height / zoom))
          // At 200% a list can scroll in its own area, and words say so. They are not there at 100%.
          return (await words(page))
            .filter(({ text }) => !/below\. Scroll to see/.test(text))
            .map(({ text, size }) => ({ text, size: size * zoom }))
        }
        const before = await sizes(1)
        const small: string[][] = []
        for (const zoom of [2, 3, 4, 5]) {
          const after = await sizes(zoom)
          expect(
            after.map(({ text }) => text),
            path,
          ).toEqual(before.map(({ text }) => text))
          small.push(
            after
              .filter(({ size }, i) => size < 2 * before[i]!.size)
              .map(({ text, size }, i) => `${zoom * 100}% ${text}: ${size}, and it was ${before[i]!.size}`),
          )
        }
        expect(small.find((each) => each.length === 0) ?? small, path).toEqual([])
      }
    })

  test('in a small window the words follow the width, and nothing scrolls sideways', async ({ page }) => {
    for (const [width, size] of [
      [320, 20],
      [390, 25],
      [600, 40],
      [760, 48],
    ] as const) {
      await visit(page, light, width, 844)
      const [content, title] = await page
        .locator('ubc-stage')
        .evaluate((el) =>
          [...['.content', '.title']].map((name) =>
            parseFloat(getComputedStyle(el.shadowRoot!.querySelector(name)!).fontSize),
          ),
        )
      expect(content, String(width)).toBeCloseTo(size, 0)
      expect(title! / content!, String(width)).toBeCloseTo(1.6, 1)
      expect((await pageScroll(page))[0], String(width)).toBe(0)
    }
  })

  test('on a projector the sizes are the ones that they were', async ({ page }) => {
    for (const [path, sizes] of [
      [
        'examples/stage/smallest.html',
        [
          [1920, 1080, 62],
          [1280, 800, 45],
        ],
      ],
      [
        light,
        [
          [1920, 1080, 59],
          [1280, 800, 44],
        ],
      ],
      ['examples/stage/long-list.html', [[1920, 1080, 24]]],
    ] as const)
      for (const [width, height, size] of sizes) {
        await visit(page, path, width, height)
        const found = parseFloat(
          await page
            .locator('ubc-stage')
            .evaluate((el) => getComputedStyle(el.shadowRoot!.querySelector('.content')!).fontSize),
        )
        expect(Math.abs(found - size), `${path} ${width}: ${found}`).toBeLessThanOrEqual(3) // each browser has its own typeface
      }
  })

  test('it still fits with the text spacing of WCAG 1.4.12', async ({ page }) => {
    await visit(page, light, 1024, 768)
    await adjust(page, spacing)
    await settle(page)
    await expectFitted(page, 'with text spacing')

    // A long question and eight rows need more than 768 px with this spacing at 24 px. Then the rows scroll, and nothing is lost.
    await visit(page, dark, 1920, 1080)
    await adjust(page, spacing)
    await settle(page)
    await expectFitted(page, 'a long question with text spacing')
    await page.setViewportSize({ width: 1024, height: 768 })
    await settle(page)
    expect(await pageScroll(page)).toEqual([0, 0])
    expect((await words(page)).filter(({ size }) => size < 24)).toEqual([])
    await expect(page.locator('ubc-stage .more:visible')).toHaveText([/^\d more below\. Scroll to see (it|them)\.$/])
    const scroller = page.getByRole('region', { name: 'Content' })
    await scroller.evaluate((el) => el.scrollTo(0, 99999))
    const [last, area] = [(await page.locator('ubc-chart li').last().boundingBox())!, (await scroller.boundingBox())!]
    expect(last.y + last.height).toBeLessThanOrEqual(area.y + area.height + 1)
  })
})
