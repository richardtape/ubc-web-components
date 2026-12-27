import { expect, test, type Frame, type Page } from '@playwright/test'
import { settle } from './pages.ts'
import { extrasReady, open } from './open.ts'

// Where the panel of ubc-menu opens: by the part of the page that a person sees, also when the app stands in a tall frame of
// another page, such as a tool in Canvas.

const rows = Array.from(
  { length: 40 },
  (
    _,
    i,
  ) => `<div class="row"><form method="post" action="/files/f${i}"><ubc-menu about="File ${i}" layout="card"><details><summary>Actions</summary><ul>
  <li><a href="#rename">Rename</a></li><li><button name="action" value="copy">Copy the link</button></li><li><button name="action" value="pin">Pin</button></li>
  <li><button name="action" value="delete" data-asks="Delete it?">Delete</button></li></ul></details></ubc-menu></form></div>`,
).join('')
/** 40 rows of 48 px: the app is as high as the frame, 2,000 px. */
const fill = async (place: Page | Frame, html = rows) => {
  await place.evaluate((html) => {
    document.body.innerHTML = `<main>${html}</main>`
    document.body.style.margin = '0'
    for (const row of document.querySelectorAll<HTMLElement>('.row')) row.style.height = '48px'
  }, html)
  await extrasReady(place)
  await settle(place)
}
/** The app in a frame of 2,000 px, 200 px below the top of a page. The window is 700 px high. */
const inFrame = async (page: Page, site: string, html?: string) => {
  await page.setViewportSize({ width: 900, height: 700 })
  await open(page, 'examples/app/smallest.html')
  await page.route(`http://${site}/outer`, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Course</title><body style="margin:0"><div style="height:200px">The course</div>
      <iframe title="The app" src="http://ubc.test/examples/app/smallest.html" style="display:block;border:0;width:800px;height:2000px"></iframe><div style="height:900px"></div>`,
    }),
  )
  await page.goto(`http://${site}/outer`)
  const frame = page.frames()[1]!
  await frame.waitForLoadState()
  await fill(frame, html)
  return frame
}
const button = (place: Page | Frame, row: number) =>
  place.getByRole('button', { name: `Actions for File ${row}`, exact: true })
const panel = (place: Page | Frame) => place.locator('.ubc-menu-panel:popover-open')
/** Scrolls the window until the button of this row is at this height. */
const bring = async (page: Page, place: Page | Frame, row: number, y: number) => {
  const { y: now } = (await button(place, row).boundingBox())!
  await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), now - y)
  await settle(page)
}
/** Opens the menu of a row, and says where it is. All of it must be in the window of the person. */
const openAt = async (page: Page, place: Page | Frame, row: number, y: number) => {
  await bring(page, place, row, y)
  await button(place, row).click()
  await expect(panel(place)).toHaveCSS('opacity', '1')
  const [box, at] = [(await panel(place).boundingBox())!, (await button(place, row).boundingBox())!]
  expect(box.y, 'the top of the panel').toBeGreaterThanOrEqual(0)
  expect(box.y + box.height, 'the end of the panel').toBeLessThanOrEqual(page.viewportSize()!.height)
  await place.locator('body').press('Escape')
  await expect(panel(place)).toHaveCount(0)
  return box.y > at.y ? 'down' : 'up'
}

const places: Record<string, (page: Page) => Promise<Page | Frame>> = {
  'an ordinary page': async (page) => {
    await page.setViewportSize({ width: 900, height: 700 })
    await open(page, 'examples/app/smallest.html')
    await fill(page)
    await page.evaluate(() => {
      document.body.style.padding = '900px 0'
    }) // so each row can be at each height
    return page
  },
  'a tall frame of the same site': (page) => inFrame(page, 'ubc.test'),
  'a tall frame of another site': (page) => inFrame(page, 'course.example'),
}
for (const [name, start] of Object.entries(places)) {
  test(`${name}: the menu opens to the side with room in the window, and chooses again after a scroll`, async ({
    page,
  }) => {
    const place = await start(page)
    if (place === page) {
      expect(await openAt(page, place, 39, 60), 'the last row, near the top of the window').toBe('down')
      expect(await openAt(page, place, 0, 620), 'the first row, near the bottom').toBe('up')
    } else await openAt(page, place, 39, 60) // no panel can go past the end of its frame, so it is beside its button, in sight
    expect(await openAt(page, place, 30, 60), 'a late row, near the top').toBe('down')
    expect(await openAt(page, place, 12, 620), 'a row near the bottom').toBe('up')
    expect(await openAt(page, place, 12, 60), 'the same row, near the top').toBe('down')
    expect(await openAt(page, place, 12, 620), 'and near the bottom again').toBe('up')
  })

  test(`${name}: the menu never shows on one side and then on the other`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }) // a card moves by 4 px when it opens, and that is no other side
    const place = await start(page)
    await bring(page, place, 12, 620)
    await place.evaluate(() => {
      const seen = new Set<string>()
      const look = () => {
        const panel = document.querySelector('.ubc-menu-panel:popover-open')
        if (panel && getComputedStyle(panel).opacity !== '0')
          seen.add(String(Math.round(panel.getBoundingClientRect().top)))
        requestAnimationFrame(look)
      }
      look()
      Object.assign(window, { seen })
    })
    await button(place, 12).click()
    await page.waitForTimeout(400)
    expect(await place.evaluate(() => (window as unknown as { seen: Set<string> }).seen.size)).toBe(1)
    await expect(panel(place)).toHaveCSS('opacity', '1')
  })

  test(`${name}: the menu closes when its button is scrolled out of the window`, async ({ page }) => {
    const place = await start(page)
    await bring(page, place, 12, 300)
    await button(place, 12).click()
    await expect(panel(place)).toHaveCount(1)
    await page.evaluate(() => scrollBy({ top: 200, behavior: 'instant' }))
    await page.waitForTimeout(150)
    await expect(panel(place)).toHaveCount(1)
    await page.evaluate(() => scrollBy({ top: 200, behavior: 'instant' }))
    await expect(panel(place)).toHaveCount(0)
  })
}

test('in a tall frame, the question chooses by the window as it is now', async ({ page }) => {
  const frame = await inFrame(page, 'course.example')
  await bring(page, frame, 12, 330) // it opens down
  await button(frame, 12).click()
  await expect(panel(frame)).toHaveAttribute('data-side', 'below')
  await page.evaluate(() => scrollBy({ top: -290, behavior: 'instant' }))
  await page.waitForTimeout(150)
  await frame.locator('[data-asks]:visible').evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }))
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('button', { name: 'Keep it' })).toBeFocused()
  await expect(panel(frame)).toHaveAttribute('data-side', 'above')
  const { y, height } = (await panel(frame).boundingBox())!
  expect(y).toBeGreaterThanOrEqual(0)
  expect(y + height).toBeLessThanOrEqual(700)
})

test('an app that is shorter than its frame uses the room below it', async ({ page }) => {
  const frame = await inFrame(
    page,
    'course.example',
    rows.split('<div class="row">').slice(0, 3).join('<div class="row">'),
  )
  expect(await openAt(page, frame, 1, 100)).toBe('down')
})

for (const site of ['ubc.test', 'course.example'])
  for (const [kind, around] of [
    ['a short page', ''],
    ['a short page with a moved part around the menu', 'translate(10px, 10px)'],
  ] as const)
    test(`${kind} in a frame of ${site} that is higher: the menu is in the window, near its lower edge too`, async ({
      page,
    }) => {
      const frame = await inFrame(page, site, rows.split('<div class="row">').slice(0, 13).join('<div class="row">')) // 12 rows, 576 px of 2,000
      await frame.evaluate((around) => {
        // `fixed` in such a part is not the window
        document.querySelector('main')!.style.transform = around
        document.querySelector('main')!.style.overflow = around && 'hidden'
        Object.assign(document.documentElement.style, { minHeight: '0', height: '400px' }) // the theme makes it as high as the frame
      }, around)
      expect(await frame.evaluate(() => document.documentElement.getBoundingClientRect().height)).toBe(400)
      expect(await openAt(page, frame, 11, 60)).toBe('down')
      await page.setViewportSize({ width: 900, height: 500 }) // the end of the page is in sight, and less room than the menu needs is below it
      expect(await openAt(page, frame, 11, 360)).toBe('up')
      expect(await openAt(page, frame, 11, 60)).toBe('down')
    })

test('it leaves nothing behind in the menu, and the part that looks is hidden from everyone', async ({ page }) => {
  const frame = await inFrame(page, 'course.example')
  const inside = () =>
    frame
      .locator('ubc-menu')
      .nth(2)
      .evaluate((el) => [...el.shadowRoot!.children].map((part) => [part.localName, getComputedStyle(part).visibility]))
  expect(await inside()).toEqual([['slot', 'visible']])
  await button(frame, 2).click()
  await expect(panel(frame)).toHaveCSS('opacity', '1')
  const [slot, ...parts] = await inside() // a layout can look too, beside what follows the button
  expect(slot).toEqual(['slot', 'visible'])
  expect(new Set(parts.map(String))).toEqual(new Set(['div,hidden']))
  await frame.getByRole('link', { name: 'Rename' }).focus()
  await page.keyboard.press('Escape')
  await expect(panel(frame)).toHaveCount(0)
  expect(await inside()).toEqual([['slot', 'visible']])
})

test('it stops asking also when the menu closes because its button left the window', async ({ page }) => {
  await page.addInitScript(() => {
    const { observe } = IntersectionObserver.prototype
    Object.assign(window, { asked: 0 })
    IntersectionObserver.prototype.observe = function (part) {
      ;(window as unknown as { asked: number }).asked++
      observe.call(this, part)
    }
  })
  const frame = await inFrame(page, 'course.example')
  const count = () => frame.evaluate(() => (window as unknown as { asked: number }).asked)
  for (const row of [12, 20, 25]) {
    await bring(page, frame, row, 300)
    await button(frame, row).click()
    await expect(panel(frame)).toHaveCSS('opacity', '1')
    await page.evaluate(() => scrollBy({ top: 400, behavior: 'instant' }))
    await expect(panel(frame)).toHaveCount(0)
    await page.waitForTimeout(100)
    const before = await count()
    await page.waitForTimeout(300)
    expect(await count(), `row ${row}`).toBe(before)
  }
})

test('in a tall frame, the menu is in the window again when the window gets another size', async ({ page }) => {
  const frame = await inFrame(page, 'course.example')
  await bring(page, frame, 12, 330)
  await button(frame, 12).click()
  await expect(panel(frame)).toHaveAttribute('data-side', 'below')
  await page.setViewportSize({ width: 900, height: 480 })
  await expect(panel(frame)).toHaveAttribute('data-side', 'above')
  const { y, height } = (await panel(frame).boundingBox())!
  expect(y).toBeGreaterThanOrEqual(0)
  expect(y + height).toBeLessThanOrEqual(480)
})

test('a frame that is slow gives its answer late, and the menu does not show before it', async ({ page }) => {
  await page.addInitScript(() => {
    // a busy page: each drawing takes 300 ms
    const slow = () => {
      const from = performance.now()
      while (performance.now() - from < 300);
      requestAnimationFrame(slow)
    }
    Object.assign(window, { slow: () => requestAnimationFrame(slow) })
  })
  const frame = await inFrame(page, 'course.example')
  await bring(page, frame, 12, 620)
  await frame.evaluate(() => {
    const seen = new Set<string>()
    const look = () => {
      const panel = document.querySelector<HTMLElement>('.ubc-menu-panel:popover-open')
      if (panel && panel.style.opacity !== '0') seen.add(panel.dataset.side!)
      requestAnimationFrame(look)
    }
    look()
    Object.assign(window, { seen })
    ;(window as unknown as { slow(): void }).slow()
  })
  await button(frame, 12).click()
  await expect
    .poll(() => frame.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]))
    .toEqual(['above'])
  await page.waitForTimeout(500)
  expect(await frame.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toEqual(['above'])
})

test('with no answer about the frame, the menu shows after a moment', async ({ page }) => {
  await page.addInitScript(() => {
    window.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver
  })
  const frame = await inFrame(page, 'course.example')
  await button(frame, 2).click()
  await expect(panel(frame)).toHaveCSS('opacity', '1', { timeout: 1000 })
})

test('it asks about the frame only in a frame, and only while a menu is open', async ({ page }) => {
  await page.addInitScript(() => {
    const { observe } = IntersectionObserver.prototype
    Object.assign(window, { asked: 0 })
    IntersectionObserver.prototype.observe = function (part) {
      if (part.localName !== 'button') (window as unknown as { asked: number }).asked++
      observe.call(this, part)
    }
  })
  const count = (place: Page | Frame) => place.evaluate(() => (window as unknown as { asked: number }).asked)
  for (const name of ['an ordinary page', 'a tall frame of another site']) {
    const place = await places[name]!(page)
    expect(await count(place)).toBe(0)
    await openAt(page, place, 12, 60)
    const asked = await count(place)
    if (place === page) expect(asked).toBe(0)
    else expect(asked).toBeGreaterThan(0)
    await page.waitForTimeout(200)
    expect(await count(place)).toBe(asked)
  }
})

test('a page zoomed with two fingers: the menu is in the part that shows', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can zoom so only in Chromium')
  const context = await browser.newContext({ viewport: { width: 800, height: 800 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await open(page, 'examples/app/smallest.html')
  await fill(page)
  await (await context.newCDPSession(page)).send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 })
  await settle(page)
  expect(await page.evaluate(() => Math.round(visualViewport!.height))).toBe(400)
  await button(page, 6).evaluate((el) => (el as HTMLElement).click()) // near the end of the part that shows
  await expect(panel(page)).toHaveAttribute('data-side', 'above')
  const inside = await panel(page).evaluate((el) => {
    const { top, bottom } = el.getBoundingClientRect()
    const { offsetTop, height } = visualViewport!
    return top >= offsetTop && bottom <= offsetTop + height
  })
  expect(inside).toBe(true)
  await context.close()
})
