// The bar of ubc-app: the app's own thing in it, and the one line that it has on a phone.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, pageScroll, settle, spacing, visit, wcag, words } from './look.ts'

const signedIn = 'examples/app/signed-in.html'
const long = 'Climate and society, section 101, winter term'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
})
test.afterEach(() => expect(said).toEqual([]))

type App = { name?: string; person?: string; links?: number; thing?: string; settings?: string; signIn?: boolean }
const things = {
  words: '<span slot="bar">87DDD381</span>',
  link: '<a slot="bar" href="#live">Live</a>',
  button: '<button slot="bar">End session</button>',
  inside: '<p slot="bar"><a href="#live">Live</a></p>',
  form: '<form slot="bar"><button>End session</button></form>',
}
const code = things.words
const tooLong = '63 of 104 people have answered so far'
/** Opens a page with this app in it. */
const show = async (
  page: Page,
  width: number,
  { name = 'Live poll', person = '', links = 2, thing = '', settings = '', signIn = true }: App,
  height = 900,
) => {
  await visit(page, signedIn, width, height)
  await page.evaluate(
    (html) => {
      document.body.innerHTML = html
    },
    `<ubc-app name="${name}" person="${person}" ${signIn ? 'sign-in="#in" sign-out="#out"' : ''} ${settings}>${thing}
    ${Array.from({ length: links }, (_, i) => `<a slot="nav" href="#${i}">Page ${i + 1}</a>`).join('')}<h1>Week 3</h1><p>Read <a href="#read">section 3.2</a>.</p></ubc-app>`,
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
const resize = async (page: Page, width: number, height = 900) => {
  await page.setViewportSize({ width, height })
  await settle(page)
  await settle(page)
}
const menu = (page: Page) => page.getByRole('button', { name: 'Menu', exact: true })
const isOpen = (page: Page) => expect(menu(page)).toHaveAttribute('aria-expanded', 'true')
const stateOf = (page: Page) =>
  app(page).evaluate((el) =>
    ['bar', 'column', 'menu', 'phone'].filter((each) => el.matches(`:state(${each})`)).join(' '),
  )
const focused = (page: Page) =>
  page.evaluate(() => {
    let el = document.activeElement!
    while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    return el === document.body ? 'body' : el.textContent.trim()
  })
/** Each part that shows in the bar, from left to right and from the top, with its box. */
const bar = (page: Page) =>
  app(page).evaluate((el) => {
    const root = el.shadowRoot!
    const parts: [string, Element | null | undefined][] = [
      ['name', root.querySelector('.name')],
      ['thing', el.querySelector('[slot="bar"]')],
      ['menu', root.querySelector('button')],
      ['links', root.querySelector('.links')],
      ['person', root.querySelector('.person')],
      ['sign', root.querySelector('header a')],
    ]
    return parts
      .filter(
        ([what, part]) =>
          part?.checkVisibility() &&
          (what === 'thing' ||
            what === 'menu' ||
            !(root.querySelector('.links')!.contains(part) && el.matches(':state(menu)'))),
      )
      .map(([what, part]) => {
        const { left, right, top, bottom, width, height } = part!.getBoundingClientRect()
        return { what, left, right, top, bottom, width, height }
      })
      .sort((a, b) => (Math.abs(a.top + a.bottom - b.top - b.bottom) > 40 ? a.top - b.top : a.left - b.left))
  })
const seen = async (page: Page) => (await bar(page)).map(({ what }) => what).join(' ')
const header = (page: Page) =>
  page.locator('ubc-app header').evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect)
const isCut = (page: Page) =>
  page
    .locator('ubc-app .name')
    .evaluate((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)
const full = (page: Page) => page.locator('ubc-app .full')
const tabs = async (page: Page, browserName: string, count: number) => {
  const order: string[] = []
  for (let i = 0; i < count; i++) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    order.push(await focused(page))
  }
  return order
}

test.describe('which bar', () => {
  test('below 30rem it is always the phone’s bar: one line with the name, the thing and Menu', async ({ page }) => {
    for (const width of [479, 390, 320])
      for (const name of ['Live poll', long]) {
        await show(page, width, { name, person: 'Ada Lee', thing: code })
        expect(await stateOf(page)).toBe('menu phone')
        expect(await seen(page), `${width} ${name}`).toBe('name thing menu')
        expect((await header(page)).height).toBe(56)
      }
    await resize(page, 480)
    await set(page, (el) => {
      el.setAttribute('name', 'Poll')
      el.setAttribute('person', '')
    })
    expect(await stateOf(page)).toBe('bar')
  })

  test('from 30rem to 48rem it is the phone’s bar when all of it does not fit on one line', async ({ page }) => {
    await show(page, 600, { person: 'Ada Lee', thing: code })
    expect(await stateOf(page)).toBe('bar')
    expect(await seen(page)).toBe('name thing links person sign')
    for (const [what, change] of [
      ['the name', (el) => el.setAttribute('name', 'Climate and society, section 101')],
      ['the person', (el) => el.setAttribute('person', 'Maximiliana Konstantinopoulou')],
      [
        'the thing',
        (el) => {
          el.querySelector('[slot="bar"]')!.firstChild!.nodeValue = '63 of 104 people have answered'
        },
      ],
      [
        'the links',
        (el) => {
          for (let i = 0; i < 4; i++) el.insertAdjacentHTML('beforeend', `<a slot="nav" href="#m${i}">More ${i}</a>`)
        },
      ],
    ] as [string, (el: Element) => void][]) {
      await show(page, 600, { person: 'Ada Lee', thing: code })
      await set(page, change)
      expect(await stateOf(page), what).toBe('menu phone')
      await resize(page, 768)
      expect(await stateOf(page), what).not.toContain('phone')
    }
  })

  test('the room is in rem, so large text counts', async ({ page }) => {
    await show(page, 900, { person: 'Ada Lee' })
    expect(await stateOf(page)).toBe('bar')
    await adjust(page, ':root { font-size: 200% }')
    await settle(page)
    expect(await stateOf(page)).toBe('menu phone')
  })

  test('layout="side" has the phone’s bar below 48rem, when there is no room for the column', async ({ page }) => {
    await show(page, 1280, { person: 'Ada Lee', thing: code, settings: 'layout="side"' })
    expect(await stateOf(page)).toBe('column')
    for (const [width, state] of [
      [800, 'menu'],
      [700, 'menu phone'],
      [390, 'menu phone'],
      [1280, 'column'],
    ] as const) {
      await resize(page, width)
      expect(await stateOf(page), `${width}`).toBe(state)
    }
  })

  test('from 320 to 1440 px the phone’s bar goes once, and each width has one layout, both ways', async ({ page }) => {
    test.setTimeout(240_000)
    await show(page, 1440, {})
    const found = await page.evaluate(
      async (apps) => {
        const drawn = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        const boxes = apps.map((html) => {
          const frame = document.createElement('iframe')
          frame.height = '60' // WebKit draws only the ones in view
          document.body.append(frame)
          return { html, frame, up: [] as string[], down: [] as string[] }
        })
        for (const { frame, html } of boxes) {
          await new Promise((done) => {
            frame.onload = done
            frame.src = location.href
          })
          frame.contentDocument!.body.innerHTML = html
        }
        const stateOf = (frame: HTMLIFrameElement) =>
          ['bar', 'menu', 'phone']
            .filter((each) => frame.contentDocument!.querySelector('ubc-app')!.matches(`:state(${each})`))
            .join(' ')
        // Firefox draws a window in the page one frame late at times: of 1,600 changes of width, 1,504 showed after one frame and
        // 96 after two, and none changed after that. So this waits until all have been the same for three frames.
        const rest = async (width: number) => {
          let [before, same] = ['', 0]
          // clientWidth leaves out the edge of the iframe. Until its window has the new width, each reading is an old one.
          for (let i = 0; boxes.some(({ frame }) => frame.contentWindow!.innerWidth !== frame.clientWidth); i++) {
            if (i === 20) throw new Error(`A window in the page did not become ${width} px`)
            await drawn()
          }
          for (let i = 0; same < 3; i++) {
            if (i === 20) throw new Error(`The layout does not rest at ${width} px`)
            await drawn()
            const now = boxes.map(({ frame }) => stateOf(frame)).join()
            same = now === before ? same + 1 : 1
            before = now
          }
        }
        const look = async (key: 'up' | 'down') => {
          for (let width = key === 'up' ? 320 : 1440; width >= 320 && width <= 1440; width += key === 'up' ? 4 : -4) {
            for (const { frame } of boxes) frame.style.width = `${width}px`
            await rest(width)
            for (const box of boxes) {
              const el = box.frame.contentDocument!.querySelector('ubc-app')!
              box[key].push(`${width} ${stateOf(box.frame)}`)
              const button = el.shadowRoot.querySelector('button')!
              if (key === 'down' && button.checkVisibility() && button.ariaExpanded === 'false') button.click() // an open menu does not change the choice
            }
          }
        }
        for (let i = 0; i < 3; i++) await drawn() // the first drawing
        await look('up')
        await look('down')
        return boxes.map(({ up, down }) => ({ up, down: down.reverse() }))
      },
      [
        [2, 'Ada Lee'],
        [5, 'Ada Lee'],
        [9, 'Ada Lee'],
        [0, 'Maximiliana Konstantinopoulou'],
        [3, ''],
        [1, '', tooLong],
        [0, '', tooLong],
        [2, 'Ada Lee', tooLong],
      ].map(
        ([links, person, thing]) =>
          `<ubc-app name="${thing ? long : 'Climate and society'}" person="${person}" sign-in="/in" sign-out="/out"><b slot="bar">${thing ?? '87DDD381'}</b>${'<a slot="nav" href="/x">Page</a>'.repeat(links as number)}<h1>One</h1></ubc-app>`,
      ),
    )
    for (const { up, down } of found) {
      expect(down).toEqual(up)
      const phone = up.map((each) => each.includes('phone'))
      expect(
        phone.filter((each, i) => i > 0 && each !== phone[i - 1]),
        'changes',
      ).toEqual([false])
    }
    said = said.filter((each) => !each.includes('too little room'))
  })

  for (const menu of ['over', 'push', 'full'])
    test(`a long thing, with menu="${menu}": at every width from 480 to 767 px the header is drawn once, and then rests`, async ({
      page,
    }) => {
      test.setTimeout(120_000)
      // In each font it is too long at 480 px, and has room before 767 px.
      await show(page, 480, {
        name: long,
        links: 1,
        signIn: false,
        thing: `<span slot="bar">${tooLong}, in two rooms</span>`,
        settings: `menu="${menu}"`,
      })
      for (const open of [false, true]) {
        const restless: number[] = []
        for (let width = 480; width < 768; width += open ? 9 : 4) {
          await resize(page, width)
          if (open && (await page.locator('ubc-app header nav > button[aria-expanded="false"]').isVisible()))
            await page.locator('ubc-app header nav > button').click({ force: true })
          await settle(page)
          const changes = await app(page).evaluate(async (el) => {
            let count = 0
            const observer = new MutationObserver((records) => {
              count += records.length
            })
            observer.observe(el.shadowRoot!, { subtree: true, childList: true, attributes: true, characterData: true })
            for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done))
            observer.disconnect()
            return count
          })
          if (changes) restless.push(width)
        }
        expect(restless, `${menu} ${open}`).toEqual([])
      }
      expect(said.length).toBe(1)
      said = said.filter((each) => !each.includes('too little room'))
    })
})

test.describe('the phone’s bar', () => {
  test('the links, the person and Sign out are in the menu, and Tab follows what a person sees', async ({
    page,
    browserName,
  }) => {
    await show(page, 390, { person: 'Ada Lee', thing: things.link })
    await expect(page.getByText('Ada Lee')).toBeHidden()
    await expect(page.getByRole('link', { name: 'Sign out' })).toBeHidden()
    expect(await tabs(page, browserName, 3)).toEqual(['Skip to the content', 'Live', 'Menu'])
    await page.keyboard.press('Enter')
    await expect(page.getByText('Ada Lee')).toBeVisible()
    expect(await tabs(page, browserName, 4)).toEqual(['Page 1', 'Page 2', 'Sign out', 'section 3.2'])
    await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('with no links and nobody signed in there is no Menu, and Sign in is in the bar', async ({ page }) => {
    await show(page, 390, { links: 0, name: long })
    await expect(menu(page)).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    expect(await stateOf(page)).toBe('bar phone')
    expect(await seen(page)).toBe('name sign')
    expect(await isCut(page), 'nothing else can show all of the name').toBe(false)
    expect((await header(page)).height).toBeGreaterThan(56)
    await show(page, 320, { links: 0, name: long, thing: code, signIn: false })
    expect(await seen(page)).toBe('name thing')
    expect(await isCut(page)).toBe(false)
  })

  test('signed in with no links there is a Menu, with the person and Sign out, and no empty landmark', async ({
    page,
  }) => {
    await show(page, 390, { links: 0, person: 'Ada Lee' })
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await menu(page).click()
    await expect(page.getByText('Ada Lee')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sign out' })).toBeVisible()
    await page.keyboard.press('Escape')
    expect(await focused(page)).toBe('Menu')
  })

  test('with links and no sign-in, the menu holds the links alone', async ({ page }) => {
    await show(page, 390, { signIn: false })
    await menu(page).click()
    await expect(page.locator('ubc-app .who')).toBeHidden()
  })

  test('the name gives way, the thing stays whole, and the open menu starts with the full name only then', async ({
    page,
  }) => {
    await show(page, 390, { name: long, person: 'Ada Lee', thing: code })
    expect(await isCut(page)).toBe(true)
    const thing = page.locator('[slot="bar"]')
    expect(
      await thing.evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().height < 30),
    ).toBe(true)
    await expect(full(page)).toBeHidden()
    await menu(page).click()
    await expect(full(page)).toHaveText(long)
    const [top, first] = [
      (await full(page).boundingBox())!,
      (await page.getByRole('link', { name: 'Page 1' }).boundingBox())!,
    ]
    expect(top.y + top.height).toBeLessThanOrEqual(first.y)
    expect(await full(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    // A screen reader hears the full name once, in the bar.
    await expect(full(page)).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator('ubc-app .name')).toHaveText(long)
    await set(page, (el) => el.setAttribute('name', 'Live poll'))
    await isOpen(page)
    await expect(full(page)).toBeHidden()
    expect(await isCut(page)).toBe(false)
  })

  test('when the name would have less than 3rem, the thing goes to a second line, nothing is cut, and it warns once', async ({
    page,
    browserName,
  }) => {
    await show(page, 320, {
      name: long,
      person: 'Ada Lee',
      thing: '<a slot="bar" href="#x">63 of 104 people have answered</a>',
    })
    expect(await seen(page)).toBe('name menu thing')
    const [name, , thing] = await bar(page)
    expect(name!.width).toBeGreaterThan(100)
    expect(thing!.top).toBeGreaterThanOrEqual(name!.bottom)
    expect(await page.locator('[slot="bar"]').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    // The menu opens below the thing, so Tab goes to the thing first, and the menu stays open.
    await menu(page).click()
    expect((await page.locator('ubc-app .links').boundingBox())!.y).toBeGreaterThanOrEqual(thing!.bottom)
    expect(await tabs(page, browserName, 4)).toEqual(['63 of 104 people have answered', 'Page 1', 'Page 2', 'Sign out'])
    await isOpen(page)
    await set(page, (el) => el.setAttribute('person', 'Sam'))
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('too little room for the thing in its bar slot')
    await set(page, (el) => {
      el.querySelector('[slot="bar"]')!.textContent = 'Live'
    })
    expect(await seen(page)).toBe('name thing menu')
    said = []
  })

  test('with no Menu the name keeps 8rem, so it is not a narrow column', async ({ page }) => {
    await show(page, 320, { name: long, links: 0, thing: code })
    expect(await seen(page)).toBe('name sign thing')
    expect((await header(page)).height).toBeLessThan(110)
    said = said.filter((each) => !each.includes('too little room'))
  })

  test('no wrong frame when the person goes while the thing is on the second line', async ({ page }) => {
    await show(page, 320, { name: long, links: 0, person: 'Ada Lee', thing: `<span slot="bar">${tooLong}</span>` })
    expect(await seen(page)).toBe('name menu thing')
    const heights = await app(page).evaluate(async (el) => {
      const header = el.shadowRoot!.querySelector('header')!
      el.setAttribute('person', '')
      const all: number[] = []
      for (let i = 0; i < 5; i++) {
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        all.push(header.getBoundingClientRect().height)
      }
      return all
    })
    expect(new Set(heights).size, `${heights}`).toBe(1)
    said = said.filter((each) => !each.includes('too little room'))
  })

  test('a very long name, person and thing, with no space, stay in view at 320 px', async ({ page }) => {
    for (const links of [0, 2])
      for (const person of ['', 'm'.repeat(2000)]) {
        await show(page, 320, {
          name: 'w'.repeat(2000),
          person,
          links,
          thing: `<span slot="bar">${'t'.repeat(300)}</span>`,
        })
        if (links || person) await menu(page).click()
        expect((await pageScroll(page))[0]).toBe(0)
        expect(
          (await words(page)).filter(({ left, right, text }) => (left < 0 || right > 320) && !text.startsWith('www')),
        ).toEqual([])
        if (links || person) expect(await full(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
        else expect(await isCut(page)).toBe(false)
      }
    expect(said.every((each) => each.includes('too little room'))).toBe(true)
    said = []
  })

  test('200% text and the spacing of WCAG 1.4.12 at 320 px: no sideways scroll, and axe finds nothing', async ({
    page,
  }) => {
    for (const css of [':root { font-size: 200% }', spacing])
      for (const thing of Object.values(things)) {
        await show(page, 320, { name: long, person: 'Ada Lee', thing })
        await adjust(page, css)
        await settle(page)
        await menu(page).click()
        await settle(page)
        expect((await pageScroll(page))[0], thing).toBe(0)
        expect(
          (await words(page)).filter(({ left, right, text }) => (left < 0 || right > 320) && text !== long),
          thing,
        ).toEqual([])
      }
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
    said = said.filter((each) => !each.includes('too little room'))
  })
})

test.describe('on a laptop', () => {
  test('bar-place: beside the name, before the person, or last, and Tab goes in that order', async ({
    page,
    browserName,
  }) => {
    for (const [place, order, tab] of [
      ['', 'name thing links person sign', ['Live', 'Page 1', 'Page 2', 'Sign out']],
      ['name', 'name thing links person sign', ['Live', 'Page 1', 'Page 2', 'Sign out']],
      ['person', 'name links thing person sign', ['Page 1', 'Page 2', 'Live', 'Sign out']],
      ['end', 'name links person sign thing', ['Page 1', 'Page 2', 'Sign out', 'Live']],
    ] as const) {
      await show(page, 1280, { person: 'Ada Lee', thing: things.link, settings: place && `bar-place="${place}"` })
      expect(await seen(page), place).toBe(order)
      expect((await header(page)).height).toBe(64)
      expect((await tabs(page, browserName, 5)).slice(1), place).toEqual(tab)
      const parts = await bar(page)
      expect(parts.at(-1)!.right, 'the last part is at the right').toBeCloseTo(1152, 0)
      if (place === 'person') expect(parts[3]!.left - parts[2]!.right, 'it is near the person').toBeLessThan(40)
      await resize(page, 390)
      expect(await seen(page), `${place} on a phone`).toBe('name thing menu')
    }
  })

  test('bar-place with many links behind Menu, which stays open while Tab goes through a thing after it', async ({
    page,
    browserName,
  }) => {
    for (const [place, order] of [
      ['name', 'name thing person sign menu'],
      ['person', 'name thing person sign menu'],
      ['end', 'name person sign menu thing'],
    ] as const) {
      await show(page, 1280, { person: 'Ada Lee', links: 40, thing: things.link, settings: `bar-place="${place}"` })
      expect(await stateOf(page)).toBe('menu')
      expect(await seen(page), place).toBe(order)
    }
    await menu(page).press('Enter')
    expect(await tabs(page, browserName, 2)).toEqual(['Live', 'Page 1'])
    await isOpen(page)
    await page.getByRole('link', { name: 'Live' }).click()
    await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('a thing that comes, goes or is hidden takes no room when it is not there', async ({ page }) => {
    await show(page, 1280, { person: 'Ada Lee' })
    const before = await bar(page)
    await set(page, (el) => el.insertAdjacentHTML('beforeend', '<span slot="bar">Live</span>'))
    expect(await seen(page)).toBe('name thing links person sign')
    await set(page, (el) => {
      el.querySelector<HTMLElement>('[slot="bar"]')!.hidden = true
    })
    expect(await bar(page)).toEqual(before)
  })

  test('too much in the bar warns here too, once', async ({ page }) => {
    for (const settings of ['', 'layout="side"']) {
      await show(page, 1280, {
        person: 'Ada Lee',
        thing: `<span slot="bar">${'A very long thing for this bar. '.repeat(6)}</span>`,
        settings,
      })
      await set(page, (el) => el.setAttribute('person', 'Sam'))
      expect(said).toHaveLength(1)
      expect(said[0]).toContain('too little room for the thing in its bar slot')
      said = []
    }
    await show(page, 800, { person: 'Ada Lee', links: 5, thing: code })
  })

  test('links that need a second line can take a short thing with them, and the warning names both', async ({
    page,
  }) => {
    await show(page, 800, {
      person: 'Ada Lee',
      links: 10,
      thing: '<b slot="bar">Live</b>',
      settings: 'bar-place="end"',
    })
    const [thing, name] = [
      (await page.locator('[slot="bar"]').boundingBox())!,
      (await page.locator('ubc-app .name').boundingBox())!,
    ]
    expect(thing.y, 'it is on the second line').toBeGreaterThan(name.y + name.height)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('Put something shorter there, or fewer links.')
    said = []
  })

  test('an app that is not displayed says nothing, and nothing when it shows', async ({ page }) => {
    await visit(page, signedIn)
    for (const thing of ['', code])
      for (const html of [
        `<ubc-app hidden name="Quiz">${thing}<h1>Quiz</h1></ubc-app>`,
        `<div hidden><ubc-app name="Quiz">${thing}<h1>Quiz</h1></ubc-app></div>`,
      ])
        for (const width of [1280, 390]) {
          await page.setViewportSize({ width, height: 900 })
          await page.evaluate((html) => {
            document.body.innerHTML = html
          }, html)
          await settle(page)
          await settle(page)
          expect(said, html).toEqual([])
          await page.evaluate(() => {
            document.querySelector<HTMLElement>('body [hidden]')!.hidden = false
          })
          await settle(page)
          await settle(page)
          expect(said, html).toEqual([])
          await expect(page.locator('ubc-app .name')).toBeVisible()
        }
  })

  test('with nobody there, a thing before the person or last is at the right edge', async ({ page }) => {
    for (const place of ['person', 'end'])
      for (const width of [1280, 600]) {
        await show(page, width, { signIn: false, thing: code, settings: `bar-place="${place}"` })
        expect((await bar(page)).at(-1), place).toMatchObject({
          what: 'thing',
          right: expect.closeTo(width === 1280 ? 1152 : 580, 1),
        })
      }
  })

  test('a thing whose words the app cleared takes no room, and shows again', async ({ page }) => {
    await show(page, 1280, { person: 'Ada Lee' })
    const before = await bar(page)
    await set(page, (el) => el.insertAdjacentHTML('beforeend', '<span slot="bar"></span>'))
    expect(await bar(page)).toEqual(before)
    await set(page, (el) => {
      el.querySelector('[slot="bar"]')!.textContent = 'Live'
    })
    expect(await seen(page)).toBe('name thing links person sign')
    await set(page, (el) => {
      el.querySelector('[slot="bar"]')!.textContent = ''
    })
    expect(await bar(page)).toEqual(before)
  })

  for (const [look, colorScheme] of ['plain', 'filled', 'block'].flatMap(
    (look) =>
      [
        [look, 'light'],
        [look, 'dark'],
      ] as [string, 'light' | 'dark'][],
  ))
    test(`bar-look="${look}" has clear words, a clear focus ring and 44 px to press, ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme })
      for (const width of [1280, 390])
        for (const [kind, thing] of Object.entries(things)) {
          await show(page, width, { person: 'Ada Lee', thing, settings: `bar-look="${look}"` })
          const what = `${look} ${kind} ${width}`
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, what).toEqual([])
          const colours = await app(page).evaluate((el) => {
            const thing = el.querySelector('[slot="bar"]')!
            const button = thing.matches('a, button') ? thing : thing.querySelector('a, button')
            const own = getComputedStyle(thing).backgroundColor
            return {
              own,
              header: getComputedStyle(el.shadowRoot!.querySelector('header')!).backgroundColor,
              words: getComputedStyle(button ?? thing).color,
              isPressed: Boolean(button),
            }
          })
          const back = look === 'plain' ? colours.header : colours.own
          if (look !== 'plain') expect(contrast(back, colours.header), what).toBeGreaterThan(4.5)
          expect(contrast(colours.words, back), what).toBeGreaterThan(4.5)
          const box = (await page.locator('[slot="bar"]').boundingBox())!
          if (look === 'block') expect([box.y, box.height], what).toEqual([0, width === 1280 ? 64 : 56])
          else expect(box.height, what).toBeLessThanOrEqual(56)
          if (!colours.isPressed) continue
          const press = page.locator(':is(a, button)[slot="bar"], [slot="bar"] :is(a, button)')
          expect((await press.boundingBox())!.height, what).toBeGreaterThanOrEqual(44)
          await page.keyboard.press('Shift')
          await press.focus()
          const ring = await press.evaluate((el) => {
            const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle(el)
            return { line: `${outlineStyle} ${outlineWidth}`, outlineColor, offset: parseFloat(outlineOffset) }
          })
          expect(ring.line, what).toBe('solid 3px')
          if (look !== 'plain') expect(ring.offset, 'the ring is inside').toBeLessThanOrEqual(-3)
          expect(contrast(ring.outlineColor, back), what).toBeGreaterThanOrEqual(3)
        }
    })

  test('an app sets the two colours, and its own rule of one class wins', async ({ page }) => {
    await show(page, 1280, { thing: '<span slot="bar" class="mine">87DDD381</span>', settings: 'bar-look="filled"' })
    await adjust(
      page,
      ':root { --ubc-bar-background: rgb(255, 210, 74); --ubc-bar-text: rgb(28, 28, 28); --ubc-header-height: 6rem } .mine { padding: 1px }',
    )
    expect(
      await page.locator('.mine').evaluate((el) => {
        const { backgroundColor, color, paddingTop } = getComputedStyle(el)
        return [backgroundColor, color, paddingTop]
      }),
    ).toEqual(['rgb(255, 210, 74)', 'rgb(28, 28, 28)', '1px'])
    expect((await header(page)).height).toBe(96)
    await resize(page, 390)
    expect((await header(page)).height).toBe(96)
  })

  test('on a phone a link in the bar keeps the colour of its look, whatever the page says about links, and on a laptop it does not', async ({
    page,
  }) => {
    const press = page.locator('a[slot="bar"], [slot="bar"] a')
    const colour = () => press.evaluate((el) => getComputedStyle(el).color)
    for (const look of ['plain', 'filled', 'block'])
      for (const thing of [things.link, things.inside]) {
        await show(page, 390, { thing, settings: `bar-look="${look}"` })
        const own = await colour()
        await adjust(page, 'a, a:hover { color: rgb(170, 51, 51) }')
        expect(await colour(), look).toBe(own)
        await adjust(
          page,
          'a { color: rgb(170, 51, 51) } :root { --ubc-header-text: rgb(255, 210, 74); --ubc-bar-text: rgb(28, 28, 28); --ubc-bar-background: rgb(255, 210, 74) }',
        )
        expect(await colour(), look).toBe(look === 'plain' ? 'rgb(255, 210, 74)' : 'rgb(28, 28, 28)')
        await resize(page, 1280)
        expect(await colour(), `${look}, laptop`).toBe('rgb(170, 51, 51)')
      }
  })

  test('a plain thing has a thin line before it, but not on the second line of a phone, where nothing is before it', async ({
    page,
  }) => {
    const long320 = { name: long, person: 'Ada Lee' }
    const edge = () =>
      page.locator('[slot="bar"]').evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const { borderLeftWidth, borderLeftStyle } = getComputedStyle(el)
        return {
          line: borderLeftStyle === 'none' ? '0px' : borderLeftWidth,
          words: range.getBoundingClientRect().left,
          name: el.getRootNode() && el.parentElement!.shadowRoot!.querySelector('.name')!.getBoundingClientRect().left,
        }
      })
    for (const thing of [`<span slot="bar">${tooLong}</span>`, `<a slot="bar" href="#x">${tooLong}</a>`]) {
      await show(page, 320, { ...long320, thing })
      expect(await seen(page)).toBe('name menu thing')
      const { line, words, name } = await edge()
      expect(line).toBe('0px')
      expect(words, 'it starts where the name starts').toBeCloseTo(name, 0)
      await set(page, (el) => {
        el.querySelector('[slot="bar"]')!.textContent = 'Live'
      })
      expect(await seen(page)).toBe('name thing menu')
      expect((await edge()).line).toBe('1px')
    }
    // The two other looks keep their edge, which shows in forced colours.
    await show(page, 320, { ...long320, thing: `<span slot="bar">${tooLong}</span>`, settings: 'bar-look="filled"' })
    expect((await edge()).line).toBe('1px')
    said = said.filter((each) => !each.includes('too little room for the thing'))
  })

  test('forced colours show the edge of filled and block, and paper has dark words', async ({ page }) => {
    for (const look of ['filled', 'block'])
      for (const thing of [code, things.button]) {
        await page.emulateMedia({ forcedColors: 'active' })
        await show(page, 1280, { thing, settings: `bar-look="${look}"` })
        const style = () =>
          page.locator('[slot="bar"]').evaluate((el) => {
            const { borderTopStyle, borderTopWidth, borderTopColor, backgroundColor, color } = getComputedStyle(el)
            return { edge: `${borderTopStyle} ${borderTopWidth}`, borderTopColor, backgroundColor, color }
          })
        const forced = await style()
        expect(forced.edge).toBe('solid 1px')
        expect(contrast(forced.borderTopColor, forced.backgroundColor)).toBeGreaterThan(3)
        await page.emulateMedia({ forcedColors: 'none', media: 'print', colorScheme: 'light' })
        const paper = await style()
        expect(paper.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        expect(contrast(paper.color, 'rgb(255, 255, 255)')).toBeGreaterThan(7)
        await page.emulateMedia({ media: null })
      }
  })

  test('an empty value of a setting warns, and the default applies', async ({ page }) => {
    await show(page, 1280, { person: 'Ada Lee', thing: code, settings: 'bar-place="" bar-look="" menu="" layout=""' })
    expect(await seen(page)).toBe('name thing links person sign')
    expect(await page.locator('[slot="bar"]').evaluate((el) => getComputedStyle(el).borderInlineStartStyle)).toBe(
      'solid',
    )
    expect(said).toHaveLength(4)
    said = []
    await resize(page, 390)
    expect(await seen(page)).toBe('name thing menu')
  })

  test('an unknown value of a setting warns, and the default applies', async ({ page }) => {
    await show(page, 1280, {
      person: 'Ada Lee',
      thing: code,
      settings: 'bar-place="left" bar-look="round" menu="under"',
    })
    expect(await seen(page)).toBe('name thing links person sign')
    expect(said).toHaveLength(3)
    for (const [i, words] of [
      'bar-place is "name" or "person" or "end".',
      'bar-look is "plain" or "filled" or "block".',
      'menu is "over" or "push" or "full".',
    ].entries())
      expect(said[i]).toContain(words)
    said = []
  })
})

test.describe('what changes while the menu is open', () => {
  /** The words that have the focus, and what has it at 700, 390 and 1280 px after a window of 390 px. */
  for (const [part, wide] of [
    ['Page 2', 'Page 2'],
    ['Sign out', 'Sign out'],
    ['Menu', 'Page 1'],
    ['Live', 'Live'],
  ] as const)
    test(`the window crosses 30rem and 48rem, both ways, with the focus on ${part}`, async ({ page }) => {
      await show(page, 390, { person: 'Ada Lee', thing: things.link })
      await menu(page).click()
      const at = part === 'Menu' ? menu(page) : page.getByRole('link', { name: part, exact: true })
      await at.focus()
      if (part === 'Live')
        await menu(page).evaluate((el) => {
          if (el.ariaExpanded === 'false') (el as HTMLElement).click()
        })
      await resize(page, 420)
      await isOpen(page)
      expect(await focused(page)).toBe(part)
      for (const width of [700, 1280]) {
        await resize(page, width)
        await expect(menu(page)).toHaveCount(0)
        expect(await focused(page), `${width}`).toBe(wide)
      }
      for (const width of [700, 390]) {
        await resize(page, width)
        expect(await focused(page), `${width} again`).toBe(width === 390 && part !== 'Live' ? 'Menu' : wide)
      }
      await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')
    })

  test('an open menu stays open while there is still a menu, with the focus on the same part', async ({ page }) => {
    for (const part of ['Page 30', 'Sign out', 'Menu']) {
      await show(page, 390, { person: 'Ada Lee', links: 40, thing: code })
      await menu(page).click()
      await (part === 'Menu' ? menu(page) : page.getByRole('link', { name: part })).focus()
      for (const width of [600, 800, 1280, 800, 600, 390]) {
        await resize(page, width)
        await isOpen(page)
        expect(await focused(page), `${width}`).toBe(part)
      }
    }
  })

  test('the person, the links and the thing come, change and go', async ({ page }) => {
    for (const width of [390, 500]) {
      await show(page, width, { name: long, person: 'Ada Lee', thing: code })
      await menu(page).click()
      await page.getByRole('link', { name: 'Sign out' }).focus()
      await set(page, (el) => {
        el.setAttribute('person', 'Sam')
        el.querySelector('[slot="bar"]')!.textContent = 'Live'
      })
      await isOpen(page)
      expect(await focused(page)).toBe('Sign out')
      await set(page, (el) => el.removeAttribute('person'))
      await isOpen(page)
      expect(await focused(page)).toBe('Sign in')
      await set(page, (el) => {
        el.querySelector('[slot="bar"]')!.remove()
        el.removeAttribute('sign-in')
      })
      await isOpen(page)
      expect(await focused(page), 'the part with the focus went').toBe('Menu')
      await set(page, (el) => {
        el.insertAdjacentHTML('beforeend', '<b slot="bar">New</b>')
        el.setAttribute('person', 'Bo')
      })
      await isOpen(page)
      await expect(page.getByText('Bo', { exact: true })).toBeVisible()
      await set(page, (el) => {
        for (const each of el.querySelectorAll('[slot="nav"]')) each.remove()
      })
      await isOpen(page)
      await page.getByRole('link', { name: 'Sign out' }).focus()
      await set(page, (el) => {
        el.removeAttribute('person')
        el.setAttribute('sign-in', '#in')
      })
      await expect(menu(page)).toHaveCount(0)
      expect(await focused(page)).toBe('Sign in')
    }
  })

  test('nothing is drawn again when nothing changed', async ({ page }) => {
    for (const [width, settings] of [
      [320, ''],
      [390, ''],
      [600, ''],
      [1280, 'bar-place="end"'],
      [1280, 'layout="side" bar-place="person"'],
    ] as const) {
      await show(page, width, {
        name: long,
        person: 'Ada Lee',
        links: 20,
        thing: '<span slot="bar">63 of 104 have answered</span>',
        settings,
      })
      const changes = await app(page).evaluate(async (el) => {
        let count = 0
        new MutationObserver((records) => {
          count += records.length
        }).observe(el.shadowRoot!, { subtree: true, childList: true, attributes: true, characterData: true })
        await new Promise((done) => setTimeout(done, 300))
        return count
      })
      expect(changes, `${width} ${settings}`).toBe(0)
    }
    said = said.filter((each) => !each.includes('too little room'))
  })
})

test('without the script the thing is in the flow and readable, in light and dark', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const)
    for (const width of [1280, 320]) {
      await page.emulateMedia({ colorScheme })
      await visit(page, signedIn, width, 900, false)
      await page.route('**/bar-test.html', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Poll</title><link rel="stylesheet" href="/ui/theme.css">
        <body>${Object.values(things)
          .map(
            (thing) =>
              `<ubc-app name="Poll" bar-look="filled">${thing}<a slot="nav" href="#1">Page 1</a><a slot="nav" href="#2">Page 2</a><h1>One</h1></ubc-app>`,
          )
          .join('')}`,
        }),
      )
      await page.goto('http://ubc.test/bar-test.html')
      const all = await words(page)
      for (const text of ['87DDD381', 'Live', 'End session', 'Page 2'])
        expect(all.map((each) => each.text)).toContain(text)
      expect((await pageScroll(page))[0]).toBe(0)
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(wcag)
            .disableRules(['landmark-one-main', 'page-has-heading-one'])
            .analyze()
        ).violations,
      ).toEqual([])
    }
  said = said.filter((each) => !/ERR_FAILED|ubc\.js|access control/.test(each))
})
