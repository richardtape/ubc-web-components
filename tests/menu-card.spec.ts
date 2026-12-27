import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { listen, settle, sideways, tooSmall, visit } from './pages.ts'
import { spacing, wcag } from './look.ts'
import { extrasReady, open } from './open.ts'

// The layout "card" of ubc-menu: a small list beside the button, over the page. What all layouts share is in menu.spec.ts.

const button = (page: Page, name: string | RegExp = 'Actions for Ice core data') =>
  page.getByRole('button', { name, exact: true })
const card = (page: Page) => page.locator('.ubc-menu-panel:popover-open')
const keep = (page: Page) => page.getByRole('button', { name: 'Keep it' })
const danger = (page: Page) => card(page).locator('[data-asks]')
/** Adds a sheet, and keeps the one of the element. `adjust` in pages.ts takes that away until the next drawing. */
const adjust = (page: Page, css: string) =>
  page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets.push(sheet)
  }, css)
/** Only the open menu: axe does not know that a popover is over the page, and mixes the colours of the rows behind it with its own. */
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).include('ubc-menu:has(:popover-open)').withTags(wcag).analyze()).violations
/** Until a mouse press on yes counts. */
const read = (page: Page) => expect(page.locator('.ubc-menu-ask [data-waits]')).toHaveCount(0)
const box = async (part: Locator) => {
  const { x, y, width, height } = (await part.boundingBox())!
  return { left: x, top: y, right: x + width, bottom: y + height, width, height }
}

/** An example page, with its menus as cards. */
const start = async (page: Page, name = 'card', width = 1280, height = 900) => {
  await visit(page, `examples/menu/${name}.html`, width, height)
  await page.evaluate(() => {
    for (const menu of document.querySelectorAll('ubc-menu')) menu.setAttribute('layout', 'card')
  })
  await settle(page)
}
const lines = `<li><a href="#rename">Rename</a></li><li><button name="action" value="copy">Copy the link</button></li>
  <li><a href="#replace">Replace the file</a></li>
  <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
  <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>`
const one = `<form method="post" action="/files/f2"><ubc-menu about="Ice core data" layout="card"><details><summary>Actions</summary><ul>${lines}</ul></details></ubc-menu></form>`
/** One menu alone in a page, inside `html`. */
const write = async (page: Page, html: string) => {
  await page.evaluate((html) => {
    document.body.innerHTML = `<main><h1>Files</h1>${html}</main>`
  }, html)
  await settle(page)
}

/** What is wrong with the open card: out of the window, over its button, cut with no sign, or the focus is out of sight. */
const faults = (page: Page) =>
  page.evaluate(() => {
    const roots = [
      document,
      ...[...document.querySelectorAll('*')].flatMap((each) =>
        each.shadowRoot && each.localName === 'div' ? [each.shadowRoot] : [],
      ),
    ]
    const root = roots.find((each) => each.querySelector('.ubc-menu-panel:popover-open'))
    if (!root) return ['no card is open']
    const panel = root.querySelector<HTMLElement>('.ubc-menu-panel:popover-open')!
    const [at, from] = [panel, panel.parentElement!.querySelector('.ubc-menu-button')!].map((each) =>
      each.getBoundingClientRect(),
    ) as [DOMRect, DOMRect]
    const found: string[] = []
    if (at.left < 7 || at.top < 7 || at.right > document.documentElement.clientWidth - 7 || at.bottom > innerHeight - 7)
      found.push(`out of the window: ${JSON.stringify(at)}`)
    // Only a question that has no room beside the button may cover it, so that the person sees all of it.
    const isInMiddle = panel.querySelector('.ubc-menu-ask') && panel.hasAttribute('data-middle')
    if (!isInMiddle && at.left < from.right && at.right > from.left && at.top < from.bottom && at.bottom > from.top)
      found.push('over its button')
    if (panel.scrollWidth > panel.clientWidth) found.push('it scrolls sideways')
    const sign = (part: string) => /[▲▼]/.test(getComputedStyle(panel, part).content)
    if (sign('::before') !== panel.scrollTop > 1) found.push(`the sign above is wrong at ${panel.scrollTop}`)
    if (sign('::after') !== panel.scrollHeight - panel.clientHeight - panel.scrollTop > 1)
      found.push(`the sign below is wrong at ${panel.scrollTop} of ${panel.scrollHeight - panel.clientHeight}`)
    const focused = root.activeElement!
    const it = focused.getBoundingClientRect()
    const within = panel.contains(focused) ? at : { top: 0, bottom: innerHeight }
    if (it.top < within.top - 1 || it.bottom > within.bottom + 1)
      found.push(`the focus is out of sight: ${focused.textContent}`)
    return found
  })

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }))

test('every state is as in the drawing', async ({ page }) => {
  const said = listen(page)
  await start(page)
  await page.route('**/files/*', (route) =>
    route.request().method() === 'POST' ? route.fulfill({ status: 204 }) : route.fallback(),
  )
  await expect(card(page)).toHaveCount(0)
  const all = page.locator('ubc-menu > .ubc-menu-button')
  const name = 'Actions for Climate feedbacks, chapter 7'

  // Open: 17rem wide, with a shadow, below the button and from its start edge or to its end edge. The page stays as it was.
  const before = await box(page.locator('ubc-table'))
  await button(page, name).click()
  expect(await faults(page)).toEqual([])
  const [from, list] = [await box(button(page, name)), await box(card(page))]
  expect(list.width).toBeCloseTo(272, 0)
  expect(list.top - from.bottom).toBeCloseTo(8, 0)
  expect(Math.min(Math.abs(list.left - from.left), Math.abs(list.right - from.right))).toBeLessThan(1)
  expect(
    await card(page).evaluate((panel) => [
      getComputedStyle(panel).boxShadow !== 'none',
      getComputedStyle(panel, '::backdrop').backgroundColor,
    ]),
  ).toEqual([true, 'rgba(0, 0, 0, 0)'])
  expect(await box(page.locator('ubc-table'))).toEqual(before)
  await expect(card(page).getByRole('heading')).toHaveCount(0)
  await expect(card(page).getByRole('button', { name: 'Close', exact: true })).toHaveCount(0)

  // The question: the card keeps its place and its size, so nothing jumps. The two buttons are at its end.
  await danger(page).click()
  expect(await faults(page)).toEqual([])
  const asks = await box(card(page))
  for (const side of ['left', 'top', 'width', 'height'] as const)
    expect(Math.abs(asks[side] - list[side]), side).toBeLessThan(1.5)
  expect(asks.bottom - (await box(keep(page))).bottom).toBeLessThan(20)
  await expect(keep(page)).toBeFocused()

  // After Delete: the row and the card are gone, and the app moved the focus.
  await read(page)
  await card(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Open Ice core data' })).toBeFocused()
  await expect(card(page)).toHaveCount(0)

  // At the edge at the bottom, it is above.
  const last = all.last()
  await last.evaluate((each) => {
    document.body.style.paddingBottom = '100vh'
    scrollTo(0, scrollY + each.getBoundingClientRect().bottom - innerHeight + 10)
  })
  await settle(page)
  await last.click()
  expect(await faults(page)).toEqual([])
  expect((await box(last)).top - (await box(card(page))).bottom).toBeCloseTo(8, 0)

  // A post, a booking, and three dots.
  for (const name of ['post', 'booking', 'dots'])
    for (const width of [1280, 390]) {
      await start(page, name, width, 844)
      await page.locator('ubc-menu > .ubc-menu-button').first().click()
      expect(await faults(page), `${name}, ${width}`).toEqual([])
      await danger(page).click()
      expect(await faults(page), `${name}, ${width}, the question`).toEqual([])
    }
  expect(said).toEqual([])
})

test('a keyboard alone opens, acts, asks and closes, and the focus is always in sight', async ({
  page,
  browserName,
}) => {
  // Safari leaves out links without Alt. The second window is so low that the list scrolls.
  for (const height of [900, 220]) {
    await start(page, 'card', 1280, height)
    await button(page).focus()
    await page.keyboard.press('Enter')
    const count = await card(page).locator('li').count()
    for (const key of [
      ...Array(count).fill('ArrowDown'),
      'Home',
      'End',
      ...Array(count - 1).fill('ArrowUp'),
      ...Array(count - 1).fill(browserName === 'webkit' ? 'Alt+Tab' : 'Tab'),
    ]) {
      await page.keyboard.press(key)
      await settle(page)
      expect(await faults(page), `${height}, ${key}`).toEqual([])
      // Nothing is over the focused line, not the sign either.
      expect(
        await page.evaluate(() => {
          const line = document.activeElement!
          const [at, panel] = [line.getBoundingClientRect(), line.closest('.ubc-menu-panel')!]
          const sign = (part: string) =>
            getComputedStyle(panel, part).content === 'none' ? 0 : parseFloat(getComputedStyle(panel, part).height)
          const { top, bottom } = panel.getBoundingClientRect()
          return [at.top >= top + sign('::before') - 1, at.bottom <= bottom - sign('::after') + 1]
        }),
        `${height}, ${key}`,
      ).toEqual([true, true])
    }
    await expect(danger(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await settle(page)
    await expect(keep(page)).toBeFocused()
    expect(await faults(page), `${height}, the question`).toEqual([])
    await page.keyboard.press('Enter')
    await expect(card(page)).toHaveCount(0)
    await expect(button(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    await expect(card(page)).toHaveCount(0)
    await expect(button(page)).toBeFocused()
  }
})

test('320 px, 200% text, wide spacing, forced colours, dark, right to left: nothing is cut, 44 px', async ({
  page,
  browserName,
}) => {
  test.setTimeout(90_000)
  const looks: [string, () => Promise<unknown>][] = [
    ['320 px', async () => {}],
    ['200% text', () => adjust(page, ':root { font-size: 200% }')],
    ['wide spacing', () => adjust(page, spacing)],
    ['dark', () => page.emulateMedia({ colorScheme: 'dark' })],
    [
      'right to left',
      () =>
        page.evaluate(() => {
          document.documentElement.dir = 'rtl'
        }),
    ],
  ]
  if (browserName !== 'webkit') looks.push(['forced colours', () => page.emulateMedia({ forcedColors: 'active' })]) // Safari has none
  for (const [look, change] of looks) {
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' })
    await start(page, 'card', 320, 640)
    await change()
    await settle(page)
    const from = button(page)
    await from.scrollIntoViewIfNeeded()
    await from.click()
    for (const state of ['list', 'question']) {
      if (state === 'question') await danger(page).click()
      await settle(page)
      const where = `${look}, ${state}`
      expect(await faults(page), where).toEqual([])
      expect(await sideways(page), where).toBe(0)
      expect(await tooSmall(page), where).toEqual([])
      expect(await axe(page), where).toEqual([])
      if (state === 'question')
        expect(
          await card(page).evaluate((panel) => panel.scrollHeight - panel.clientHeight),
          `${where}: all of it is in sight`,
        ).toBeLessThanOrEqual(1)
      // A person can scroll to each part, and sees all of it.
      expect(
        await card(page).evaluate((panel) => {
          const cut = [...panel.querySelectorAll<HTMLElement>('li > *, .ubc-menu-ask > *')].filter((each) => {
            if (!each.checkVisibility()) return false
            each.scrollIntoView({ block: 'nearest' })
            const [a, b] = [each.getBoundingClientRect(), panel.getBoundingClientRect()]
            return (
              a.left < b.left ||
              a.right > b.right ||
              (a.height < b.height && (a.top < b.top - 1 || a.bottom > b.bottom + 1)) ||
              each.scrollWidth > each.clientWidth + 1
            )
          })
          return cut.map((each) => each.textContent)
        }),
        where,
      ).toEqual([])
    }
    if (look === 'right to left') {
      await start(page, 'smallest', 1280, 900)
      await change()
      await page.locator('.ubc-menu-button').click()
      expect((await box(card(page))).right).toBeCloseTo((await box(page.locator('.ubc-menu-button'))).right, 0)
    }
  }
})

test('on 320 x 568, Delete is never half hidden with no sign that more follows', async ({ page, browserName }) => {
  const said = listen(page)
  await start(page, 'smallest', 320, 568)
  await write(page, `<div id="at">${one}</div>`)
  let clipped = 0
  for (const forcedColors of ['none', 'active'] as const) {
    if (forcedColors === 'active' && browserName === 'webkit') continue // Safari has none
    await page.emulateMedia({ forcedColors })
    for (let top = 0; top <= 520; top += 20) {
      await page.locator('#at').evaluate((at, top) => {
        Object.assign(at.style, { position: 'fixed', left: '16px', top: `${top}px` })
      }, top)
      await button(page).click()
      await settle(page)
      expect(await faults(page), `${forcedColors}, ${top}`).toEqual([])
      const sign = await card(page).evaluate((panel) => {
        const { content, height, backgroundColor } = getComputedStyle(panel, '::after')
        return {
          scrolls: panel.scrollHeight > panel.clientHeight + 1,
          shows: content.includes('▼') && parseFloat(height) >= 16 && backgroundColor !== 'rgba(0, 0, 0, 0)',
        }
      })
      expect(sign.shows, `${forcedColors}, ${top}`).toBe(sign.scrolls)
      if (sign.scrolls) {
        clipped++
        await card(page).evaluate((panel) => panel.scrollTo(0, panel.scrollHeight))
        await settle(page)
        expect(await faults(page), `${forcedColors}, ${top}, at its end`).toEqual([])
        const [line, panel] = [await box(danger(page)), await box(card(page))]
        expect(line.bottom).toBeLessThanOrEqual(panel.bottom)
        expect(line.top).toBeGreaterThanOrEqual(panel.top)
      }
      await page.keyboard.press('Escape')
    }
  }
  expect(clipped, 'some of them must scroll, or this test says nothing').toBeGreaterThan(0)

  // The window gets lower while the card is open.
  await page.setViewportSize({ width: 320, height: 600 })
  await page.locator('#at').evaluate((at) => {
    at.style.top = '20px'
  })
  await button(page).click()
  await expect.poll(() => faults(page)).toEqual([])
  await page.setViewportSize({ width: 320, height: 260 })
  await expect.poll(() => faults(page)).toEqual([])
  expect(await card(page).evaluate((panel) => panel.scrollHeight > panel.clientHeight + 1)).toBe(true)
  // The line with the focus stays in sight, and so does the place in the list.
  await page.keyboard.press('End')
  await page.setViewportSize({ width: 320, height: 230 })
  await settle(page)
  expect(await faults(page)).toEqual([])
  await expect(danger(page)).toBeInViewport({ ratio: 0.95 })
  await page.setViewportSize({ width: 320, height: 600 })
  await settle(page)
  await danger(page).evaluate((line: HTMLElement) => line.click())
  for (const height of [420, 300, 240, 200]) {
    await page.setViewportSize({ width: 320, height })
    await settle(page)
    await expect.poll(() => faults(page), `the question, ${height}`).toEqual([])
    await expect(keep(page)).toBeInViewport({ ratio: 0.95 })
  }
  expect(said).toEqual([])
})

test('a double press, and a quick second press at the same spot, delete nothing', async ({ page }) => {
  test.setTimeout(60_000)
  const sent: string[] = []
  for (const width of [390, 1280])
    for (const name of ['card', 'post', 'booking']) {
      await start(page, name, width, 760)
      await page.route(/\/(files|posts|bookings)\//, (route) => {
        sent.push(route.request().url())
        return route.fulfill({ status: 204 })
      })
      const last = page.locator('ubc-menu > .ubc-menu-button').last()
      for (const side of ['below', 'above'])
        for (const kind of ['double', 'second']) {
          await last.evaluate((each, side) => {
            document.body.style.paddingBlock = '100vh'
            scrollTo(0, scrollY + each.getBoundingClientRect().top - (side === 'below' ? 80 : innerHeight - 60))
          }, side)
          await settle(page)
          await last.click()
          await expect(card(page)).toHaveAttribute('data-side', side)
          const at = await box(danger(page))
          const [x, y] = [(at.left + at.right) / 2, (at.top + at.bottom) / 2]
          if (kind === 'double') await page.mouse.dblclick(x, y)
          else {
            await page.mouse.click(x, y)
            await page.mouse.click(x, y)
          }
          await page.waitForTimeout(150)
          expect(sent, `${name}, ${width}, ${side}, ${kind}`).toEqual([])
          await page.keyboard.press('Escape')
          await expect(card(page)).toHaveCount(0)
        }
    }
})

test('the question stays on the side of its list when it fits there, and all of it is in sight', async ({ page }) => {
  test.setTimeout(60_000)
  const seen = new Set<string>()
  for (const [width, height, size, about] of [
    [320, 568, '100%', 'Ice core data'],
    [900, 420, '100%', 'Ice core data'],
    [900, 420, '100%', 'Ice core data of the long winter in the north '.repeat(4)],
    [320, 568, '200%', 'Ice core data'],
  ] as const) {
    await start(page, 'smallest', width, height)
    await write(page, `<div id="at">${one.replace(/Delete “[^”]*”/, `Delete “${about}”`)}</div>`)
    await adjust(page, `:root { font-size: ${size} }`)
    for (let top = 0; top <= height - 44; top += 25) {
      const where = `${width} x ${height}, ${size}, ${about.length}, ${top}`
      await page.locator('#at').evaluate((at, top) => {
        Object.assign(at.style, { position: 'fixed', left: '16px', top: `${top}px` })
      }, top)
      await button(page).click()
      await settle(page)
      const list = { ...(await box(card(page))), side: await card(page).getAttribute('data-side') }
      await danger(page).evaluate((line: HTMLElement) => line.click())
      await settle(page)
      expect(await faults(page), where).toEqual([])
      const asks = { ...(await box(card(page))), side: await card(page).getAttribute('data-side') }
      const from = await box(button(page))
      const { needs, hidden, isMiddle } = await card(page).evaluate((panel) => {
        const ask = panel.querySelector<HTMLElement>('.ubc-menu-ask')!
        const hidden = panel.scrollHeight - panel.clientHeight
        const old = ask.style.minHeight
        ask.style.minHeight = ''
        const needs = ask.offsetHeight + 14 // the padding and the edge of the card
        ask.style.minHeight = old
        return { needs, hidden, isMiddle: panel.hasAttribute('data-middle') }
      })
      if (needs <= height - 16) expect(hidden, `${where}: all of it is in sight`).toBeLessThanOrEqual(1)
      const room = { below: height - 16 - from.bottom, above: from.top - 16, beside: height - 16 }[list.side!]!
      if (needs < room - 1) {
        expect([asks.side, isMiddle], where).toEqual([list.side, false])
        if (needs <= list.height)
          for (const side of ['left', 'top', 'width', 'height'] as const)
            expect(Math.abs(asks[side] - list[side]), `${where}, ${side}`).toBeLessThan(1.5)
      }
      seen.add(isMiddle ? 'middle' : asks.side!)
      await page.keyboard.press('Escape')
    }
  }
  expect([...seen].sort()).toEqual(['above', 'below', 'beside', 'middle'])
})

test('a press on a bar with an arrow scrolls the list, and runs nothing', async ({ page }) => {
  await start(page, 'smallest', 320, 400)
  const many = Array.from(
    { length: 15 },
    (_, i) => `<li><button name="action" value="a${i}">Action ${i}</button></li>`,
  ).join('')
  await write(page, `<div id="at">${one.replace(/<ul>.*<\/ul>/s, `<ul>${many}</ul>`)}</div>`)
  await page.evaluate(() =>
    addEventListener('submit', (event) => {
      event.preventDefault()
      document.title = 'It ran'
    }),
  )
  await button(page).click()
  /** The lines that are whole, and not behind a bar. */
  const whole = () =>
    card(page).evaluate((panel) => {
      const { top, bottom } = panel.getBoundingClientRect()
      const bar = (part: string) =>
        getComputedStyle(panel, part).content === 'none' ? 0 : parseFloat(getComputedStyle(panel, part).height)
      return [...panel.querySelectorAll('li')].flatMap((line, i) => {
        const at = line.getBoundingClientRect()
        return at.top >= top + bar('::before') - 1 && at.bottom <= bottom - bar('::after') + 1 ? [i] : []
      })
    })
  for (const [end, part] of [
    ['bottom', '::after'],
    ['top', '::before'],
  ] as const) {
    const seen = new Set(await whole())
    let presses = 0
    while (await card(page).evaluate((panel, part) => /[▲▼]/.test(getComputedStyle(panel, part).content), part)) {
      const at = await box(card(page))
      const before = await card(page).evaluate((panel) => panel.scrollTop)
      for (const y of [3, 12, 20]) {
        const [x, down] = [(at.left + at.right) / 2, end === 'bottom' ? at.bottom - y : at.top + y]
        expect(
          await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)!.className, [x, down]),
          `${end}, ${y}`,
        ).toBe('ubc-menu-panel')
      }
      await page.mouse.click(at.left + 40, end === 'bottom' ? at.bottom - 12 : at.top + 12)
      await settle(page)
      expect(await card(page).evaluate((panel) => panel.scrollTop)).not.toBe(before)
      for (const line of await whole()) seen.add(line)
      expect(++presses).toBeLessThan(12)
    }
    expect(seen.size, `each line was whole once, to the ${end}`).toBe(15)
  }
  // At an end the bar has no arrow. A next press at that spot runs nothing too.
  for (const end of ['top', 'bottom']) {
    await card(page).evaluate((panel, end) => panel.scrollTo(0, end === 'top' ? 0 : panel.scrollHeight), end)
    await settle(page)
    expect(await whole()).toContain(end === 'top' ? 0 : 14)
    const at = await box(card(page))
    for (const y of [3, 12, 20]) await page.mouse.click(at.left + 40, end === 'bottom' ? at.bottom - y : at.top + y)
  }
  await expect(page).not.toHaveTitle('It ran')
  await expect(card(page)).toBeVisible()
})

// The shared part stops a rising count as a double press. It gets a way for a layout to say that a press is its own.
test('four quick presses on a bar scroll four times', async ({ page }) => {
  await start(page, 'smallest', 390, 400)
  await write(
    page,
    `<div id="at">${one.replace(/<ul>.*<\/ul>/s, `<ul>${Array.from({ length: 40 }, (_, i) => `<li><button name="action" value="a${i}">Action ${i}</button></li>`).join('')}</ul>`)}</div>`,
  )
  await button(page).click()
  const at = await box(card(page))
  await page.mouse.move(at.left + 40, at.bottom - 12)
  const tops = new Set<number>()
  for (let clickCount = 1; clickCount <= 4; clickCount++) {
    await page.mouse.down({ clickCount })
    await page.mouse.up({ clickCount })
    await settle(page)
    tops.add(await card(page).evaluate((panel) => panel.scrollTop))
  }
  expect(tops.size).toBe(4)
})

test('when the menu asks again, or gets its room back, the question is where a person sees all of it', async ({
  page,
}) => {
  await start(page, 'smallest', 320, 568)
  await write(page, `<div id="at">${one}</div>`)
  await adjust(page, ':root { font-size: 200% } #at { position: fixed; inset-block-start: 250px }')
  await button(page).click()
  await danger(page).evaluate((line: HTMLElement) => line.click())
  await expect(card(page)).toHaveAttribute('data-middle')
  const before = await box(card(page))
  for (const about of ['Ice 2', 'Ice core 3']) {
    await page.locator('li > [data-asks]').evaluate((line: HTMLElement, about) => {
      line.dataset.asks = `Delete “${about}”?`
    }, about)
    await read(page)
    await card(page).locator('.danger').click()
    await expect(page.locator('.ubc-menu-ask p').first()).toHaveText(`Delete “${about}”?`)
    await settle(page)
    expect(await faults(page), about).toEqual([])
    await expect(keep(page)).toBeInViewport({ ratio: 0.95 })
    // It is only as high as its words, and now it also says why it asks again.
    const why = (await box(card(page).locator('.ubc-menu-why'))).height + 20 // with the gap above it
    expect((await box(card(page))).height, about).toBeLessThanOrEqual(before.height + why + 1)
    expect((await box(card(page))).bottom - (await box(keep(page))).bottom).toBeLessThan(80)
  }
  // The list was higher than the window is now.
  await page.keyboard.press('Escape')
  await adjust(page, ':root { font-size: 100% } #at { inset-block-start: 60px }')
  await button(page).click()
  await danger(page).evaluate((line: HTMLElement) => line.click())
  await page.setViewportSize({ width: 320, height: 240 })
  await expect(card(page)).toHaveAttribute('data-middle')
  await page.locator('li > [data-asks]').evaluate((line: HTMLElement) => {
    line.dataset.asks = 'Delete “Ice 4”?'
  })
  await read(page)
  await card(page).locator('.danger').click()
  await expect(page.locator('.ubc-menu-ask p').first()).toHaveText('Delete “Ice 4”?')
  await settle(page)
  expect(await faults(page)).toEqual([])
  await expect(keep(page)).toBeInViewport({ ratio: 0.95 })
  // The window gets higher.
  await page.setViewportSize({ width: 320, height: 1100 })
  await expect(card(page)).not.toHaveAttribute('data-middle')
  expect(await faults(page)).toEqual([])
  const [from, at] = [await box(button(page)), await box(card(page))]
  expect(at.top - from.bottom).toBeCloseTo(8, 0)
})

test('the height of the list does not send a question away that fits beside its button', async ({ page }) => {
  await start(page, 'smallest', 390, 600)
  await write(page, `<p id="before"></p>${one}<p id="long"></p>`)
  await adjust(page, '#before { block-size: 400px } #long { block-size: 3000px }')
  // The list opens below, and then a scroll leaves less room there than the list needs, and enough for the question.
  await page.evaluate(() => scrollTo(0, 420))
  await button(page).click()
  await expect(card(page)).toHaveAttribute('data-side', 'below')
  const { height } = await box(card(page))
  await page.evaluate((by) => scrollBy(0, by), (await box(button(page))).bottom - (600 - 16 - height + 20))
  await settle(page)
  await danger(page).evaluate((line: HTMLElement) => line.click())
  await settle(page)
  await expect(card(page)).toHaveAttribute('data-side', 'below')
  await expect(card(page)).not.toHaveAttribute('data-middle')
  expect(await faults(page)).toEqual([])
  // The window gets a little lower. The height that the question has now does not count either.
  await page.setViewportSize({ width: 390, height: 580 })
  await settle(page)
  await expect(card(page)).toHaveAttribute('data-side', 'below')
  await expect(card(page)).not.toHaveAttribute('data-middle')
  expect(await faults(page)).toEqual([])
})

for (const site of ['ubc.test', 'course.example'])
  test(`in a tall frame of ${site}, the question is in the part of the window that a person sees`, async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 700 })
    await open(page, 'examples/app/smallest.html')
    await page.route(`http://${site}/outer`, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>Course</title><body style="margin:0"><div style="height:200px">The course</div>
        <iframe title="The app" src="http://ubc.test/examples/app/smallest.html" style="display:block;border:0;width:340px;height:2000px"></iframe><div style="height:900px"></div>`,
      }),
    )
    await page.goto(`http://${site}/outer`)
    const frame = page.frames()[1]!
    await frame.waitForLoadState()
    const [from, panel, no] = [
      frame.getByRole('button', { name: 'Actions for Ice core data' }),
      frame.locator('.ubc-menu-panel:popover-open'),
      frame.getByRole('button', { name: 'Keep it' }),
    ]
    /** Asks with this note, with the button at this height of the window. */
    const ask = async (note: string, y: number) => {
      await frame.evaluate(
        (html) => {
          document.body.innerHTML = `<main>${html}</main>`
          Object.assign(document.querySelector('form')!.style, { padding: '1000px 0 800px' }) // a real app is as high as its frame
        },
        one.replace('21 students have opened it.', note),
      )
      await extrasReady(frame)
      await settle(frame)
      const { y: now } = (await from.boundingBox())!
      await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), now - y)
      await settle(page)
      await from.click()
      await expect(panel).toHaveCSS('opacity', '1')
      await frame.locator('[data-asks]:visible').evaluate((line: HTMLElement) => line.click())
      await expect(no).toBeFocused()
      await page.waitForTimeout(150)
    }
    const isInSight = async (all: boolean, high: number) => {
      const [at, end] = [await box(panel), await box(no)]
      expect(at.top).toBeGreaterThanOrEqual(0)
      expect(at.bottom).toBeLessThanOrEqual(high)
      expect(end.bottom).toBeLessThanOrEqual(at.bottom)
      expect(
        await panel.evaluate((each) => [
          each.scrollHeight - each.clientHeight > 1,
          getComputedStyle(each, '::before').content.includes('▲'),
          getComputedStyle(each, '::after').content.includes('▼'),
        ]),
      ).toEqual([!all, !all, false])
    }
    const words = 'Their notes and their answers to the quiz go too. '
    await ask(words.repeat(9), 330)
    await expect(panel).toHaveAttribute('data-middle')
    await isInSight(true, 700)
    // The person scrolls the outer page a little: the question stays in the middle of what shows.
    await page.evaluate(() => scrollBy({ top: 60, behavior: 'instant' }))
    await page.waitForTimeout(150)
    await isInSight(true, 700)
    await page.keyboard.press('Escape')
    // Higher than the window: its end shows, and the bar says that more is above.
    await ask(words.repeat(20), 330)
    await isInSight(false, 700)
    await page.keyboard.press('Escape')
    // The outer window gets lower while a short question shows beside its button.
    await ask('21 students have opened it.', 200)
    await expect(panel).toHaveAttribute('data-side', 'below')
    // Here the question still fits below, and the list does not.
    await page.setViewportSize({ width: 900, height: 490 })
    await page.waitForTimeout(300)
    await isInSight(true, 490)
    await expect(panel).toHaveAttribute('data-side', 'below')
    await expect(panel).not.toHaveAttribute('data-middle')
    await page.setViewportSize({ width: 900, height: 330 })
    await page.waitForTimeout(300)
    await isInSight(true, 330)
  })

test('it stays in the window at each edge, over a header that stays, and in a wide table', async ({ page }) => {
  await start(page, 'smallest', 700, 600)
  await write(page, `<header id="stays"></header><div id="at">${one}</div>`)
  await adjust(
    page,
    '#stays { position: fixed; inset: 0 0 auto; z-index: 99; block-size: 4rem; background: #ddd } #at { position: fixed; z-index: 100 }',
  )
  for (const [left, top] of [
    [0, 0],
    [560, 0],
    [0, 270],
    [560, 270],
    [0, 550],
    [560, 550],
    [300, 270],
  ] as const) {
    await page.locator('#at').evaluate(
      (at, [left, top]) => {
        Object.assign(at.style, { left: `${left}px`, top: `${top}px` })
      },
      [left, top] as const,
    )
    await button(page).click()
    expect(await faults(page), `${left} ${top}`).toEqual([])
    // Nothing is over the card, at its corners and in its middle.
    expect(
      await card(page).evaluate((panel) => {
        const { left, right, top, bottom } = panel.getBoundingClientRect()
        return [
          [left + 12, top + 12],
          [right - 12, top + 12],
          [left + 12, bottom - 12],
          [right - 12, bottom - 12],
          [(left + right) / 2, (top + bottom) / 2],
        ].every(([x, y]) => panel.contains(document.elementFromPoint(x!, y!)))
      }),
      `${left} ${top}`,
    ).toBe(true)
    await page.keyboard.press('Escape')
  }
  // In a table that scrolls, no box cuts it.
  await write(
    page,
    `<ubc-table><table><thead><tr>${Array(12).fill('<th scope="col">A heading</th>').join('')}<th scope="col">Actions</th></tr></thead>
    <tbody><tr>${Array(12).fill('<td>Some_long_words</td>').join('')}<td>${one}</td></tr></tbody></table></ubc-table>`,
  )
  await button(page).scrollIntoViewIfNeeded()
  await button(page).click()
  expect(await faults(page)).toEqual([])
  expect(
    await card(page).evaluate((panel) => {
      const { left, bottom } = panel.getBoundingClientRect()
      return panel.contains(document.elementFromPoint(left + 12, bottom - 12))
    }),
  ).toBe(true)
  expect(await sideways(page)).toBe(0)
})

test('it closes when its button scrolls away', async ({ page }) => {
  await start(page, 'smallest', 390, 600)
  await write(page, `<div id="box">${one}<p id="long"></p></div>`)
  await adjust(page, '#long { block-size: 3000px }')
  await button(page).click()
  const gap = async () => (await box(card(page))).top - (await box(button(page))).bottom
  const before = await gap()
  await page.evaluate(() => scrollTo(0, 30))
  await settle(page)
  expect(await gap(), 'it goes with its button').toBeCloseTo(before, 0)
  await page.evaluate(() => scrollTo(0, 1500))
  await expect(card(page)).toHaveCount(0)
  await expect(button(page)).toBeFocused()
  expect(await page.evaluate(() => scrollY), 'the page stays where the person scrolled it').toBe(1500)
  // In a box of the app that scrolls.
  await page.evaluate(() => scrollTo(0, 0))
  await adjust(page, '#long { block-size: 3000px } #box { block-size: 200px; overflow: auto }')
  await button(page).click()
  await expect(card(page)).toBeVisible()
  await page.locator('#box').evaluate((each) => each.scrollTo(0, 400))
  await expect(card(page)).toHaveCount(0)
  // With the question in the middle of the window.
  await start(page, 'smallest', 320, 568)
  await write(page, `<p id="before"></p>${one}<p id="long"></p>`)
  await adjust(page, ':root { font-size: 200% } #before { block-size: 100px } #long { block-size: 3000px }')
  await button(page).click()
  await danger(page).evaluate((line: HTMLElement) => line.click())
  await expect(card(page)).toHaveAttribute('data-middle')
  await page.evaluate(() => scrollTo(0, 20))
  await settle(page)
  await expect(card(page)).toBeVisible()
  await page.evaluate(() => scrollTo(0, 1500))
  await expect(card(page)).toHaveCount(0)
  // The next opening is beside the button again.
  await page.evaluate(() => scrollTo(0, 0))
  await button(page).click()
  expect(await faults(page)).toEqual([])
})

test('it works in a dialog, in a box that scrolls, and in the shadow root of an app', async ({ page }) => {
  await start(page, 'smallest', 700, 700)
  for (const [where, html] of [
    ['a dialog', `<dialog>${one}</dialog>`],
    ['a box that scrolls', `<div id="box"><p>Words</p>${one}<p id="long"></p></div>`],
    ['a shadow root', '<div id="app"></div>'],
  ] as const) {
    await write(page, html)
    await adjust(
      page,
      '#box { block-size: 120px; overflow: auto } #long { block-size: 900px } dialog { overflow: auto }',
    )
    await page.evaluate((one) => {
      document.querySelector('dialog')?.showModal()
      const app = document.querySelector('#app')
      if (app) app.attachShadow({ mode: 'open' }).innerHTML = one
    }, one)
    await settle(page)
    await button(page).click()
    expect(await faults(page), where).toEqual([])
    const [from, at] = [await box(button(page)), await box(card(page))]
    expect(at.top - from.bottom, where).toBeCloseTo(8, 0)
    expect(at.width, where).toBeCloseTo(272, 0) // its styles are there
    await danger(page).click()
    await expect(keep(page), where).toBeFocused()
    expect(await faults(page), where).toEqual([])
    await page.keyboard.press('Enter')
    await expect(card(page), where).toHaveCount(0)
    await expect(button(page), where).toBeFocused()
    if (where === 'a dialog') await expect(page.locator('dialog')).toBeVisible()
  }
})

test('less motion: nothing moves', async ({ page }) => {
  await start(page, 'smallest')
  const moves = () =>
    page.evaluate(() => {
      document.querySelector<HTMLElement>('.ubc-menu-button')!.click()
      const all = document.querySelector('ubc-menu')!.getAnimations({ subtree: true }).length
      document.querySelector<HTMLElement>('.ubc-menu-button')!.click()
      return all
    })
  expect(await moves()).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await moves()).toBe(1)
  // It comes from its button.
  for (const [top, side, from] of [
    [20, 'below', '0px -4px'],
    [600, 'above', '0px 4px'],
  ] as const) {
    await write(page, `<div id="at">${one}</div>`)
    expect(
      await page.evaluate((top) => {
        Object.assign(document.querySelector<HTMLElement>('#at')!.style, { position: 'fixed', top: `${top}px` })
        document.querySelector<HTMLElement>('.ubc-menu-button')!.click()
        const panel = document.querySelector<HTMLElement>('.ubc-menu-panel')!
        const [animation] = panel.getAnimations()
        animation!.pause()
        animation!.currentTime = 0
        return [panel.dataset.side, getComputedStyle(panel).translate]
      }, top),
    ).toEqual([side, from])
  }
})
