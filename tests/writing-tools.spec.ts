import { expect, test, type Page } from '@playwright/test'
import { install } from './chat/rig.ts'
import { adjust, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const [answer, toolbar, line] = [
  'examples/writing/toolbar.html',
  'examples/chat/toolbar.html',
  'examples/chat/line.html',
] as const
checkExamples([answer, toolbar, line])

const box = (page: Page) => page.locator('ubc-writing textarea')
const rect = (page: Page, part: string) =>
  page.locator(part).evaluate((each) => {
    const { left, right, top, bottom, width, height } = each.getBoundingClientRect()
    return { left, right, top, bottom, width, height }
  })
const caret = (page: Page) =>
  box(page).evaluate((each: HTMLTextAreaElement) => [
    each.matches(':focus'),
    each.selectionStart,
    each.selectionEnd,
    each.value,
  ])
const ring = (page: Page, part: string) => page.locator(part).evaluate((each) => getComputedStyle(each).outlineStyle)

/** Puts this HTML in a page, as an app that draws its own page does. */
const put = async (page: Page, inside: string, attributes = '', width = 390) => {
  await visit(page, 'examples/writing/smallest.html', width, 844)
  await page.evaluate((html) => {
    document.body.innerHTML = html
  }, `<main><form><ubc-writing name="t" ${attributes}>${inside}</ubc-writing></form></main>`)
  await settle(page)
}
const words = '<label for="t">Your answer</label><textarea id="t" name="t" required></textarea>'
const tool = '<button slot="tools" type="button">Add a file</button>'
const send = '<button slot="tools-end">Send</button>'

test('one frame holds the words, the tools and the count, and its ring shows only while a person writes', async ({
  page,
}) => {
  await put(page, words + tool + send, 'max="600"', 700)
  const [all, text, add, count, go] = [
    await rect(page, 'ubc-writing .frame'),
    await rect(page, 'textarea'),
    await rect(page, '[slot="tools"]'),
    await rect(page, '.count'),
    await rect(page, '[slot="tools-end"]'),
  ]
  for (const part of [text, add, count, go]) {
    expect(part.left).toBeGreaterThanOrEqual(all.left)
    expect(part.right).toBeLessThanOrEqual(all.right)
    expect(part.bottom).toBeLessThanOrEqual(all.bottom)
  }
  expect(add.top).toBeGreaterThanOrEqual(text.bottom)
  expect(add.right).toBeLessThan(count.left)
  expect(count.right).toBeLessThanOrEqual(go.left)
  expect(go.right).toBeGreaterThan(all.right - 12)

  await box(page).focus()
  expect([await ring(page, 'ubc-writing .frame'), await ring(page, 'textarea')]).toEqual(['solid', 'none'])
  await page.locator('[slot="tools"]').focus()
  await page.keyboard.press('Shift')
  expect([await ring(page, 'ubc-writing .frame'), await ring(page, '[slot="tools"]')]).toEqual(['none', 'solid'])
})

test('an error and an offer stand below the frame', async ({ page }) => {
  await put(page, words + tool + send, 'keep="a"')
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.autocomplete = 'off'
  })
  await page.locator('[slot="tools-end"]').click()
  await expect(page.locator('.ubc-error')).toBeVisible()
  await expect(box(page)).toBeFocused()
  expect((await rect(page, '.ubc-error')).top).toBeGreaterThanOrEqual((await rect(page, 'ubc-writing .frame')).bottom)
  await box(page).fill('My first answer')
  await page.evaluate(() => {
    document.querySelector('ubc-writing')!.take()
  })
  await page.evaluate(() => {
    const old = document.querySelector('ubc-writing')!
    old.replaceWith(old.cloneNode(true))
  }) // the app draws the page again
  await expect(page.locator('.offer')).toBeVisible()
  expect((await rect(page, '.offer')).top).toBeGreaterThanOrEqual((await rect(page, 'ubc-writing .frame')).bottom)
})

for (const layout of ['toolbar', 'line'])
  test(`three tools fit at 320 px with text of 200%: ${layout}`, async ({ page }) => {
    await put(
      page,
      words + tool + '<select slot="tools" aria-label="Notes"><option>Week 3 notes</select>' + send,
      `max="600" layout="${layout}"`,
      320,
    )
    await adjust(page, ':root { font-size: 200% }')
    await box(page).fill('Water vapour takes in heat.')
    await settle(page)
    await settle(page)
    expect(await sideways(page)).toBe(0)
    expect(await tooSmall(page)).toEqual([])
    const all = await rect(page, 'ubc-writing .frame')
    for (const part of ['textarea', '[slot="tools-end"]', 'select', '.count']) {
      expect((await rect(page, part)).left).toBeGreaterThanOrEqual(all.left)
      expect((await rect(page, part)).right).toBeLessThanOrEqual(all.right)
    }
    expect((await rect(page, 'textarea')).width).toBeGreaterThan(200)
  })

for (const old of [false, true])
  test(`line: long words take the first row, and the caret stays${old ? ', in a browser without field-sizing' : ''}`, async ({
    page,
  }) => {
    if (old)
      await page.addInitScript(() => {
        CSS.supports = () => false
      })
    await put(page, words + tool + send, 'layout="line"')
    if (old) await adjust(page, 'ubc-writing textarea { field-sizing: fixed }')
    const isLong = async () => (await rect(page, '[slot="tools"]')).top >= (await rect(page, 'textarea')).bottom
    await box(page).fill('Why?')
    const small = await rect(page, 'ubc-writing .frame')
    expect(await isLong()).toBe(false)
    expect((await rect(page, '[slot="tools"]')).right).toBeLessThanOrEqual((await rect(page, 'textarea')).left)
    expect(small.height).toBeLessThan(64)

    await box(page).press('End')
    const seen: boolean[] = []
    for (const letter of ' does water vapour matter so much, if it leaves the air?') {
      await page.keyboard.type(letter)
      seen.push(await isLong())
    }
    expect(seen.lastIndexOf(false)).toBe(seen.indexOf(true) - 1) // it changes one time, and never to and fro
    await box(page).press('ArrowLeft')
    expect(await caret(page)).toEqual([true, 59, 59, 'Why? does water vapour matter so much, if it leaves the air?'])
    await box(page).fill('Why?')
    expect(await rect(page, 'ubc-writing .frame')).toEqual(small)
    await box(page).press('Shift+Enter')
    expect(await isLong()).toBe(true)
  })

test('line: the count shows only near the limit, and with long words', async ({ page }) => {
  await put(page, words + send, 'layout="line" max="40"', 700)
  await expect(page.locator('.count')).toBeHidden()
  await box(page).fill('Water vapour takes in heat.')
  await expect(page.locator('.count')).toHaveText('13 characters left')
  await expect(page.locator('.count')).toBeVisible()
  await box(page).fill('One\nTwo')
  await expect(page.locator('.count')).toBeVisible()
})

test('the first tool comes and the last one goes while a person writes: nothing of theirs changes', async ({
  page,
}) => {
  await put(page, words)
  expect(await box(page).getAttribute('slot')).toBeNull()
  const plain = await rect(page, 'textarea')
  await box(page).fill('Water vapour takes in heat.')
  await box(page).evaluate((each: HTMLTextAreaElement) => each.setSelectionRange(6, 12))
  const before = await caret(page)
  await page.evaluate(() => {
    document.querySelector('textarea')!.addEventListener('blur', () => document.body.setAttribute('data-blur', ''))
    const add = Object.assign(document.createElement('button'), {
      type: 'button',
      slot: 'tools',
      textContent: 'Add a file',
    })
    document.querySelector('ubc-writing')!.append(add)
  })
  await settle(page)
  expect((await rect(page, 'ubc-writing > button')).top).toBeLessThan((await rect(page, 'ubc-writing .frame')).bottom)
  expect(await caret(page)).toEqual(before)
  await page.keyboard.type('gas')
  await expect(box(page)).toHaveValue('Water gas takes in heat.')
  await page.evaluate(() => document.querySelector('button')!.remove())
  await settle(page)
  expect(await caret(page)).toEqual([true, 9, 9, 'Water gas takes in heat.'])
  expect(await box(page).getAttribute('slot')).toBeNull()
  expect(await rect(page, 'textarea')).toEqual(plain)
})

test('mistakes: each gives one warning, and the page still works', async ({ page }) => {
  const said = listen(page)
  await put(page, words + tool, 'layout="row"')
  expect(said).toEqual([expect.stringMatching(/layout="row".*"toolbar" or "line"/)])
  expect((await rect(page, 'ubc-writing > button')).top).toBeGreaterThanOrEqual((await rect(page, 'textarea')).bottom)
  said.length = 0
  await put(page, words, 'layout="line"') // no tools, so it does nothing
  expect(await box(page).getAttribute('slot')).toBeNull()
  expect(said).toEqual([])
  await put(page, `<label>Your answer <textarea name="t"></textarea></label>${tool}`, 'max="600"')
  expect(said).toEqual([expect.stringMatching(/<textarea>.*after its <label>/)])
  await expect(page.getByRole('button', { name: 'Add a file' })).toBeVisible()
  expect((await rect(page, 'ubc-writing > button')).top).toBeGreaterThanOrEqual((await rect(page, 'textarea')).bottom)
  await box(page).focus()
  expect(await ring(page, 'textarea')).toBe('solid')
})

test('a submit button is filled, one that waits is not, and forced colours show each edge', async ({
  page,
  browserName,
}) => {
  await put(page, words + tool + send)
  const look = (part: string) =>
    page.locator(part).evaluate((each) => {
      const { backgroundColor, color } = getComputedStyle(each)
      return [backgroundColor, color].join()
    })
  const ready = await look('[slot="tools-end"]')
  expect(await look('[slot="tools"]')).toContain('rgba(0, 0, 0, 0)')
  expect(ready).not.toContain('rgba(0, 0, 0, 0)')
  for (const name of ['disabled', 'aria-disabled']) {
    await page.evaluate((name) => document.querySelector('[slot="tools-end"]')!.setAttribute(name, 'true'), name)
    expect(await look('[slot="tools-end"]')).not.toBe(ready)
    await page.evaluate((name) => document.querySelector('[slot="tools-end"]')!.removeAttribute(name), name)
  }
  await adjust(page, '.mine { background: rgb(1, 2, 3) }')
  await page.evaluate(() => {
    document.querySelector('[slot="tools"]')!.className = 'mine'
  })
  expect(await look('[slot="tools"]')).toContain('rgb(1, 2, 3)')
  if (browserName === 'webkit') return // Safari has no forced colours
  await page.emulateMedia({ forcedColors: 'active' })
  for (const part of ['ubc-writing .frame', '[slot="tools"]', '[slot="tools-end"]'])
    expect(
      await page.locator(part).evaluate((each) => {
        const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(each)
        return [borderTopWidth, borderTopStyle, borderTopColor !== 'rgba(0, 0, 0, 0)'].join()
      }),
    ).toBe('2px,solid,true')
})

test('the tools are ordinary buttons with no script, and the box keeps its height when it comes', async ({ page }) => {
  for (const path of [answer, toolbar]) {
    await visit(page, path, 390, 844, false)
    const before = await rect(page, 'ubc-writing')
    await expect(page.locator('ubc-writing > button').first()).toBeVisible()
    expect(await tooSmall(page)).toEqual([])
    await visit(page, path, 390, 844)
    expect(Math.abs((await rect(page, 'ubc-writing')).height - before.height), path).toBeLessThan(20)
  }
})

for (const path of [toolbar, line])
  test(`${path}: Enter, Stop, the hint and Try again work with Send in the frame`, async ({ page }) => {
    await visit(page, path, 1280, 800)
    await install(page)
    const go = page.getByRole('button', { name: 'Send' })
    const sent = () =>
      page.evaluate(() => window.rig.sent.map(({ body }) => new URLSearchParams(body).get('message') ?? body))
    await expect(page.locator('ubc-chat .hint')).toBeVisible()
    await box(page).pressSequentially('What is')
    await box(page).press('Shift+Enter')
    await box(page).pressSequentially('albedo?')
    expect(await sent()).toEqual([])
    await box(page).press('Enter')
    await settle(page)
    expect(await sent()).toHaveLength(1)
    await expect(box(page)).toHaveValue('')
    await expect(go).toHaveAttribute('aria-disabled', 'true')

    await box(page).fill('And the next one')
    await go.evaluate((each: HTMLButtonElement) => each.click()) // Playwright waits for a button with aria-disabled, and a person does not
    await expect(page.locator('ubc-chat .wait')).toHaveText('Wait for the reply, or stop it.')
    expect(await sent()).toHaveLength(1)
    await page.getByRole('button', { name: 'Stop' }).click()
    await settle(page)
    await expect(go).not.toHaveAttribute('aria-disabled')
    await expect(box(page)).toHaveValue('And the next one')
    await page.getByRole('button', { name: 'Try again' }).click()
    await settle(page)
    expect(await sent()).toHaveLength(2)
  })

test('Stop stands beside the frame in each layout of ubc-chat', async ({ page }) => {
  for (const width of [1280, 390])
    for (const path of [toolbar, line])
      for (const layout of ['transcript', 'study', 'round', 'facing']) {
        await visit(page, path, width, 800)
        await install(page)
        await page.evaluate((layout) => document.querySelector('ubc-chat')!.setAttribute('layout', layout), layout)
        await box(page).fill('What is albedo?')
        await page.getByRole('button', { name: 'Send' }).click()
        await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
        await settle(page)
        const [stop, all] = [await rect(page, 'ubc-chat .stop'), await rect(page, 'ubc-writing .frame')]
        const where = `${path} ${layout} ${width}`
        expect(stop.left, where).toBeGreaterThanOrEqual(all.right)
        expect(stop.top, where).toBeGreaterThanOrEqual(all.top - 1)
        expect(stop.bottom, where).toBeLessThanOrEqual(all.bottom + 1)
        expect(await sideways(page), where).toBe(0)
      }
})

test('a press on the empty part of the toolbar goes to the words', async ({ page }) => {
  await put(page, words + tool + send)
  const [add, go] = [await rect(page, '[slot="tools"]'), await rect(page, '[slot="tools-end"]')]
  await page.mouse.click((add.right + go.left) / 2, (go.top + go.bottom) / 2)
  await expect(box(page)).toBeFocused()
})

test('the tool of the example keeps the words that are selected', async ({ page }) => {
  await visit(page, answer)
  await box(page).fill('My first answer.')
  await box(page).selectText()
  await page.getByRole('button', { name: 'Add an outline' }).click()
  await expect(box(page)).toHaveValue(/^My first answer\.[\s\S]*Why it happens:/)
})

const choose = async (page: Page, ...names: string[]) => {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add a file' }).click()
  await (await chooser).setFiles(names.map((name) => ({ name, mimeType: 'text/csv', buffer: Buffer.from('a,b') })))
  await settle(page)
}
const added = (page: Page) => page.locator('ubc-writing [slot="added"] li')
const long = 'temperatures-of-the-sea-surface-in-the-north-pacific-from-1979-until-2024-corrected.csv'

for (const [path, width] of [
  [toolbar, 1280],
  [toolbar, 320],
  [line, 1280],
  [line, 320],
] as const)
  test(`added files stand in the frame above the words: ${path}, ${width} px`, async ({ page }) => {
    await visit(page, path, width, 800)
    const empty = await rect(page, 'ubc-writing .frame')
    await choose(page, 'ice-core.csv')
    await choose(page, 'notes.pdf', long)
    await expect(added(page)).toHaveText(['ice-core.csv', 'notes.pdf', long])
    const [all, text, add] = [
      await rect(page, 'ubc-writing .frame'),
      await rect(page, 'textarea'),
      await rect(page, '#add'),
    ]
    for (const box of await added(page).evaluateAll((each) =>
      each.map((one) => one.getBoundingClientRect().toJSON()),
    )) {
      expect(box.left).toBeGreaterThanOrEqual(all.left)
      expect(box.right).toBeLessThanOrEqual(all.right)
      expect(box.top).toBeGreaterThanOrEqual(all.top)
      expect(box.bottom).toBeLessThanOrEqual(text.top)
    }
    expect(add.top, 'the tools are below the words').toBeGreaterThanOrEqual(text.bottom)
    expect(await sideways(page)).toBe(0)
    expect(await tooSmall(page)).toEqual([])
    await expect(page.locator('ubc-writing > [slot="below"]')).toHaveCount(0)
    for (const name of ['ice-core.csv', 'notes.pdf', long])
      await page.getByRole('button', { name: `Remove ${name}` }).click()
    await settle(page)
    expect((await rect(page, 'ubc-writing .frame')).height, 'empty, it takes no room').toBe(empty.height)
  })

test('a person removes files with the keyboard, and a screen reader hears each new file once', async ({ page }) => {
  await visit(page, toolbar, 390, 844)
  const status = page.locator('ubc-writing [role="status"]')
  await expect(status).toHaveText('')
  await choose(page, 'ice-core.csv')
  await expect(status).toHaveText('ice-core.csv added')
  await choose(page, 'notes.pdf', 'map.png')
  await expect(status).toHaveText('notes.pdf, map.png added')
  await page.getByRole('button', { name: 'Remove notes.pdf' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Remove map.png' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove ice-core.csv' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(added(page)).toHaveCount(0)
  await expect(box(page)).toBeFocused()
  await choose(page, 'ice-core.csv') // the same file again
  await expect(status).toHaveText('ice-core.csv added')
})

test('the message takes the ids of the files with it, and the next one starts with none', async ({ page }) => {
  await visit(page, toolbar, 1280, 800)
  await install(page)
  await choose(page, 'ice-core.csv', 'notes.pdf')
  await box(page).fill('What do these say?')
  await box(page).press('Enter')
  await settle(page)
  const ids = await page.evaluate(() => window.rig.sent.map(({ body }) => new URLSearchParams(body).getAll('file')))
  expect(ids).toEqual([[expect.stringMatching(/./), expect.stringMatching(/./)]])
  expect(new Set(ids[0]).size).toBe(2)
  await expect(added(page)).toHaveCount(0)
})

test('Try again sends the files of a question that was lost, and the file for the next question stays', async ({
  page,
}) => {
  await visit(page, toolbar, 1280, 800)
  await install(page)
  const files = () => page.evaluate(() => window.rig.sent.map(({ body }) => new URLSearchParams(body).getAll('file')))
  await choose(page, 'ice-core.csv')
  await box(page).fill('What does this say?')
  await box(page).press('Enter')
  await settle(page)
  await page.evaluate(() => window.rig.refuse()) // no network
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await choose(page, 'map.png')
  await page.getByRole('button', { name: 'Try again' }).click()
  await settle(page)
  const [first, second] = await files()
  expect(first).toHaveLength(1)
  expect(second).toEqual(first)
  await expect(added(page)).toHaveText(['map.png'])
})

test('the files stay when the app refuses the message', async ({ page }) => {
  await visit(page, toolbar, 1280, 800)
  await page.evaluate(() =>
    document.querySelector('ubc-chat')!.addEventListener(
      'ubc-send',
      (event) => {
        event.preventDefault()
        ;(event as CustomEvent).detail.answer = async () => {}
      },
      true,
    ),
  ) // nobody answers
  await choose(page, 'ice-core.csv')
  await box(page).fill('What does this say?')
  await box(page).press('Enter')
  await settle(page)
  await expect(box(page)).toHaveValue('What does this say?')
  await expect(added(page)).toHaveText(['ice-core.csv'])
})

test('an app that writes the whole list again: a screen reader hears only the new file', async ({ page }) => {
  await put(page, `${words}<ul slot="added"></ul>${tool}`)
  const status = page.locator('ubc-writing [role="status"]')
  const draw = (...names: string[]) =>
    page.evaluate(
      (names) =>
        document.querySelector('ul')!.replaceChildren(
          ...names.map((name) => {
            const line = document.createElement('li')
            line.append(
              Object.assign(document.createElement('span'), { textContent: name }),
              Object.assign(document.createElement('button'), { type: 'button', ariaLabel: `Remove ${name}` }),
            )
            return line
          }),
        ),
      names,
    )
  await draw('a.csv')
  await expect(status).toHaveText('a.csv added')
  await draw('a.csv', 'b.csv')
  await expect(status).toHaveText('b.csv added')
  await draw('b.csv')
  await expect(status).toHaveText('')
})
