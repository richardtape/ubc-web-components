// The layouts of ubc-app: links along the top, in a column or behind the Menu button, an aside and a footer.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, pageScroll, settle, spacing, visit, wcag, words } from './look.ts'

const [course, presenter, manyLinks, everything] = ['course', 'presenter', 'many-links', 'everything'].map(
  (name) => `examples/app/${name}.html`,
) as [string, string, string, string]
const examples = [course, presenter, manyLinks, everything]
const signedIn = 'examples/app/signed-in.html'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  // Playwright does not report the error of an endless resize loop in every browser.
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
})
test.afterEach(() => expect(said).toEqual([]))

const tabKey = (browserName: string) => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari goes to a link only with Option
const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu', exact: true })
const mainNav = (page: Page) => page.getByRole('navigation', { name: 'Main', exact: true })
const navLinks = (page: Page) => page.locator('ubc-app > a[slot="nav"], ubc-app > [slot="nav"] a')
const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!
const resize = async (page: Page, width: number, height = 900) => {
  await page.setViewportSize({ width, height })
  await settle(page)
}
/** The words of the part that has the focus, whether a person can see it, and its ring. */
const focused = (page: Page) =>
  page.evaluate(() => {
    let el = document.activeElement!
    while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    const { left, top, bottom, width } = el.getClientRects()[0] ?? new DOMRect()
    // The middle of the part inside the window. Firefox does not scroll to a link that is partly in view, on any page.
    const hit = (el.getRootNode() as Document).elementFromPoint(
      left + width / 2,
      (Math.max(top, 0) + Math.min(bottom, innerHeight)) / 2,
    )
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
    return {
      name: el === document.body ? 'body' : el.textContent.trim(),
      clear: hit !== null && el.contains(hit),
      ring: `${outlineStyle} ${outlineWidth}`,
      outlineColor,
    }
  })
/** The browser finds the landmarks as Chrome, Firefox and Safari do. */
const landmarks = async (page: Page) =>
  Object.fromEntries(
    await Promise.all(
      (['banner', 'navigation', 'main', 'complementary', 'contentinfo'] as const).map(async (role) => [
        role,
        await page.getByRole(role).count(),
      ]),
    ),
  )

for (const path of examples)
  test.describe(path, () => {
    for (const colorScheme of ['light', 'dark'] as const)
      test(`axe finds nothing, ${colorScheme}, at each width, with the menu closed and open`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await visit(page, path)
        const check = async (what: string) =>
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, what).toEqual([])
        for (const width of [1440, 768, 320]) {
          await resize(page, width)
          await check(`${width}`)
          if (!(await menuButton(page).count())) continue
          await menuButton(page).click()
          await check(`${width}, open`)
          await page.keyboard.press('Escape')
        }
      })

    test('it is a page to copy, with the right landmarks', async ({ page }) => {
      const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
      expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
      expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      await visit(page, path)
      for (const width of [1440, 390]) {
        await resize(page, width)
        expect(await landmarks(page)).toEqual({
          banner: 1,
          main: 1,
          navigation: path === presenter ? 2 : 1,
          complementary: html.includes('slot="aside"') ? 1 : 0,
          contentinfo: html.includes('slot="footer"') ? 1 : 0,
        })
      }
    })

    test('without the script it is readable, in the order of the page', async ({ page }) => {
      const all = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
        .split('<body>')[1]!
        .match(/(?<=>)[^<>]*\w[^<>]*(?=<)/g)!
        .map((text) => text.trim())
      for (const width of [1440, 320]) {
        await visit(page, path, width, 900, false)
        const seen = await words(page)
        for (const text of all) expect(seen.map((each) => each.text)).toContain(text)
        expect(seen.filter(({ left, right }) => left < 8 || right > width - 8)).toEqual([])
        expect((await pageScroll(page))[0]).toBe(0)
        const tops = ['[slot="nav"]', 'h1', '[slot="aside"]', '[slot="footer"]'].map((part) =>
          page.locator(part).first(),
        )
        const places = await Promise.all(
          tops.map(async (part) => ((await part.count()) ? (await part.boundingBox())!.y : undefined)),
        )
        const found = places.filter((y) => y !== undefined)
        expect(found).toEqual(found.toSorted((a, b) => a - b))
        expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
      }
      said = said.filter((each) => !each.includes('ERR_FAILED') && !/ubc\.js|due to access control/.test(each)) // the script is blocked
    })

    test('nothing scrolls sideways or is cut, at any width, with 200% text, and with the text spacing of WCAG 1.4.12', async ({
      page,
    }) => {
      for (const css of ['', ':root { font-size: 200% }', spacing]) {
        await visit(page, path)
        const inTable = css.includes('200%') ? await page.locator('.table-scroll :is(th, td)').allTextContents() : [] // it scrolls in its own box
        const name = (await page.locator('ubc-app').getAttribute('name'))! // on a phone it can be cut, and then the menu has all of it
        await adjust(page, css)
        for (const width of [1440, 1024, 768, 390, 320]) {
          await resize(page, width)
          for (const isOpen of [false, true]) {
            if (isOpen && !(await menuButton(page).count())) continue
            if (isOpen) await menuButton(page).click()
            const what = `${width}, ${css.slice(0, 30)}, ${isOpen ? 'open' : 'closed'}`
            expect((await pageScroll(page))[0], what).toBe(0)
            expect(
              (await words(page)).filter(
                ({ left, right, text }) =>
                  (left < 0 || right > width) && !inTable.includes(text) && !(text === name && width < 480),
              ),
              what,
            ).toEqual([])
            if (isOpen) await page.keyboard.press('Escape')
          }
        }
      }
    })

    test('each thing to press in the frame is at least 44 px high', async ({ page }) => {
      await visit(page, path)
      for (const width of [1440, 390]) {
        await resize(page, width)
        if (await menuButton(page).count()) await menuButton(page).click()
        const small = await page
          .locator('ubc-app :is(header a, header button), ubc-app :is(a[slot], [slot] a)')
          .evaluateAll((all) =>
            all
              .filter((el) => el.checkVisibility() && el.getBoundingClientRect().height < 44)
              .map((el) => el.textContent),
          )
        expect(small).toEqual([])
      }
    })
  })

test.describe('the column', () => {
  test('layout="side" puts the links on the left, and the name and the person stay in the header', async ({ page }) => {
    await visit(page, course)
    const [header, nav, h1] = [
      await boxOf(page, 'ubc-app header'),
      (await mainNav(page).boundingBox())!,
      await boxOf(page, 'h1'),
    ]
    expect(nav.x).toBe(0)
    expect(nav.y).toBeGreaterThanOrEqual(header.y + header.height)
    expect(nav.x + nav.width).toBeLessThan(h1.x)
    expect(nav.y + nav.height, 'it reaches the end of the window').toBeGreaterThanOrEqual(900)
    await expect(page.getByRole('banner').getByRole('link')).toHaveText(['Sign out'])
    await expect(page.getByRole('banner')).toContainText('Ada Lee')
    await expect(page.locator('[slot="nav"]').getByRole('heading')).toHaveText(['Course work', 'Get help'])
    await expect(menuButton(page)).toHaveCount(0)
    // The words of the name and of the links start at the same place.
    const all = await words(page)
    const left = (text: string) => all.find((each) => each.text === text)!.left
    expect(Math.abs(left('Climate and society') - left('Readings'))).toBeLessThan(1.5)
    expect(Math.abs(left('This week') - left('Readings'))).toBeLessThan(1.5)
  })

  test('the setting can change while the page is open, and another value warns', async ({ page }) => {
    await visit(page, signedIn)
    const set = async (value: string) => {
      await page.locator('ubc-app').evaluate((el, layout) => el.setAttribute('layout', layout), value)
      await settle(page)
      return (await mainNav(page).boundingBox())!.height
    }
    expect(await set('side')).toBeGreaterThan(500)
    expect(await set('top')).toBeLessThan(100)
    expect(said).toEqual([])
    await set('left')
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('layout is "top" or "side"')
    said = []
  })

  test('it stays in view while the page scrolls, and scrolls by itself when it is taller than the window', async ({
    page,
    browserName,
  }) => {
    await visit(page, course, 1200, 500)
    await page.locator('ubc-app').evaluate((app) => {
      for (let i = 0; i < 40; i++)
        app.append(Object.assign(document.createElement('p'), { textContent: 'More to read.' }))
      const list = app.querySelector('[slot="nav"] ul')!
      for (let i = 0; i < 20; i++) list.insertAdjacentHTML('beforeend', `<li><a href="?extra=${i}">Extra ${i}</a></li>`)
    })
    await settle(page)
    await page.evaluate(() => scrollTo(0, 700))
    await settle(page)
    const first = page.getByRole('link', { name: 'This week' })
    await expect(first).toBeInViewport()
    const last = page.getByRole('link', { name: 'Office hours' })
    await expect(last).not.toBeInViewport()
    // The keyboard reaches the last link, and the column scrolls to it. The page stays.
    await page.getByRole('link', { name: 'Ask a question' }).focus()
    const y = await page.evaluate(() => scrollY)
    await page.keyboard.press(tabKey(browserName))
    expect(await focused(page)).toMatchObject({ name: 'Office hours', clear: true, ring: 'solid 3px' })
    expect(await page.evaluate(() => scrollY)).toBe(y)
  })

  test('the keyboard goes through the header, the column, the content, the aside and the footer', async ({
    page,
    browserName,
  }) => {
    await visit(page, everything)
    const order: string[] = []
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(tabKey(browserName))
      const seen = await focused(page)
      expect(seen, seen.name).toMatchObject({ clear: true, ring: 'solid 3px' })
      order.push(seen.name)
    }
    expect(order).toEqual([
      'Skip to the content',
      'Sign out',
      'This week',
      'Discussion',
      'Grades',
      'Tuesday tutorial',
      'Field report, group 4',
      '',
      'Send my answer',
      'Open your group',
      'Accessibility',
      'Privacy',
    ])
  })

  test('a tall column shows the link to this page, at load and when the mark moves, and the page stays', async ({
    page,
  }) => {
    await visit(page, `${course}`, 1200, 400)
    const last = page.getByRole('link', { name: 'Office hours' })
    await expect(last).not.toBeInViewport()
    await page.evaluate(() => {
      for (let i = 0; i < 40; i++)
        document
          .querySelector('ubc-app')!
          .append(Object.assign(document.createElement('p'), { textContent: 'More to read.' }))
      scrollTo(0, 500)
      history.pushState(null, '', '?page=office-hours')
    })
    await expect(last).toHaveAttribute('aria-current', 'page')
    await expect(last).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => scrollY)).toBe(500)
    // A person who then scrolls the column keeps their place when the page updates.
    const top = () => page.locator('ubc-app .links').evaluate((el) => el.scrollTop)
    await page.locator('ubc-app .links').evaluate((el) => {
      el.scrollTop = 0
    })
    await page.locator('ubc-app').evaluate((el) => {
      el.setAttribute('person', 'Sam')
    })
    await settle(page)
    expect(await top()).toBe(0)
    // A new page.
    await page.evaluate(() => {
      const app = document.querySelector('ubc-app')!
      app.replaceWith(app.cloneNode(true))
    })
    await settle(page)
    await expect(last).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => scrollY)).toBe(500)
  })

  test('it becomes a menu when the content would be too narrow, also with large text', async ({ page }) => {
    await visit(page, course, 1024)
    await expect(menuButton(page)).toHaveCount(0)
    await resize(page, 768)
    await expect(menuButton(page)).toBeVisible()
    expect((await boxOf(page, 'h1')).x).toBeLessThan(40)
    await resize(page, 1024)
    await expect(menuButton(page)).toHaveCount(0)
    await adjust(page, ':root { font-size: 200% }')
    await expect(menuButton(page)).toBeVisible()
    await adjust(page, ':root { --ubc-side-width: 6rem }')
    await resize(page, 768)
    await expect(menuButton(page)).toHaveCount(0)
  })

  test('with no links there is no column, and a menu only on a phone', async ({ page }) => {
    await visit(page, course)
    await page.locator('[slot="nav"]').evaluateAll((all) => all.forEach((el) => el.remove()))
    for (const width of [1440, 390]) {
      await resize(page, width)
      await expect(page.getByRole('navigation')).toHaveCount(0)
      await expect(menuButton(page)).toHaveCount(width === 390 ? 1 : 0) // on a phone it holds the person and Sign out
    }
  })
})

test.describe('the menu', () => {
  /** The lines of the name and the links. The person can be on one more. */
  const lines = (page: Page) =>
    page.locator('ubc-app').evaluate((app) => {
      const middle = (el: Element) => {
        const { top, bottom } = el.getBoundingClientRect()
        return Math.round((top + bottom) / 20)
      }
      return new Set(
        [
          app.shadowRoot!.querySelector('.name')!,
          ...[...app.querySelectorAll(':scope > a[slot="nav"]')].filter((el) => el.checkVisibility()),
        ].map(middle),
      ).size
    })

  test('two or three links go behind a button on a phone, and so do eight', async ({ page }) => {
    await visit(page, signedIn, 390, 844)
    await expect(menuButton(page)).toBeVisible()
    await resize(page, 600)
    await expect(menuButton(page)).toHaveCount(0)
    await page.locator('ubc-app').evaluate((el) => {
      el.append(Object.assign(document.createElement('a'), { slot: 'nav', href: '/help', textContent: 'Help' }))
    })
    await settle(page)
    await expect(menuButton(page)).toHaveCount(0)
    await resize(page, 320)
    await expect(menuButton(page)).toBeVisible()
    for (const [width, isMenu] of [
      [1440, false],
      [1024, false],
      [768, false],
      [390, true],
      [320, true],
    ] as const) {
      await visit(page, manyLinks, width)
      await expect(menuButton(page)).toHaveCount(isMenu ? 1 : 0)
      expect(await lines(page), `${width}`).toBeLessThanOrEqual(2)
    }
  })

  test('from 320 to 1440 px there is one change at most, from the menu to the top, for two to ten links', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await visit(page, signedIn)
    const found = await page.evaluate(async (address) => {
      // One window for each number of links, so all of them change their width together.
      const frames = await Promise.all(
        Array.from({ length: 9 }, async (_, i) => {
          const frame = document.createElement('iframe')
          frame.src = address
          await new Promise((done) => {
            frame.onload = done
            document.body.append(frame)
          })
          const app = frame.contentDocument!.querySelector('ubc-app')!
          while (app.querySelectorAll('a[slot="nav"]').length > i + 2)
            app.querySelector('a[slot="nav"]:last-of-type')!.remove()
          while (app.querySelectorAll('a[slot="nav"]').length < i + 2)
            app.append(
              Object.assign(frame.contentDocument!.createElement('a'), {
                slot: 'nav',
                href: `?more=${app.children.length}`,
                textContent: 'Reports',
              }),
            )
          return { frame, button: app.shadowRoot.querySelector('button')!, looks: [] as string[] }
        }),
      )
      const drawn = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      await drawn()
      for (let width = 320; width <= 1440; width++) {
        for (const { frame } of frames) frame.style.width = `${width}px`
        await drawn()
        for (const { button, looks } of frames) {
          const look = button.checkVisibility() ? 'menu' : 'top'
          if (looks.at(-1)?.split(' ')[0] !== look) looks.push(`${look} from ${width}`)
        }
      }
      return frames.map(({ looks }) => looks)
    }, `/${manyLinks}`)
    for (const [i, looks] of found.entries())
      expect(
        looks.map((each) => each.split(' ')[0]),
        `${i + 2} links: ${looks.join(', ')}`,
      ).toEqual(looks.length === 1 ? ['top'] : ['menu', 'top'])
    expect(found.some((looks) => looks.length === 2)).toBe(true)
  })

  test('links that the app hides, or shows again, count again', async ({ page }) => {
    await visit(page, manyLinks, 600)
    const hide = async (from: number, hidden: boolean) => {
      await navLinks(page).evaluateAll(
        (all, [from, hidden]) =>
          all.slice(from as number).forEach((el) => {
            ;(el as HTMLElement).hidden = hidden as boolean
          }),
        [from, hidden],
      )
      await settle(page)
    }
    await expect(menuButton(page)).toBeVisible()
    await hide(2, true)
    await expect(menuButton(page)).toHaveCount(0)
    await hide(0, true)
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await hide(0, false)
    await expect(menuButton(page)).toBeVisible()
  })

  const fill = (page: Page) =>
    page.locator('ubc-app').evaluate((app) => {
      for (let i = 0; i < 80; i++)
        app.append(Object.assign(document.createElement('p'), { textContent: 'More to read.' }))
    })
  const scrolled = (page: Page) => page.evaluate(() => scrollY)

  test('a window that changes size does not take a person who reads back to the top', async ({ page }) => {
    // The focus is on the button, out of view.
    for (const follow of [false, true]) {
      await visit(page, manyLinks, 390, 844)
      await fill(page)
      await page.evaluate(() => addEventListener('click', (event) => event.preventDefault())) // an app that does not load a page
      await menuButton(page).click()
      if (follow) await page.getByRole('link', { name: 'Groups' }).click()
      else await page.keyboard.press('Escape')
      expect((await focused(page)).name).toBe('Menu')
      await page.evaluate(() => scrollTo(0, 1500))
      await resize(page, 1100, 390)
      expect((await focused(page)).name).toBe('Trips')
      expect(await scrolled(page)).toBeGreaterThan(1300)
      await page.evaluate(() => scrollTo(0, 1500))
      await resize(page, 390, 844)
      expect((await focused(page)).name).toBe('Menu')
      expect(await scrolled(page)).toBeGreaterThan(1300)
    }
    // The focus is on a link of the column, which stays in view while the page scrolls.
    await visit(page, course, 1180, 820)
    await fill(page)
    await page.getByRole('link', { name: 'Readings' }).focus()
    await page.evaluate(() => scrollTo(0, 1500))
    await settle(page)
    await resize(page, 820, 1180)
    expect((await focused(page)).name).toBe('Menu')
    expect(await scrolled(page)).toBeGreaterThan(1300)
    await resize(page, 1180, 820)
    expect((await focused(page)).name).toBe('This week')
    expect(await scrolled(page)).toBeGreaterThan(1300)
  })

  test('the page keeps its place while a link changes in an open menu that is longer than the page', async ({
    page,
  }) => {
    await visit(page, manyLinks, 390, 300)
    await page.evaluate(() => document.querySelectorAll('ubc-app > :not([slot], h1)').forEach((el) => el.remove()))
    await settle(page)
    await menuButton(page).click()
    await page.evaluate(() => scrollTo(0, 9999))
    const before = await scrolled(page)
    expect(before).toBeGreaterThan(100)
    await navLinks(page)
      .first()
      .evaluate((el) => {
        el.textContent = 'All trips'
      })
    await settle(page)
    expect(await scrolled(page)).toBe(before)
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
  })

  test('it goes by what fits: longer words need the button, and shorter words do not', async ({ page }) => {
    await visit(page, manyLinks, 768)
    const setWords = async (text: string) => {
      // The text itself changes, as many frameworks do it.
      await page.locator('ubc-app > a[slot="nav"]').evaluateAll(
        (all, words) =>
          all.forEach((el) => {
            ;(el.firstChild as Text).data = words
          }),
        text,
      )
      await settle(page)
    }
    await setWords('Equipment for the field trip')
    await expect(menuButton(page)).toBeVisible()
    await setWords('Trip')
    await expect(menuButton(page)).toHaveCount(0)
    await adjust(page, ':root { font-size: 250% }')
    await expect(menuButton(page)).toBeVisible()
  })

  test('the button says whether the menu is open, and names what it controls', async ({ page }) => {
    await visit(page, manyLinks, 390, 844)
    const button = menuButton(page)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('link', { name: 'Trips' })).toBeHidden()
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(navLinks(page)).toHaveText([
      'Trips',
      'Calendar',
      'Groups',
      'Equipment',
      'Safety',
      'Reports',
      'People',
      'Help',
    ])
    expect(
      await button.evaluate((el) =>
        (el.getRootNode() as ShadowRoot).getElementById(el.getAttribute('aria-controls')!)!.checkVisibility(),
      ),
    ).toBe(true)
    await expect(page.locator('[role="menu"], [role="menuitem"]')).toHaveCount(0)
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('link', { name: 'Trips' })).toBeHidden()
  })

  test('it opens over the page, below the button, and the page does not move', async ({ page }) => {
    await visit(page, manyLinks, 390, 844)
    const before = await boxOf(page, 'h1')
    await menuButton(page).click()
    expect(await boxOf(page, 'h1')).toEqual(before)
    const [button, first, last] = [
      (await menuButton(page).boundingBox())!,
      await boxOf(page, 'ubc-app > a[slot="nav"]'),
      (await page.getByRole('link', { name: 'Help' }).boundingBox())!,
    ]
    expect(first.y).toBeGreaterThanOrEqual(button.y + button.height)
    expect(last.y).toBeGreaterThan(before.y)
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test('by keyboard: Tab goes through the links in the order that a person sees, and Escape goes back to the button', async ({
    page,
    browserName,
  }) => {
    const tab = tabKey(browserName)
    for (const path of [manyLinks, course]) {
      await visit(page, path, 390, 300) // the menu is taller than this window
      const order: string[] = []
      let bottom = 0
      const step = async () => {
        await page.keyboard.press(tab)
        await expect.poll(() => focused(page)).toMatchObject({ clear: true, ring: 'solid 3px' }) // the browser can still be scrolling to it
        order.push((await focused(page)).name)
      }
      for (let i = 0; i < 2; i++) await step()
      expect(order).toEqual(['Skip to the content', 'Menu'])
      await page.keyboard.press('Enter')
      const names = await navLinks(page).allTextContents()
      for (const name of names) {
        await step()
        expect(order.at(-1)).toBe(name)
        const box = (await page.getByRole('link', { name, exact: true }).boundingBox())!
        const y = box.y + (await page.evaluate(() => scrollY))
        expect(y).toBeGreaterThanOrEqual(bottom)
        bottom = y + box.height - 1
      }
      await page.keyboard.press('Escape')
      expect(await focused(page)).toMatchObject({ name: 'Menu', clear: true })
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
      await page.keyboard.press('Space')
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
    }
  })

  test('the focus does not go under the open menu: the menu closes when the focus leaves it', async ({
    page,
    browserName,
  }) => {
    await visit(page, manyLinks, 390, 844)
    await page.locator('h1').evaluate((el) => {
      el.innerHTML = '<a href="#x">In the content</a>'
    })
    await menuButton(page).click()
    await page.getByRole('link', { name: 'Sign out' }).focus()
    await page.keyboard.press(tabKey(browserName))
    expect(await focused(page)).toMatchObject({ name: 'In the content', clear: true })
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('it closes when the focus goes from the button back to Sign out, which is in the header too', async ({
    page,
    browserName,
  }) => {
    await visit(page, manyLinks, 800, 600)
    await page.locator('ubc-app').evaluate((app) => {
      for (const link of app.querySelectorAll(':scope > a[slot="nav"]')) app.append(link.cloneNode(true)) // so they never fit
    })
    await settle(page)
    await menuButton(page).click()
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
    await menuButton(page).focus() // a press gives no focus to a button in Safari
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab')
    expect((await focused(page)).name).toBe('Sign out')
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('a press outside closes it, and still does what it presses', async ({ page }) => {
    await visit(page, manyLinks, 390, 844)
    await page.locator('ubc-app').evaluate((el) => {
      el.addEventListener('click', (event) => {
        document.title = (event.target as Element).localName
      })
    })
    await menuButton(page).click()
    await page.mouse.click(200, 700)
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    expect(await page.title()).not.toBe('Trips, Field school')
    await menuButton(page).click()
    await page.getByText('Field school').click()
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('following a link closes it, also in an app that changes pages without loading', async ({ page }) => {
    await visit(page, course, 390, 844)
    await page.evaluate(() =>
      addEventListener('click', (event) => {
        const link = (event.target as Element).closest('a')
        if (!link) return
        event.preventDefault()
        history.pushState(null, '', link.href)
      }),
    )
    await menuButton(page).click()
    await page.getByRole('link', { name: 'Readings' }).click()
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    expect((await focused(page)).name, 'the focus is not on a hidden link').toBe('Menu')
    await menuButton(page).click()
    await expect(page.locator('[slot="nav"] [aria-current="page"]')).toHaveText(['Readings'])
  })

  test('it stays open, with its focus, while the page updates', async ({ page }) => {
    await visit(page, course, 390, 844)
    await menuButton(page).click()
    await page.getByRole('link', { name: 'Grades' }).focus()
    await page.evaluate(async () => {
      const app = document.querySelector('ubc-app')!
      for (let i = 0; i < 10; i++) {
        app.setAttribute('person', `Ada Lee ${i}`)
        app.append(Object.assign(document.createElement('p'), { textContent: `Answer ${i}` }))
        app
          .querySelector('[slot="nav"] ul')!
          .insertAdjacentHTML('beforeend', `<li><a href="?new=${i}">New ${i}</a></li>`)
        app.querySelector('[slot="nav"] a')!.textContent = `This week ${i}`
        await new Promise((done) => requestAnimationFrame(done))
      }
    })
    await resize(page, 420, 800)
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('link', { name: 'New 9' })).toBeVisible()
    expect((await focused(page)).name).toBe('Grades')
  })

  test('the focus stays on something that shows when the window changes size', async ({ page }) => {
    for (const path of [manyLinks, course]) {
      await visit(page, path, 1200)
      const first = navLinks(page).first()
      const name = (await first.textContent())!
      await first.focus()
      await resize(page, 390)
      expect(await focused(page)).toMatchObject({ name: 'Menu', clear: true })
      await resize(page, 1200)
      expect(await focused(page)).toMatchObject({ name, clear: true })
      await resize(page, 390)
      await menuButton(page).click()
      await first.focus()
      await resize(page, 1200)
      expect(await focused(page)).toMatchObject({ name, clear: true })
      await resize(page, 390)
      await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    }
  })

  test('no frame shows the wrong layout, at load or while the window changes size, and then nothing moves', async ({
    page,
  }) => {
    for (const path of [manyLinks, course]) {
      await page.addInitScript(() => {
        const seen: string[] = []
        let width = innerWidth
        addEventListener('resize', () => {
          width = innerWidth
        })
        // A timer that starts in a frame runs after the browser has drawn that frame.
        const look = () =>
          requestAnimationFrame(() => {
            const root = document.querySelector('ubc-app')?.shadowRoot // it is there before this frame is drawn
            setTimeout(() => {
              if (!root || width !== innerWidth) return // the browser has not drawn the new size
              const button = root.querySelector('button')
              seen.push(
                `${innerWidth} ${button?.checkVisibility()} ${Math.round(root.querySelector('header')!.getBoundingClientRect().height)}`,
              )
            })
            look()
          })
        look()
        Object.assign(window, { seen })
      })
      await visit(page, path, 390)
      for (const width of [700, 1200, 500, 1000, 390]) await resize(page, width)
      const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
      const looks = new Set(seen)
      expect(new Set([...looks].map((each) => each.split(' ')[0])).size, 'each width was seen').toBeGreaterThan(3)
      expect([...looks].map((each) => each.split(' ')[0]).length, `one look for each width: ${[...looks]}`).toBe(
        new Set([...looks].map((each) => each.split(' ')[0])).size,
      )
      const changes = await page.locator('ubc-app').evaluate(async (app) => {
        let count = 0
        const observer = new MutationObserver((records) => {
          count += records.length
        })
        for (const each of [app, app.shadowRoot!])
          observer.observe(each, { subtree: true, childList: true, attributes: true, characterData: true })
        await new Promise((done) => setTimeout(done, 500))
        return count
      })
      expect(changes).toBe(0)
    }
  })

  test('at every width, the layout is the same whether the window grew or shrank', async ({ page }) => {
    await visit(page, manyLinks, 300)
    const seen = new Map<number, boolean>()
    const widths = Array.from({ length: 40 }, (_, i) => 320 + i * 12)
    for (const width of widths) {
      await resize(page, width)
      seen.set(width, (await menuButton(page).count()) === 1)
    }
    expect(new Set(seen.values()).size, 'both layouts were seen').toBe(2)
    for (const width of widths.toReversed()) {
      await resize(page, width)
      expect((await menuButton(page).count()) === 1, `${width}`).toBe(seen.get(width))
    }
  })

  test('a scrollbar that comes and goes with the menu does not make the layout alternate', async ({
    playwright,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'only Chromium can show a scrollbar that takes room in a test')
    const browser = await playwright.chromium.launch({
      ignoreDefaultArgs: ['--hide-scrollbars'],
      args: ['--disable-features=OverlayScrollbar'],
    })
    const page = await browser.newPage()
    // In these windows there is room only when the page has no scrollbar. In some, only the longer of the two layouts needs one.
    for (const [path, width] of [
      [course, 900],
      [manyLinks, 785],
    ] as const) {
      await visit(page, path, width, 300)
      expect(
        await page.evaluate(() => innerWidth - document.documentElement.clientWidth),
        'this scrollbar takes room',
      ).toBeGreaterThan(5)
      // Without a column these words are wider, so the page is shorter.
      await page.locator('h1').evaluate((h1) => {
        for (let i = 0; i < 4; i++)
          h1.after(
            Object.assign(document.createElement('h2'), {
              textContent:
                'Which of these feedbacks do you expect to change the temperature most in ten years? '.repeat(3),
            }),
          )
      })
      await settle(page)
      const all = await page.evaluate(() => document.documentElement.scrollHeight)
      const bars = new Set<boolean>()
      for (let height = all - 60; height <= all + 160; height += 12) {
        await resize(page, width, height)
        const seen = await page.evaluate(async () => {
          const button = document.querySelector('ubc-app')!.shadowRoot.querySelector('button')!
          const looks = new Set<string>()
          for (let i = 0; i < 5; i++) {
            await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
            looks.add(`${button.checkVisibility()} ${document.documentElement.clientWidth}`)
          }
          return { looks: looks.size, bar: innerWidth > document.documentElement.clientWidth }
        })
        expect(seen.looks, `${path}, ${width} x ${height}`).toBe(1)
        bars.add(seen.bar)
      }
      expect(bars.size, 'windows with and without a scrollbar were seen').toBe(2)
    }
    await browser.close()
  })

  test('this page is marked in the column and in the open menu, in more ways than colour', async ({ page }) => {
    const look = (name: string) =>
      navLinks(page)
        .filter({ hasText: name })
        .evaluate((el) => {
          const { fontWeight, textDecorationLine, borderInlineStartWidth } = getComputedStyle(el)
          return { fontWeight: Number(fontWeight), shape: `${textDecorationLine} ${borderInlineStartWidth}` }
        })
    for (const width of [1440, 390]) {
      await visit(page, course, width)
      if (width === 390) await menuButton(page).click()
      await expect(page.locator('[slot="nav"] [aria-current="page"]')).toHaveText(['This week'])
      const [here, there] = [await look('This week'), await look('Readings')]
      expect(here.fontWeight).toBeGreaterThan(there.fontWeight)
      expect(here.shape).not.toBe(there.shape)
    }
  })

  test('the focus ring is 3 to 1 on the column, the menu and the footer', async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const)
      for (const width of [1440, 390]) {
        await page.emulateMedia({ colorScheme })
        await visit(page, course, width)
        if (width === 390) await menuButton(page).press('Enter')
        for (const part of ['nav a', 'footer a']) {
          const link = part === 'nav a' ? navLinks(page).first() : page.getByRole('link', { name: 'Privacy' })
          await page.keyboard.press('Shift')
          await link.focus()
          const back = await link.evaluate((el) => {
            for (
              let at: Element | null = el.assignedSlot ?? el.parentElement;
              at;
              at = at.assignedSlot ?? at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null
            ) {
              const color = getComputedStyle(at).backgroundColor
              if (!/^rgba\(.*, 0\)$|^transparent$/.test(color)) return color
            }
            return getComputedStyle(document.body).backgroundColor
          })
          expect(
            contrast((await focused(page)).outlineColor, back),
            `${part} ${colorScheme} ${width}`,
          ).toBeGreaterThanOrEqual(3)
        }
      }
  })

  test('in forced colours the button, its lines and the mark of this page still show, and nothing moves by itself', async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
    await visit(page, course, 390)
    await menuButton(page).click()
    const borders = await menuButton(page).evaluate((el) => {
      const icon = el.querySelector('[aria-hidden]')!
      return [getComputedStyle(icon, '::before').borderTopStyle, getComputedStyle(icon, '::after').borderTopStyle]
    })
    expect(borders).toEqual(['solid', 'solid'])
    await resize(page, 1440)
    const mark = await page
      .getByRole('link', { name: 'This week' })
      .evaluate((el) => getComputedStyle(el).borderInlineStartWidth)
    expect(parseFloat(mark)).toBeGreaterThanOrEqual(3)
    const moving = await page
      .locator('ubc-app')
      .evaluate(
        (app) =>
          [...app.querySelectorAll('*'), ...app.shadowRoot!.querySelectorAll('*')].filter(
            (el) => getComputedStyle(el).transitionDuration !== '0s' || getComputedStyle(el).animationName !== 'none',
          ).length,
      )
    expect(moving).toBe(0)
  })

  test('an app that leaves the page while its menu is open stops listening, and comes back closed', async ({
    page,
  }) => {
    await visit(page, manyLinks, 390, 844)
    await menuButton(page).click()
    await page.evaluate(() => {
      const app = document.querySelector('ubc-app')!
      app.remove()
      document.body.append(app)
    })
    await settle(page)
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    await menuButton(page).click()
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true')
  })

  test('two on one page: each has its own menu and its own mark', async ({ page }) => {
    await visit(page, course, 390, 844)
    await page.evaluate(() => {
      const other = document.querySelector('ubc-app')!.cloneNode(true) as Element
      other.querySelector('[slot="nav"] [aria-current]')!.removeAttribute('aria-current')
      document.body.append(other)
    })
    await settle(page)
    const [first, second] = [menuButton(page).nth(0), menuButton(page).nth(1)]
    await expect(page.locator('[slot="nav"] [aria-current="page"]')).toHaveText(['This week', 'This week'])
    await first.click()
    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await expect(second).toHaveAttribute('aria-expanded', 'false')
    await page
      .locator('ubc-app')
      .nth(1)
      .evaluate((el) => el.setAttribute('person', 'Sam'))
    await settle(page)
    await expect(page.locator('ubc-app .links').nth(0)).toBeVisible()
    await expect(page.locator('ubc-app .links').nth(1), 'a drawing does not open it').toBeHidden()
    await second.click()
    await expect(first, 'a press outside closes it').toHaveAttribute('aria-expanded', 'false')
    await expect(second).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(second).toHaveAttribute('aria-expanded', 'false')
    await expect(second).toBeFocused()
  })
})

test.describe('the aside', () => {
  test('it is to the right when there is room, below when there is little, and the content stays readable', async ({
    page,
  }) => {
    for (const [path, wide] of [
      [presenter, 1100],
      [everything, 1300],
    ] as const) {
      await visit(page, path)
      for (const width of [1920, 1440, wide, 768, 390]) {
        await resize(page, width)
        const [main, aside] = [
          (await page.getByRole('main').boundingBox())!,
          (await page.getByRole('complementary').boundingBox())!,
        ]
        const what = `${path} at ${width}`
        if (width >= wide) {
          expect(aside.x, what).toBeGreaterThan(main.x + main.width)
          expect(Math.abs(aside.y - main.y), what).toBeLessThan(1)
          expect(main.width, what).toBeGreaterThanOrEqual(560)
          expect(main.width, what).toBeLessThanOrEqual(1024)
        } else {
          expect(aside.y, what).toBeGreaterThanOrEqual(main.y + main.height)
          expect(Math.abs(aside.x - main.x), what).toBeLessThan(1)
        }
      }
    }
  })

  test('its parts can be plain elements in the slot: a heading stays near its words', async ({ page }) => {
    await visit(page, presenter)
    await page.locator('ubc-app').evaluate((app) => {
      app.querySelectorAll('[slot="aside"]').forEach((el) => el.remove())
      app.insertAdjacentHTML(
        'beforeend',
        '<h2 slot="aside">Join</h2><p slot="aside">poll.example.ca <code class="join-code">KMPT</code></p><h2 slot="aside">Questions</h2><p slot="aside">Four</p>',
      )
    })
    await settle(page)
    const all = (await words(page)).filter(({ part }) => part === 'aside')
    const gap = (above: string, below: string) =>
      all.find(({ text }) => text === below)!.top - all.find(({ text }) => text === above)!.bottom
    expect(gap('Join', 'poll.example.ca')).toBeLessThan(20)
    expect(gap('KMPT', 'Questions')).toBeGreaterThan(30)
    expect(
      Math.abs((await page.locator('h2').first().boundingBox())!.y - (await page.locator('h1').boundingBox())!.y),
    ).toBeLessThan(5)
  })

  test('code in a sentence stays in its line, and class="join-code" makes a large code, in the aside of a stage too', async ({
    page,
  }) => {
    await visit(page, presenter)
    await page
      .locator('ubc-app')
      .evaluate((app) =>
        app.insertAdjacentHTML(
          'beforeend',
          '<p slot="aside" id="sentence">Run <code>git status</code> first.</p><p slot="aside" class="join-code">WXYZ</p>',
        ),
      )
    await settle(page)
    const size = (selector: string) =>
      page.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect((await page.locator('#sentence').boundingBox())!.height).toBeLessThan(30)
    expect(await size('#sentence code')).toBeLessThanOrEqual(16)
    expect(await size('code.join-code')).toBeGreaterThan(40)
    expect(await size('p.join-code')).toBeGreaterThan(40)
    await visit(page, 'examples/stage/light.html')
    const plain = await size('ubc-stage code')
    await page.locator('ubc-stage code').evaluate((el) => {
      el.classList.add('join-code')
    })
    expect(await size('ubc-stage code')).toBe(plain)
    await page.locator('ubc-stage code').evaluate((el) => {
      el.replaceWith(Object.assign(document.createElement('span'), { className: 'join-code', textContent: 'KMPT' }))
    })
    expect(await size('ubc-stage .join-code')).toBe(plain)
    await page.locator('ubc-stage .join-code').evaluate((el) => {
      el.parentElement!.outerHTML = '<p slot="aside" class="join-code"><code>KMPT</code></p>'
    })
    for (const each of ['ubc-stage p.join-code', 'ubc-stage code']) expect(await size(each), each).toBe(plain)
  })

  test('the app can give its name, and with no aside nothing shows', async ({ page }) => {
    await visit(page, presenter)
    await expect(page.getByRole('complementary', { name: 'This class', exact: true })).toBeVisible()
    await page.locator('ubc-app').evaluate((el) => el.removeAttribute('aside-name'))
    await expect(page.getByRole('complementary', { name: 'Details', exact: true })).toBeVisible()
    await page.locator('[slot="aside"]').evaluateAll((all) => all.forEach((el) => el.remove()))
    await expect(page.getByRole('complementary')).toHaveCount(0)
    expect((await page.getByRole('main').boundingBox())!.width).toBe(1024)
  })
})

test.describe('the footer', () => {
  test('it is at the bottom of the window on a short page, and after the content on a long one', async ({ page }) => {
    for (const path of [signedIn, course]) {
      await visit(page, path, 1440, 1400)
      if (path === signedIn)
        await page.locator('ubc-app').evaluate((el) => {
          el.insertAdjacentHTML('beforeend', '<p slot="footer">EOSC 340</p>')
        })
      await settle(page)
      const footer = page.getByRole('contentinfo')
      expect(await pageScroll(page)).toEqual([0, 0])
      let box = (await footer.boundingBox())!
      expect(Math.abs(box.y + box.height - 1400)).toBeLessThan(1)
      await resize(page, 1440, 400)
      box = (await footer.boundingBox())!
      const main = (await page.getByRole('main').boundingBox())!
      expect(box.y).toBeGreaterThanOrEqual(main.y + main.height)
    }
  })

  test('nothing shows when it is empty', async ({ page }) => {
    await visit(page, course)
    await page.locator('[slot="footer"]').evaluateAll((all) => all.forEach((el) => el.remove()))
    await expect(page.getByRole('contentinfo')).toHaveCount(0)
    await expect(page.locator('ubc-app footer')).toBeHidden()
  })
})

test('an app that writes its own nav, aside and footer elements in the slots gets each landmark once', async ({
  page,
}) => {
  await visit(page, signedIn)
  await page.locator('ubc-app').evaluate((app) => {
    app.querySelectorAll('[slot]').forEach((el) => el.remove())
    app.insertAdjacentHTML(
      'beforeend',
      `<nav slot="nav" aria-label="Pages"><a href="signed-in.html">This week</a></nav>
      <aside slot="aside" aria-label="Join"><p>KMPT</p></aside><footer slot="footer"><p>EOSC 340</p></footer>`,
    )
  })
  await settle(page)
  expect(await landmarks(page)).toEqual({ banner: 1, navigation: 1, main: 1, complementary: 1, contentinfo: 1 })
  await expect(page.locator('[aria-current="page"]')).toHaveText(['This week'])
})

test('something in the nav slot that holds no link warns', async ({ page }) => {
  await visit(page, signedIn)
  await page.locator('ubc-app').evaluate((app) => {
    app.insertAdjacentHTML('beforeend', '<button slot="nav">Go</button>')
  })
  await settle(page)
  expect(said).toHaveLength(1)
  expect(said[0]).toContain('takes links in its nav slot')
  said = []
})

test('named values alone make the column white with thin lines, as in direction B', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await visit(page, course)
  await adjust(
    page,
    `:root {
    --ubc-side-width: 20rem; --ubc-side-background: rgb(255, 255, 255); --ubc-side-text: rgb(82, 99, 122); --ubc-side-edge: rgb(213, 221, 231);
    --ubc-side-current-background: transparent; --ubc-side-current-text: rgb(0, 33, 69); --ubc-side-current-edge: rgb(0, 85, 183);
    --ubc-footer-background: rgb(250, 250, 250); --ubc-footer-text: rgb(1, 2, 3); --ubc-footer-edge: rgb(4, 5, 6); --ubc-aside-width: 20rem }`,
  )
  await settle(page)
  const style = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const {
          backgroundColor,
          color,
          inlineSize,
          borderInlineStartColor,
          borderInlineEndColor,
          borderBlockStartColor,
        } = getComputedStyle(el)
        return {
          backgroundColor,
          color,
          inlineSize,
          borderInlineStartColor,
          borderInlineEndColor,
          borderBlockStartColor,
        }
      })
  expect(await style('ubc-app nav')).toMatchObject({
    backgroundColor: 'rgb(255, 255, 255)',
    inlineSize: '320px',
    borderInlineEndColor: 'rgb(213, 221, 231)',
  })
  expect(await style('[slot="nav"] li a')).toMatchObject({ color: 'rgb(82, 99, 122)' })
  expect(await style('[aria-current="page"]')).toMatchObject({
    backgroundColor: 'rgba(0, 0, 0, 0)',
    color: 'rgb(0, 33, 69)',
    borderInlineStartColor: 'rgb(0, 85, 183)',
  })
  expect(await style('ubc-app footer')).toMatchObject({
    backgroundColor: 'rgb(250, 250, 250)',
    borderBlockStartColor: 'rgb(4, 5, 6)',
  })
  expect(await style('a[slot="footer"]')).toMatchObject({ color: 'rgb(1, 2, 3)' })
})

for (const script of [true, false])
  test(`on paper the header has dark words on white, with a line below, ${script ? 'with' : 'without'} the script`, async ({
    page,
  }) => {
    await visit(page, course, 1440, 900, script)
    await page.emulateMedia({ media: 'print', colorScheme: 'light' })
    const look = await page.locator('ubc-app').evaluate((app) => {
      const header = app.shadowRoot?.querySelector('header')
      const { color, backgroundColor, borderBlockEndStyle, borderBlockEndColor } = header
        ? getComputedStyle(header)
        : getComputedStyle(app, '::before')
      return { background: backgroundColor, edge: borderBlockEndStyle, color, line: borderBlockEndColor }
    })
    expect(look).toMatchObject({ background: 'rgba(0, 0, 0, 0)', edge: 'solid' })
    expect(contrast(look.color, 'rgb(255, 255, 255)')).toBeGreaterThan(7)
    expect(contrast(look.line, 'rgb(255, 255, 255)')).toBeGreaterThan(1.3)
    if (!script) {
      said = [] // the browser says that the script is blocked
      return
    }
    const inside = await page
      .locator('ubc-app')
      .evaluate((app) =>
        [...app.shadowRoot!.querySelectorAll('header .name, header .person, header a')].map(
          (el) => getComputedStyle(el).color,
        ),
      )
    for (const color of inside) expect(contrast(color, 'rgb(255, 255, 255)')).toBeGreaterThan(7)
  })

test('on paper a main button and the link to this page in a list have dark words and no background', async ({
  page,
}) => {
  for (const [path, links] of [
    [course, 1],
    [presenter, 1],
    [everything, 1],
  ] as const) {
    await visit(page, path)
    await page.evaluate(() =>
      document
        .querySelector('h1')!
        .after(
          ...['', 'danger', 'quiet'].map((className) =>
            Object.assign(document.createElement('button'), { className, textContent: 'Go' }),
          ),
        ),
    )
    await page.emulateMedia({ media: 'print', colorScheme: 'light' })
    const looks = await page
      .locator(
        'button:not(.quiet), ubc-app:state(column) > [slot="nav"] [aria-current="page"], nav[slot="aside"] [aria-current]',
      )
      .evaluateAll((all) =>
        all
          .filter((el) => el.getRootNode() === document)
          .map((el) => {
            const { color, backgroundColor, borderInlineStartStyle } = getComputedStyle(el)
            return { is: el.localName, color, backgroundColor, borderInlineStartStyle }
          }),
      )
    expect(looks.filter(({ is }) => is === 'a').length, path).toBeGreaterThanOrEqual(links)
    expect(looks.filter(({ is }) => is === 'button').length, path).toBeGreaterThanOrEqual(2)
    for (const { color, backgroundColor, borderInlineStartStyle } of looks) {
      expect(contrast(color, 'rgb(255, 255, 255)'), path).toBeGreaterThan(7)
      expect(backgroundColor, path).toBe('rgba(0, 0, 0, 0)')
      expect(borderInlineStartStyle, 'an edge still marks it').toBe('solid')
    }
    await page.emulateMedia({ media: null })
  }
})
