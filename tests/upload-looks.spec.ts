// ubc-upload with the layouts "sheets" and "line": what a person sees at each moment, on a laptop and on a phone.
import { expect, test as base, type Page } from '@playwright/test'
import { contrast } from './look.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, listen, settle, sideways, tooSmall } from './pages.ts'
import { startUploads } from './upload-server.ts'

type Lab = Awaited<ReturnType<typeof startUploads>> & { open(html?: string): Promise<void> }

const input = '<input type="file" name="file" accept=".pdf,.csv,image/*" multiple>'
const form = (
  layout: string,
  {
    list = '',
    field = `<label>Your files <small>PDF, photos or CSV.</small> ${input}</label>`,
    settings = 'max-files="5"',
  } = {},
) => `<!doctype html>
  <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lab 3</title>
  <link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script></head><body><ubc-app name="Lab reports"><h1>Lab 3</h1>
  <form method="post" action="/files" enctype="multipart/form-data"><ubc-upload layout="${layout}" ${settings}>${field}<ul>${list}</ul></ubc-upload><button>Send files</button></form></ubc-app></body></html>`
const line = (id: string, name: string, size = '2.1 MB', remove = true) =>
  `<li data-file="${id}">${name} <small>${size}</small> ${remove ? `<button name="remove" value="${id}" formnovalidate>Remove</button>` : ''}</li>`
const five = ['1', '2', '3', '4', '5'].map((name) => line(name, `${name}.pdf`)).join('')

const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    let html = ''
    const server = await startUploads({ routes: { 'GET /lab': ({ send }) => send(200, html) } })
    await use({
      ...server,
      open: async (now = html) => {
        html = now
        await page.goto(`${server.url}/lab`)
        await extrasReady(page)
        await page
          .locator('ubc-upload')
          .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault())) // the page stays
        await settle(page)
      },
    })
    await server.close()
  },
})

const file = (
  name: string,
  size = 100,
  mimeType = name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.txt') ? 'text/plain' : 'application/pdf',
) => ({ name, mimeType, buffer: Buffer.alloc(size, name) })
const choose = async (page: Page, ...files: ReturnType<typeof file>[]) => {
  await page.locator('ubc-upload input').setInputFiles(files)
  await settle(page)
}
const send = (page: Page) => page.getByRole('button', { name: 'Send files' }).click()
const button = (page: Page, name: string) => page.getByRole('button', { name })
const summary = (page: Page) => page.locator('ubc-upload [part="summary"]')
const files = (page: Page) => page.locator('ubc-upload summary')
/** The names in a list that a person sees. */
const seen = (page: Page) => page.locator('ubc-upload [part="file"]:visible .name').allTextContents()
const setLayout = async (page: Page, layout: string) => {
  await page.locator('ubc-upload').evaluate((el, layout) => el.setAttribute('layout', layout), layout)
  await settle(page)
}
/** Holds a file over the element, lets it go there, or takes it away. */
const drag = (page: Page, type: 'dragover' | 'dragleave' | 'drop', to: 'inside' | 'outside' = 'outside') =>
  page.locator('ubc-upload').evaluate(
    (el, { type, to }) => {
      const items = [
        {
          kind: 'file',
          getAsFile: () => new File(['words'], 'dropped.pdf', { type: 'application/pdf' }),
          webkitGetAsEntry: () => ({ name: 'dropped.pdf', isDirectory: false }),
        },
      ]
      const relatedTarget =
        to === 'inside' ? el.shadowRoot!.querySelector('[part="choose"]') : document.querySelector('h1')
      const event = new DragEvent(type, { bubbles: true, cancelable: true, composed: true, relatedTarget })
      Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], items } })
      el.shadowRoot!.querySelector('[part="drop"]')!.dispatchEvent(event)
    },
    { type, to },
  )
const outline = (page: Page) =>
  page.locator('ubc-upload [part="drop"]').evaluate((el) => getComputedStyle(el).outlineStyle)
const lost = 'The connection is slow or lost'
const screens = [
  [1100, 800],
  [390, 844],
] as const

for (const layout of ['sheets', 'line'])
  test(`${layout}: sending, lost, five of five, stored: the words of each state are in sight, laptop and phone`, async ({
    page,
    lab,
  }) => {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height })
      const isLine = layout === 'line'
      const see = (text: string) =>
        expect(
          page.locator('ubc-upload').getByText(text, { exact: false }).filter({ visible: true }).first(),
          `${width}: ${text}`,
        ).toBeVisible()
      const fits = async (what: string) => {
        expect(await sideways(page), `${width}: ${what}`).toBe(0)
        expect(await tooSmall(page), `${width}: ${what}`).toEqual([])
      }
      await lab.open(form(layout))
      await see(isLine ? 'No file chosen yet.' : 'Drop your files here')
      await expect(button(page, isLine ? 'Choose files' : 'Or choose files')).toBeVisible()
      await fits('empty')

      lab.slow(700_000)
      await lab.open(form(layout, { list: line('a', 'report.pdf') }))
      await choose(page, file('photo.jpg', 5_000_000), file('notes.txt'))
      await send(page)
      if (isLine) await expect(summary(page)).toHaveText(/^1 of 3 stored\. Sending photo\.jpg, \d{1,3}%$/) // any percent: the computer can take the whole file at once
      await see('Sending')
      await see('Not stored.')
      await see('This page does not take this kind of file.')
      await see('Keep this page open until your files are stored.')
      await fits('sending')
      lab.slow()
      await expect(page.locator('ubc-upload [data-state="stored"]')).toHaveCount(2)
      if (isLine) await expect(summary(page)).toHaveText('2 of 3 stored.')

      lab.next('cut')
      await lab.open(form(layout, { list: line('a', 'report.pdf') }))
      await choose(page, file('photo.jpg', 200_000), file('second.jpg'))
      await send(page)
      await see(lost)
      if (isLine) await expect(summary(page)).toHaveText('1 of 3 stored. Sending has stopped.')
      else await see('Not sent yet')
      await expect(button(page, 'Try again photo.jpg')).toBeFocused()
      await fits('lost')

      await lab.open(form(layout, { list: five }))
      await see('5 of 5 files stored. To add another, remove one first.')
      if (isLine) await expect(summary(page)).toHaveText('5 files stored, 10.5 MB')
      else await expect(page.locator('ubc-upload').getByText('Stored', { exact: true })).toHaveCount(5)
      await expect(page.locator('ubc-upload [part="choose"]')).toBeHidden()
      await fits('five')

      await lab.open(
        form(layout, {
          list: line('a', 'report.pdf', '2.1 MB', false) + line('b', 'photo.jpg', '4.3 MB', false),
          field: '',
          settings: '',
        }),
      )
      await expect(page.locator('ubc-upload').getByText('Stored', { exact: true })).toHaveCount(2) // in "line", the list is open on a page that only shows files
      if (isLine) await expect(summary(page)).toHaveText('2 files stored, 6.4 MB')
      await expect(page.locator('ubc-upload').getByRole('button')).toHaveCount(0)
      await fits('stored')
    }
  })

test('changing layout while a file is sent keeps the request, the files and the focus', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form('list', { list: line('a', 'report.pdf') }))
  await choose(page, file('photo.jpg', 4_000_000), file('second.jpg'), file('notes.txt'))
  lab.slow(700_000)
  await send(page)
  await expect(page.locator('ubc-upload [data-state="sending"]')).toHaveCount(1)
  await page.locator('ubc-upload').evaluate((el) => {
    for (const li of el.shadowRoot!.querySelectorAll('li'))
      Object.assign(li, { mark: li.querySelector('.name')!.textContent })
  })
  for (const name of ['notes.txt', 'photo.jpg']) {
    // the first is outside the closed list, and the second opens it
    await button(page, `Remove ${name}`).focus()
    for (const layout of ['line', 'sheets', 'line', 'list', 'sheets', 'list']) {
      await setLayout(page, layout)
      await expect(button(page, `Remove ${name}`), `${name}, ${layout}`).toBeFocused()
      const all = await page
        .locator('ubc-upload')
        .evaluate((el) =>
          [...el.shadowRoot!.querySelectorAll('li')].map((li) => [
            (li as { mark?: string }).mark,
            li.querySelector('.name')!.textContent,
          ]),
        )
      expect(all.sort(), layout).toEqual(
        ['notes.txt', 'photo.jpg', 'report.pdf', 'second.jpg'].map((each) => [each, each]),
      )
    }
  }
  expect(lab.posts).toEqual([]) // the first request is still on its way
  lab.slow()
  await expect(page.locator('ubc-upload [data-state="stored"]')).toHaveCount(3)
  expect(lab.posts.map(({ files }) => files)).toEqual([['photo.jpg'], ['second.jpg']])
  expect(said).toEqual([])
})

test('line: a file with a problem is in sight while the list is closed, and there is one Remove for it to a keyboard', async ({
  page,
  lab,
  browserName,
}) => {
  await lab.open(form('line', { list: line('a', 'report.pdf') }))
  await choose(page, file('photo.jpg'), file('notes.txt'))
  expect(await seen(page)).toEqual(['notes.txt'])
  await expect(files(page)).toHaveText('3 files')
  await expect(button(page, 'Remove notes.txt')).toHaveCount(1)
  const stops = async () => {
    const all: string[] = []
    await button(page, 'Add').focus()
    for (;;) {
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari goes to buttons with Alt
      const text = await page
        .locator('ubc-upload')
        .evaluate((el) => el.shadowRoot!.activeElement?.textContent!.replace(/\s+/g, ' ').trim())
      if (!text) return all
      all.push(text)
    }
  }
  expect(await stops()).toEqual(['Remove notes.txt', '3 files'])
  await files(page).press('Enter')
  await expect.poll(() => seen(page)).toEqual(['report.pdf', 'photo.jpg', 'notes.txt'])
  await expect(files(page)).toBeFocused()
  expect(await stops()).toEqual(['3 files', 'Remove report.pdf', 'Remove photo.jpg', 'Remove notes.txt'])
  await expect(button(page, 'Remove notes.txt')).toHaveCount(1)
  await files(page).press('Enter')
  await expect.poll(() => seen(page)).toEqual(['notes.txt'])
  await button(page, 'Remove notes.txt').click()
  expect(await seen(page)).toEqual([])
  await expect(button(page, 'Add')).toBeFocused()
})

test('line: after Try again, the focus goes to the button of the list and never to another button', async ({
  page,
  lab,
}) => {
  await lab.open(form('line'))
  await choose(page, file('photo.jpg', 1_500_000), file('second.jpg', 3_000_000))
  lab.next('cut')
  await send(page)
  const again = button(page, 'Try again photo.jpg')
  await expect(again).toBeFocused()
  lab.slow(700_000)
  await again.press('Enter')
  await expect(page.locator('ubc-upload [data-state="sending"]')).toHaveCount(1)
  await expect(again).toBeFocused() // the line stays in sight while the file is sent again
  await expect(summary(page)).toHaveText(/^1 of 2 stored\. Sending second\.jpg/, { timeout: 15_000 })
  await expect(files(page)).toBeFocused()
  expect(await seen(page)).toEqual([])
  lab.slow()
  await expect(summary(page)).toHaveText('2 files stored, 4.4 MB')
  await expect(files(page)).toBeFocused()
})

test('line: the open list stays open when a file is stored, and the closed one stays closed', async ({ page, lab }) => {
  for (const isOpen of [true, false]) {
    await lab.open(form('line'))
    await choose(page, file('1.pdf'), file('2.pdf'))
    if (isOpen) await files(page).click()
    await send(page)
    await expect(summary(page)).toHaveText('2 files stored, 2 KB')
    await expect.poll(() => seen(page)).toEqual(isOpen ? ['1.pdf', '2.pdf'] : [])
    await choose(page, file('3.pdf'))
    await expect.poll(() => seen(page)).toEqual(isOpen ? ['1.pdf', '2.pdf', '3.pdf'] : [])
  }
})

test('line: the list is open at the start when all is stored, until the person chooses more or closes it', async ({
  page,
  lab,
}) => {
  const isOpen = () => page.locator('ubc-upload details').evaluate((el) => (el as HTMLDetailsElement).open)
  const two = form('line', { list: line('a', 'a.pdf') + line('b', 'b.pdf') })
  await lab.open(two)
  expect(await seen(page)).toEqual(['a.pdf', 'b.pdf'])
  await choose(page, file('c.pdf'))
  expect(await isOpen()).toBe(false)

  await lab.open(two)
  await files(page).click()
  await files(page).click()
  await choose(page, file('c.pdf'))
  expect(await isOpen(), 'the person opened it').toBe(true)

  await lab.open(form('line', { list: five })) // full: the line below says what to do
  expect(await isOpen()).toBe(false)
  await lab.open(form('line'))
  expect(await isOpen()).toBe(false)
})

test('line: one bar has a part for each file, and a size that we cannot read gives no total', async ({ page, lab }) => {
  await lab.open(form('line', { list: line('a', 'report.pdf', '2,1 Mo') }))
  await expect(summary(page)).toHaveText('1 file stored')
  const bars = page.locator('ubc-upload .bars')
  await expect(bars).toBeHidden()
  await choose(page, file('photo.jpg'), file('notes.txt'))
  expect(
    await bars.evaluate((el) => [...el.children].map((bar) => [(bar as HTMLProgressElement).value, bar.className])),
  ).toEqual([
    [100, ''],
    [0, ''],
    [0, 'not'],
  ])
  const widths = await bars.evaluate((el) => [...el.children].map((bar) => bar.getBoundingClientRect().width))
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2)
  await expect(page.getByRole('progressbar')).toHaveCount(0)
})

test('sheets: at 390 px the words are beside the sheet; at 900 px below it', async ({ page, lab }) => {
  await lab.open(form('sheets', { list: line('a', 'report.pdf') + line('b', 'measurements.numbers') }))
  const boxes = () =>
    page
      .locator('ubc-upload')
      .evaluate((el) =>
        ['.paper', '.name'].map(
          (part) => el.shadowRoot!.querySelector(part)!.getBoundingClientRect().toJSON() as DOMRect,
        ),
      )
  await page.setViewportSize({ width: 390, height: 844 })
  await settle(page)
  let [paper, name] = await boxes()
  expect(name!.left).toBeGreaterThan(paper!.right)
  expect(name!.top).toBeLessThan(paper!.bottom)
  await page.setViewportSize({ width: 900, height: 800 })
  await settle(page)
  ;[paper, name] = await boxes()
  expect(name!.top).toBeGreaterThan(paper!.bottom)
  expect(Math.abs(name!.left - paper!.left)).toBeLessThan(1)
  expect(await page.locator('ubc-upload .paper b').allTextContents()).toEqual(['PDF', 'FILE'])
})

test('sheets: a sheet fills while its file is sent', async ({ page, lab }) => {
  await lab.open(form('sheets'))
  await choose(page, file('photo.jpg', 4_000_000))
  lab.slow(700_000)
  await send(page)
  const fill = () =>
    page
      .locator('ubc-upload .paper')
      .evaluate((el) => el.querySelector('i')!.getBoundingClientRect().height / el.getBoundingClientRect().height)
  await expect.poll(fill).toBeGreaterThan(0.4)
  expect(await fill()).toBeLessThan(1)
  lab.slow()
  await expect(page.locator('ubc-upload').getByText('Stored', { exact: true })).toBeVisible()
  expect(await fill()).toBe(0)
})

test('drop works in list, sheets and line; the look while dragging goes when the pointer leaves', async ({
  page,
  lab,
}) => {
  for (const layout of ['list', 'sheets', 'line']) {
    await lab.open(form(layout))
    expect(await outline(page), layout).toBe('none')
    await drag(page, 'dragover')
    expect(await outline(page), layout).toBe('dashed')
    await drag(page, 'dragleave', 'inside')
    await setLayout(page, layout === 'list' ? 'line' : 'list') // a drawing does not take the look away
    expect(await outline(page), layout).toBe('dashed')
    await setLayout(page, layout)
    await drag(page, 'dragleave')
    expect(await outline(page), layout).toBe('none')
    await drag(page, 'dragover')
    await drag(page, 'drop')
    expect(await outline(page), layout).toBe('none')
    expect(
      await page
        .locator('ubc-upload')
        .evaluate((el) => (el as unknown as { files: File[] }).files.map(({ name }) => name)),
      layout,
    ).toEqual(['dropped.pdf'])
    for (const html of [form(layout, { list: five }), form(layout).replace('multiple>', 'multiple disabled>')]) {
      await lab.open(html)
      await drag(page, 'dragover')
      expect(await outline(page), `${layout}: it takes nothing`).toBe('none')
    }
  }
})

test('an unknown layout warns and shows list', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form('grid', { list: line('a', 'report.pdf') }))
  expect(said).toEqual([expect.stringContaining('has no layout "grid". It has: list, sheets, line, places.')])
  await expect(page.locator('ubc-upload .size')).toBeVisible()
  await expect(button(page, 'Choose more files')).toBeVisible()
  for (const layout of ['list', 'sheets', 'line']) await setLayout(page, layout)
  expect(said).toHaveLength(1)
})

test('required: in each layout the words and the focus are at the button', async ({ page, lab }) => {
  for (const layout of ['sheets', 'line']) {
    await lab.open(
      form(layout, { field: `<label>Your files ${input.replace('multiple', 'multiple required')}</label>` }),
    )
    await send(page)
    await expect(page.locator('ubc-upload').getByText('Choose a file first.')).toBeVisible()
    await expect(page.locator('ubc-upload [part="choose"]')).toBeFocused()
  }
})

test('long names, Arabic and HTML fit at 320 px and with text of 200%', async ({ page, lab }) => {
  const long = 'Group-7-sea-ice-thickness-measurements-and-calculations-week-3-final-checked.pdf'
  const html = '<img src=x onerror=alert(1)>.pdf'
  for (const layout of ['sheets', 'line']) {
    await page.setViewportSize({ width: 320, height: 640 })
    await lab.open(form(layout, { list: line('a', long) + line('b', 'قياسات الجليد البحري.csv') }))
    await choose(page, file(html), file(`${'z'.repeat(1996)}.txt`))
    if (layout === 'line') await files(page).click()
    await expect.poll(async () => (await seen(page)).length).toBe(4)
    expect(await page.locator('ubc-upload img').count()).toBe(0)
    for (const css of ['', ':root { font-size: 200% }'])
      for (const width of [320, 390, 700, 1100]) {
        await adjust(page, css)
        await page.setViewportSize({ width, height: 800 })
        await settle(page)
        const what = `${layout}, ${width} px, ${css}`
        expect(await sideways(page), what).toBe(0)
        expect(await tooSmall(page), what).toEqual([])
        expect(
          await page.locator('ubc-upload').evaluate((el) => {
            const { left, right } = el.shadowRoot!.querySelector('[part="drop"]')!.getBoundingClientRect()
            return [...el.shadowRoot!.querySelectorAll('.name, .state, button, [part="summary"]')]
              .filter((part) => {
                const box = part.getBoundingClientRect()
                return box.width && (box.left < left || box.right > right)
              })
              .map((part) => part.className)
          }),
          what,
        ).toEqual([])
      }
    await adjust(page, '')
  }
})

test('axe finds nothing, and the sheets and bars have an edge of 3 to 1, in light and dark', async ({ page, lab }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const layout of ['sheets', 'line']) {
      await lab.open(form(layout))
      expect(await axe(page), `${layout}, ${colorScheme}, empty`).toEqual([])
      await lab.open(form(layout, { list: line('a', 'report.pdf') }))
      await choose(page, file('photo.jpg'), file('notes.txt'))
      expect(await axe(page), `${layout}, ${colorScheme}`).toEqual([])
    }
    // The last page is "line". The colours of its parts, and then those of "sheets".
    const colours = (parts: Record<string, [string, string, string?]>) =>
      page
        .locator('ubc-upload')
        .evaluate(
          (el, parts) =>
            Object.entries(parts).map(
              ([what, [selector, property, pseudo]]) =>
                [
                  what,
                  getComputedStyle(el.shadowRoot!.querySelector(selector)!, pseudo).getPropertyValue(property),
                ] as const,
            ),
          parts,
        )
        .then((all) => Object.fromEntries(all))
    const action = await page.locator('ubc-upload summary').evaluate((el) => getComputedStyle(el).color) // the colour that fills a bar and a sheet
    const bar = await colours({
      edge: ['.bars progress', 'border-top-color'],
      wrong: ['.bars .not', 'border-top-color'],
      inside: ['.bars progress', 'background-color'],
    })
    for (const each of [bar.edge!, bar.wrong!, action])
      expect(contrast(each, bar.inside!), `${colorScheme}: ${each} on a bar`).toBeGreaterThanOrEqual(3)
    await setLayout(page, 'sheets')
    const paper = await colours({
      ready: ['[data-state="ready"] .paper', 'background-color'],
      stored: ['[data-state="stored"] .paper', 'background-color'],
      wrong: ['[data-state="refused"] .paper', 'background-color'],
      inside: ['.paper', 'background-color', '::before'],
      fill: ['.paper i', 'background-color'],
      around: ['[part="drop"]', 'background-color'],
      dashes: ['[part="drop"]', 'border-top-color'],
    })
    expect(paper.fill).toBe(action)
    for (const name of ['ready', 'stored', 'wrong'] as const)
      for (const other of ['inside', 'around'] as const)
        expect(contrast(paper[name]!, paper[other]!), `${colorScheme}: ${name}, ${other}`).toBeGreaterThanOrEqual(3)
    expect(contrast(paper.fill!, paper.inside!)).toBeGreaterThanOrEqual(3)
    expect(contrast(paper.dashes!, paper.around!)).toBeGreaterThanOrEqual(3)
  }
})

test('forced colours: each sheet and each bar has an edge, and nothing cuts it', async ({ page, lab }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await lab.open(form('sheets', { list: line('a', 'report.pdf') }))
  await choose(page, file('photo.jpg'), file('notes.txt'))
  for (const paper of await page.locator('ubc-upload .paper').all())
    expect(
      await paper.evaluate((el) => {
        const { borderTopStyle, borderTopWidth, clipPath } = getComputedStyle(el)
        return [borderTopStyle, borderTopWidth, clipPath]
      }),
    ).toEqual(['solid', '2px', 'none'])
  expect(
    await page
      .locator('ubc-upload [data-state="refused"] .paper')
      .evaluate((el) => getComputedStyle(el, '::after').borderTopWidth),
  ).toBe('4px')
  await setLayout(page, 'line')
  expect(
    await page
      .locator('ubc-upload .bars')
      .evaluate((el) => [...el.children].map((bar) => getComputedStyle(bar).borderTopStyle)),
  ).toEqual(['solid', 'solid', 'dashed'])
})

test('nothing moves by itself, so less motion needs no other look', async ({ page, lab }) => {
  await lab.open(form('sheets', { list: line('a', 'report.pdf') }))
  await setLayout(page, 'line')
  expect(
    await page.locator('ubc-upload').evaluate(
      (el) =>
        [...el.shadowRoot!.querySelectorAll('*')].filter((part) => {
          const { transitionDuration, animationName } = getComputedStyle(part)
          return transitionDuration !== '0s' || animationName !== 'none'
        }).length,
    ),
  ).toBe(0)
})

test.describe('with a finger', () => {
  test.skip(({ browserName }) => browserName === 'firefox', 'it has no phones')
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('sheets: nothing speaks of dropping', async ({ page, lab }) => {
    await lab.open(form('sheets'))
    await expect(page.locator('ubc-upload').getByText('Photos or files')).toBeVisible()
    await expect(button(page, 'Choose files Your files')).toBeVisible()
    await expect(page.locator('ubc-upload').getByText('Drop')).toHaveCount(0)
    await lab.open(form('sheets').replace('.pdf,.csv,image/*', '.pdf')) // it takes no photos, so it does not speak of them
    await expect(page.locator('ubc-upload').getByText('No file chosen yet.')).toBeVisible()
  })
})
