// The three menus of the phone's bar of ubc-app: over the page, pushing it down, and the full screen.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, pageScroll, settle, spacing, visit, wcag, words } from './look.ts'

const menus = ['over', 'push', 'full'] as const
type Menu = (typeof menus)[number]
const long = 'Climate and society, section 101, winter term'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
})
test.afterEach(() => expect(said).toEqual([]))

const names = [
  'Sessions',
  'Live now',
  'Past sessions',
  'Question sets',
  'Students',
  'Groups',
  'Grades',
  'Reports',
  'Messages',
  'Files',
  'Settings',
  'Help',
]
type App = { name?: string; person?: string; links?: string[]; thing?: string; nav?: string; settings?: string }
const show = async (
  page: Page,
  menu: Menu,
  width = 390,
  { name = 'Live poll', person = 'Ada Lee', links = names, thing = '', nav = '', settings = '' }: App = {},
  height = 844,
) => {
  await visit(page, 'examples/app/signed-in.html', width, height)
  await page.evaluate(
    (html) => {
      document.body.innerHTML = html
      addEventListener('click', (event) => {
        if (event.composedPath().some((each) => each instanceof HTMLAnchorElement)) event.preventDefault()
      })
    },
    `<ubc-app menu="${menu}" name="${name}" person="${person}" sign-in="/in" sign-out="/out" ${settings}>${thing}${nav || links.map((each, i) => `<a slot="nav" href="${i === 1 ? '/examples/app/signed-in.html' : `/${i}`}">${each}</a>`).join('')}
    <h1>Week 3</h1><p>Read <a href="/read">section 3.2</a>.</p>${'<p>More to read.</p>'.repeat(40)}</ubc-app>`,
  )
  await settle(page)
  await settle(page)
}
const app = (page: Page) => page.locator('ubc-app')
const set = async (page: Page, change: (el: Element) => void) => {
  await app(page).evaluate(change)
  await settle(page)
  await settle(page)
}
const resize = async (page: Page, width: number, height = 844) => {
  await page.setViewportSize({ width, height })
  await settle(page)
  await settle(page)
}
const button = (page: Page) => page.locator('ubc-app header nav > button')
const panel = (page: Page) => page.locator('ubc-app .links')
const open = async (page: Page) => {
  await button(page).click()
  await expect(panel(page)).toBeVisible()
}
const isClosed = async (page: Page) => {
  await expect(button(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('ubc-app dialog')).toBeHidden()
}
const isOpen = async (page: Page, menu: Menu) => {
  await expect(button(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(panel(page)).toBeVisible()
  await expect(page.locator('ubc-app dialog:modal')).toHaveCount(menu === 'full' ? 1 : 0)
}
const focused = (page: Page) =>
  page.evaluate(() => {
    let el = document.activeElement!
    while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    if (el === document.body) return { name: 'body', clear: true, ring: '', color: '' }
    const { left, top, width, height } = el.getClientRects()[0]!
    const hit = (el.getRootNode() as Document).elementFromPoint(left + width / 2, top + height / 2)
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
    return {
      name: el.textContent.trim(),
      clear: hit !== null && el.contains(hit),
      ring: `${outlineStyle} ${outlineWidth}`,
      color: outlineColor,
    }
  })
const tab = async (page: Page, browserName: string, back = false) => {
  await page.keyboard.press(`${browserName === 'webkit' ? 'Alt+' : ''}${back ? 'Shift+' : ''}Tab`)
  return (await focused(page)).name
}
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })

test.describe('push', () => {
  test('the bar grows and the page moves down, with the person first, and nothing in the bar moves', async ({
    page,
  }) => {
    await show(page, 'push', 390, { thing: '<b slot="bar">87DDD381</b>' })
    const parts = () =>
      page
        .locator('ubc-app .name, ubc-app header nav > button, [slot="bar"]')
        .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()))
    const [before, h1] = [await parts(), await box(page, 'h1')]
    await open(page)
    expect(await parts()).toEqual(before)
    const list = await box(page, 'ubc-app .links')
    expect((await box(page, 'h1')).y).toBeCloseTo(h1.y + list.height, 0)
    expect((await page.getByText('Ada Lee').boundingBox())!.y).toBeLessThan(
      (await link(page, 'Sessions').boundingBox())!.y,
    )
    await button(page).click()
    expect(await box(page, 'h1')).toEqual(h1)
  })

  test('the links are in two columns, and a link with a word that is too long has a line of its own', async ({
    page,
  }) => {
    await show(page, 'push')
    await open(page)
    const at = (name: string) =>
      link(page, name)
        .boundingBox()
        .then((each) => each!)
    const [a, b, c] = [await at('Sessions'), await at('Live now'), await at('Past sessions')]
    expect(b.y).toBe(a.y)
    expect(b.x).toBeGreaterThan(195)
    expect(c.x).toBe(a.x)
    expect(c.y).toBeGreaterThan(a.y)
    await show(page, 'push', 320, {
      links: ['Interdisciplinary-science', 'Biogeochemistryandmathematics', 'Files', 'Help'],
    })
    await open(page)
    const [one, two, three, four] = [
      await at('Interdisciplinary-science'),
      await at('Biogeochemistryandmathematics'),
      await at('Files'),
      await at('Help'),
    ]
    expect(two.y).toBeGreaterThan(one.y)
    expect(two.height, 'the word is whole').toBeLessThan(50)
    expect(three.y).toBeGreaterThan(two.y)
    expect(four.y).toBe(three.y)
  })

  test('groups of links have two columns too, below their headings', async ({ page }) => {
    await show(page, 'push', 390, {
      nav: '<div slot="nav"><h2>Work</h2><ul><li><a href="/a">Readings</a></li><li><a href="/b">Grades</a></li></ul></div><div slot="nav"><h2>Help</h2><a href="/c">Ask</a><a href="/d">Hours</a></div>',
    })
    await open(page)
    for (const [left, right] of [
      ['Readings', 'Grades'],
      ['Ask', 'Hours'],
    ] as const) {
      const [a, b] = [(await link(page, left).boundingBox())!, (await link(page, right).boundingBox())!]
      expect(b.y).toBe(a.y)
      expect(b.x).toBeGreaterThan(195)
    }
  })

  test('the button says how many links there are, also for a screen reader, and only on a phone', async ({ page }) => {
    await show(page, 'push')
    await expect(page.getByRole('button', { name: 'Menu (12)', exact: true })).toBeVisible()
    await set(page, (el) => {
      el.querySelector<HTMLElement>('[slot="nav"]')!.hidden = true
    })
    await expect(page.getByRole('button', { name: 'Menu (11)', exact: true })).toBeVisible()
    await set(page, (el) => {
      for (const each of el.querySelectorAll('[slot="nav"]')) each.remove()
    })
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible()
    await show(page, 'push', 1280, { links: Array(40).fill('Reports') })
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible()
  })

  test('a press on the page reaches what it presses, before the page moves back', async ({ page }) => {
    await show(page, 'push')
    await set(page, (el) => {
      el.querySelector('h1')!.insertAdjacentHTML('afterend', '<button id="go">Go</button><button id="no">No</button>')
      el.addEventListener('click', (event) => {
        document.title = (event.target as Element).id
      })
    })
    await open(page)
    await page.locator('#go').click()
    expect(await page.title()).toBe('go')
    await isClosed(page)
  })
})

test.describe('full', () => {
  test('it fills the screen in the colours of the page: the name with Close, the links, and the person at the bottom', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await show(page, 'full', 390, { links: names.slice(0, 3) })
    await open(page)
    expect(await box(page, 'ubc-app dialog')).toEqual({ x: 0, y: 0, width: 390, height: 844 })
    const look = await page.locator('ubc-app dialog').evaluate((el) => {
      const { backgroundColor, color } = getComputedStyle(el)
      return [
        backgroundColor,
        color,
        getComputedStyle(document.body).backgroundColor,
        getComputedStyle(document.body).color,
      ]
    })
    expect(look.slice(0, 2)).toEqual(look.slice(2))
    const tops = await Promise.all(
      [
        page.getByRole('button', { name: 'Close', exact: true }),
        link(page, 'Sessions'),
        link(page, 'Past sessions'),
        link(page, 'Sign out'),
      ].map(async (each) => (await each.boundingBox())!.y),
    )
    expect(tops).toEqual(tops.toSorted((a, b) => a - b))
    expect(tops.at(-1)).toBeGreaterThan(760)
    await expect(page.locator('ubc-app .full')).toHaveText('Live poll')
    expect(
      await page.locator('ubc-app .full').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(28)
    expect(await link(page, 'Sessions').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(20)
  })

  test('"You are here" is on the link to this page only, and a screen reader hears "current page" instead', async ({
    page,
  }) => {
    await show(page, 'full')
    await open(page)
    const after = (name: string) => link(page, name).evaluate((el) => getComputedStyle(el, '::after').content)
    expect(await after('Live now')).toMatch(/^"You are here" \/ ""$/)
    expect(await after('Sessions')).toBe('none')
    await expect(link(page, 'Live now')).toHaveAttribute('aria-current', 'page')
  })

  test('the focus stays in it, and the page behind is not read', async ({ page, browserName }) => {
    await show(page, 'full', 390, { links: names.slice(0, 2) })
    await button(page).press('Enter')
    expect((await focused(page)).name).toBe('Close')
    const seen = [await tab(page, browserName), await tab(page, browserName), await tab(page, browserName)]
    expect(seen).toEqual(['Sessions', 'Live now', 'Sign out'])
    for (let i = 0; i < 5; i++) expect(await tab(page, browserName)).not.toMatch(/^(section 3.2|Menu)$/) // it can be on the dialog itself
    await page.getByText('section 3.2').evaluate((el) => (el as HTMLElement).focus())
    expect((await focused(page)).name).not.toBe('section 3.2')
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await isClosed(page)
    expect((await focused(page)).name).toBe('Menu')
  })
})

for (const menu of menus)
  test.describe(`each menu: ${menu}`, () => {
    test('Escape closes it and gives the focus back, and following a link closes it', async ({ page, browserName }) => {
      await show(page, menu)
      const back = (await button(page).textContent())!.trim()
      await button(page).press('Enter')
      await isOpen(page, menu)
      await link(page, 'Grades').focus()
      await page.keyboard.press('Escape')
      await isClosed(page)
      expect(await focused(page)).toMatchObject({ name: back, clear: true })
      await page.keyboard.press('Space')
      await isOpen(page, menu)
      await link(page, 'Grades').click()
      await isClosed(page)
      expect((await focused(page)).name).toBe(back)
      await open(page)
      await link(page, 'Sign out').click()
      await isClosed(page)
      expect(await tab(page, browserName)).toBe('section 3.2')
    })

    test('Tab follows what a person sees, with a clear ring, in light and dark', async ({ page, browserName }) => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        await show(page, menu, 390, { links: names.slice(0, 3) })
        const back = await page.evaluate(
          (menu) =>
            getComputedStyle(
              menu === 'full' ? document.body : document.querySelector('ubc-app')!.shadowRoot.querySelector('header')!,
            ).backgroundColor,
          menu,
        )
        await button(page).press('Enter')
        const order =
          menu === 'push'
            ? ['Sign out', 'Sessions', 'Live now', 'Past sessions']
            : ['Sessions', 'Live now', 'Past sessions', 'Sign out']
        for (const name of order) {
          expect(await tab(page, browserName)).toBe(name)
          const seen = await focused(page)
          expect(seen).toMatchObject({ clear: true, ring: 'solid 3px' })
          expect(contrast(seen.color, back), `${name} ${colorScheme}`).toBeGreaterThanOrEqual(3)
        }
        if (menu === 'full') continue
        expect(await tab(page, browserName)).toBe('section 3.2')
        await page.keyboard.up('Tab')
        await isClosed(page)
        expect((await focused(page)).clear).toBe(true)
      }
    })

    test('axe finds nothing, with the menu open and closed, in light and dark, and in forced colours', async ({
      page,
    }) => {
      for (const media of [
        { colorScheme: 'light' },
        { colorScheme: 'dark' },
        { forcedColors: 'active', reducedMotion: 'reduce' },
      ] as const) {
        await page.emulateMedia(media)
        await show(page, menu, 390, { name: long, thing: '<b slot="bar">87DDD381</b>' })
        expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
        await open(page)
        expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
        const moving = await app(page).evaluate(
          (el) =>
            [...el.querySelectorAll('*'), ...el.shadowRoot!.querySelectorAll('*')].filter(
              (each) =>
                getComputedStyle(each).transitionDuration !== '0s' || getComputedStyle(each).animationName !== 'none',
            ).length,
        )
        expect(moving).toBe(0)
      }
    })

    test('twelve links and very long words at 320 px, with 200% text and the spacing of WCAG 1.4.12', async ({
      page,
      browserName,
    }) => {
      for (const css of ['', ':root { font-size: 200% }', spacing])
        for (const [name, person] of [
          [long, 'Ada Lee'],
          ['w'.repeat(2000), 'm'.repeat(2000)],
        ] as const) {
          await show(
            page,
            menu,
            320,
            { name, person, links: [...names.slice(0, 11), 'Interdisciplinarycommunication'] },
            640,
          )
          await adjust(page, css)
          await settle(page)
          await button(page).press('Enter')
          await settle(page)
          const what = `${css.slice(0, 26)} ${name.slice(0, 5)}`
          expect((await pageScroll(page))[0], what).toBe(0)
          expect(
            await page
              .locator('ubc-app dialog, ubc-app .links')
              .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth).length),
            what,
          ).toBe(0)
          expect(
            (await words(page)).filter(({ left, right, text }) => (left < 0 || right > 320) && text !== name),
            what,
          ).toEqual([])
          const small = await app(page).evaluate(
            (el) =>
              [...el.querySelectorAll('a[slot]'), ...el.shadowRoot!.querySelectorAll('header a, header button')].filter(
                (each) => each.checkVisibility() && each.getBoundingClientRect().height < 44,
              ).length,
          )
          expect(small, what).toBe(0)
          // The keyboard reaches the last part.
          await link(page, menu === 'push' ? 'Interdisciplinarycommunication' : 'Sign out').focus()
          await expect.poll(async () => (await focused(page)).clear, what).toBe(true)
          expect(browserName).toBeTruthy()
        }
    })

    test('the person, the links and the thing come, change and go while it is open', async ({ page }) => {
      for (const width of [390, 500]) {
        await show(page, menu, width, { thing: '<b slot="bar">87DDD381</b>' })
        await open(page)
        await link(page, 'Sign out').focus()
        await set(page, (el) => {
          el.setAttribute('person', 'Sam')
          el.setAttribute('name', 'Another poll')
          el.querySelector('[slot="bar"]')!.textContent = 'Live'
        })
        await isOpen(page, menu)
        expect((await focused(page)).name).toBe('Sign out')
        await expect(page.getByText('Sam')).toBeVisible()
        await link(page, 'Files').focus()
        await set(page, (el) => {
          el.querySelector('[slot="bar"]')!.remove()
          el.querySelector('[slot="nav"]')!.remove()
          el.insertAdjacentHTML('beforeend', '<a slot="nav" href="/new">New</a>')
        })
        await isOpen(page, menu)
        expect((await focused(page)).name).toBe('Files')
        await link(page, 'Sign out').focus()
        await set(page, (el) => {
          el.removeAttribute('person')
          el.removeAttribute('sign-in')
        })
        await isOpen(page, menu)
        expect((await focused(page)).name).toMatch(menu === 'full' ? /^Close$/ : /^Menu/)
        await set(page, (el) => {
          for (const each of el.querySelectorAll('[slot="nav"]')) each.remove()
          el.setAttribute('sign-in', '/in')
        })
        await expect(button(page)).toBeHidden()
        await expect(page.locator('ubc-app dialog')).toBeHidden()
        expect((await focused(page)).name).toBe('Sign in')
      }
    })

    test('the window crosses 30rem and 48rem, both ways, with the menu open', async ({ page }) => {
      for (const part of ['Files', 'Sign out', 'Menu']) {
        // With many links there is a menu at each width, so it stays open.
        await show(page, menu, 390, { links: [...names, ...Array.from({ length: 30 }, (_, i) => `Report ${i}`)] })
        await open(page)
        const at =
          part !== 'Menu'
            ? link(page, part)
            : menu === 'full'
              ? page.getByRole('button', { name: 'Close', exact: true })
              : button(page)
        await at.focus() // Safari does not focus a button that a person presses
        for (const width of [600, 800, 1280, 800, 600, 390]) {
          await resize(page, width)
          await isOpen(page, width < 768 ? menu : 'over')
          const { name } = await focused(page)
          if (part === 'Menu') expect(['Close', 'Menu'], `${width}`).toContain(name.replace(/ \(\d+\)/, ''))
          else expect(name, `${width}`).toBe(part)
        }
        await page.keyboard.press('Escape')
        await isClosed(page)
        expect((await focused(page)).name).toContain('Menu')
        // With three links there is no menu on a laptop, so it closes.
        await show(page, menu, 390, { links: ['Files', 'Groups', 'Help'] })
        await open(page)
        await at.focus()
        for (const width of [700, 1280]) {
          await resize(page, width)
          await expect(button(page)).toBeHidden()
          expect((await focused(page)).name, `${width}`).toBe(part === 'Menu' ? 'Files' : part)
        }
        await resize(page, 390)
        await isClosed(page)
        expect((await focused(page)).name).toContain('Menu')
      }
    })

    test('each width has one layout, whether the menu is open or closed', async ({ page }) => {
      await show(page, menu, 480, { links: names.slice(0, 5), thing: '<b slot="bar">87DDD381</b>' })
      const look = () =>
        app(page).evaluate((el) => ['bar', 'menu', 'phone'].filter((each) => el.matches(`:state(${each})`)).join(' '))
      const seen: string[] = []
      const widths = Array.from({ length: 30 }, (_, i) => 480 + i * 10)
      for (const width of widths) {
        await resize(page, width)
        seen.push(await look())
      }
      expect(new Set(seen).size, 'both were seen').toBeGreaterThan(1)
      for (const [i, width] of [...widths.entries()].reverse()) {
        await resize(page, width)
        if ((await look()).includes('menu') && (await button(page).getAttribute('aria-expanded')) === 'false')
          await button(page).click()
        await set(page, (el) =>
          el.setAttribute('person', el.getAttribute('person') === 'Ada Lee' ? 'Ada  Lee' : 'Ada Lee'),
        ) // it draws again
        expect(await look(), `${width}`).toBe(seen[i])
      }
    })

    test('a drawing keeps the place of the page and of the menu, and nothing is drawn again without a reason', async ({
      page,
    }) => {
      for (const width of [390, 600]) {
        await show(page, menu, width, { links: [...names, ...names] }, 300)
        await open(page)
        const place = () =>
          page.evaluate(() => [
            Math.round(scrollY),
            Math.round(document.querySelector('ubc-app')!.shadowRoot.querySelector('dialog')?.scrollTop ?? 0),
          ])
        await page.evaluate((isFull) => {
          if (isFull) document.querySelector('ubc-app')!.shadowRoot.querySelector('dialog')!.scrollTop = 200
          else scrollTo(0, 200)
        }, menu === 'full')
        const before = await place()
        expect(Math.max(...before)).toBe(200)
        await set(page, (el) => {
          el.querySelector('[slot="nav"]')!.textContent = 'All'
        })
        expect(await place()).toEqual(before)
        const changes = await app(page).evaluate(async (el) => {
          let count = 0
          new MutationObserver((records) => {
            count += records.length
          }).observe(el.shadowRoot!, { subtree: true, childList: true, attributes: true, characterData: true })
          await new Promise((done) => setTimeout(done, 300))
          return count
        })
        expect(changes).toBe(0)
      }
    })

    test('the thing on the second line, and a person with no links', async ({ page, browserName }) => {
      await show(page, menu, 320, {
        name: long,
        links: ['Files'],
        thing: '<a slot="bar" href="/x">63 of 104 people have answered</a>',
      })
      expect(said).toHaveLength(1)
      said = []
      const [name, thing] = [await box(page, 'ubc-app .name'), await box(page, '[slot="bar"]')]
      expect(thing.y).toBeGreaterThanOrEqual(name.y + name.height)
      await button(page).press('Enter')
      if (menu !== 'full') {
        expect((await box(page, 'ubc-app .links')).y).toBeGreaterThanOrEqual(thing.y + thing.height)
        expect(await tab(page, browserName)).toBe('63 of 104 people have answered')
        await isOpen(page, menu)
      }
      await show(page, menu, 390, { links: [], person: 'Ada Lee' })
      await open(page)
      await expect(page.getByText('Ada Lee')).toBeVisible()
      await expect(link(page, 'Sign out')).toBeVisible()
    })

    test('an app that leaves the page while it is open comes back closed, and the setting can change while it is open', async ({
      page,
    }) => {
      await show(page, menu)
      await open(page)
      await page.evaluate(() => {
        const app = document.querySelector('ubc-app')!
        app.remove()
        document.body.append(app)
      })
      await settle(page)
      await isClosed(page)
      await open(page)
      for (const other of menus) {
        await app(page).evaluate((el, other) => el.setAttribute('menu', other), other)
        await settle(page)
        await settle(page)
        await isOpen(page, other)
      }
    })
  })

// One test for each menu and each page: each needs its own browser, and they run side by side.
for (const isLong of [true, false])
  for (const menu of menus) {
    const what = `${menu}, a ${isLong ? 'long' : 'short'} page`
    test(`a scrollbar that takes room: an open menu stays open, and does not change which layout there is: ${what}`, async ({
      playwright,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'only Chromium can show a scrollbar that takes room in a test')
      test.setTimeout(50_000)
      const browser = await playwright.chromium.launch({
        ignoreDefaultArgs: ['--hide-scrollbars'],
        args: ['--disable-features=OverlayScrollbar'],
      })
      const page = await browser.newPage()
      page.on('pageerror', (error) => said.push(error.message))
      page.on('console', (message) => said.push(message.text()))
      const look = () =>
        app(page).evaluate((el) => ['bar', 'menu', 'phone'].filter((each) => el.matches(`:state(${each})`)).join(' '))
      const widths = Array.from({ length: 72 }, (_, i) => 480 + i * 4) // a step is less than the width of a scrollbar
      await show(page, menu, 480, { name: 'Climate and society', links: names.slice(0, 2) })
      if (!isLong)
        await set(page, (el) => {
          for (const each of el.querySelectorAll('p')) each.remove()
        })
      const bar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth)
      if (isLong) expect(bar, 'the scrollbar takes room').toBeGreaterThan(5)
      else expect(bar).toBe(0)
      const closed: string[] = []
      const faults: string[] = []
      for (const width of widths) {
        await resize(page, width, isLong ? 844 : 300)
        closed.push(await look())
        if (!(await button(page).isVisible())) continue
        await button(page).press('Enter')
        for (let i = 0; i < 3; i++) await settle(page)
        if ((await button(page).getAttribute('aria-expanded')) !== 'true') faults.push(`${width} closed at once`)
        await page.keyboard.press('Escape')
      }
      expect(new Set(closed).size, `${what}: a menu and a bar were seen`).toBe(2)
      // The window changes while the menu is open. Each way it has the layout that a closed menu has.
      for (const [i, width] of [...widths.entries(), ...[...widths.entries()].reverse()]) {
        await resize(page, width, isLong ? 844 : 300)
        if ((await look()) !== closed[i]) faults.push(`${width} is ${await look()}, not ${closed[i]}`)
        if ((await button(page).isVisible()) && (await button(page).getAttribute('aria-expanded')) === 'false')
          await button(page).press('Enter')
      }
      expect(faults, what).toEqual([])
      await browser.close()
    })
  }

test('an unknown or empty menu warns, and opens over the page', async ({ page }) => {
  for (const value of ['under', '']) {
    await show(page, value as Menu)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('menu is "over" or "push" or "full".')
    said = []
    const before = await box(page, 'h1')
    await open(page)
    expect(await box(page, 'h1')).toEqual(before)
    await expect(link(page, 'Sign out')).toBeVisible()
    expect((await link(page, 'Sign out').boundingBox())!.y, 'it is in the menu').toBeGreaterThan(300)
  }
})

test('push: Tab out of a tall menu keeps the focus in view, at the top of a page and far down', async ({
  page,
  browserName,
}) => {
  for (const [count, width, css, y] of [
    [12, 320, ':root { font-size: 200% }', 0],
    [36, 390, '', 0],
    [36, 390, '', 700],
  ] as const) {
    await show(page, 'push', width, { links: Array.from({ length: count }, (_, i) => names[i] ?? `Report ${i}`) }, 640)
    await adjust(page, css)
    await settle(page)
    if (y)
      await set(page, (el) => {
        for (let i = 0; i < 20; i++)
          el.querySelector('h1')!.before(Object.assign(document.createElement('p'), { textContent: 'Before.' }))
      })
    await button(page).press('Enter')
    await link(page, count === 12 ? 'Help' : 'Report 35').focus()
    expect(await tab(page, browserName)).toBe('section 3.2')
    await settle(page)
    await isClosed(page)
    await settle(page)
    const at = (await link(page, 'section 3.2').boundingBox())!
    expect(at.y, `${count} ${y}, with room for its ring`).toBeGreaterThanOrEqual(5)
    expect(at.y + at.height, `${count} ${y}`).toBeLessThanOrEqual(640)
  }
})

test('push: only Tab closes it by key, so an arrow after a press with the mouse does not', async ({ page }) => {
  await show(page, 'push')
  await open(page)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.keyboard.press('ArrowDown')
  await isOpen(page, 'push')
})

for (const menu of menus)
  test(`${menu}: an app that draws a new page in the listener of a link keeps the focus that it sets`, async ({
    page,
  }) => {
    await show(page, menu)
    await page.locator('a[slot="nav"]', { hasText: 'Grades' }).evaluate((el) =>
      el.addEventListener('click', () => {
        const h1 = document.querySelector('h1')!
        h1.tabIndex = -1
        h1.focus()
      }),
    )
    await open(page)
    await link(page, 'Grades').click()
    await isClosed(page)
    expect((await focused(page)).name).toBe('Week 3')
  })

test('full: Escape closes only the top one of two dialogs', async ({ page }) => {
  await show(page, 'full')
  await open(page)
  await page.evaluate(() => {
    const dialog = document.body.appendChild(document.createElement('dialog'))
    dialog.id = 'own'
    dialog.innerHTML = '<button>Yes</button>'
    dialog.showModal()
  })
  await page.keyboard.press('Shift') // a key of a person, so the browser counts the two apart
  await page.keyboard.press('Escape')
  await expect(page.locator('#own')).toBeHidden()
  await isOpen(page, 'full')
  await page.keyboard.press('Escape')
  await isClosed(page)
  expect((await focused(page)).name).toBe('Menu')
})

test('full: the page behind does not scroll, and is in the same place after', async ({ page }) => {
  await show(page, 'full', 390, { links: names.slice(0, 2) })
  await page.evaluate(() => scrollTo(0, 5))
  await open(page)
  const before = await page.evaluate(() => scrollY)
  await page.mouse.move(200, 400)
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => scrollY)).toBe(before)
  await page.keyboard.press('Escape')
  await isClosed(page)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
})

test('full: Close is not "expanded", and "You are here" is on one line', async ({ page }) => {
  await show(page, 'full', 320, { links: ['Sessions', 'Questions for the whole class'] })
  await adjust(page, ':root { font-size: 200% }')
  await settle(page)
  await open(page)
  await expect(page.getByRole('button', { name: 'Close', exact: true })).not.toHaveAttribute('aria-expanded')
  const at = link(page, 'Questions for the whole class')
  const whole = (await at.boundingBox())!.height
  await adjust(page, ':root { font-size: 200% } ubc-app > a[slot]::after { display: none !important }')
  await settle(page)
  expect(whole - (await at.boundingBox())!.height, 'the height of one line').toBeLessThan(60)
})

test('a plain rule of the page for links does not reach the links of the phone’s bar and its menus, and --ubc-header-text does', async ({
  page,
}) => {
  const group =
    '<a slot="nav" href="/a">Alone</a><div slot="nav"><h2>Work</h2><ul><li><a href="/b">Readings</a></li></ul></div>'
  const rule = 'a, a:hover, li { color: rgb(170, 51, 51) }'
  const colours = () =>
    app(page).evaluate((el) => {
      const header = getComputedStyle(el.shadowRoot!.querySelector('header')!)
      return {
        header: header.color,
        back: header.backgroundColor,
        links: [...new Set([...el.querySelectorAll('[slot] a, a[slot]')].map((each) => getComputedStyle(each).color))],
        content: getComputedStyle(el.querySelector('p a')!).color,
      }
    })
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const menu of menus) {
      await show(page, menu, 390, { nav: group, thing: '<span slot="bar"><a href="/live">Live</a></span>' })
      await adjust(page, rule)
      await open(page)
      const { header, back, links, content } = await colours()
      expect(content).toBe('rgb(170, 51, 51)')
      if (menu === 'full') expect(links, 'the menu has the colours of the page').toEqual([header, 'rgb(170, 51, 51)'])
      else {
        expect(links, `${menu} ${colorScheme}`).toEqual([header])
        expect(contrast(links[0]!, back)).toBeGreaterThan(4.5)
        await adjust(page, `${rule} :root { --ubc-header-text: rgb(255, 210, 74) }`)
        expect((await colours()).links).toEqual(['rgb(255, 210, 74)'])
      }
    }
  }
  // On paper the header has no background, so the words are dark there.
  await page.emulateMedia({ media: 'print', colorScheme: 'light' })
  await show(page, 'over', 390, { nav: group })
  expect(contrast((await colours()).links[0]!, 'rgb(255, 255, 255)')).toBeGreaterThan(7)
  await page.emulateMedia({ media: null })
  // From 48rem the page colours them, as in 0.1.0: in the line, in the list of Menu and in the column.
  for (const [width, settings, links] of [
    [1280, '', group],
    [800, '', group.repeat(12)],
    [1280, 'layout="side"', group],
  ] as const) {
    await show(page, 'over', width, { nav: links, settings })
    await adjust(page, rule)
    expect((await colours()).links, `${width} ${settings}`).toEqual(['rgb(170, 51, 51)'])
  }
})

test.describe('full: the line of the person stays at the bottom of the screen', () => {
  /** The line of the person, the part of the menu that shows, and whether the line is over the links. */
  const line = (page: Page) =>
    app(page).evaluate((el) => {
      const root = el.shadowRoot!
      const [who, sign] = [
        root.querySelector('.who')!.getBoundingClientRect(),
        root.querySelector('.who a')!.getBoundingClientRect(),
      ]
      return {
        top: who.top,
        bottom: who.bottom,
        sign: sign.bottom,
        left: root.querySelector('dialog')!.scrollHeight - root.querySelector('dialog')!.clientHeight,
      }
    })
  const scrollTo = async (page: Page, y: number) => {
    await page.locator('ubc-app dialog').evaluate((el, to) => {
      el.scrollTop = to
    }, y)
    await settle(page)
  }
  /** The focused part with its ring: it is on the screen, and not under the line of the person. */
  const expectClear = async (page: Page, what: string) => {
    const at = await page.evaluate(() => {
      let el = document.activeElement!
      while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
      const [{ top, bottom }, who] = [
        el.getBoundingClientRect(),
        document.querySelector('ubc-app')!.shadowRoot.querySelector('.who')!,
      ]
      return {
        top: top - 6,
        bottom: bottom + 6,
        end: who.contains(el) ? innerHeight + 6 : Math.min(innerHeight, who.getBoundingClientRect().top),
      }
    })
    expect(at.top, `${what}: above the screen`).toBeGreaterThanOrEqual(-6)
    expect(at.bottom, `${what}: under the line`).toBeLessThanOrEqual(at.end + 0.5)
  }

  test('twelve links scroll above it, and Tab never puts the focus under it', async ({ page, browserName }) => {
    for (const [width, height, css] of [
      [390, 760, ''],
      [390, 600, ''],
      [320, 760, ''],
      [390, 1300, ':root { font-size: 200% }'],
      [640, 360, ''],
      [320, 760, spacing],
    ] as const) {
      const what = `${width}x${height} ${css.slice(0, 24)}`
      await show(page, 'full', width, { name: long }, height)
      await adjust(page, css)
      await settle(page)
      await button(page).press('Enter')
      await settle(page)
      const first = await line(page)
      expect(first.left, `${what}: the links scroll`).toBeGreaterThan(0)
      expect(first.bottom, what).toBeCloseTo(height, 0)
      expect(first.sign, what).toBeLessThan(height)
      await scrollTo(page, first.left / 2)
      expect(await line(page), `${what}: it does not move`).toEqual(first)
      await scrollTo(page, 9999)
      expect(await line(page), `${what}: it does not move`).toEqual(first)
      const last = (await link(page, 'Help').boundingBox())!
      expect(last.y + last.height, `${what}: the last link is above it`).toBeLessThanOrEqual(first.top)
      const over = await app(page).evaluate(
        (el, y) => el.shadowRoot!.elementFromPoint(innerWidth / 2, y)!.closest('.who') !== null,
        first.top + 4,
      )
      expect(over, `${what}: it covers the links`).toBe(true)
      await scrollTo(page, 0)
      await page.getByRole('button', { name: 'Close', exact: true }).focus()
      for (const name of [...names, 'Sign out']) {
        expect(await tab(page, browserName)).toBe(name)
        await expectClear(page, `${what} ${name}`)
      }
      for (const name of [...names].reverse()) {
        expect(await tab(page, browserName, true)).toBe(name)
        await expectClear(page, `${what} back ${name}`)
      }
    }
  })

  test('it scrolls with the rest when it would leave too little room for the links', async ({ page, browserName }) => {
    for (const [width, height, css, person] of [
      [320, 256, '', 'Ada Lee'],
      [390, 480, ':root { font-size: 200% }', 'Ada Lee'],
      [320, 760, ':root { font-size: 200% }', 'Ada Lee'],
      [320, 760, '', 'm'.repeat(600)],
    ] as const) {
      const what = `${width}x${height} ${person.slice(0, 3)}`
      await show(page, 'full', width, { name: long, person }, height)
      await adjust(page, css)
      await settle(page)
      await button(page).press('Enter')
      await settle(page)
      expect((await line(page)).bottom, what).toBeGreaterThan(height + 20)
      for (const name of [...names, 'Sign out']) {
        expect(await tab(page, browserName)).toBe(name)
        await expectClear(page, `${what} ${name}`)
      }
    }
  })

  test('it follows the window, the person and the text while the menu is open', async ({ page }) => {
    await show(page, 'full', 390, {}, 700)
    await open(page)
    expect((await line(page)).bottom).toBeCloseTo(700, 0)
    await resize(page, 390, 250)
    expect((await line(page)).top).toBeGreaterThan(250)
    await resize(page, 390, 700)
    expect((await line(page)).bottom).toBeCloseTo(700, 0)
    await set(page, (el) => el.setAttribute('person', 'm'.repeat(150)))
    await link(page, 'Help').focus()
    await expectClear(page, 'a longer person')
    await scrollTo(page, 0)
    await set(page, (el) => el.setAttribute('person', 'Alexandria Montgomery-Featherstonehaugh of Point Grey'))
    await adjust(page, spacing)
    await settle(page)
    await settle(page)
    for (const name of names) {
      await link(page, name).focus()
      await expectClear(page, `spacing ${name}`)
    }
  })
})

test('full: the whole name shows once, large, beside Close, which is where Menu was, and a screen reader hears it once', async ({
  page,
}) => {
  const root = ':root { font-size: 200% }'
  for (const [name, width, css] of [
    ['Live poll', 390, ''],
    [long, 390, ''],
    [long, 320, ''],
    [long, 320, root],
    ['w'.repeat(60), 320, root],
    [long, 320, spacing],
  ] as const) {
    const what = `${name.slice(0, 9)} ${width} ${css.slice(0, 24)}`
    await show(page, 'full', width, { name })
    await adjust(page, css)
    await settle(page)
    const menu = (await button(page).boundingBox())!
    await open(page)
    const at = page.getByRole('button', { name: 'Close', exact: true })
    const close = (await at.boundingBox())!
    expect([close.y, close.x + close.width, close.height], what).toEqual([menu.y, menu.x + menu.width, menu.height])
    expect(close.height, what).toBeGreaterThanOrEqual(44)
    expect(await at.evaluate((el) => el.scrollWidth <= el.clientWidth), `${what}: Close is whole`).toBe(true)
    const shown = page.locator('ubc-app dialog').getByText(name, { exact: true })
    await expect(shown, what).toHaveCount(1)
    const lines = await shown.evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return {
        size:
          parseFloat(getComputedStyle(el).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize),
        cut: el.scrollWidth > el.clientWidth || getComputedStyle(el).textOverflow === 'ellipsis',
        boxes: [...range.getClientRects()].map((each) => each.toJSON() as DOMRect),
      }
    })
    expect(lines.size, what).toBeGreaterThanOrEqual(1.75)
    expect(lines.cut, what).toBe(false)
    const over = lines.boxes.filter(
      (each) =>
        each.right > width || (each.right > close.x && each.top < close.y + close.height - 8 && each.bottom > close.y),
    )
    expect(over, `${what}: it is not under Close`).toEqual([])
    if (!css)
      expect(lines.boxes[0]!.top, `${what}: it starts on the line of Close`).toBeLessThan(close.y + close.height / 2)
    const first = (await link(page, 'Sessions').boundingBox())!
    expect(first.y, `${what}: the links are below both`).toBeGreaterThanOrEqual(
      Math.max(close.y + close.height, lines.boxes.at(-1)!.bottom) - 1,
    )
    const heard = await page.locator('ubc-app dialog:modal').ariaSnapshot() // nothing outside a modal dialog is read
    expect(heard.split(name).length - 1, `${what}: heard once`).toBe(1)
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true }), what).toBeVisible()
  }
})
