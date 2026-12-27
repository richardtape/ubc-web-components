import { expect, test, type Page } from '@playwright/test'
import { axe, listen, settle, sideways, tooSmall, visit, words } from './pages.ts'
import { extrasReady } from './open.ts'
import { spacing } from './look.ts'

// The layout "sheet" of ubc-menu. What all layouts share is in menu.spec.ts.

const at = (name: string) => `examples/menu/${name}.html`
const [ice, long, map] = [
  'Ice core data',
  'Questions for the seminar on water vapour, clouds and the energy balance of the Earth',
  'Map of field sites',
]
const phone = [390, 844] as const
const laptop = [1280, 800] as const

const button = (page: Page, about = ice) => page.getByRole('button', { name: `Actions for ${about}`, exact: true })
const panel = (page: Page) => page.locator('.ubc-menu-panel:visible')
const line = (page: Page, name: string) => panel(page).locator('li').getByText(name, { exact: true })
const keep = (page: Page) => panel(page).getByRole('button', { name: 'Keep it' })
const yes = (page: Page) => panel(page).locator('.danger')
const close = (page: Page) => panel(page).getByRole('button', { name: 'Close', exact: true })
const isModal = (page: Page) => page.evaluate(() => document.querySelector('.ubc-menu-panel:modal') !== null)
/** The time in which a second press is a slip, or in which a sheet comes up. */
const wait = (page: Page) => page.waitForTimeout(700)
const box = async (part: ReturnType<typeof panel>) => {
  const { x, y, width, height } = (await part.boundingBox())!
  return { left: x, top: y, right: x + width, bottom: y + height, width, height }
}
const isIn = async (page: Page, part: ReturnType<typeof panel>, edge = 0, what = '') => {
  const { left, top, right, bottom } = await box(part)
  const { width, height } = page.viewportSize()!
  expect(left, what).toBeGreaterThanOrEqual(edge - 0.5)
  expect(top, what).toBeGreaterThanOrEqual(edge - 0.5)
  expect(right, what).toBeLessThanOrEqual(width - edge + 0.5)
  expect(bottom, what).toBeLessThanOrEqual(height - edge + 0.5)
}
/** The part with the focus, when a person sees all of it and nothing covers it. */
const seenFocus = (page: Page) =>
  page.evaluate(() => {
    let root: Document | ShadowRoot = document
    while (root.activeElement?.shadowRoot?.activeElement) root = root.activeElement.shadowRoot
    const el = root.activeElement!
    const { left, top, right, bottom } = el.getBoundingClientRect()
    const isSeen =
      left >= 0 &&
      top >= 0 &&
      right <= innerWidth &&
      bottom <= innerHeight + 0.5 &&
      [top + 3, bottom - 3].every((y) => el.contains(root.elementFromPoint((left + right) / 2, y)))
    return `${el.childNodes[0]?.textContent?.trim()}${isSeen ? '' : ' (out of sight)'}`
  })
const scrolled = (page: Page) => page.evaluate(() => Math.round(scrollY))
/** Adds a sheet of the app. `adjust` in pages.ts would take the sheet of the element away. */
const addCss = async (page: Page, css: string) => {
  await page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets.push(sheet)
  }, css)
  await settle(page)
}
const openPage = async (page: Page, name: string, [width, height]: readonly [number, number]) => {
  await visit(page, at(name), width, height)
  await page.route(/\/(files|posts|bookings)\//, (route) =>
    route.request().method() === 'POST' ? route.fulfill({ status: 204 }) : route.fallback(),
  )
}

test('every state is as in the drawing', async ({ page }) => {
  const look = () =>
    panel(page).evaluate((el) => {
      const of = getComputedStyle(el)
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'var(--ubc-color-action)'
      const action = getComputedStyle(probe).color
      probe.remove()
      const isAction = (edge: 'Top' | 'Bottom') =>
        of[`border${edge}Width`] === '4px' && of[`border${edge}Color`] === action
      return {
        edge: isAction('Top') ? 'top' : isAction('Bottom') ? 'bottom' : '',
        heading: el.querySelector('h2:not([hidden])')?.textContent,
      }
    })
  const ring = (selector: string) =>
    page
      .locator(selector)
      .evaluateAll((all) =>
        all
          .filter((el) => getComputedStyle(el).outlineStyle === 'solid')
          .map((el) => el.querySelector('th, h2')!.textContent!.trim()),
      )

  await openPage(page, 'table', laptop)
  await expect(panel(page)).toHaveCount(0)
  expect(await ring('tr')).toEqual([])
  await button(page).click()
  expect(await look()).toEqual({ edge: 'top', heading: ice })
  expect(await ring('tr')).toEqual([ice])
  await expect(close(page)).toHaveCount(0)
  expect(await seenFocus(page)).toBe('Rename')
  await line(page, 'Delete').click()
  // The question takes the place of the name, because it says the name.
  expect(await look()).toEqual({ edge: 'top', heading: undefined })
  await expect(keep(page)).toBeFocused()
  const [a, b] = [await box(yes(page)), await box(keep(page))]
  expect(b.top).toBe(a.top)
  expect(b.left).toBeGreaterThan(a.right)
  await wait(page)
  await yes(page).click()
  await expect(page.locator('tbody tr')).toHaveCount(4)
  await expect(panel(page)).toHaveCount(0)
  expect(await ring('tr')).toEqual([])

  // At the bottom edge it is above, and its coloured edge is at the button.
  await page.setViewportSize({ width: 1280, height: 620 })
  await page.evaluate(() =>
    document.querySelector('tbody tr:last-child')!.scrollIntoView({ block: 'end', behavior: 'instant' }),
  )
  await button(page, map).click()
  expect(await look()).toEqual({ edge: 'bottom', heading: map })

  await openPage(page, 'table', phone)
  await button(page).click()
  expect(await look()).toEqual({ edge: 'top', heading: ice })
  expect(await ring('tr')).toEqual([ice])
  await expect(close(page)).toBeVisible()
  for (const each of await panel(page).locator('li > *').all())
    expect((await box(each)).height).toBeGreaterThanOrEqual(52)
  await line(page, 'Delete').click()
  expect(await look()).toEqual({ edge: 'top', heading: undefined })
  await expect(close(page)).toBeVisible()
  const [c, d] = [await box(yes(page)), await box(keep(page))]
  expect(d.top).toBeGreaterThan(c.bottom)
  expect(d.width).toBeGreaterThan(330)

  for (const size of [laptop, phone]) {
    await openPage(page, 'post', size)
    await button(page, 'Post by Ada Lee').click()
    expect(await look()).toMatchObject({ heading: 'Post by Ada Lee' })
    expect(await ring('article')).toEqual(['Ada Lee'])
    await line(page, 'Delete').click()
    await expect(panel(page)).toContainText('Its 2 replies stay.')
    await openPage(page, 'booking', size)
    await page.locator('ubc-menu > button').click()
    expect(await look()).toMatchObject({ heading: 'Office hour with Dr. Osei' })
    await expect(line(page, 'Choose another time')).toBeFocused()
  }
})

test('when the question does not say the name, the name stays above it', async ({ page }) => {
  await openPage(page, 'table', phone)
  await page
    .locator('ubc-menu')
    .nth(1)
    .evaluate((el) => {
      el.querySelector<HTMLElement>('[data-asks]')!.dataset.asks = 'Delete the file?'
    })
  await button(page).click()
  await line(page, 'Delete').click()
  await expect(panel(page).getByRole('heading', { name: ice })).toBeVisible()
  await page.keyboard.press('Escape')
  await page
    .locator('ubc-menu')
    .nth(1)
    .evaluate((el, ice) => {
      el.querySelector<HTMLElement>('[data-asks]')!.dataset.asks = `Delete ${ice}?`
    }, ice)
  await button(page).click()
  await line(page, 'Delete').click()
  await expect(panel(page).getByRole('heading')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page).click()
  await expect(panel(page).getByRole('heading', { name: ice })).toBeVisible()
})

test('a keyboard alone opens, acts, asks and closes, and the focus is always in sight', async ({ page }) => {
  for (const size of [laptop, phone, [320, 480]] as const) {
    await openPage(page, 'table', size)
    await button(page, map).focus()
    const from = await scrolled(page)
    await page.keyboard.press('Enter')
    await wait(page)
    for (const name of ['Rename', 'Copy the link', 'Replace the file', 'Move to week 4', 'Delete']) {
      expect(await seenFocus(page), String(size)).toBe(name)
      await page.keyboard.press('ArrowDown')
    }
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await wait(page)
    expect(await seenFocus(page)).toBe('Keep it')
    await page.keyboard.press('ArrowUp')
    expect(await seenFocus(page)).toBe('Delete')
    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    await expect(button(page, map)).toBeFocused()
    expect(await scrolled(page)).toBe(from)
    for (const key of ['Enter', 'End', 'Enter', 'ArrowUp', 'Enter']) await page.keyboard.press(key)
    await expect(page.locator('tbody tr')).toHaveCount(4)
    await expect(panel(page)).toHaveCount(0)
    expect(await seenFocus(page)).toBe('Open')
  }
})

test('320 px, 200% text, wide spacing, forced colours, dark, right to left: nothing is cut, 44 px', async ({
  page,
  browserName,
}) => {
  test.slow()
  const styles = { '200%': ':root { font-size: 200% }', spacing, '': '' }
  for (const [width, height] of [[320, 640], laptop] as const)
    for (const [name, css] of Object.entries(styles))
      for (const media of [{}, { colorScheme: 'dark' }, { forcedColors: 'active' }, { dir: 'rtl' }] as {
        dir?: string
        colorScheme?: 'dark'
        forcedColors?: 'active'
      }[]) {
        if (media.forcedColors && browserName === 'webkit') continue
        if (name === 'spacing' && (media.colorScheme || media.forcedColors)) continue
        await page.emulateMedia({
          reducedMotion: 'reduce',
          colorScheme: media.colorScheme ?? 'light',
          forcedColors: media.forcedColors ?? 'none',
        })
        await openPage(page, 'table', [width, height])
        await addCss(page, css)
        await page.evaluate((dir) => {
          document.documentElement.dir = dir
        }, media.dir ?? '')
        await settle(page)
        const what = `${width} ${name} ${JSON.stringify(media)}`
        await button(page, long).click()
        for (const state of ['open', 'asks']) {
          if (state === 'asks') await line(page, 'Delete').click()
          await settle(page)
          await isIn(page, panel(page), 0, what)
          expect(await panel(page).evaluate((el) => el.scrollWidth - el.clientWidth), what).toBeLessThanOrEqual(0)
          expect(await sideways(page), what).toBe(0)
          expect(await tooSmall(page), what).toEqual([])
          const { left, right } = await box(panel(page))
          const mine = new Set(
            await panel(page).evaluate((el) =>
              [...el.querySelectorAll('h2, li > *, small, p, button')].map((part) => part.textContent!.trim()),
            ),
          )
          expect(
            (await words(page)).filter(
              (each) => mine.has(each.text) && each.top > 0 && !each.scrolls && (each.left < 0 || each.right > width),
            ),
            what,
          ).toEqual([])
          expect(right - left).toBeGreaterThan(300)
          if (name === 'spacing') continue
          // A panel over the page can cover a part of a button behind it. Escape takes it away. So a covered size counts only in the panel.
          const found = await axe(page)
          const isMine = (target: string) =>
            page.locator(target).evaluate((el) => el.closest('.ubc-menu-panel') !== null)
          for (const each of found.filter(({ id }) => id === 'target-size'))
            each.nodes = (
              await Promise.all(each.nodes.map(async (node) => ((await isMine(String(node.target[0]))) ? [node] : [])))
            ).flat()
          expect(
            found.filter(({ nodes }) => nodes.length),
            what,
          ).toEqual([])
        }
      }
})

test('it works in a dialog, in a box that scrolls, and in the shadow root of an app', async ({ page }) => {
  const said = listen(page)
  for (const size of [laptop, phone])
    for (const place of ['dialog', 'box', 'shadow']) {
      await openPage(page, 'smallest', size)
      await page.evaluate((place) => {
        const form = document.querySelector('ubc-menu')!.closest('form')!
        const old = form.outerHTML.replace(/<button[^>]*ubc-menu-button[\s\S]*/, '') // the parts that the script made are not in new HTML
        const html = `${old.split('<ubc-menu')[0]}<ubc-menu about="Ice core data"><details><summary>Actions</summary><ul><li><a href="#a">Rename</a></li>
          <li><button name="action" value="delete" data-asks="Delete “Ice core data”?">Delete</button></li></ul></details></ubc-menu></form>`
        const around = document.createElement(place === 'dialog' ? 'dialog' : 'div')
        form.replaceWith(around)
        if (place === 'shadow')
          around.attachShadow({ mode: 'open' }).innerHTML = `<table><tr><th>One</th><td>${html}</td></tr></table>`
        else around.innerHTML = html
        if (place === 'dialog') {
          around.ariaLabel = 'A file'
          ;(around as HTMLDialogElement).showModal()
        }
        if (place === 'box') Object.assign(around.style, { height: '120px', overflow: 'auto' })
      }, place)
      await extrasReady(page)
      await settle(page)
      const what = `${place} ${size}`
      await button(page).click()
      await wait(page)
      expect(await seenFocus(page), what).toBe('Rename')
      await isIn(page, panel(page))
      expect(await panel(page).evaluate((el) => getComputedStyle(el).borderTopWidth), what).toBe('4px') // the styles are there
      await line(page, 'Delete').click()
      await wait(page)
      expect(await seenFocus(page), what).toBe('Keep it')
      await keep(page).click()
      await expect(panel(page)).toHaveCount(0)
      expect(await seenFocus(page), what).toBe('Actions')
      if (place === 'dialog') await expect(page.locator('dialog[open]')).toHaveCount(1)
    }
  expect(said).toEqual([])
})

test('less motion: nothing moves', async ({ page }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion })
    await openPage(page, 'table', phone)
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    const moves = await button(page, map).evaluate((el) => {
      ;(el as HTMLElement).click()
      const sheet = el.parentElement!.querySelector('.ubc-menu-panel')!
      return { animations: sheet.getAnimations().length, first: scrollY }
    })
    await wait(page)
    const end = await page.evaluate(() => scrollY)
    expect(moves.animations).toBe(reducedMotion === 'reduce' ? 0 : 1)
    if (reducedMotion === 'reduce') expect(Math.abs(moves.first - end)).toBeLessThanOrEqual(1) // Safari rounds later
    await line(page, 'Delete').click() // the question comes at once, in the same place
    expect(await panel(page).evaluate((el) => el.getAnimations().length)).toBe(0)
  }
})

test('it stays in the window at each edge, over a header that stays, and in a wide table', async ({ page }) => {
  await openPage(page, 'table', [900, 700])
  await page.evaluate(() => {
    const header = document.body.appendChild(document.createElement('div'))
    header.id = 'header'
    Object.assign(header.style, {
      position: 'fixed',
      inset: '0 0 auto',
      height: '80px',
      background: 'gray',
      zIndex: '99',
    })
    Object.assign(document.querySelector<HTMLElement>('ubc-app')!.style, { paddingBlock: '900px' })
  })
  await settle(page)
  for (const block of ['start', 'center', 'end'] as const) {
    await button(page, map).evaluate((el, block) => {
      el.scrollIntoView({ block, behavior: 'instant' })
      ;(el as HTMLElement).click()
    }, block)
    await settle(page)
    await isIn(page, panel(page), 8)
    expect(await seenFocus(page), block).toBe('Rename')
    await page.keyboard.press('Escape')
  }
  // A table that is wider than its box: the panel is not cut by the box, and is all in the window.
  await openPage(page, 'table', [700, 700])
  await page.evaluate(() => {
    const table = document.querySelector('table')!
    const around = document.createElement('div')
    document.querySelector('ubc-table')!.replaceWith(around)
    around.append(table)
    Object.assign(around.style, { overflow: 'auto', height: '300px' })
    table.style.width = '1500px'
  })
  await settle(page)
  await button(page).scrollIntoViewIfNeeded()
  await button(page).click()
  await settle(page)
  await isIn(page, panel(page), 8)
  expect(await seenFocus(page)).toBe('Rename')
  await page.keyboard.press('End')
  expect(await seenFocus(page)).toBe('Delete')
})

test('it closes when its button scrolls away', async ({ page }) => {
  await openPage(page, 'table', [1280, 600])
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('ubc-app')!.style.paddingBlockEnd = '2000px'
  })
  await button(page).click()
  await page.evaluate(() => scrollBy({ top: 40, behavior: 'instant' }))
  await settle(page)
  await expect(panel(page)).toHaveCount(1)
  await page.evaluate(() => scrollBy({ top: 1200, behavior: 'instant' }))
  await expect(panel(page)).toHaveCount(0)
})

test('on a phone it is modal, has its heading and Close, and the row stays in sight', async ({ page }) => {
  await openPage(page, 'table', phone)
  for (const name of [ice, map]) {
    await button(page, name).evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }))
    const from = await scrolled(page)
    const padding = await page.evaluate(() => document.body.getAttribute('style'))
    await button(page, name).click()
    await wait(page)
    expect(await isModal(page)).toBe(true)
    await expect(panel(page).getByRole('heading', { name })).toBeVisible()
    const sheet = await box(panel(page))
    expect([sheet.left, sheet.right, sheet.bottom]).toEqual([0, 390, 844])
    const row = await box(
      page
        .locator('tbody tr', { has: button(page, name) })
        .or(page.locator('tbody tr', { hasText: name }))
        .first(),
    )
    expect(row.top).toBeGreaterThanOrEqual(0)
    expect(row.bottom).toBeLessThanOrEqual(sheet.top)
    // A wheel or a finger does not move the page behind it.
    await wait(page) // in Firefox the page moves for longer
    const held = await scrolled(page)
    await page.mouse.move(100, 60)
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(150)
    expect(await scrolled(page)).toBe(held)
    await close(page).click()
    await expect(panel(page)).toHaveCount(0)
    await expect(button(page, name)).toBeFocused()
    expect(await scrolled(page)).toBe(from)
    expect(await page.evaluate(() => document.body.getAttribute('style') || null)).toBe(padding || null)
    expect(await page.evaluate(() => document.documentElement.getAttribute('style') || null)).toBe(null)
  }
})

test('a press above the sheet, and the back button of a phone, close it', async ({ page }) => {
  await openPage(page, 'smallest', phone)
  await button(page).click()
  await wait(page)
  await panel(page).locator('h2').click() // a press on its words does not
  await expect(panel(page)).toHaveCount(1)
  await page.mouse.click(200, 100)
  await expect(panel(page)).toHaveCount(0)
  await expect(button(page)).toBeFocused()
  await button(page).click()
  await panel(page).evaluate((el) => {
    el.dispatchEvent(new Event('cancel', { cancelable: true }))
  })
  await expect(panel(page)).toHaveCount(0)
  await expect(button(page)).toHaveAttribute('aria-expanded', 'false')
  await button(page).click()
  await expect(line(page, 'Rename')).toBeVisible()
})

test('with 200% text at 320 px the question and both buttons can be reached', async ({ page }) => {
  await openPage(page, 'table', [320, 640])
  await addCss(page, ':root { font-size: 200% }')
  await button(page).click()
  await line(page, 'Delete').click()
  await wait(page)
  // An ordinary name: all of it is in sight at once.
  for (const part of [panel(page).locator('.ubc-menu-ask p').first(), yes(page), keep(page)]) await isIn(page, part)
  await page.keyboard.press('Escape')
  // No word is broken to stand beside Close.
  await button(page, 'Climate feedbacks, chapter 7').click()
  await line(page, 'Delete').click()
  expect(
    await panel(page)
      .locator('.ubc-menu-ask p')
      .first()
      .evaluate((el) => {
        const range = document.createRange()
        range.setStart(el.firstChild!, 8)
        range.setEnd(el.firstChild!, 15)
        return [range.toString(), range.getClientRects().length]
      }),
  ).toEqual(['Climate', 1])
  await page.keyboard.press('Escape')
  // A very long one: the button with the focus is in sight, and the sheet scrolls to the rest.
  await button(page, long).click()
  await line(page, 'Delete').click()
  await wait(page)
  expect(await seenFocus(page)).toBe('Keep it')
  await page.keyboard.press('ArrowUp')
  expect(await seenFocus(page)).toBe('Delete')
  await page.mouse.move(160, 500)
  await page.mouse.wheel(0, -3000)
  await expect.poll(() => panel(page).evaluate((el) => el.scrollTop)).toBe(0)
  const [sheet, question] = [await box(panel(page)), await box(panel(page).locator('.ubc-menu-ask p').first())]
  expect(question.top).toBeGreaterThanOrEqual(sheet.top)
  expect(sheet.top).toBeGreaterThanOrEqual(44) // a finger can press above it
})

test('it fits a phone on its side', async ({ page }) => {
  for (const [width, height] of [
    [844, 390],
    [568, 320],
  ] as const) {
    await openPage(page, 'table', [width, height])
    await button(page, long).click()
    await wait(page)
    expect(await isModal(page)).toBe(true)
    await isIn(page, panel(page))
    await isIn(page, close(page))
    expect((await box(panel(page))).top).toBeGreaterThanOrEqual(44)
    await page.keyboard.press('End')
    expect(await seenFocus(page)).toBe('Delete')
    await page.keyboard.press('Enter')
    await wait(page)
    expect(await seenFocus(page)).toBe('Keep it')
    await isIn(page, yes(page))
  }
})

test('a phone that turns, and a window that changes its width, keep one panel that works', async ({ page }) => {
  await openPage(page, 'booking', phone)
  const opener = page.locator('ubc-menu > button')
  await opener.click()
  await wait(page)
  await page.keyboard.press('ArrowDown')
  for (const asks of [false, true]) {
    if (asks) {
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await wait(page)
    }
    const focus = asks ? 'Keep it' : 'Add to my calendar'
    for (const [width, height, modal] of [
      [844, 390, true],
      [1280, 800, false],
      [390, 844, true],
      [900, 700, false],
      [390, 844, true],
    ] as const) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => isModal(page)).toBe(modal)
      await settle(page)
      await expect(panel(page)).toHaveCount(1)
      await isIn(page, panel(page))
      expect(await seenFocus(page), `${width} ${asks}`).toBe(focus)
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe(
        modal ? 'hidden' : 'visible',
      )
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await settle(page)
  await page.keyboard.press('Escape')
  await expect(page.locator('.ubc-menu-panel:modal, .ubc-menu-panel:popover-open')).toHaveCount(0)
  await expect(opener).toBeFocused()
  // Nothing is left behind.
  expect(
    await page.evaluate(() => [document.documentElement, document.body].map((el) => el.getAttribute('style') || '')),
  ).toEqual(['', ''])
  await opener.click()
  await expect(panel(page)).toHaveCount(1)
  expect(await isModal(page)).toBe(false)
})

test('a row stays in sight when the phone turns, and the button is in the window after it closes', async ({ page }) => {
  await openPage(page, 'smallest', phone)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('ubc-app')!.style.paddingBlock = '500px 900px'
  })
  await button(page).evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }))
  await button(page).click()
  await wait(page)
  await page.setViewportSize({ width: 390, height: 640 })
  await wait(page)
  expect((await box(button(page).or(page.locator('ubc-menu > button')).first())).bottom).toBeLessThanOrEqual(
    (await box(panel(page))).top,
  )
  await page.keyboard.press('Escape')
  await isIn(page, button(page))
})

test('a dialog of the app over the sheet has the focus, and the button gets it back', async ({ page }) => {
  await openPage(page, 'dialog', phone)
  for (const answer of ['Keep it', 'Escape']) {
    await button(page).click()
    await wait(page)
    await line(page, 'Delete').click()
    const no = page.locator('dialog[open]:not(.ubc-menu-panel)').getByRole('button', { name: 'Keep it' })
    await expect(no).toBeFocused()
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    if (answer === 'Escape') await page.keyboard.press('Escape')
    else await no.click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(button(page)).toBeFocused()
  }
  // A dialog that is not a <dialog>. While our sheet is modal, nothing in it could take the focus.
  await page.evaluate(() => {
    const own = document.body.appendChild(document.createElement('div'))
    own.innerHTML = '<button id="own">No</button>'
    document.addEventListener(
      'ubc-menu-ask',
      (event) => {
        event.preventDefault()
        event.stopImmediatePropagation()
        own.querySelector('button')!.focus()
      },
      true,
    )
  })
  await button(page).click()
  await line(page, 'Delete').click()
  await expect(page.locator('#own')).toBeFocused()
  await expect(panel(page)).toHaveCount(0)
})

test('a double or held Enter on the button opens the sheet, and does not run the first line', async ({ page }) => {
  for (const size of [laptop, phone]) {
    await openPage(page, 'smallest', size)
    await page.evaluate(() =>
      addEventListener('click', (event) => {
        if ((event.target as Element).closest('li')) document.title = 'It ran'
      }),
    )
    const rename = page.locator('li').first()
    const link = await rename.innerHTML()
    for (const html of ['<button name="action" value="rename">Rename</button>', link]) {
      // Space presses a button, and not a link
      await rename.evaluate((el, html) => {
        el.innerHTML = html
      }, html)
      for (const key of ['Enter', 'Space']) {
        await button(page).focus()
        await page.keyboard.press(key)
        await page.keyboard.press(key)
        await expect(line(page, 'Rename')).toBeFocused()
        await page.keyboard.press('Escape')
      }
    }
    await button(page).focus()
    await page.keyboard.down('Enter')
    for (let i = 0; i < 5; i++) await page.keyboard.down('Enter')
    await wait(page)
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await expect(line(page, 'Rename')).toBeFocused()
    expect(page.url()).toContain('smallest')
    expect(await page.title()).not.toBe('It ran')
    // An Enter after that is an answer. So is one on another line, at any time.
    await page.keyboard.press('Escape')
    for (const name of ['Enter', 'End', 'Enter']) await page.keyboard.press(name)
    await expect(keep(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await page.route(/rename/, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>The next page</title>' }),
    )
    await page.keyboard.press('Enter')
    await wait(page)
    await page.keyboard.press('Enter')
    await expect(page).toHaveTitle('The next page')
  }
})

test('a double press on Delete, and a quick second press at the same spot, delete nothing', async ({ page }) => {
  // With one line and with a long note, yes can come where Delete was.
  for (const [size, note] of [
    [laptop, 'Short.'],
    [laptop, 'A long note. '.repeat(9)],
    [[1280, 500], 'Short.'],
    [phone, 'Short.'],
    [[844, 390], 'Short.'],
  ] as const)
    for (const second of ['double', 'single'] as const) {
      await openPage(page, 'smallest', size)
      const sent: string[] = []
      page.on('request', (request) => {
        if (request.method() === 'POST') sent.push(request.url())
      })
      await page.locator('ubc-menu [data-asks]').evaluate((el, note) => {
        ;(el as HTMLElement).dataset.note = note
      }, note)
      await button(page).click()
      await wait(page)
      const { left, top, height } = await box(line(page, 'Delete'))
      const spot = [left + 10, top + height / 2] as const
      await page.mouse.click(...spot)
      await page.mouse.click(...spot, { clickCount: second === 'double' ? 2 : 1 })
      await wait(page)
      expect(sent, `${size} ${second}`).toEqual([])
      await expect(page.locator('ubc-menu > button')).toHaveCount(1)
      page.removeAllListeners('request')
    }
})

test('a press on a line that is half in sight counts', async ({ page }) => {
  await openPage(page, 'smallest', [568, 320])
  await page.evaluate(() =>
    addEventListener('submit', (event) => {
      event.preventDefault()
      document.title = 'Sent'
    }),
  )
  await page.locator('ubc-menu ul').evaluate((el) => {
    for (let i = 0; i < 5; i++)
      el.insertAdjacentHTML('afterbegin', `<li><button name="action" value="n${i}">Number ${i}</button></li>`)
  })
  await button(page).click()
  await wait(page)
  // The upper edge of the sheet cuts it: 20 px of it show. When the sheet scrolls to all of it, the pointer is not on it any more.
  const cut = await panel(page).evaluate((el) => {
    const { top } = el.getBoundingClientRect()
    const line = el.querySelectorAll('li > *')[2]!.getBoundingClientRect()
    el.scrollTop += line.bottom - 20 - top
    return { x: line.left + 60, y: top + 7, at: el.scrollTop }
  })
  expect(cut.at).toBeGreaterThan(50)
  await page.mouse.move(cut.x, cut.y)
  await page.mouse.down()
  await page.waitForTimeout(100)
  expect(await panel(page).evaluate((el) => el.scrollTop)).toBe(cut.at)
  await page.mouse.up()
  await expect(page).toHaveTitle('Sent')
})

for (const [site, kind] of [
  ['ubc.test', 'tall'],
  ['course.example', 'tall'],
  ['course.example', 'too tall'],
] as const)
  test(`on a phone, in a frame of ${site} that is ${kind}${kind === 'tall' ? '' : ' for its page'}, it stands at the lower edge of the part in sight`, async ({
    page,
  }) => {
    await openPage(page, 'table', phone) // the files of the app
    await page.route(`http://${site}/outer`, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>Course</title><body style="margin:0"><div style="height:300px">The course</div>
        <iframe title="The app" src="http://ubc.test/examples/menu/table.html" style="display:block;border:0;width:390px;height:2400px"></iframe><div style="height:900px"></div>`,
      }),
    )
    await page.goto(`http://${site}/outer`)
    const frame = page.frames()[1]!
    await extrasReady(frame)
    // Before the core and the table have drawn, the page is as high as the frame. Its height then would say nothing.
    await expect(frame.locator('table[data-ubc-stacked]')).toHaveCount(1)
    await settle(page)
    const high = await frame.evaluate(() => Math.ceil(document.documentElement.getBoundingClientRect().height))
    expect(high).toBeLessThan(2000)
    if (kind === 'tall') {
      await page.locator('iframe').evaluate((el, high) => {
        el.style.height = `${high}px`
      }, high)
      await expect.poll(() => frame.evaluate(() => innerHeight)).toBe(high)
    }
    const outer = () => page.evaluate(() => Math.round(scrollY))
    const sheet = frame.locator('.ubc-menu-panel:modal')
    const isAtEdge = async () => {
      const [frameBox, end] = [
        (await page.locator('iframe').boundingBox())!,
        async () => {
          const { y, height } = (await sheet.boundingBox())!
          return y + height
        },
      ]
      // The lower edge of the window, or of the frame when that is higher up.
      const edge = Math.min(844, frameBox.y + frameBox.height)
      await expect.poll(async () => Math.abs((await end()) - edge)).toBeLessThanOrEqual(1)
      expect((await sheet.boundingBox())!.y).toBeGreaterThanOrEqual(44)
    }
    for (const [name, at] of [
      [ice, 60],
      [ice, 700],
      [map, 400],
    ] as const) {
      const opener = frame.getByRole('button', { name: `Actions for ${name}`, exact: true })
      await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), (await opener.boundingBox())!.y - at)
      await settle(page)
      const from = await outer()
      await opener.click()
      await expect(sheet).toHaveCSS('opacity', '1')
      await isAtEdge()
      expect(await outer()).toBe(from)
      await isIn(page, sheet.getByRole('button', { name: 'Close', exact: true }))
      await page.evaluate(() => scrollBy({ top: 120, behavior: 'instant' }))
      await isAtEdge()
      await page.evaluate(() => scrollBy({ top: -120, behavior: 'instant' }))
      await isAtEdge()
      await sheet.locator('[data-asks]').click()
      await wait(page)
      await isAtEdge()
      for (const part of ['p', '.danger', '.quiet']) await isIn(page, sheet.locator(`.ubc-menu-ask ${part}`).first())
      await sheet.locator('.quiet').click()
      await expect(sheet).toHaveCount(0)
      expect(await outer()).toBe(from)
      expect(
        await frame.evaluate(() =>
          [document.documentElement, document.body].map((el) => el.getAttribute('style') || ''),
        ),
      ).toEqual(['', ''])
    }
  })

test('a question that comes again, about another thing, keeps the sheet, the focus and the place', async ({ page }) => {
  for (const size of [phone, laptop]) {
    await openPage(page, 'table', size)
    const sent: string[] = []
    page.on('request', (request) => {
      if (request.method() === 'POST') sent.push(request.postData() ?? '')
    })
    const from = await scrolled(page)
    await button(page).click()
    await wait(page)
    await line(page, 'Delete').click()
    for (const [name, asks] of [
      ['Map', 'Delete “Map”?'],
      ['Plan', 'Delete the file?'],
      [long, `Delete “${long}”?`],
    ] as const) {
      await wait(page)
      await page
        .locator('ubc-menu')
        .nth(1)
        .evaluate(
          (el, [name, asks]) => {
            el.setAttribute('about', name)
            el.querySelector<HTMLElement>('li [data-asks]')!.dataset.asks = asks
          },
          [name, asks] as const,
        )
      await settle(page)
      await yes(page).click()
      await expect(panel(page).locator('.ubc-menu-ask p').first()).toHaveText(asks)
      await settle(page)
      expect(await isModal(page)).toBe(size === phone)
      await expect(panel(page)).toHaveCount(1)
      await expect(panel(page).getByRole('heading', { name })).toHaveCount(asks.includes(name) ? 0 : 1)
      await isIn(page, panel(page))
      expect(await seenFocus(page)).toBe('Keep it')
      if (size === phone) expect((await box(panel(page))).bottom).toBe(844)
      expect(await panel(page).evaluate((el) => el.getAnimations().length)).toBe(0)
    }
    expect(sent).toEqual([])
    await keep(page).click()
    await expect(panel(page)).toHaveCount(0)
    expect(await scrolled(page)).toBe(from)
    expect(
      await page.evaluate(() => [document.documentElement, document.body].map((el) => el.getAttribute('style') || '')),
    ).toEqual(['', ''])
    page.removeAllListeners('request')
  }
})

test('on a page that is shorter than the window, the sheet does not cover its button', async ({ page }) => {
  const opener = page.locator('ubc-menu > button')
  const styles = {
    'as it is': '',
    'a margin': 'body { margin: 30px 0 }',
    'a fixed height': 'html, body { height: 100% }',
    'as high as the window': 'body { min-height: 100vh }',
    'in the middle': 'body { display: grid; align-content: center; min-height: 100vh }',
  }
  for (const [name, css] of Object.entries(styles)) {
    await openPage(page, 'booking', [844, 390])
    await addCss(page, css)
    const [before, title] = [await box(opener), await box(page.locator('h1'))]
    await opener.click()
    await wait(page)
    const [now, sheet] = [await box(opener), await box(panel(page))]
    expect(now.bottom, name).toBeLessThanOrEqual(sheet.top)
    expect(now.top, name).toBeGreaterThanOrEqual(0)
    expect(
      Math.abs(now.top - (await box(page.locator('h1'))).top - (before.top - title.top)),
      `${name}: only a scroll moves the page`,
    ).toBeLessThan(1)
    expect(await scrolled(page), name).toBeGreaterThan(0)
    await page.keyboard.press('Escape')
    expect((await box(opener)).top, name).toBe(before.top)
    expect(await page.evaluate(() => document.body.getAttribute('style') || ''), name).toBe('')
  }
  // With room for both, the page stays as it is.
  await openPage(page, 'booking', phone)
  await opener.click()
  await wait(page)
  expect(await page.evaluate(() => document.body.getAttribute('style') || '')).toBe('')
  // The phone turns while the question is open, and back.
  await line(page, 'Cancel the booking').click()
  for (const size of [
    [844, 390],
    [390, 844],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width: size[0], height: size[1] })
    await wait(page)
    expect((await box(opener)).bottom, String(size)).toBeLessThanOrEqual((await box(panel(page))).top)
    expect(await seenFocus(page)).toBe('Keep it')
  }
  await keep(page).click()
  await isIn(page, opener)
  expect(await page.evaluate(() => document.body.getAttribute('style') || '')).toBe('')
})

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  /** Taps the button, and again `ms` later. It says what the second tap was on, and what ran. */
  const twice = async (page: Page, ms: number, y: number, second?: string) => {
    for (let turn = 0; turn < 6; turn++) {
      await openPage(page, 'table', phone)
      await page.evaluate(() => {
        const seen = { taps: [] as number[], on: '', ran: [] as string[] }
        Object.assign(window, { seen })
        addEventListener(
          'pointerdown',
          (event) => {
            seen.taps.push(event.timeStamp)
            seen.on = document.elementFromPoint(event.clientX, event.clientY)!.closest('li') ? 'a line' : 'no line'
          },
          true,
        )
        const ran = (event: Event, part: Element | null | undefined) => {
          if (part) {
            event.preventDefault()
            seen.ran.push(part.textContent!.trim())
          }
        }
        addEventListener('submit', (event) => ran(event, (event as SubmitEvent).submitter))
        addEventListener('click', (event) => ran(event, (event.target as Element).closest('li a')))
      })
      const opener = button(page)
      await opener.evaluate((el, y) => scrollBy({ top: el.getBoundingClientRect().top - y, behavior: 'instant' }), y)
      await settle(page)
      const at = await box(opener)
      const [x, middle] = [at.left + 30, at.top + at.height / 2]
      await page.touchscreen.tap(x, middle)
      await page.waitForTimeout(ms)
      if (second) {
        const other = await box(line(page, second))
        await page.touchscreen.tap(other.left + 40, other.top + 20)
      } else await page.touchscreen.tap(x + 6, middle - 6)
      await page.waitForTimeout(150)
      const { taps, on, ran } = await page.evaluate(
        () => (window as unknown as { seen: { taps: number[]; on: string; ran: string[] } }).seen,
      )
      // A busy computer can be late. Then this was not the tap that the test is about.
      if (taps[1]! - taps[0]! < 500) return { on, ran, isOpen: (await panel(page).count()) === 1 }
    }
    throw new Error('The computer is too busy for two quick taps.')
  }

  test('a second tap on the button does not run the line that came up below the finger, and does not close the sheet', async ({
    page,
  }) => {
    test.slow()
    for (const ms of [60, 200, 320, 450])
      expect(await twice(page, ms, 640), `${ms} ms`).toEqual({ on: 'a line', ran: [], isOpen: true })
    expect(await twice(page, 200, 200), 'above the sheet').toEqual({ on: 'no line', ran: [], isOpen: true })
  })

  test('a quick tap on another line counts, and so does a later tap', async ({ page }) => {
    expect((await twice(page, 200, 300, 'Copy the link')).ran).toEqual(['Copy the link'])
    expect((await twice(page, 60, 640)).isOpen).toBe(true)
    await wait(page)
    const { left, top } = await box(line(page, 'Copy the link'))
    await page.touchscreen.tap(left + 40, top + 20)
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { seen: { ran: string[] } }).seen.ran))
      .toEqual(['Copy the link'])
  })
})
