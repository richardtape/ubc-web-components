import { expect, test, type Page } from '@playwright/test'
import { adjust, axe, listen, settle, sideways, tooSmall } from './pages.ts'
import { extrasReady, open } from './open.ts'

// The layout "strip" of ubc-menu: the actions unfold in the page, below the row or the thing.

const menu = (id: string, about = 'Ice core data', attributes = '') => `
  <form method="post" action="/files/${id}" id="${id}">
    <ubc-menu about="${about}" layout="strip" ${attributes}><details><summary>Actions</summary><ul>
      <li><a href="/files/${id}/rename">Rename</a></li>
      <li><button name="action" value="copy">Copy the link</button></li>
      <li><a href="/files/${id}/replace">Replace the file</a></li>
      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
      <li><button name="action" value="delete" data-asks="Delete “${about}”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
    </ul></details></ubc-menu>
  </form>`
const long = 'Questions for the seminar on water vapour, clouds and the energy balance of the Earth'
const row = (
  at: number,
  name: string,
  attributes = '',
  more = 0,
) => `<tr id="row${at}"><th scope="row">${name}</th><td>PDF</td>${'<td>January 11, at noon</td>'.repeat(more)}
  <td><a href="/files/f${at}">Open</a> ${menu(`f${at}`, name, attributes)}</td></tr>`
const table = (
  names: string[],
  { attributes = '', of = 'sortable filter', more = 0 } = {},
) => `<ubc-table ${of}><table><caption>Files</caption>
  <thead><tr><th scope="col">File</th><th scope="col">Kind</th>${Array.from({ length: more }, (_, i) => `<th scope="col">Added ${i}</th>`).join('')}<th scope="col">Actions</th></tr></thead>
  <tbody>${names.map((name, at) => row(at, name, attributes, more)).join('')}</tbody></table></ubc-table>`
const files = ['Climate feedbacks', 'Ice core data', long, 'Map of field sites']
const post = (attributes = '') =>
  `<article id="post"><h2>Ada Lee</h2><p>I do not see why water vapour is a feedback and not a cause.</p>${menu('p1', 'your post', attributes)}</article>`

/** Room above and below, so the page can scroll. */
const space = '<p class="space">Words</p>'
const sheet = '.space { block-size: 1500px }'

const start = async (page: Page, html: string, { width = 1280, height = 800, css = '' } = {}) => {
  await page.setViewportSize({ width, height })
  await open(page, 'examples/app/smallest.html')
  await page.route(/\/files\//, (route) => route.fulfill({ status: 204 }))
  await adjust(page, sheet + css)
  await page.evaluate((html) => {
    document.body.innerHTML = `<main><h1 tabindex="-1">Files</h1>${html}</main>`
  }, html)
  await extrasReady(page)
  await settle(page)
  await settle(page)
}
const button = (page: Page, id = 'f1') => page.locator(`#${id} ubc-menu > button`)
const panel = (page: Page, id = 'f1') => page.locator(`#${id} .ubc-menu-panel`)
const top = (page: Page, selector: string) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().top)
const ask = async (page: Page, id = 'f1') => {
  await panel(page, id).locator('[data-asks]').click()
  await expect(panel(page, id).getByRole('button', { name: 'Keep it' })).toBeFocused()
  await settle(page)
}
const closed = (page: Page) => expect(page.locator('.ubc-menu-panel:visible')).toHaveCount(0)
/** The place of a part once nothing moves. */
const still = (page: Page) =>
  page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((each) => each.finished.catch(() => {})))
    let [last, same] = [-1, 0]
    while (same < 4) {
      await new Promise((done) => requestAnimationFrame(done))
      same = scrollY === last ? same + 1 : 0
      last = scrollY
    }
  })

/** What is wrong with an open strip: it covers words, is cut, or is not below its thing. */
const faults = (page: Page, id: string) =>
  page.locator(`#${id} .ubc-menu-panel`).evaluate((panel) => {
    const found: string[] = []
    const thing =
      (panel.matches('[data-row]') && (panel as HTMLElement).offsetParent) ||
      (panel.closest('td, article, li:not(ubc-menu li)') ?? panel.closest('form')!)
    const [strip, all] = [panel.getBoundingClientRect(), thing.getBoundingClientRect()]
    if (Math.abs(strip.bottom - all.bottom) > (panel.matches('[data-row]') ? 2 : 40))
      found.push('the strip is not at the end of the thing')
    if (strip.top < panel.previousElementSibling!.getBoundingClientRect().bottom - 1)
      found.push('the strip covers its button')
    // Where the line above the thing is.
    const menu = panel.parentElement!
    const inset = parseFloat(getComputedStyle(menu, '::after').top)
    let around: Element | null = menu
    while (around && getComputedStyle(around).position === 'static') around = around.parentElement
    const line = around!.getBoundingClientRect().top + inset
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement!
      const words = walker.currentNode.textContent!.trim()
      if (!words || !parent.checkVisibility() || parent.closest('.voice, .ubc-menu-word')) continue
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      for (const { top, bottom, left, right } of range.getClientRects()) {
        if (
          panel.contains(parent)
            ? top < strip.top - 1 || bottom > strip.bottom + 1
            : top < strip.bottom - 1 && bottom > strip.top + 1 && left < strip.right - 1 && right > strip.left + 1
        )
          found.push(`${words}: over other words`)
        if (top < line && bottom > line + 2 && right > all.left && left < all.right)
          found.push(`${words}: under the line`)
        if (panel.contains(parent) && (left < 0 || right > innerWidth)) found.push(`${words}: cut`)
      }
    }
    for (const each of panel.querySelectorAll<HTMLElement>('a, button'))
      if (each.checkVisibility() && (each.offsetHeight < 44 || each.offsetWidth < 44))
        found.push(`${each.textContent}: small`)
    return found
  })
const inSight = (page: Page) =>
  page.evaluate(() => {
    const { top, bottom, left, right } = document.activeElement!.getBoundingClientRect()
    return top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth
  })

test('every state is as in the drawing: a table, a post, dots, on a laptop and on a phone', async ({ page }) => {
  const said = listen(page)
  for (const width of [1280, 390])
    for (const [html, id] of [
      [table(files), 'f2'],
      [table(files, { attributes: 'button="dots"' }), 'f1'],
      [post(), 'p1'],
      [menu('b1', 'your booking'), 'b1'],
    ] as const) {
      const what = `${id}, ${width}`
      await start(page, html, { width })
      await expect(panel(page, id), what).toBeHidden()
      await button(page, id).click()
      await still(page)
      expect(await faults(page, id), what).toEqual([])
      const lines = await panel(page, id)
        .locator('li')
        .evaluateAll((all) => all.map((each) => Math.round(each.getBoundingClientRect().top)))
      expect(new Set(lines).size, `${what}: one line on a laptop, a list on a phone`).toBe(width === 1280 ? 1 : 5)
      // The thing and its strip are between two lines. Colour does not say it alone.
      const edges = await page.locator(`#${id} ubc-menu`).evaluate((el) => {
        const { position, borderTopWidth, borderBottomWidth, height } = getComputedStyle(el, '::after')
        const thing = el.closest<HTMLElement>('tr, article') ?? (el as HTMLElement)
        return {
          position,
          borderTopWidth,
          borderBottomWidth,
          isWhole: Math.abs(parseFloat(height) - thing.clientHeight) < 12,
        }
      })
      expect(edges, what).toEqual({
        position: 'absolute',
        borderTopWidth: '2px',
        borderBottomWidth: '2px',
        isWhole: true,
      })
      await ask(page, id)
      expect(await faults(page, id), what).toEqual([])
      // The question has no gap in it, and none below it.
      const gaps = await panel(page, id)
        .locator('.ubc-menu-ask')
        .evaluate((el) => {
          const parts = [...el.children]
            .filter((each) => each.checkVisibility())
            .map((each) => each.getBoundingClientRect())
            .sort((a, b) => a.top - b.top)
          return Math.max(
            ...parts.slice(1).map((each, i) => each.top - parts[i]!.bottom),
            el.closest('.ubc-menu-panel')!.getBoundingClientRect().bottom - parts.at(-1)!.bottom,
          )
        })
      expect(gaps, what).toBeLessThan(26)
      await page.keyboard.press('Escape')
      await closed(page)
      await expect(button(page, id)).toBeFocused()
    }
  expect(said).toEqual([])
})

test('after Delete, the row goes and no strip stays', async ({ page }) => {
  await start(page, table(files))
  await page.evaluate(() =>
    addEventListener('submit', (event) => {
      event.preventDefault()
      document.body.dataset.asked = String(new FormData(event.target as HTMLFormElement, event.submitter).get('asked'))
      ;(event.target as Element).closest('tr')!.remove()
    }),
  )
  await button(page).click()
  await ask(page)
  await page.waitForTimeout(700) // until yes counts
  await panel(page).locator('.danger').click()
  await expect(page.locator('body')).toHaveAttribute('data-asked', 'yes')
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await closed(page)
  expect(await page.locator('tr[style*="p"], td[style*="p"], th[style*="p"]').count()).toBe(0)
})

test('a keyboard alone opens, acts, asks and closes, and the focus is always in sight', async ({ page }) => {
  for (const [width, height] of [
    [1280, 500],
    [320, 480],
  ] as const) {
    await start(page, space + table(files) + space, { width, height })
    await button(page).evaluate((el) => {
      // at the bottom edge
      scrollBy({ top: el.getBoundingClientRect().bottom + 8 - innerHeight, behavior: 'instant' })
      ;(el as HTMLElement).focus({ preventScroll: true })
    })
    await page.keyboard.press('Enter')
    await still(page)
    await expect(button(page)).toBeFocused()
    expect(await inSight(page)).toBe(true)
    const [strip, high] = await panel(page).evaluate((el) => [el.getBoundingClientRect().bottom, innerHeight])
    expect(strip).toBeLessThanOrEqual(high!)
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowDown')
      await still(page)
      expect(await inSight(page)).toBe(true)
    }
    await expect(panel(page).locator('[data-asks]')).toBeFocused()
    await page.keyboard.press('Enter')
    await still(page)
    await expect(panel(page).getByRole('button', { name: 'Keep it' })).toBeFocused()
    expect(await inSight(page)).toBe(true)
    expect(
      await panel(page)
        .locator('.ubc-menu-ask p')
        .first()
        .evaluate((el) => el.getBoundingClientRect().top),
    ).toBeGreaterThanOrEqual(0)
    await page.keyboard.press('Enter')
    await closed(page)
    await expect(button(page)).toBeFocused()
    await still(page)
    expect(await inSight(page)).toBe(true)
  }
})

const narrow = {
  '200% text': ':root { font-size: 200% }',
  'wide spacing':
    '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
}
test('320 px, 200% text, wide spacing, right to left: nothing is cut, 44 px', async ({ page }) => {
  test.slow()
  for (const [name, css] of Object.entries({ plain: '', ...narrow }))
    for (const direction of ['ltr', 'rtl'])
      for (const [html, id] of [
        [table(files), 'f2'],
        [post(), 'p1'],
      ] as const) {
        const what = `${name}, ${direction}, ${id}`
        await start(page, html, { width: 320, height: 640, css })
        await page.evaluate((direction) => {
          document.documentElement.dir = direction
        }, direction)
        await settle(page)
        await button(page, id).click()
        await still(page)
        expect(await faults(page, id), what).toEqual([])
        expect(await sideways(page), what).toBe(0)
        await ask(page, id)
        await still(page)
        expect(await faults(page, id), what).toEqual([])
        expect(await inSight(page), what).toBe(true)
        expect(await sideways(page), what).toBe(0)
        expect(await tooSmall(page), what).toEqual([])
      }
})

test('axe finds nothing: light, dark and forced colours, with the list and the question', async ({ page }) => {
  for (const media of [{ colorScheme: 'light' }, { colorScheme: 'dark' }, { forcedColors: 'active' }] as const)
    for (const width of [1280, 390]) {
      await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', ...media })
      await start(page, table(files) + post(), { width })
      await button(page).click()
      await still(page)
      expect(await axe(page)).toEqual([])
      await ask(page)
      await still(page)
      expect(await axe(page)).toEqual([])
    }
})

test('it works in a dialog, in a box that scrolls, and in the shadow root of an app', async ({ page }) => {
  for (const place of ['dialog', 'box', 'root'] as const) {
    const inside = `${space}${table(files)}${space}`
    await start(
      page,
      place === 'dialog'
        ? `<dialog aria-label="Files">${inside}</dialog>`
        : `<div id="box">${place === 'box' ? inside : ''}</div>`,
      { css: '#box { block-size: 400px; overflow: auto } dialog { block-size: 400px; overflow: auto }' },
    )
    await page.evaluate(
      ([place, inside, sheet]) => {
        document.querySelector('dialog')?.showModal()
        if (place !== 'root') return
        const root = document.querySelector('#box')!.attachShadow({ mode: 'open' })
        const own = new CSSStyleSheet()
        own.replaceSync(sheet!)
        root.adoptedStyleSheets = [own]
        root.innerHTML = inside!
        return import('/ui/menu.js' as string).then(() => {}) // the core does not look in the shadow root of an app
      },
      [place, inside, sheet],
    )
    await settle(page)
    await settle(page)
    await button(page, 'f3').evaluate((el) => {
      el.scrollIntoView({ block: 'end', behavior: 'instant' })
    })
    await button(page, 'f3').click()
    await still(page)
    const seen = await panel(page, 'f3').evaluate((panel) => {
      const box = document.querySelector('dialog, #box')!.getBoundingClientRect()
      const [strip, button] = [panel.getBoundingClientRect(), panel.previousElementSibling!.getBoundingClientRect()]
      return {
        strip: strip.bottom <= box.bottom && strip.height >= 44,
        button: button.top >= box.top,
        below: strip.top >= button.bottom - 12,
      }
    })
    expect(seen, place).toEqual({ strip: true, button: true, below: true })
    // An app can have no theme.css in its shadow root.
    await ask(page, 'f3')
    await expect(panel(page, 'f3').locator('ul, .ubc-menu-head').filter({ visible: true }), place).toHaveCount(0)
    await page.keyboard.press('Escape')
    // One closes above the other, and the pressed one stays.
    await button(page, 'f1').click()
    await still(page)
    const before = (await button(page, 'f3').boundingBox())!.y
    await button(page, 'f3').click()
    await expect(panel(page, 'f3')).toBeVisible()
    await still(page)
    const after = (await button(page, 'f3').boundingBox())!.y
    // It moves only to show the strip, and never down.
    expect(after, place).toBeLessThanOrEqual(before + 1)
  }
})

test('less motion: nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page, space + table(files) + space, { height: 500 })
  await button(page).evaluate((el) => {
    scrollBy({ top: el.getBoundingClientRect().bottom + 8 - innerHeight, behavior: 'instant' })
  })
  const seen = await button(page).evaluate(async (el) => {
    ;(el as HTMLElement).click()
    const [first, count] = [scrollY, document.getAnimations().length]
    await new Promise((done) => setTimeout(done, 300))
    return {
      count,
      moved: scrollY - first,
      isShown: el.nextElementSibling!.getBoundingClientRect().bottom <= innerHeight,
    }
  })
  expect(seen).toEqual({ count: 0, moved: 0, isShown: true })
})

test('the pressed button does not move, when the page can scroll', async ({ page }) => {
  const slow = 'td, th, tr, article { transition: all 0.3s }'
  for (const [width, html, css] of [
    [1280, table(files), ''],
    [1280, table(files), slow],
    [390, table(files), ''],
    [390, table(files), slow],
    [1280, post() + menu('f1') + menu('f3'), ''],
  ] as const) {
    await start(page, space + html + space, { width, height: 1000, css })
    await still(page) // the table became blocks, slowly
    await button(page).evaluate((el) => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
    /** Presses, and gives how far the pressed thing moved: at once, and later. */
    const press = async (selector: string) => {
      // Not at the edge of the window: there the page scrolls to show the strip.
      await page.locator(selector).evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect()
        if (top < 60 || bottom > innerHeight - 340) el.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
      const before = await top(page, selector)
      await page.locator(selector).click()
      const now = await top(page, selector)
      await still(page)
      return Math.max(Math.abs(now - before), Math.abs((await top(page, selector)) - before))
    }
    const [one, three] = ['#f1 ubc-menu > button', '#f3 ubc-menu > button']
    expect(await press(one), 'it opens').toBeLessThan(1)
    expect(await press(one), 'it closes').toBeLessThan(1)
    await press(one)
    expect(await press(three), 'another below opens').toBeLessThan(1)
    expect(await press(one), 'another above opens').toBeLessThan(1)
    await page.evaluate(() => {
      const other = document.createElement('button')
      other.id = 'other'
      other.textContent = 'Other'
      document.querySelectorAll('.space')[1]!.prepend(other)
    })
    expect(await press('#other'), 'a control below').toBeLessThan(1)
    await closed(page)
    // The focus can be below the strip. Then Escape leaves it there, and that part stays.
    await press(one)
    await page.locator('#other').evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }))
    const before = await top(page, '#other')
    await page.keyboard.press('Escape')
    await closed(page)
    await still(page)
    await expect(page.locator('#other')).toBeFocused()
    expect(Math.abs((await top(page, '#other')) - before), 'Escape').toBeLessThan(1)
  }
})

test('a double press and a quick second press on Delete delete nothing, on a phone and on a laptop', async ({
  page,
}) => {
  const few = (html: string) =>
    html.replace(/<li><button name="action" value="copy"[^]*?(?=<li><button name="action" value="delete")/, '')
  for (const width of [390, 1280])
    for (const [html, id] of [
      [table(files), 'f1'],
      [post(), 'p1'],
      [few(post()), 'p1'],
    ] as const) {
      await start(page, html, { width })
      await page.evaluate(() =>
        addEventListener('submit', (event) => {
          event.preventDefault()
          document.body.dataset.sent = 'yes'
        }),
      )
      for (const press of ['double', 'quick'] as const) {
        await button(page, id).click()
        await still(page)
        const at = (await panel(page, id).locator('[data-asks]').boundingBox())!
        for (const part of [0.1, 0.5, 0.9]) {
          const [x, y] = [at.x + at.width / 2, at.y + at.height * part]
          if (press === 'double') await page.mouse.dblclick(x, y)
          else {
            await page.mouse.click(x, y)
            await page.mouse.click(x, y)
          }
          await still(page)
          await page.keyboard.press('Escape')
          await closed(page)
          await button(page, id).click()
          await still(page)
        }
        await button(page, id).click()
        await closed(page)
      }
      await expect(page.locator('body'), `${width} ${id}`).not.toHaveAttribute('data-sent')
    }
})

test('no empty space stays after it closes', async ({ page }) => {
  for (const width of [1280, 390])
    for (const [html, ids] of [
      [table(files), ['f0', 'f1', 'f2']],
      [post(), ['p1']],
      [`${menu('f0')}${menu('f1')}`, ['f0', 'f1']],
    ] as const) {
      await start(page, html, { width })
      const look = () =>
        page.evaluate(() =>
          [
            document.querySelector('main')!.getBoundingClientRect().height,
            ...[...document.querySelectorAll('tr')].map((each) => each.getBoundingClientRect().height),
          ].map(Math.round),
        )
      const before = await look()
      for (const id of ids) await button(page, id).click() // at the top of the page, each closes the one before
      await ask(page, ids.at(-1))
      expect(await look()).not.toEqual(before)
      await page.keyboard.press('Escape')
      await closed(page)
      await settle(page)
      expect(await look()).toEqual(before)
      expect(
        await page
          .locator('main :is(tr, td, th, article, .ubc-menu-panel)')
          .evaluateAll((all) => all.filter((each) => (each as HTMLElement).style.length).length),
      ).toBe(0)
    }
})

test('the row makes room, and in a wide table the strip is as wide as the part in sight', async ({ page }) => {
  for (const direction of ['ltr', 'rtl'])
    for (const width of [1000, 390]) {
      await start(page, table(files, { of: 'wide', more: 12 }), { width })
      await page.evaluate((direction) => {
        document.documentElement.dir = direction
      }, direction)
      await settle(page)
      const box = page.locator('ubc-table .box')
      const look = () =>
        page.evaluate(() => {
          const box = document.querySelector('ubc-table')!.shadowRoot!.querySelector('.box')!.getBoundingClientRect()
          const lines = [...document.querySelectorAll('#f2 :is(li, .ubc-menu-ask > *)')]
            .filter((each) => each.checkVisibility())
            .map((each) => each.getBoundingClientRect())
          const strip = document.querySelector('#f2 .ubc-menu-panel > :not([hidden])')!.getBoundingClientRect()
          const next = document.querySelector('#row3')!.getBoundingClientRect()
          // What a person would press at this place.
          const at = lines.map(({ left, top, width, height }) =>
            Boolean(document.elementFromPoint(left + width / 2, top + height / 2)?.closest('#f2 .ubc-menu-panel')),
          )
          return {
            left: Math.abs(strip.left - box.left) < 2,
            right: Math.abs(strip.right - box.right) < 2,
            isIn:
              lines.length > 2 &&
              lines.every(
                (each) => each.left >= box.left - 1 && each.right <= box.right + 1 && each.bottom <= next.top + 1,
              ),
            isOver:
              at.every(Boolean) &&
              Boolean(
                document.elementFromPoint(box.left + 4, strip.top + strip.height / 2)?.closest('#f2 .ubc-menu-panel'),
              ),
          }
        })
      const good = { left: true, right: true, isIn: true, isOver: true }
      const wide = await page.locator('table').evaluate((el) => (el as HTMLElement).offsetWidth)
      await box.evaluate(
        (el, sign) => {
          el.scrollLeft = sign * 99999
        },
        direction === 'rtl' ? -1 : 1,
      )
      await button(page, 'f2').click()
      await still(page)
      expect(await look()).toEqual(good)
      expect(await page.locator('table').evaluate((el) => (el as HTMLElement).offsetWidth)).toBe(wide)
      const words = await page.locator('#row2 > th').evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect().bottom
      })
      expect((await panel(page, 'f2').boundingBox())!.y).toBeGreaterThanOrEqual(words)
      await box.evaluate((el) => {
        el.scrollLeft = 0
      })
      await settle(page)
      expect(await look()).toEqual(good)
      await ask(page, 'f2')
      expect(await look()).toEqual(good)
      await page.setViewportSize({ width: width - 60, height: 800 })
      await settle(page)
      await settle(page)
      expect(await look()).toEqual(good)
    }
})

test('the styles of an app for its cells do not put the strip over words', async ({ page }) => {
  for (const css of [
    'td, th { padding: 2rem; vertical-align: middle }',
    'td, th { padding: 1px; vertical-align: bottom } tr { height: 90px }',
    '.table-scroll { max-inline-size: 700px }',
  ]) {
    await start(
      page,
      table(files, { of: '' }).replaceAll('ubc-table', 'div').replace('<div', '<div class="table-scroll"'),
      { css },
    )
    for (const id of ['f0', 'f2']) {
      const before = await button(page, id).boundingBox()
      await button(page, id).click()
      await still(page)
      expect(await faults(page, id), css).toEqual([])
      if (id === 'f0') expect((await button(page, id).boundingBox())!.y, css).toBeCloseTo(before!.y, 0)
    }
  }
})

test('the room follows when the strip gets higher', async ({ page }) => {
  await start(page, table(files))
  await button(page).click()
  await still(page) // the first look of the observer is over
  await panel(page)
    .locator('li a')
    .first()
    .evaluate((el) => {
      el.textContent = 'Rename this file and tell each person who has it '.repeat(8)
    })
  await settle(page)
  await settle(page)
  expect(await faults(page, 'f1')).toEqual([])
})

test('beside a heading, the strip is not as narrow as its button', async ({ page }) => {
  await start(page, `<article id="post"><header><h2>Ada Lee</h2>${menu('p1', 'your post')}</header></article>`, {
    css: 'header { display: flex; justify-content: space-between }',
  })
  await button(page, 'p1').click()
  expect((await panel(page, 'p1').boundingBox())!.width).toBeGreaterThan(300)
})

test('a header of the app that stays does not cover the button or the question', async ({ page }) => {
  await start(page, `<div id="bar">Bar</div>${space}${table(files)}${space}`, {
    width: 390,
    height: 340,
    css: 'html { scroll-padding-block-start: 60px } #bar { position: fixed; inset: 0 0 auto; block-size: 60px }',
  })
  await button(page).evaluate((el) => {
    scrollBy({ top: el.getBoundingClientRect().top - 285, behavior: 'instant' })
  })
  await button(page).click()
  await still(page)
  expect(await top(page, '#f1 ubc-menu > button')).toBeGreaterThanOrEqual(60)
  await page.evaluate(() => {
    scrollBy({ top: document.querySelector('#f1 [data-asks]')!.getBoundingClientRect().top - 100, behavior: 'instant' })
  }) // the list is long, and Delete is at the top of the window
  await ask(page)
  await still(page)
  expect(await top(page, '#ubc-menu-asks')).toBeGreaterThanOrEqual(60)
})

test('200 rows: opening one takes under 100 ms', async ({ page }) => {
  await start(page, table(Array.from({ length: 200 }, (_, i) => `File ${i}`)))
  const times = await page.evaluate(async () => {
    const all: number[] = []
    for (const id of ['f100', 'f3', 'f150', 'f60']) {
      const from = performance.now()
      document.querySelector<HTMLElement>(`#${id} ubc-menu > button`)!.click()
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      all.push(performance.now() - from)
    }
    return all.sort((a, b) => a - b)
  })
  await expect(panel(page, 'f60')).toBeVisible()
  expect(times[1]).toBeLessThan(100)
})

/** The parts with a style or a mark that the menu wrote. */
const written = (page: Page) =>
  page
    .locator('main :is(tr, td, th, form, article), main ubc-menu')
    .evaluateAll((all) =>
      all.filter((each) => each.matches('[style], [data-ubc-strip]')).map((each) => each.outerHTML.slice(0, 80)),
    )

test('a position of the app between the row and its strip does not make it narrow, and it covers nothing', async ({
  page,
}) => {
  test.slow()
  const plain = [
    'form { position: relative }',
    'td { position: relative }',
    'td, form, ubc-menu { position: relative }',
  ]
  // Here the strip cannot leave its cell, so it is in the flow of the cell.
  const held = [
    'td:last-child { position: sticky; inset-inline-end: 0 }',
    'form { transform: translateX(0) }',
    'form { position: relative !important }',
    'tr { position: static !important }',
  ]
  for (const width of [1280, 390])
    for (const css of [...plain, ...held]) {
      const what = `${css} ${width}`
      await start(page, table(files), { width, css })
      for (const id of ['f1', 'f2']) {
        await button(page, id).click()
        await still(page)
        expect(await faults(page, id), what).toEqual([])
        const { strip, row } = await panel(page, id).evaluate((el) => ({
          strip: el.getBoundingClientRect().width,
          row: el.closest('tr')!.getBoundingClientRect().width,
        }))
        if (plain.includes(css)) expect(strip, what).toBeGreaterThan(row - 3)
        else expect(strip, what).toBeGreaterThan(90)
        await ask(page, id)
        await still(page)
        expect(await faults(page, id), what).toEqual([])
        await page.keyboard.press('Escape')
        await closed(page)
        expect(await written(page), what).toEqual([])
      }
    }
})

test('in a cell that stays at the edge, the button stays where it is', async ({ page }) => {
  await start(page, table(files, { of: 'wide', more: 12 }), {
    width: 800,
    css: 'td:last-child { position: sticky; inset-inline-end: 0; background: white }',
  })
  const place = () =>
    button(page, 'f2').evaluate((el) => {
      const { left, top } = el.getBoundingClientRect()
      return [Math.round(left), Math.round(top)]
    })
  const before = await place()
  expect(before[0]).toBeLessThan(800)
  await button(page, 'f2').click()
  await still(page)
  expect(await place()).toEqual(before)
  // The words of the other columns go under this cell, as before it opened.
  expect((await faults(page, 'f2')).filter((each) => !each.startsWith('January'))).toEqual([])
})

test('the page behind a dialog, or behind a part that stays, does not scroll', async ({ page }) => {
  for (const css of ['', '#bar { position: fixed; inset: auto 0 0 }']) {
    await start(
      page,
      `${space}<${css ? 'div id="bar"' : 'dialog aria-label="A file"'}>${menu('f1')}</${css ? 'div' : 'dialog'}>${space}`,
      { height: 500, css },
    )
    await page.evaluate(() => {
      document.querySelector('dialog')?.showModal()
      scrollTo({ top: 600, behavior: 'instant' })
    })
    await button(page).click()
    await still(page)
    expect(await page.evaluate(() => scrollY)).toBe(600)
    await ask(page)
    await still(page)
    expect(await page.evaluate(() => scrollY)).toBe(600)
    await button(page).click()
    await closed(page)
    await still(page)
    expect(await page.evaluate(() => scrollY)).toBe(600)
  }
})

test('merged cells and new cells: the strip covers no words', async ({ page }) => {
  const last = (id: string) => `<td>${menu(id)}</td>`
  const tall = `<br>Words of a high cell`.repeat(6)
  const shapes: [string, string][] = [
    [
      'a cell of an earlier row ends here',
      `<tr><th scope="row" rowspan="2">Week 3${tall}</th><td>One</td>${last('f0')}</tr><tr><td>Two</td>${last('f1')}</tr>`,
    ],
    [
      'a cell goes on below, in the middle',
      `<tr><th scope="row" rowspan="3">Week 3${tall}</th><td>One</td>${last('f0')}</tr><tr><td>Two</td>${last('f1')}</tr><tr><td>Three</td>${last('f2')}</tr>`,
    ],
    [
      'a cell goes on to the end',
      `<tr><td>One</td>${last('f0')}<th scope="row" rowspan="0">Week 3${tall}</th></tr><tr><td>Two</td>${last('f1')}</tr><tr><td>Three</td>${last('f2')}</tr>`,
    ],
    [
      'the cell of the menu is merged',
      `<tr><th scope="row">One${tall}</th><td rowspan="2">${menu('f1')}</td></tr><tr><th scope="row">Two</th></tr>`,
    ],
  ]
  for (const align of ['top', 'middle', 'bottom'])
    for (const [what, rows] of shapes)
      for (const id of ['f0', 'f1', 'f2'].filter((id) => rows.includes(`id="${id}"`))) {
        await start(page, `<table><tbody>${rows}</tbody></table>`, { css: `td, th { vertical-align: ${align} }` })
        await button(page, id).click()
        await still(page)
        expect(await faults(page, id), `${what}, ${align}, ${id}`).toEqual([])
        await page.keyboard.press('Escape')
        await closed(page)
        expect(await written(page), what).toEqual([])
      }
  await start(page, table(files))
  await button(page).click()
  await still(page)
  await page.locator('#row1 th').evaluate((el) => {
    // no higher than the row and its strip
    const cell = document.createElement('th')
    cell.scope = 'row'
    cell.append('One', document.createElement('br'), 'Two', document.createElement('br'), 'Three')
    el.replaceWith(cell)
  })
  await still(page)
  expect(await faults(page, 'f1')).toEqual([])
  await page.keyboard.press('Escape')
  await closed(page)
  expect(await written(page)).toEqual([])
})

test('an app that writes its own styles on the open row keeps them, and the strip stays right', async ({ page }) => {
  for (const [width, parts] of [
    [1280, '#row1, #row1 > *'],
    [1280, '#row1 > *'],
    [390, '#row1, #row1 > *'],
  ] as const) {
    await start(page, table(files), { width, css: 'td, th { vertical-align: middle }' })
    await button(page).click()
    await still(page)
    await page.evaluate((parts) => {
      for (const each of document.querySelectorAll<HTMLElement>(parts)) each.style.cssText = 'color: green'
    }, parts)
    await still(page)
    expect(await faults(page, 'f1')).toEqual([])
    const { strip, row } = await panel(page).evaluate((el) => ({
      strip: el.getBoundingClientRect().width,
      row: el.closest('tr')!.getBoundingClientRect().width,
    }))
    expect(strip).toBeGreaterThan(row - 3)
    await page.keyboard.press('Escape')
    await closed(page)
    expect(await page.locator('#row1 > th').evaluate((el) => (el as HTMLElement).style.cssText)).toBe('color: green;')
  }
})

test('a copy of an open row, table or post has no empty room', async ({ page }) => {
  for (const width of [1280, 390])
    for (const [html, id, whole] of [
      [table(files), 'f1', '#row1'],
      [table(files), 'f1', 'ubc-table'],
      [post(), 'p1', 'article'],
    ] as const) {
      const what = `${whole} ${width}`
      await start(page, html, { width })
      await page
        .locator('#row1 th, article')
        .first()
        .evaluate((el) => {
          ;(el as HTMLElement).style.paddingBlockEnd = '20px'
        })
      const size = (at: number) =>
        page
          .locator(whole)
          .nth(at)
          .evaluate((el) => Math.round(el.getBoundingClientRect().height))
      const before = await size(0)
      await button(page, id).click()
      await still(page)
      const open = await size(0)
      await page.locator(whole).evaluate((el) => {
        el.after(el.cloneNode(true))
      })
      await settle(page)
      await page
        .locator(whole)
        .first()
        .evaluate((el) => {
          el.nextElementSibling!.replaceWith(el.cloneNode(true))
        }) // a second copy
      await settle(page)
      await still(page)
      expect(await size(1), what).toBe(before)
      expect(await size(0), what).toBe(open) // the open one keeps its room
      const styles = await page
        .locator(whole)
        .nth(1)
        .evaluate((el) =>
          [el, ...el.querySelectorAll('tr, td, th, form')]
            .map((each) => (each as HTMLElement).style.cssText)
            .filter(Boolean),
        )
      expect(styles, what).toEqual(['padding-block-end: 20px;'])
      await page.keyboard.press('Escape')
      await closed(page)
      expect(await size(0), what).toBe(before)
      expect(await page.locator('[data-ubc-strip]').count()).toBe(0)
    }
})

test('the lines between the cells do not go through the strip, and it has the colour of its row', async ({ page }) => {
  for (const id of ['f1', 'f2']) {
    await start(page, table(files), { css: 'td, th { border: 2px solid red }' })
    await button(page, id).click()
    await still(page)
    const { data, wide } = await page.evaluate(
      async ([shot, left, top, width, height]) => {
        const picture = await createImageBitmap(
          new Blob([Uint8Array.from(atob(shot as string), (each) => each.charCodeAt(0))]),
        )
        const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
        canvas.drawImage(picture, 0, 0)
        const row = canvas.getImageData((left as number) + 4, (top as number) - 6, 1, 1).data // in the padding of the name
        const line = canvas.getImageData(left as number, (top as number) + 6, width as number, 1).data // above the words
        return { data: line.reduce((most, each, i) => Math.max(most, Math.abs(each - row[i % 4]!)), 0), wide: height }
      },
      await (async () => {
        const { x, y, width, height } = (await panel(page, id).boundingBox())!
        return [
          (await page.screenshot()).toString('base64'),
          Math.round(x) + 4,
          Math.round(y),
          Math.round(width) - 8,
          height,
        ] as const
      })(),
    )
    expect(wide).toBeGreaterThan(40)
    expect(data, id).toBeLessThan(4) // a mixed colour is not the same in each point
  }
})

test('a bar of the app at the bottom of the window does not cover the strip', async ({ page }) => {
  await start(page, `<div id="bar">Bar</div>${space}${table(files)}${space}`, {
    height: 600,
    css: 'html { scroll-padding-block-end: 60px } #bar { position: fixed; inset: auto 0 0; block-size: 60px }',
  })
  await button(page).evaluate((el) => {
    scrollBy({ top: el.getBoundingClientRect().bottom - 530, behavior: 'instant' })
  })
  await button(page).click()
  await still(page)
  expect(await panel(page).evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(540)
})

test('the row follows when the window or the styles change, and the browser reports no loop', async ({ page }) => {
  await start(page, table(files, { of: 'wide', more: 12 }), { width: 1000 })
  await page.evaluate(() =>
    addEventListener('error', (event) => {
      document.body.dataset.error = event.message
    }),
  )
  await button(page).click()
  await still(page)
  await page.setViewportSize({ width: 420, height: 800 }) // one line becomes a list
  await still(page)
  expect(await panel(page).evaluate((el) => (el as HTMLElement).offsetHeight)).toBeGreaterThan(150)
  expect(await faults(page, 'f1')).toEqual([])
  await start(page, table(files))
  await page.evaluate(() =>
    addEventListener('error', (event) => {
      document.body.dataset.error = event.message
    }),
  )
  await button(page).click()
  await still(page)
  await page.evaluate(() => {
    const own = new CSSStyleSheet()
    own.replaceSync('.ubc-menu-panel li { padding-block: 40px !important }')
    document.adoptedStyleSheets.push(own)
  })
  await still(page)
  expect(await faults(page, 'f1')).toEqual([])
  await expect(page.locator('body')).not.toHaveAttribute('data-error')
})

test('a cell that is as narrow as three dots still has a strip to read', async ({ page }) => {
  await start(
    page,
    table(files, { of: '', attributes: 'button="dots"' })
      .replaceAll('ubc-table', 'div')
      .replaceAll('Actions</th>', '</th>')
      .replace(/<a href="[^"]*">Open<\/a>/g, ''),
    { css: 'form { transform: translateX(0) }' },
  )
  await button(page).click()
  await still(page)
  expect(await panel(page).evaluate((el) => (el as HTMLElement).offsetWidth)).toBeGreaterThan(90)
  expect(await faults(page, 'f1')).toEqual([])
})

test('a change just before it closes leaves no room, and the browser reports no loop', async ({ page }) => {
  await start(page, table(files))
  await page.evaluate(() =>
    addEventListener('error', (event) => {
      document.body.dataset.error = event.message
    }),
  )
  const height = () => page.locator('#row1').evaluate((el) => el.getBoundingClientRect().height)
  const before = await height()
  await button(page).click()
  await still(page)
  await panel(page)
    .locator('li a')
    .first()
    .evaluate((el) => {
      el.textContent = 'Rename this file and tell each person who has it '.repeat(8)
    })
  await still(page)
  expect(await height()).toBeGreaterThan(before + 100)
  for (const words of ['Rename', 'Rename this file and tell each person who has it '.repeat(12)]) {
    if (!(await panel(page).isVisible())) await button(page).click()
    await still(page)
    await panel(page)
      .locator('li a')
      .first()
      .evaluate(async (el, words) => {
        el.textContent = words
        // The observer looks at the end of this frame. The menu closes before the next one.
        await new Promise<void>((done) =>
          requestAnimationFrame(() => {
            const { port1, port2 } = new MessageChannel()
            port1.onmessage = () => done()
            port2.postMessage(0)
          }),
        )
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      }, words)
    await closed(page)
    await still(page)
    expect(await height()).toBeCloseTo(before, 0)
    expect(await written(page)).toEqual([])
  }
  await expect(page.locator('body')).not.toHaveAttribute('data-error')
})

test('a part that scrolls around the menu does not stop the page', async ({ page }) => {
  for (const [html, css, id] of [
    [table(files), 'td { overflow: auto }', 'f1'],
    [table(files), 'form { overflow: auto }', 'f1'],
    [table(files), 'ubc-menu { overflow: auto }', 'f1'],
    [post(), 'article { overflow: auto }', 'p1'],
    [
      `<article><h2>Ada Lee</h2><div id="between">${menu('p1', 'your post')}</div></article>`,
      '#between { overflow: auto }',
      'p1',
    ],
  ] as const) {
    await start(page, html, { css })
    await button(page, id).click()
    await still(page)
    await expect(panel(page, id), css).toBeVisible()
    expect(await faults(page, id), css).toEqual([])
    await ask(page, id)
    await page.keyboard.press('Escape')
    await closed(page)
    expect(
      await page
        .locator('main [data-ubc-strip], main :is(tr, td, th, form, article, ubc-menu)[style]:not([style=""])')
        .count(),
      css,
    ).toBe(0)
  }
})

test('in a list, and beside a name, the strip is at the end of the item, and the name stays as it was', async ({
  page,
}) => {
  test.slow()
  const list = `<ul>${files.map((name, at) => `<li class="item" id="item${at}"><strong>${name}</strong> <div class="does">${menu(`f${at}`, name)}</div></li>`).join('')}</ul>`
  const words = '<p>I do not see why water vapour is a feedback and not a cause.</p>'.repeat(9)
  const head = `<article><header class="item" id="item1"><strong>Ada Lee</strong> <div class="does">${menu('f1', 'your post')}</div></header>${words}</article>`
  for (const width of [1280, 390])
    for (const [html, css] of [
      [list, ''],
      [list, '.item { display: flex; justify-content: space-between; align-items: center }'],
      [list, '.item { display: flex } .does { display: flex; gap: 8px }'],
      [list, '.item { display: grid; grid-template-columns: 1fr auto }'],
      [list, '.does { display: inline-block }'],
      [head, '.item { display: flex; justify-content: space-between }'],
      [
        head
          .replace('<article>', '<div>')
          .replace('</article>', '</div>')
          .replace(/<div class="does">([^]*?)<\/div><\/header>/, '$1</header>'),
        '.item { display: flex; justify-content: space-between }',
      ],
    ] as const) {
      const what = `${css} ${width} ${html === list ? 'list' : 'header'}`
      await start(page, html, { width, css })
      const place = () =>
        page.locator('#item1').evaluate((el) =>
          [el, el.querySelector('strong')!, el.querySelector('ubc-menu > button')!].map((each) => {
            const { left, top, width } = each.getBoundingClientRect()
            return [left, top, width].map(Math.round)
          }),
        )
      const before = await place()
      await button(page).click()
      await still(page)
      for (const step of ['list', 'question']) {
        if (step === 'question') await ask(page)
        await still(page)
        expect(await faults(page, 'f1'), `${what} ${step}`).toEqual([])
        expect(await place(), `${what} ${step}`).toEqual(before)
        const { strip, item, gap } = await panel(page).evaluate((el) => {
          const [strip, item] = [el.getBoundingClientRect(), document.querySelector('#item1')!.getBoundingClientRect()]
          return {
            strip: strip.width,
            item: item.width,
            gap: strip.top - el.previousElementSibling!.getBoundingClientRect().bottom,
          }
        })
        expect(strip, what).toBeGreaterThan(item - 3)
        expect(strip, what).toBeLessThan(item + 1)
        expect(gap, `${what}: it is near its button`).toBeLessThan(100)
      }
      expect(await sideways(page), what).toBe(0)
      await page.keyboard.press('Escape')
      await closed(page)
      expect(await page.locator('main [data-ubc-strip], main [style]').count(), what).toBe(0)
    }
})

test('a copy of an open item of a list has no empty room', async ({ page }) => {
  await start(page, `<ul><li class="item">Ice core data ${menu('f1')}</li></ul>`, { css: '.item { display: flex }' })
  const heights = () =>
    page.locator('.item').evaluateAll((all) => all.map((each) => Math.round(each.getBoundingClientRect().height)))
  const [before] = await heights()
  await button(page).click()
  await still(page)
  await page.locator('.item').evaluate((el) => {
    el.after(el.cloneNode(true))
  })
  await still(page)
  expect((await heights())[1]).toBe(before)
})

test('when the styles of the app make blocks of the rows, the menu closes', async ({ page }) => {
  await start(page, table(files, { of: '' }).replaceAll('ubc-table', 'div'), {
    css: '@media (width < 600px) { table, thead, tbody, tr, td, th { display: block } }',
  })
  await button(page).click()
  await still(page)
  await page.setViewportSize({ width: 500, height: 800 })
  await closed(page)
  await expect(button(page)).toHaveAttribute('aria-expanded', 'false')
  expect(await written(page)).toEqual([])
  await button(page).click()
  await still(page)
  expect(await faults(page, 'f1')).toEqual([])
})
