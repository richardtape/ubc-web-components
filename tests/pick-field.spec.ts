import { expect, test, type Page } from '@playwright/test'
import { startClass } from './class-server.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall, visit, words } from './pages.ts'

// The layout `field` of ubc-pick: a field, and a list below it. The keys are those of the W3C's combobox with a listbox.

checkExamples(['examples/pick/field.html'])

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
const line = (type: string, value: string, words: string, more = '') =>
  `<label><input type="${type}" name="topic" value="${value}" ${more}> ${words}</label>`
const wrap = (attributes: string, inside: string) =>
  `<form method="post" action="/choose"><ubc-pick name="topic" layout="field" unit="topics" ${attributes}><fieldset><legend>Topics of this week</legend>${inside}</fieldset></ubc-pick><button>Save</button></form>`
const pick = (attributes = '', type = 'checkbox', on: string[] = []) =>
  wrap(
    attributes,
    [0, 6]
      .map(
        (at) =>
          `<fieldset><legend>Week ${at / 6 + 1}</legend>${names
            .slice(at, at + 6)
            .map((name) => line(type, name.toLowerCase(), name, on.includes(name) ? 'checked' : ''))
            .join('')}</fieldset>`,
      )
      .join(''),
  )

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
const field = (page: Page) => page.getByRole('combobox')
const list = (page: Page) => page.getByRole('listbox')
const option = (page: Page, name: string | RegExp) => page.getByRole('option', { name })
const chips = (page: Page) => page.getByRole('list', { name: 'Chosen' }).getByRole('listitem')
const status = (page: Page) => page.locator('ubc-pick').getByRole('status')
const save = (page: Page) => page.getByRole('button', { name: 'Save' })
const posts = (page: Page) => page.evaluate(() => new FormData(document.querySelector('form')!).getAll('topic'))
/** What a screen reader gets from the field: whether the list is open, and the active option, with a tick when it is chosen. */
const state = (page: Page) =>
  field(page).evaluate((el) => {
    const id = el.getAttribute('aria-activedescendant'),
      active = id ? (el.getRootNode() as ShadowRoot).getElementById(id) : null
    const name = active?.children[1]?.textContent!.trim().replace(/\s+/g, ' ')
    return [el.ariaExpanded, id ? `${active?.ariaSelected === 'true' ? '✓ ' : ''}${name}` : null]
  })
/** The active option is in the part of the list that a person sees, and the list is in the window, above `bottom`. */
const inSight = (page: Page, bottom: number) =>
  expect
    .poll(() =>
      list(page).evaluate((el, bottom) => {
        const box = el.getBoundingClientRect(),
          active = el.querySelector('.at')!.getBoundingClientRect()
        const input = (el.getRootNode() as ShadowRoot).querySelector('input')!.getBoundingClientRect()
        return {
          list: box.bottom <= bottom,
          high: box.height >= 90,
          active: active.top >= box.top - 1 && active.bottom <= box.bottom + 1,
          field: input.top >= 0 && input.bottom <= box.top + 1,
        }
      }, bottom),
    )
    .toEqual({ list: true, high: true, active: true, field: true })

test('by keyboard: each key, and what a screen reader gets after it', async ({ page }) => {
  const server = await start(page, pick('', 'checkbox', ['Oceans']))
  await expect(page.getByRole('group', { name: 'Topics of this week' })).toBeVisible()
  await expect(field(page)).toHaveAccessibleName('Search 12 topics')
  await expect(page.getByRole('checkbox'), 'nobody meets the real boxes').toHaveCount(0)
  await field(page).focus()
  expect(await state(page), 'the focus alone opens nothing').toEqual(['false', null])
  await page.keyboard.press('ArrowDown')
  expect(await state(page)).toEqual(['true', 'Water Week 1'])
  await expect(list(page)).toHaveAccessibleName('Topics of this week')
  await expect(list(page)).toHaveAttribute('aria-multiselectable', 'true')
  await page.keyboard.press('ArrowDown')
  expect(await state(page)).toEqual(['true', 'Ice Week 1'])
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  expect(await state(page), 'after the first comes the last').toEqual(['true', 'Models Week 2'])
  await inSight(page, 900)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  expect(await state(page), 'the list stays open').toEqual(['true', '✓ Water Week 1'])
  await expect(status(page)).toHaveText('Water, chosen. 2 chosen.')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  expect(await state(page)).toEqual(['true', 'Water Week 1'])
  await expect(status(page)).toHaveText('Water, removed. 1 chosen.')

  await page.keyboard.type('2 ds')
  expect(await state(page)).toEqual(['true', 'Clouds Week 2'])
  await expect(option(page, /./)).toHaveCount(2)
  await expect(option(page, 'Winds Week 2').locator('b')).toHaveText('ds')
  await page.keyboard.press('Home')
  await page.keyboard.type('week ')
  await page.keyboard.press('End')
  await page.keyboard.type(' w')
  await expect(field(page)).toHaveValue('week 2 ds w')
  await page.keyboard.press('Escape')
  expect(await state(page)).toEqual(['false', null])
  await expect(list(page)).toHaveCount(0)
  await expect(field(page)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  expect(await state(page)).toEqual(['true', 'Winds Week 2'])
  await page.keyboard.press('Tab')
  expect(await state(page), 'the focus left').toEqual(['false', null])

  // One held key empties the field and takes no choice. A new press takes the last one.
  await field(page).fill('week 2 ds w')
  await page.keyboard.down('Backspace')
  for (let i = 0; i < 14; i++) await page.keyboard.down('Backspace')
  await page.keyboard.up('Backspace')
  await expect(field(page)).toHaveValue('')
  await expect(chips(page)).toHaveCount(1)
  await page.keyboard.press('Backspace')
  await expect(chips(page)).toHaveCount(0)
  await expect(status(page)).toHaveText('Oceans, removed. 0 chosen.')
  await expect(field(page)).toBeFocused()
  expect(server.sent, 'Enter sent no form').toEqual([])
  await server.close()
})

test('by mouse: the form posts what the chips show, and a press outside closes the list', async ({ page }) => {
  const server = await start(page, pick('', 'checkbox', ['Ice']))
  await field(page).click()
  await option(page, 'Carbon').click()
  await option(page, 'Models').click()
  await expect(field(page), 'the focus stays').toBeFocused()
  await expect(option(page, 'Models')).toHaveAttribute('aria-selected', 'true')
  await expect(chips(page)).toHaveText([/Ice/, /Carbon/, /Models/])
  await expect(page.locator('ubc-pick')).not.toContainText('No topics chosen yet.', { useInnerText: true })
  await page.getByRole('heading', { name: 'Choose' }).click()
  await expect(list(page)).toHaveCount(0)
  const arrow = page.getByRole('button', { name: 'Open the list' })
  await arrow.click()
  await expect(list(page)).toBeVisible()
  await expect(field(page)).toBeFocused()
  await page.getByRole('button', { name: 'Close the list' }).click()
  await expect(list(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove Carbon', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove Models', exact: true })).toBeFocused()
  await expect(list(page), 'a press on a chip opens nothing').toHaveCount(0)
  await save(page).click()
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=ice&topic=models'])
  await server.close()
})

/** Tests with a phone, and with a page that ends soon after the form. */
const lowerView = (page: Page, height: number) =>
  page.evaluate((height) => {
    Object.defineProperty(visualViewport!, 'height', { value: height, configurable: true })
    visualViewport!.dispatchEvent(new Event('resize'))
  }, height)
const topOf = async (page: Page, name: string) => (await option(page, name).boundingBox())!.y
const scrolled = (page: Page) => list(page).evaluate((el) => el.scrollTop)

test('Enter changes only what the person pointed at with words or keys', async ({ page }) => {
  const server = await start(page, pick('', 'checkbox', ['Water']))
  await field(page).click()
  expect(await state(page), 'a press opened the list').toEqual(['true', null])
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['water'])
  await page.keyboard.type('ocea')
  expect(await state(page)).toEqual(['true', 'Oceans Week 1'])
  await option(page, 'Oceans').click()
  expect(await state(page), 'after a press on an option').toEqual(['true', null])
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['water', 'oceans'])
  await field(page).fill('')
  expect(await state(page), 'the field became empty').toEqual(['true', null])
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['water', 'oceans'])
  // After a choice with Enter the option stays active, and the next words start a new search.
  await page.keyboard.type('ice')
  await page.keyboard.press('Enter')
  expect(await state(page)).toEqual(['true', '✓ Ice Week 1'])
  await page.keyboard.type('wind')
  await expect(field(page)).toHaveValue('wind')
  expect(await state(page)).toEqual(['true', 'Winds Week 2'])
  expect(await posts(page)).toEqual(['water', 'ice', 'oceans'])
  await server.close()
})

test('Enter after typed words adds, and takes a choice away only after Down or Up', async ({ page }) => {
  const people = [
    ['Sam Lee', 'checked'],
    ['Ana Lee', ''],
    ['Li Lee', ''],
  ] as const
  const server = await start(page, wrap('', people.map(([name, on]) => line('checkbox', name, name, on)).join('')))
  await field(page).focus()
  await page.keyboard.type('lee')
  expect(await state(page), 'the first one that is not chosen').toEqual(['true', 'Ana Lee'])
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['Sam Lee', 'Ana Lee'])
  await page.keyboard.type('sam')
  expect(await state(page), 'all that is found is chosen').toEqual(['true', null])
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['Sam Lee', 'Ana Lee'])
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['Ana Lee'])
  await server.close()
})

test('words that a person leaves in the field go, a line says so, and a press on Save still meets Save', async ({
  page,
}) => {
  const server = await start(page, pick('', 'checkbox', ['Ice']))
  const left = page.locator('ubc-pick .left')
  await field(page).focus()
  await page.keyboard.type('sam lee')
  // Another window takes the focus: the field gets this event, and is still the active element.
  await field(page).evaluate((el) => el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true })))
  await page.waitForTimeout(600)
  await expect(field(page)).toHaveValue('sam lee')
  await field(page).click() // the event closed the list
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await page.keyboard.type('wat')
  await page.waitForTimeout(600)
  await expect(field(page), 'that was no leaving').toHaveValue('wat')
  await page.getByRole('heading', { name: 'Choose' }).click()
  await expect(left).toHaveText('“wat” is not chosen. Choose it from the list.')
  await expect(left).toBeVisible()
  await expect(status(page)).toHaveText('“wat” is not chosen. Choose it from the list.')
  await expect(field(page)).toHaveValue('')
  await expect(list(page)).toHaveCount(0)
  await field(page).focus()
  await page.keyboard.type(' ')
  await expect(left).toBeHidden()
  await page.getByRole('heading', { name: 'Choose' }).click()
  await expect(field(page)).toHaveValue('')
  await expect(left).toBeHidden()
  // A slow press: the line waits until it is over.
  await field(page).focus()
  await page.keyboard.type('oce')
  await page.keyboard.press('Escape')
  const { x, y, width, height } = (await save(page).boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1000)
  expect((await save(page).boundingBox())!.y).toBe(y)
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=ice'])
  await server.close()
})

test('two quick presses on a radio option choose it, and press nothing that was below the list', async ({ page }) => {
  const server = await start(page, pick('', 'radio'))
  for (const name of ['Water', 'Ice', 'Oceans']) {
    await field(page).click()
    const { x, y, height } = (await option(page, name).boundingBox())!
    await page.mouse.dblclick(x + 40, y + height / 2)
    await page.waitForTimeout(100)
    expect(server.sent).toEqual([])
    expect(await posts(page)).toEqual([name.toLowerCase()])
    await expect(field(page), 'the focus stays too').toBeFocused()
  }
  await field(page).click()
  await option(page, 'Water').click()
  await save(page).press('Enter') // a key at once is honest
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=water'])
  await server.close()
})

test('the list keeps the place to which the person scrolled it, when the page scrolls or the app changes a box', async ({
  page,
}) => {
  const server = await start(page, `${pick()}<p id="after">After</p>`)
  await adjust(page, '#after { block-size: 200vh }')
  await field(page).focus()
  await page.keyboard.press('ArrowDown')
  await list(page).evaluate((el) => {
    el.scrollTop = 200
  })
  await page.evaluate(() => scrollBy(0, 20))
  await settle(page)
  expect(await scrolled(page)).toBe(200)
  await page.evaluate(() => document.querySelectorAll('ubc-pick input')[9]!.setAttribute('value', 'new'))
  await settle(page)
  expect(await scrolled(page)).toBe(200)
  await page.keyboard.press('ArrowDown')
  await inSight(page, 900)
  await server.close()
})

test('Clear the search: a screen reader does not hear or find the old words', async ({ page }) => {
  const server = await start(page, pick())
  await field(page).click()
  await page.keyboard.type('zzz')
  await expect(status(page)).toHaveText('Nothing found')
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await expect(option(page, /./)).toHaveCount(12)
  await expect(status(page)).toHaveText('', { timeout: 1000 })
  await server.close()
})

/** A dialog of the app, with only the picker and Save in it. */
const inDialog = async (page: Page, size: [number, number], type = 'checkbox') => {
  const server = await start(
    page,
    `<dialog aria-label="Topics">${pick('', type)}</dialog><p id="after">After</p>`,
    size,
  )
  await adjust(page, '#after { block-size: 200vh }')
  await page.evaluate(() => document.querySelector('dialog')!.showModal())
  return server
}
/** The active option is in the list, in the dialog and in the window, and so is the field. */
const inDialogSight = (page: Page) =>
  list(page).evaluate((el) => {
    const boxes = [el, document.querySelector('dialog')!].map((each) => each.getBoundingClientRect())
    const active = el.querySelector('.at')!.getBoundingClientRect(),
      input = (el.getRootNode() as ShadowRoot).querySelector('input')!.getBoundingClientRect()
    return [
      ...(boxes.every(({ top, bottom }) => active.top >= top - 1 && active.bottom <= bottom + 1)
        ? []
        : ['the option is outside']),
      ...(active.top >= 0 && active.bottom <= innerHeight ? [] : ['outside the window']),
      ...(input.top >= boxes[1]!.top ? [] : ['the field is outside']),
    ]
  })

test('in a dialog of the app, by keyboard: the active option is always in sight, and the dialog keeps its height while a person types', async ({
  page,
}) => {
  for (const size of [
    [1100, 800],
    [1100, 330],
  ] as [number, number][]) {
    const server = await inDialog(page, size)
    await field(page).focus()
    for (let i = 0; i < 13; i++) {
      await page.keyboard.press('ArrowDown')
      expect(await inDialogSight(page), `Down ${i + 1}`).toEqual([])
    }
    await page.evaluate(() => document.querySelector('dialog')!.scrollTo(0, 0))
    await page.keyboard.press('ArrowUp')
    expect(await inDialogSight(page)).toEqual([])
    await page.keyboard.press('Enter')
    expect(await posts(page)).toEqual(['models'])
    expect(await inDialogSight(page)).toEqual([])
    const { y } = (await field(page).boundingBox())!
    await page.keyboard.type('ice')
    expect(Math.abs((await field(page).boundingBox())!.y - y)).toBeLessThanOrEqual(1)
    expect(await page.evaluate(() => scrollY), 'the page behind stays').toBe(0)
    await server.close()
  }
})

test('in a dialog: two presses on the field choose nothing, and a slow press on Save meets Save', async ({ page }) => {
  const server = await inDialog(page, [1100, 800])
  await field(page).dblclick()
  await expect(list(page)).toBeVisible()
  expect(await posts(page)).toEqual([])
  await page.waitForTimeout(500)
  await option(page, 'Ice').click()
  const { x, y, width, height } = (await save(page).boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.waitForTimeout(500)
  await page.mouse.down()
  await expect(list(page)).toHaveCount(0)
  await page.waitForTimeout(700)
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=ice'])
  await server.close()
})

test('a server searches and nothing is chosen: the arrow opens a part that says what to do', async ({ page }) => {
  const server = await start(
    page,
    wrap('', '<div slot="find"><label for="q">Search</label><input id="q" name="q"></div>'),
  )
  await page.getByRole('button', { name: 'Open the list' }).click()
  await expect(page.locator('ubc-pick .hint')).toBeVisible()
  await expect(page.locator('ubc-pick .hint')).toHaveText('Type to search.')
  await expect(status(page)).toHaveText('Type to search.')
  expect(await state(page), 'and there is no list yet').toEqual(['false', null])
  await page.getByRole('button', { name: 'Close the list' }).click()
  await expect(page.locator('ubc-pick .hint')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Open the list' })).toBeVisible()
  await server.close()
})

for (const layout of ['sheet', 'list', 'field'])
  test(`at 320 px with 200% text, no word of what is chosen is broken in ${layout}`, async ({ page }) => {
    const server = await start(
      page,
      wrap(
        '',
        line('checkbox', 'a', 'Explain the greenhouse effect <small>Chapter, 24 pages</small>', 'checked') +
          line('checkbox', 'b', 'Introduction', 'checked'),
      ).replace('layout="field"', `layout="${layout}"`),
      [320, 640],
    )
    await adjust(page, ':root { font-size: 200% }')
    const broken = await page.locator('ubc-pick').evaluate((el) =>
      [...el.shadowRoot!.querySelectorAll('.chosen li :is(.name, .note)')].flatMap((part) => {
        const text = part.firstChild instanceof Text ? part.firstChild : part.firstChild?.firstChild
        return [...(text?.textContent ?? '').matchAll(/\S+/g)]
          .filter(({ 0: word, index }) => {
            const range = document.createRange()
            range.setStart(text!, index)
            range.setEnd(text!, index + word.length)
            return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1
          })
          .map(([word]) => word)
      }),
    )
    expect(broken).toEqual([])
    expect(await sideways(page)).toBe(0)
    for (const button of await page.getByRole('button', { name: /^Remove/ }).all()) {
      const { x, width, height } = (await button.boundingBox())!
      expect([x >= 0, x + width <= 320, width >= 44, height >= 44]).toEqual([true, true, true, true])
    }
    await server.close()
  })

test('radio buttons: a choice takes the place of the old one, empties the field and closes the list', async ({
  page,
}) => {
  const server = await start(page, pick('', 'radio', ['Ice']))
  await field(page).fill('riv')
  await page.keyboard.press('Enter')
  expect(await state(page)).toEqual(['false', null])
  await expect(field(page)).toHaveValue('')
  await expect(field(page)).toBeFocused()
  await expect(chips(page)).toHaveText([/Rivers/])
  await expect(status(page)).toHaveText('Rivers, chosen. 1 chosen.')
  expect(await posts(page)).toEqual(['rivers'])
  await page.keyboard.press('ArrowDown')
  await expect(list(page)).not.toHaveAttribute('aria-multiselectable', 'true')
  await server.close()
})

test('Escape closes the list and not the dialog around it. The next one closes the dialog', async ({ page }) => {
  const server = await start(page, `<dialog aria-label="Topics">${pick()}</dialog>`)
  await page.evaluate(() => document.querySelector('dialog')!.showModal())
  await field(page).click()
  await expect(list(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await server.close()
})

test('a key of an input method for Japanese or Chinese chooses nothing and removes nothing', async ({ page }) => {
  const server = await start(page, pick('', 'checkbox', ['Oceans']))
  await field(page).focus()
  await page.keyboard.press('ArrowDown')
  // `isComposing` is from Chrome and Firefox. Safari sends the last Enter with 229 only.
  const press = (key: string, init: object) =>
    field(page).evaluate(
      (el, [key, init]) =>
        el.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...init }),
        ),
      [key, init] as const,
    )
  for (const init of [{ isComposing: true }, { keyCode: 229 }])
    for (const key of ['Enter', 'Backspace', 'ArrowDown', 'Escape'])
      expect(await press(key, init), 'the key stays with the input method').toBe(true)
  expect(await state(page)).toEqual(['true', 'Water Week 1'])
  expect(await posts(page)).toEqual(['oceans'])
  await press('Enter', {})
  expect(await posts(page)).toEqual(['water', 'oceans'])
  await server.close()
})

test('at the most, an option is closed and a press says why. An error shows above the field, which gets the focus', async ({
  page,
}) => {
  const server = await start(page, pick('max="2" required'))
  await save(page).click()
  const error = page.locator('.ubc-error')
  await expect(error).toHaveText('Choose at least one.')
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveAccessibleDescription(/^Choose at least one\./)
  await expect(list(page), 'and the list covers nothing').toHaveCount(0)
  const [above, below] = [(await error.boundingBox())!, (await field(page).boundingBox())!]
  expect(above.y + above.height).toBeLessThanOrEqual(below.y)

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(error).toHaveCount(0)
  await option(page, 'Ice').click()
  await expect(status(page)).toHaveText('Ice, chosen. 2 chosen. You have 2, the most. Remove one to choose another.')
  await expect(option(page, 'Carbon')).toHaveAttribute('aria-disabled', 'true')
  await expect(option(page, 'Ice')).not.toHaveAttribute('aria-disabled', 'true')
  await option(page, 'Carbon').click({ force: true })
  await expect(status(page)).toHaveText('You have 2, the most. Remove one to choose another.')
  expect(await posts(page)).toEqual(['water', 'ice'])
  await option(page, 'Ice').click()
  await option(page, 'Carbon').click()
  await expect.poll(() => posts(page)).toEqual(['water', 'carbon'])
  await server.close()
})

test('two people with one name, hostile words, and a choice that the app closed', async ({ page }) => {
  const server = await start(
    page,
    wrap(
      '',
      line('checkbox', 'a', 'Sam Lee <small>Physics</small>') +
        line('checkbox', 'b', 'Sam Lee <small>Chemistry</small>') +
        line('checkbox', 'c', '&lt;img src=x onerror=alert(1)&gt;') +
        line('checkbox', 'd', 'Ada Park', 'disabled'),
    ),
  )
  await field(page).fill('lee')
  await option(page, 'Sam Lee Chemistry').click()
  await expect(status(page)).toHaveText('Sam Lee, Chemistry, chosen. 1 chosen.')
  await expect(page.getByRole('button', { name: 'Remove Sam Lee, Chemistry' })).toBeVisible()
  expect(await posts(page)).toEqual(['b'])
  await field(page).fill('img')
  await expect(option(page, '<img src=x onerror=alert(1)>')).toBeVisible()
  await expect(page.locator('ubc-pick img')).toHaveCount(0)
  await field(page).fill('ada')
  await page.keyboard.press('Enter')
  await expect(status(page)).toHaveText('You cannot change this one.')
  expect(await posts(page)).toEqual(['b'])
  await server.close()
})

test('300 choices: a key shows the new list with no wait that a person notices', async ({ page }) => {
  const server = await start(
    page,
    wrap(
      '',
      Array.from({ length: 300 }, (_, i) =>
        line('checkbox', String(i), `Explain an effect of number ${i} <small>Lesson ${i % 30}</small>`),
      ).join(''),
    ),
  )
  await field(page).click()
  await expect(page.getByRole('option')).toHaveCount(300)
  const quickest = await field(page).evaluate((el) =>
    Math.min(
      ...['e', 'ex', 'e', '', 'e', 'ef', 'e'].map((value) => {
        const before = performance.now()
        ;(el as HTMLInputElement).value = value
        el.dispatchEvent(new Event('input'))
        el.getBoundingClientRect()
        return performance.now() - before
      }),
    ),
  )
  expect(quickest).toBeLessThan(100)
  await server.close()
})

test('a search on a server: words for each state, and Enter never takes a choice of the old list', async ({ page }) => {
  const server = await start(page, wrap('', line('checkbox', 'ada', 'Ada Park', 'checked')))
  type Give = (choices: { value: string; label: string; note?: string }[] | Error) => void
  await page.evaluate(() => {
    const asked: Give[] = []
    Object.assign(window, { asked })
    document.addEventListener('ubc-pick-find', ({ detail }: CustomEventInit) =>
      detail.answer(
        new Promise((done, fail) => asked.push((what) => (what instanceof Error ? fail(what) : done(what)))),
      ),
    )
  })
  const count = () => page.evaluate(() => (window as unknown as { asked: Give[] }).asked.length)
  await field(page).focus()
  await page.keyboard.type('sam')
  await expect.poll(count).toBe(1)
  await expect(page.locator('ubc-pick .nothing')).toHaveText('Searching…', { useInnerText: true })
  await page.evaluate(() => (window as unknown as { asked: Give[] }).asked[0]!(new Error('away')))
  const again = page.getByRole('button', { name: 'Try again' })
  await expect(again).toBeVisible()
  expect(await state(page)).toEqual(['false', null])
  await again.click()
  await expect.poll(count).toBe(2)
  await page.evaluate(() =>
    (window as unknown as { asked: Give[] }).asked[1]!([
      { value: 's1', label: 'Sam Lee', note: 'Physics' },
      { value: 's2', label: 'Sam Lee', note: 'Chemistry' },
    ]),
  )
  await expect(option(page, /Sam/)).toHaveCount(2)
  expect(await state(page)).toEqual(['true', 'Sam Lee Physics'])
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['ada', 's2'])
  // The person types on and presses Enter, before the next answer. The list still shows the old one.
  await field(page).fill('kim')
  await page.evaluate(() => document.querySelector('ubc-pick input')!.setAttribute('value', 'ada')) // the element draws again
  await settle(page)
  await page.keyboard.press('Enter')
  expect(await posts(page)).toEqual(['ada', 's2'])
  await expect.poll(count).toBe(3)
  await page.evaluate(() => (window as unknown as { asked: Give[] }).asked[2]!([]))
  await expect(page.locator('ubc-pick .nothing')).toContainText('Nothing here has “kim”.')
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await expect(field(page)).toBeFocused()
  await expect(chips(page)).toHaveText([/Ada Park/, /Sam Lee/])
  expect(await posts(page)).toEqual(['ada', 's2'])
  await server.close()
})

test('the list is in the window: with little room, and with the keyboard of a phone', async ({ page }) => {
  for (const [size, bottom] of [
    [[1024, 600], 600],
    [[390, 844], 500],
  ] as const) {
    const server = await start(page, `<p id="before">Before</p>${pick()}<p id="after">After</p>`, [...size])
    await adjust(page, '#before { block-size: 15rem } #after { block-size: 100vh }')
    await field(page).click()
    await page.keyboard.press('ArrowUp') // the last one
    await inSight(page, size[1])
    // A test has no such keyboard. It makes the visual viewport lower, and the window stays as it is.
    if (bottom < size[1]) await lowerView(page, bottom)
    await inSight(page, bottom)
    await server.close()
  }
})

test.describe('by touch', () => {
  test.use({ hasTouch: true })
  test('at 390 px a tap on an option keeps the focus in the field, and a tap on the page closes the list', async ({
    page,
  }) => {
    const server = await start(page, pick('', 'checkbox', ['Ice']), [390, 844])
    await field(page).tap()
    await option(page, 'Water').tap()
    await option(page, 'Oceans').tap()
    await expect(field(page)).toBeFocused()
    await expect(list(page)).toBeVisible()
    expect(await posts(page)).toEqual(['water', 'ice', 'oceans'])
    await page.getByRole('heading', { name: 'Choose' }).tap()
    await expect(list(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Remove Ice', exact: true }).tap()
    await expect(chips(page)).toHaveCount(2)
    await expect(list(page)).toHaveCount(0)
    await server.close()
  })

  test('each choice adds a chip, and the options stay under the finger', async ({ page }) => {
    for (const after of ['', '<p id="after">After</p>']) {
      // also when the page ends below the form
      const server = await start(page, `${pick('max="4"')}${after}`, [390, 844])
      await adjust(page, '#after { block-size: 100vh }')
      await field(page).tap()
      const places = new Map<string, number>()
      for (const name of ['Water', 'Ice', 'Oceans', 'Carbon']) places.set(name, await topOf(page, name))
      const { x } = (await option(page, 'Water').boundingBox())!
      // Quick honest taps, at the places where the options were before the first one.
      for (const top of places.values()) await page.touchscreen.tap(x + 40, top + 20)
      expect(await posts(page)).toEqual(['water', 'ice', 'oceans', 'carbon'])
      for (const [name, top] of places) expect(Math.abs((await topOf(page, name)) - top), name).toBeLessThanOrEqual(1)
      await page.waitForTimeout(500)
      for (const top of places.values()) await page.touchscreen.tap(x + 40, top + 20) // and they go again
      expect(await posts(page)).toEqual([])
      for (const [name, top] of places) expect(Math.abs((await topOf(page, name)) - top), name).toBeLessThanOrEqual(1)
      await server.close()
    }
  })

  test('in a dialog of the app, by touch: the options stay under the finger, and a tap on Save meets Save', async ({
    page,
  }) => {
    const server = await inDialog(page, [390, 844])
    await field(page).tap()
    await page.waitForTimeout(450)
    const names = ['Water', 'Ice', 'Oceans', 'Carbon']
    const places: number[] = []
    for (const name of names) places.push(await topOf(page, name))
    const { x } = (await option(page, 'Water').boundingBox())!
    for (const i of [0, 1, 2, 3, 1]) {
      await page.touchscreen.tap(x + 40, places[i]! + 20)
      for (const [at, name] of names.entries())
        expect(Math.abs((await topOf(page, name)) - places[at]!), name).toBeLessThanOrEqual(1)
    }
    expect(await posts(page)).toEqual(['water', 'oceans', 'carbon'])
    await page.waitForTimeout(450)
    await save(page).tap()
    await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
    expect(server.sent).toEqual(['topic=water&topic=oceans&topic=carbon'])
    await server.close()
  })

  test('two quick taps on a radio option send no form', async ({ page }) => {
    const server = await start(page, pick('', 'radio'), [390, 844])
    for (const name of ['Water', 'Ice', 'Oceans']) {
      await field(page).tap()
      const { x, y, height } = (await option(page, name).boundingBox())!
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + 40, y + height / 2)
      await page.waitForTimeout(100)
      expect(server.sent).toEqual([])
      expect(await posts(page)).toEqual([name.toLowerCase()])
    }
    await server.close()
  })

  test('on a short page the keyboard of a phone hides nothing, and the page has its own length again after it', async ({
    page,
  }) => {
    await visit(page, 'examples/pick/field.html', 390, 844)
    const long = () => page.evaluate(() => document.documentElement.scrollHeight)
    await field(page).tap()
    await lowerView(page, 480)
    for (const name of ['Introduction Ice', 'The first measurements']) {
      await option(page, name).tap()
      await page.waitForTimeout(450) // the test scrolls the list to the next one, and no person is that quick
      await expect
        .poll(() =>
          list(page).evaluate((el) => {
            const { top, bottom } = el.getBoundingClientRect(),
              input = (el.getRootNode() as ShadowRoot).querySelector('input')!.getBoundingClientRect()
            return [bottom <= 480, bottom - top >= 150, input.top >= 0]
          }),
        )
        .toEqual([true, true, true])
    }
    await expect(chips(page)).toHaveCount(4)
    expect(await long()).toBeGreaterThan(844)
    await page.keyboard.press('Escape')
    await expect.poll(long).toBe(844)
    expect(await sideways(page)).toBe(0)
  })
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`open, ${colorScheme}, wide and at 320 px: axe finds nothing, each control has 44 px, and nothing is cut`, async ({
    page,
  }) => {
    const said = listen(page)
    await page.emulateMedia({ colorScheme })
    const long = 'Donaudampfschifffahrtsgesellschaftskapitänswitwenrente'
    for (const width of [1440, 320]) {
      const server = await start(
        page,
        wrap(
          'max="2"',
          line('checkbox', 'long', `${long} <small>${long}</small>`, 'checked') +
            names
              .map((name) => line('checkbox', name, `${name} <small>Lesson</small>`, name === 'Ice' ? 'checked' : ''))
              .join(''),
        ),
        [width, 800],
      )
      await field(page).click()
      await expect(list(page)).toBeVisible()
      expect(await axe(page)).toEqual([])
      expect(await tooSmall(page)).toEqual([])
      for (const part of [
        ...(await page.getByRole('option').all()),
        ...(await page.getByRole('button', { name: /^Remove/ }).all()),
      ]) {
        const { width: wide, height, x } = (await part.boundingBox())!
        expect([height >= 44, wide >= 44, x >= 0, x + wide <= width]).toEqual([true, true, true, true])
      }
      expect(await sideways(page)).toBe(0)
      expect((await words(page)).filter(({ left, right }) => left < 0 || right > width)).toEqual([])
      await server.close()
    }
    expect(said).toEqual([])
  })
