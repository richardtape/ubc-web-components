import { expect, test, type Locator, type Page } from '@playwright/test'
import { startClass } from './class-server.ts'
import { extrasReady } from './open.ts'
import { axe, listen, settle, sideways, tooSmall, words } from './pages.ts'

// The layout `sheet` of ubc-pick: a button in the page, and the boxes in a dialog.

const names = [
  'Water',
  'Ice',
  'Oceans',
  'Carbon',
  'Cities',
  'Forests',
  'Clouds',
  'Winds',
  'Deserts',
  'Rivers',
  'Soils',
  'Models',
]
const pick = (attributes = '', type = 'checkbox', on: string[] = []) =>
  `<form method="post" action="/choose"><ubc-pick name="topic" unit="topics" ${attributes}><fieldset><legend>Topics of this week</legend>${[
    0, 6,
  ]
    .map(
      (at) =>
        `<fieldset><legend>Week ${at / 6 + 1}</legend>${names
          .slice(at, at + 6)
          .map(
            (name) =>
              `<label><input type="${type}" name="topic" value="${name.toLowerCase()}" ${on.includes(name) ? 'checked' : ''}> ${name}</label>`,
          )
          .join('')}</fieldset>`,
    )
    .join('')}</fieldset></ubc-pick><button>Save</button></form>`

/** A page with one form, and what the form sent. */
async function start(page: Page, html: string, [width, height] = [1440, 900]) {
  const sent: string[] = []
  const server = await startClass({
    routes: {
      'GET /choose': ({ send }) =>
        send(
          200,
          `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Choose</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><main><h1>Choose</h1>${html}</main>`,
        ),
      'POST /choose': async ({ form, send }) => {
        sent.push(String(await form()))
        send(200, '<!doctype html><html lang="en"><title>Sent</title><h1>Sent</h1>')
      },
    },
  })
  await page.setViewportSize({ width: width!, height: height! })
  await page.goto(`${server.url}/choose`)
  await extrasReady(page)
  await settle(page)
  return { ...server, sent }
}
/** Adds a sheet and keeps the ones of the element. */
const addCss = (page: Page, css: string) =>
  page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets.push(sheet)
  }, css)
const dialog = (page: Page) => page.getByRole('dialog')
const search = (page: Page) => dialog(page).getByRole('searchbox')
/** The boxes that a person can reach now. They are in the page, and they show in the dialog. */
const boxes = (page: Page) => page.locator('ubc-pick').getByRole('checkbox')
const box = (page: Page, name: string) => page.locator('ubc-pick').getByRole('checkbox', { name })
const done = (page: Page) => dialog(page).getByRole('button', { name: 'Done' })
const opener = (page: Page, name: string) => page.locator('ubc-pick').getByRole('button', { name, exact: true })
/** Safari goes to a box and a button only with Option. */
const tab = () => (test.info().project.name === 'webkit' ? 'Alt+Tab' : 'Tab')
const save = (page: Page) => page.getByRole('button', { name: 'Save' })

test('by keyboard: the focus goes to the search, stays inside and comes back, and Done and Escape keep the ticks', async ({
  page,
}) => {
  const server = await start(page, pick())
  await expect(page.getByRole('group', { name: 'Topics of this week' })).toBeVisible()
  await expect(boxes(page)).toHaveCount(0)
  await opener(page, 'Choose topics (none chosen)').focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toHaveAccessibleName('Choose topics')
  await expect(search(page)).toBeFocused()
  await page.keyboard.type('ice')
  await expect(boxes(page)).toHaveCount(1)
  await expect(dialog(page).getByRole('status'), 'a modal dialog silences a region outside it').toHaveText('1 found')
  await page.keyboard.press('Enter')
  await page.keyboard.press(tab())
  await expect(box(page, 'Ice')).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter') // on a box, a browser sends the form
  await settle(page)
  await expect(dialog(page)).toContainText('1 chosen')
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press(tab())
    await expect(save(page).and(page.locator(':focus'))).toHaveCount(0)
  }
  await search(page).focus()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(opener(page, 'Add or change (1 chosen)')).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(search(page), 'nothing stays hidden').toHaveValue('')
  await expect(boxes(page)).toHaveCount(12)
  await expect(box(page, 'Ice')).toBeChecked()
  await box(page, 'Models').check()
  await done(page).click()
  await expect(opener(page, 'Add or change (2 chosen)')).toBeFocused()
  await expect(page.locator('ubc-pick').getByRole('status')).toHaveCount(1) // the region is in the page again
  expect(server.sent).toEqual([])
  await save(page).click()
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=ice&topic=models'])
  await server.close()
})

test('required with nothing chosen: the error is in the page, and the focus goes to the button', async ({ page }) => {
  const server = await start(page, pick('required'))
  await save(page).click()
  await expect(page.locator('.ubc-error')).toHaveText('Choose at least one.')
  await expect(page.locator('.ubc-error')).toBeVisible()
  const button = opener(page, 'Choose topics (none chosen)')
  await expect(button).toBeFocused()
  await expect(button).toHaveAccessibleDescription('Choose at least one.')
  expect(server.sent).toEqual([])
  await button.click()
  await box(page, 'Water').check()
  await done(page).click()
  await expect(page.locator('.ubc-error')).toHaveCount(0)
  await server.close()
})

test('at the most, the dialog says so, in sight and to a screen reader', async ({ page }) => {
  const server = await start(page, pick('max="2"', 'checkbox', ['Water']))
  await opener(page, 'Add or change (1 chosen)').click()
  await expect(dialog(page)).toContainText('At most 2.')
  await box(page, 'Ice').check()
  await expect(dialog(page).locator('.limit')).toHaveText('You have 2, the most. Remove one to choose another.')
  await expect(dialog(page).getByRole('status')).toContainText('You have 2, the most.')
  await expect(box(page, 'Carbon')).toHaveAttribute('aria-disabled', 'true')
  await box(page, 'Water').uncheck()
  await box(page, 'Carbon').check()
  await expect(dialog(page)).toContainText('2 chosen')
  await server.close()
})

test('radio buttons: the words are for one', async ({ page }) => {
  const server = await start(page, pick('', 'radio'))
  await opener(page, 'Choose one (none chosen)').click()
  await expect(dialog(page)).toHaveAccessibleName('Choose one')
  await page.locator('ubc-pick').getByRole('radio', { name: 'Ice' }).check()
  await done(page).click()
  await expect(opener(page, 'Choose another (1 chosen)')).toBeFocused()
  await server.close()
})

/** A person can bring it in sight, and nothing covers it. */
const inReach = async (part: Locator) => {
  await part.scrollIntoViewIfNeeded()
  await expect
    .poll(
      () =>
        part.evaluate((el) => {
          // the dialog takes no press for a moment
          const { left, top, right, bottom, width, height } = el.getBoundingClientRect()
          let at = document.elementFromPoint(left + width / 2, top + height / 2)
          while (at?.shadowRoot && at !== el) {
            const inside = at.shadowRoot.elementFromPoint(left + width / 2, top + height / 2)
            if (!inside || inside === at) break
            at = inside
          }
          return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && at === el
        }),
      String(part),
    )
    .toBe(true)
}

test('320 px with 200% text, and a low screen: the search, a choice and Done are in reach', async ({ page }) => {
  for (const [size, css] of [
    [[320, 640], ':root { font-size: 200% }'],
    [[568, 320], ''],
    [[390, 844], ''],
  ] as const) {
    const server = await start(page, pick('max="3"', 'checkbox', ['Water']), [...size])
    await addCss(page, css)
    await opener(page, 'Add or change (1 chosen)').click()
    const { width, height } = (await dialog(page).boundingBox())!
    expect([width, height], 'it covers the whole screen').toEqual(size)
    for (const part of [search(page), box(page, 'Models'), done(page), search(page), box(page, 'Water'), done(page)])
      await inReach(part)
    expect(await dialog(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await server.close()
  }
})

test('the keyboard of a phone does not cover Done', async ({ page }) => {
  const server = await start(page, pick(), [390, 844])
  await opener(page, 'Choose topics (none chosen)').click()
  // A test has no such keyboard. It makes the visual viewport lower, and the window stays as it is.
  await page.evaluate(() => {
    Object.defineProperty(visualViewport!, 'height', { value: 500, configurable: true })
    visualViewport!.dispatchEvent(new Event('resize'))
  })
  await expect
    .poll(async () => {
      const { y, height } = (await done(page).boundingBox())!
      return y + height
    })
    .toBeLessThanOrEqual(500)
  await server.close()
})

test.describe('by touch', () => {
  test.use({ hasTouch: true })
  test('two quick taps on the button open the dialog, and tick nothing in it', async ({ page }) => {
    const server = await start(page, pick('', 'checkbox', ['Water']), [390, 844])
    const { x, y, width, height } = (await opener(page, 'Add or change (1 chosen)').boundingBox())!
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2)
    await expect(dialog(page)).toBeVisible()
    await page.waitForTimeout(500)
    await expect(dialog(page)).toContainText('1 chosen')
    await expect(box(page, 'Water')).toBeChecked()
    // The same place takes a tap a moment later.
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await expect(dialog(page)).not.toContainText('1 chosen')
    await server.close()
  })
})

test('the page behind does not scroll or move', async ({ page }) => {
  const server = await start(page, `<p>Before</p>${pick()}<p id="after">After</p>`)
  await addCss(page, '#after { margin-block-end: 200vh } ::-webkit-scrollbar { width: 15px }')
  await page.evaluate(() => scrollTo(0, 60))
  const place = () =>
    page.evaluate(() => {
      const { x, y, width } = document.querySelector('h1')!.getBoundingClientRect()
      return [x, y, width]
    })
  const before = await place()
  await opener(page, 'Choose topics (none chosen)').click()
  expect(await place()).toEqual(before)
  await page.mouse.move(5, 400) // beside the dialog
  await page.mouse.wheel(0, 500)
  await page.waitForTimeout(200)
  expect(await place()).toEqual(before)
  await done(page).click()
  expect(await place()).toEqual(before)
  // Safari can lose the first turn of the wheel after a dialog, when the mouse did not move.
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 500)
      return place()
    }, 'and then it scrolls again')
    .not.toEqual(before)
  // The element goes while the dialog is open, as in an app of one page.
  await opener(page, 'Choose topics (none chosen)').click()
  await page.evaluate(() => document.querySelector('ubc-pick')!.remove())
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe('hidden')
  await server.close()
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`open, ${colorScheme}, wide and at 320 px: axe finds nothing, each control has 44 px, and nothing is cut`, async ({
    page,
  }) => {
    const said = listen(page)
    await page.emulateMedia({ colorScheme })
    for (const width of [1440, 320]) {
      const server = await start(page, pick('max="2"', 'checkbox', ['Water', 'Ice']), [width, 800])
      await opener(page, 'Add or change (2 chosen)').click()
      expect(await axe(page)).toEqual([])
      expect(await tooSmall(page)).toEqual([])
      expect(await sideways(page)).toBe(0)
      expect((await words(page)).filter(({ left, right }) => left < 0 || right > width)).toEqual([])
      await server.close()
    }
    expect(said).toEqual([])
  })

for (const [how, wrap, hide] of [
  [
    'hides the form',
    (html: string) => html,
    () => {
      document.querySelector('form')!.hidden = true
    },
  ],
  [
    'closes its own dialog around it',
    (html: string) => `<dialog id="app">${html}</dialog>`,
    () => {
      document.querySelector<HTMLDialogElement>('#app')!.close()
    },
  ],
] as const)
  test(`the app ${how} while the sheet is open: the page takes a press and scrolls again`, async ({ page }) => {
    const server = await start(page, `${wrap(pick())}<button id="other">Go on</button><p id="after">After</p>`)
    await addCss(page, '#after { margin-block-end: 200vh }')
    await page.evaluate(() => document.querySelector<HTMLDialogElement>('#app')?.showModal())
    await opener(page, 'Choose topics (none chosen)').click()
    await expect(search(page)).toBeFocused()
    await page.evaluate(hide)
    const other = page.getByRole('button', { name: 'Go on' })
    await other.click({ timeout: 3000 })
    await other.focus()
    await settle(page)
    await expect(other, 'nothing takes the focus away').toBeFocused()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe('hidden')
    await page.evaluate(() => scrollBy(0, 300))
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
    await server.close()
  })
