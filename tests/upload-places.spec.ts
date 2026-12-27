// ubc-upload with the layout "places": a <div> for each thing that the app asks for, with its own label, input and list.
import { expect, test as base, type Page } from '@playwright/test'
import { extrasReady } from './open.ts'
import { axe, listen, settle, sideways, tooSmall } from './pages.ts'
import { startUploads } from './upload-server.ts'

type Lab = Awaited<ReturnType<typeof startUploads>> & { open(form: string): Promise<void> }
const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    let html = ''
    const server = await startUploads({
      routes: {
        'GET /lab': ({ send }) => send(200, html),
        'GET /next': ({ send }) => send(200, '<!doctype html><title>Next</title><h1>Next</h1>'),
      },
    })
    await use({
      ...server,
      open: async (main) => {
        html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lab 3</title>
        <link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script></head><body><ubc-app name="Lab reports"><h1>Lab 3</h1>${main}</ubc-app></body></html>`
        await page.goto(`${server.url}/lab`)
        await extrasReady(page)
        await settle(page)
      },
    })
    await server.close()
  },
})

const line = (id: string, name: string, remove = true) =>
  `<li data-file="${id}">${name} <small>2.1 MB</small> ${remove ? `<button name="remove" value="${id}" formnovalidate>Remove</button>` : ''}</li>`
const report = (settings = '', list = '') =>
  `<div id="report"><label>Your report <small>One PDF.</small> <input type="file" name="report" accept=".pdf" ${settings}></label><ul>${list}</ul></div>`
const photos = (settings = 'multiple data-max-files="3"', list = '') =>
  `<div id="photos"><label>Photos of your work <small>Up to 3 photos.</small> <input type="file" name="photo" accept="image/*" ${settings}></label><ul>${list}</ul></div>`
const data = (settings = '', list = '') =>
  `<div id="data"><label>Your measurements <small>One CSV file.</small> <input type="file" name="measurements" accept=".csv" ${settings}></label><ul>${list}</ul></div>`
const form = (
  places = report() + photos() + data(),
  settings = 'layout="places" max-mb="9" next="/next"',
  action = '/files',
) =>
  `<form method="post" action="${action}" enctype="multipart/form-data"><ubc-upload ${settings}>${places}</ubc-upload><button>Send files</button></form>`

const type = (name: string) =>
  name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.csv') ? 'text/csv' : 'application/pdf'
const choose = async (page: Page, field: string, ...names: string[]) => {
  await page
    .locator(`input[name="${field}"]`)
    .setInputFiles(names.map((name) => ({ name, mimeType: type(name), buffer: Buffer.from(`words of ${name}`) })))
  await settle(page)
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const send = (page: Page) => button(page, 'Send files').click()
/** What a person sees in each place, in the order of the page: its name, its files with their state, and the words of its button. */
const places = (page: Page) =>
  page.locator('ubc-upload').evaluate((el) =>
    [...el.shadowRoot!.querySelectorAll('[part="place"]')].map((place) => {
      const words = (part: Element) => part.textContent!.replace(/\s+/g, ' ').trim()
      const isSeen = (part: Element) => part.getClientRects().length > 0
      const own = place.querySelector('slot')!.assignedElements()[0] // none until the next frame, when the app changed its page
      return [
        own?.querySelector('label, h2, strong')?.firstChild!.textContent!.trim(),
        [...place.querySelectorAll('li')].map(
          (li) => `${words(li.querySelector('.name')!)}: ${words(li.querySelector('.state')!)}`,
        ),
        [...place.querySelectorAll('[part="choose"], .none, .error')]
          .filter(isSeen)
          .map((part) => words(part.querySelector('span') ?? part)),
      ]
    }),
  )
const shows = (page: Page, ...all: [string, string[], string[]][]) => expect.poll(() => places(page)).toEqual(all)
const empty = ['Nothing yet.', 'Choose a file']
/** Files dropped on a part of the page, or on a part inside the element. It says whether the browser was stopped from opening them. */
const drop = (page: Page, on: string, ...names: string[]) =>
  page
    .locator(on)
    .first()
    .evaluate((el, names) => {
      const items = names.map((name) => ({
        kind: 'file',
        getAsFile: () => new File(['words'], name),
        webkitGetAsEntry: () => ({ name, isDirectory: false }),
      }))
      return ['dragover', 'drop'].map((type) => {
        const event = new DragEvent(type, { bubbles: true, composed: true, cancelable: true })
        Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], items } })
        return !el.dispatchEvent(event)
      })
    }, names)

test('"Choose a file first." goes when a file in another place is sent', async ({ page, lab }) => {
  await lab.open(form())
  await send(page)
  await shows(
    page,
    ['Your report', [], [...empty, 'Choose a file first.']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', [], empty],
  )
  await choose(page, 'measurements', 'm.csv')
  await page.route('**/files', () => {}) // the server never answers
  await send(page)
  await shows(
    page,
    ['Your report', [], empty],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', [expect.stringMatching(/^m\.csv: Sending/) as unknown as string], ['Choose another file']],
  )
})

test('three places: each file has the name of its input, and each list is in its place', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form())
  await shows(
    page,
    ['Your report', [], empty],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', [], empty],
  )
  await expect(button(page, 'Choose a file Your report')).toBeVisible()
  await expect(button(page, 'Choose files Photos of your work')).toBeVisible()
  await expect(button(page, 'Choose a file Your measurements')).toBeVisible()

  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Choose a file Your measurements').click()
  expect(await (await chooser).element().getAttribute('name')).toBe('measurements')

  await choose(page, 'measurements', 'c.csv') // not in the order of the page
  await choose(page, 'photo', '1.jpg', '2.jpg')
  await choose(page, 'report', 'a.pdf')
  await shows(
    page,
    ['Your report', ['a.pdf: Not sent yet'], ['Choose another file']],
    ['Photos of your work', ['1.jpg: Not sent yet', '2.jpg: Not sent yet'], ['Choose more files']],
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
  )
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts.map(({ order, files }) => [order.at(-1), ...files]).sort()).toEqual([
    ['measurements', 'c.csv'],
    ['photo', '1.jpg'],
    ['photo', '2.jpg'],
    ['report', 'a.pdf'],
  ])
  expect(said).toEqual([])
})

test('a CSV in the place for a PDF is refused there, and the others are untouched', async ({ page, lab }) => {
  await lab.open(form())
  await choose(page, 'measurements', 'c.csv')
  await choose(page, 'report', 'c.csv')
  const refused = 'c.csv: Not stored. This place does not take this kind of file.'
  await shows(
    page,
    ['Your report', [refused], ['Choose another file']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
  )
  await send(page)
  await shows(
    page,
    ['Your report', [refused], ['Choose another file']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', ['c.csv: Stored'], []],
  )
  expect(lab.posts.map(({ order }) => order.at(-1))).toEqual(['measurements'])
  await expect(button(page, 'Remove c.csv').first()).toBeFocused()
  expect(page.url()).toContain('/lab')
})

test('the focus goes to the first problem in the order of the page, not in the order of choosing', async ({
  page,
  lab,
}) => {
  await lab.open(form())
  await choose(page, 'measurements', 'wrong.jpg')
  await choose(page, 'report', 'wrong.csv')
  await send(page)
  await expect(button(page, 'Remove wrong.csv')).toBeFocused()
})

test('data-max-files: the fourth photo of three is refused, and the button goes when the place is full', async ({
  page,
  lab,
}) => {
  await lab.open(form())
  await page
    .locator('ubc-upload')
    .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await choose(page, 'photo', '1.jpg', '2.jpg', '3.jpg', '4.jpg')
  const over = '4.jpg: Not stored. You can add at most 3 files. Remove one first.'
  await shows(
    page,
    ['Your report', [], empty],
    [
      'Photos of your work',
      ['1.jpg: Not sent yet', '2.jpg: Not sent yet', '3.jpg: Not sent yet', over],
      ['Choose more files'],
    ],
    ['Your measurements', [], empty],
  )
  await button(page, 'Remove 4.jpg').click()
  await expect(button(page, 'Choose more files Photos of your work')).toBeFocused() // the button of its own place
  await send(page)
  await shows(
    page,
    ['Your report', [], empty],
    ['Photos of your work', ['1.jpg: Stored', '2.jpg: Stored', '3.jpg: Stored'], []],
    ['Your measurements', [], empty],
  )
})

test('max-files counts all places together, and says so', async ({ page, lab }) => {
  await lab.open(form(report('', line('a', 'a.pdf')) + photos() + data(), 'layout="places" max-files="2" next="/next"'))
  await choose(page, 'photo', '1.jpg', '2.jpg')
  await shows(
    page,
    ['Your report', ['a.pdf: Stored'], []],
    [
      'Photos of your work',
      ['1.jpg: Not sent yet', '2.jpg: Not stored. You can add at most 2 files. Remove one first.'],
      ['Choose more files'],
    ],
    ['Your measurements', [], empty],
  )
  await button(page, 'Remove 2.jpg').click()
  await page
    .locator('ubc-upload')
    .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await send(page)
  await shows(
    page,
    ['Your report', ['a.pdf: Stored'], []],
    ['Photos of your work', ['1.jpg: Stored'], []],
    ['Your measurements', [], ['Nothing yet.']],
  )
  await expect(page.getByText('2 of 2 files stored. To add another, remove one first.')).toBeVisible()
  await expect(page.locator('input[name="report"]')).not.toHaveJSProperty('multiple', true) // max-files is not about one input
})

test('a <div> with neither an input nor a list is an introduction, and stays above the places', async ({
  page,
  lab,
}) => {
  await lab.open(form(`<div id="intro">Each file can have at most 9 MB.</div>${report()}${data()}`))
  await shows(page, ['Your report', [], empty], ['Your measurements', [], empty])
  const [intro, first] = [await page.locator('#intro').boundingBox(), await page.locator('#report').boundingBox()]
  expect(intro!.y + intro!.height).toBeLessThanOrEqual(first!.y)
})

test('max-files that is smaller than the number of required places warns', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form(report('required') + photos() + data('required'), 'layout="places" max-files="2"'))
  expect(said).toEqual([])
  await lab.open(form(report('required') + photos() + data('required'), 'layout="places" max-files="1"'))
  expect(said).toEqual([expect.stringContaining('max-files="1" and 2 required places')])
})

test('an input can have its own words for its button', async ({ page, lab }) => {
  await lab.open(form(report() + photos('multiple data-choose="Choose photos" data-more="Add a photo"')))
  await expect(button(page, 'Choose photos Photos of your work')).toBeVisible()
  await expect(button(page, 'Choose a file Your report')).toBeVisible()
  await choose(page, 'photo', '1.jpg')
  await expect(button(page, 'Add a photo Photos of your work')).toBeVisible()
  await page.locator('input[name="photo"]').evaluate((el) => el.setAttribute('data-more', 'Ajouter une photo'))
  await expect(button(page, 'Ajouter une photo Photos of your work')).toBeVisible()
})

test('data-max-files and multiple must agree', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(
    form(report('data-max-files="many"') + photos('data-max-files="3"') + data('multiple data-max-files="1"')),
  )
  await expect(page.locator('input[name="photo"]')).toHaveJSProperty('multiple', true)
  await expect(page.locator('input[name="measurements"]')).toHaveJSProperty('multiple', false)
  expect(said.map((words) => words.match(/data-max-files="\w+"(, so it \w+)?/)?.[0])).toEqual([
    'data-max-files="many"',
    'data-max-files="3", so it added',
    'data-max-files="1", so it took',
  ])
})

test('two required places are empty: both say so, and the focus is on the first', async ({ page, lab }) => {
  await lab.open(form(report('required') + photos() + data('required')))
  await send(page)
  const missing = [...empty, 'Choose a file first.']
  await shows(
    page,
    ['Your report', [], missing],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', [], missing],
  )
  await expect(button(page, 'Choose a file Your report')).toBeFocused()
  await expect(button(page, 'Choose a file Your report')).toHaveAccessibleDescription('Choose a file first.')
  await expect(button(page, 'Choose files Photos of your work')).toHaveAccessibleDescription('')

  await choose(page, 'report', 'a.pdf')
  await send(page)
  await shows(
    page,
    ['Your report', ['a.pdf: Not sent yet'], ['Choose another file']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', [], missing],
  )
  await expect(button(page, 'Choose a file Your measurements')).toBeFocused()
  expect(lab.posts).toEqual([])
})

test('stored files are in their places, and Remove opens the button again', async ({ page, lab }) => {
  await lab.open(
    form(report('', line('a1', 'a.pdf')) + photos(undefined, line('b1', '1.jpg') + line('b2', '2.jpg')) + data()),
  )
  lab.stored.push({ id: 'a1', name: 'a.pdf', bytes: Buffer.from('a'), person: 'nobody' })
  await shows(
    page,
    ['Your report', ['a.pdf: Stored'], []],
    ['Photos of your work', ['1.jpg: Stored', '2.jpg: Stored'], ['Choose more files']],
    ['Your measurements', [], empty],
  )
  await expect(page.locator('#report ul')).toBeHidden()
  await button(page, 'Remove a.pdf').click()
  await shows(
    page,
    ['Your report', [], empty],
    ['Photos of your work', ['1.jpg: Stored', '2.jpg: Stored'], ['Choose more files']],
    ['Your measurements', [], empty],
  )
  await expect(button(page, 'Choose a file Your report')).toBeFocused()
  expect(lab.stored).toEqual([])
})

test('a file dropped on a place goes to that place; dropped between places, nothing opens, and words say why', async ({
  page,
  lab,
}) => {
  await lab.open(form(`<p id="intro">Each file can have at most 9 MB.</p>${report()}${photos()}${data()}`))
  const missed = page.locator('.summary').getByText('Nothing was added. Drop each file on its own place.')
  const nothing: [string, string[], string[]][] = [
    ['Your report', [], empty],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', [], empty],
  ]
  for (const between of ['ubc-upload', '#intro', '.summary']) {
    expect(await drop(page, between, 'a.pdf'), between).toEqual([true, true])
    await expect(missed).toBeVisible()
    await shows(page, ...nothing)
  }
  await expect(page.locator('ubc-upload').getByRole('alert')).toContainText('Drop each file on its own place.')

  expect(await drop(page, '#data label', 'c.csv')).toEqual([true, true]) // on the words of the app
  expect(await drop(page, '[part="place"]:nth-of-type(2) [part="choose"]', '1.jpg', '2.jpg')).toEqual([true, true]) // on our button
  await expect(missed).toBeHidden()
  await shows(
    page,
    nothing[0]!,
    ['Photos of your work', ['1.jpg: Not sent yet', '2.jpg: Not sent yet'], ['Choose more files']],
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
  )
  expect(page.url()).toContain('/lab')
})

test('a file dropped on a closed place is not taken, and words say so', async ({ page, lab }) => {
  await lab.open(form(report('disabled') + photos()))
  expect(await drop(page, '#report', 'a.pdf')).toEqual([true, true])
  await shows(page, ['Your report', [], empty], ['Photos of your work', [], ['Nothing yet.', 'Choose files']])
  await expect(page.locator('.summary')).toHaveText('Nothing was added. Drop each file on its own place.')
})

test('a file dropped on a place with one stored file replaces it, after the new one is stored', async ({
  page,
  lab,
}) => {
  await lab.open(form(report('', line('a1', 'old.pdf')) + data()))
  lab.stored.push({ id: 'a1', name: 'old.pdf', bytes: Buffer.from('a'), person: 'nobody' })
  await drop(page, '#report', 'new.pdf')
  await shows(page, ['Your report', ['old.pdf: Stored', 'new.pdf: Not sent yet'], []], ['Your measurements', [], empty])
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.stored.map(({ name }) => name)).toEqual(['new.pdf'])
})

test('places in a larger form with `to`', async ({ page, lab }) => {
  await lab.open(form(undefined, 'layout="places" to="/files"', '/answer'))
  await choose(page, 'measurements', 'c.csv')
  await choose(page, 'report', 'a.pdf')
  await send(page)
  await page.waitForURL('**/hand-in')
  expect(lab.posts.map(({ path, files }) => [path, ...files])).toEqual([
    ['/files', 'c.csv'],
    ['/files', 'a.pdf'],
    ['/answer'],
  ])
  expect(lab.posts[2]!.fields.filter(([name]) => name === 'upload-id')).toHaveLength(2)
})

test('an input that a script adds or takes away gets or loses its place', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form(report() + data()))
  await choose(page, 'report', 'a.pdf')
  await choose(page, 'measurements', 'c.csv')
  await page.locator('#report').evaluate((el, html) => el.insertAdjacentHTML('afterend', html), photos())
  await shows(
    page,
    ['Your report', ['a.pdf: Not sent yet'], ['Choose another file']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
  )
  await page.locator('#report').evaluate((el) => el.remove())
  await shows(
    page,
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
  )
  // The app changes the order of its places.
  await page.locator('#photos').evaluate((el) => el.parentElement!.append(el))
  await shows(
    page,
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
  )
  // An app that draws again takes away what we wrote on its parts.
  await page.locator('#photos').evaluate((el) => {
    el.removeAttribute('slot')
    el.querySelector('ul')!.hidden = false
  })
  await settle(page)
  await shows(
    page,
    ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
  )
  await expect(page.locator('#photos ul')).toBeHidden()
  // An app hides a place with its <div>.
  await page.locator('#photos').evaluate((el) => {
    ;(el as HTMLElement).hidden = true
  })
  await expect(button(page, 'Choose files Photos of your work')).toBeHidden()
  // The last place is still a place, also when its words were in another slot before.
  await page.locator('#photos').evaluate((el) => el.remove())
  await shows(page, ['Your measurements', ['c.csv: Not sent yet'], ['Choose another file']])
  await expect(page.locator('#data label')).toBeVisible()
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.stored.map(({ name }) => name)).toEqual(['c.csv'])
  expect(said).toEqual([])
})

test('without layout, one place that is left becomes a list, and its words stay', async ({ page, lab }) => {
  await lab.open(form(report() + data(), 'next="/next"'))
  await page.locator('#report').evaluate((el) => el.remove())
  await settle(page)
  await expect(page.locator('#data label')).toBeVisible()
  await expect(page.getByText('No file chosen yet.')).toBeVisible()
  await expect(page.locator('#data')).not.toHaveAttribute('slot', /./)
})

test('a page of what was handed in has places with a heading and a list, and no input', async ({ page, lab }) => {
  const said = listen(page)
  const place = (name: string, list: string) => `<div><h2>${name}</h2><ul>${list}</ul></div>`
  await lab.open(
    `<ubc-upload layout="places">${place('Your report', line('a', 'a.pdf', false))}${place('Photos of your work', line('b', '1.jpg', false) + line('c', '2.jpg', false))}${place('Your measurements', '')}</ubc-upload>`,
  )
  await shows(
    page,
    ['Your report', ['a.pdf: Stored'], []],
    ['Photos of your work', ['1.jpg: Stored', '2.jpg: Stored'], []],
    ['Your measurements', [], ['Nothing yet.']],
  )
  await expect(page.locator('ubc-upload').getByRole('button')).toHaveCount(0)
  await expect(page.getByText('a.pdf').filter({ visible: true })).toHaveCount(1)
  expect(await axe(page)).toEqual([])
  expect(said).toEqual([])
})

test('a place that is closed has no input, and stays beside the open ones', async ({ page, lab }) => {
  await lab.open(
    form(
      `<div><strong>Your report</strong><ul>${line('a', 'a.pdf', false)}</ul></div>${photos()}`,
      'max-files="5" next="/next"',
    ),
  )
  await shows(
    page,
    ['Your report', ['a.pdf: Stored'], []],
    ['Photos of your work', [], ['Nothing yet.', 'Choose files']],
  )
  await choose(page, 'photo', '1.jpg')
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts.map(({ order }) => order.at(-1))).toEqual(['photo'])
})

test('one input in a wrapper: the list of the app is out of sight, and each file shows once', async ({ page, lab }) => {
  await lab.open(form(report('', line('a', 'a.pdf')), 'next="/next"'))
  await expect(page.locator('ubc-upload .name')).toHaveText('a.pdf')
  await expect(page.locator('#report ul')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(1)
})

test('another layout with places warns, and so do two inputs in one <div>', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form(report() + data(), 'layout="sheets" next="/next"'))
  await shows(page, ['Your report', [], empty], ['Your measurements', [], empty])
  expect(said).toEqual([expect.stringContaining('layout="sheets" and more than one place, so it shows places')])

  said.length = 0
  await lab.open(form(`<div>${report()}${data()}</div>`))
  await expect(button(page, 'Choose a file Your report')).toBeVisible()
  await expect(button(page, 'Choose a file Your measurements')).toBeVisible()
  expect(said).toEqual([expect.stringContaining('no <div> for each')])
})

test('the words of a place are beside its files on a laptop and above them on a phone, and nothing is cut at 320 px', async ({
  page,
  lab,
}) => {
  const long = 'Group-7-sea-ice-thickness-measurements-and-calculations-week-3-final-checked.pdf'
  await lab.open(form(report('', line('a', long)) + photos() + data()))
  const at = async (width: number) => {
    await page.setViewportSize({ width, height: 900 })
    await settle(page)
    const [words, name, choose] = await Promise.all(
      [
        page.locator('#report label'),
        page.locator('ubc-upload .name').first(),
        button(page, 'Choose files Photos of your work'),
      ].map((part) => part.boundingBox()),
    )
    return { words: words!, name: name!, choose: choose! }
  }
  const wide = await at(1200)
  expect(wide.words.x + wide.words.width).toBeLessThanOrEqual(wide.name.x)
  expect(wide.choose.x).toBeCloseTo(wide.name.x, 0)
  expect(Math.abs(wide.words.y - wide.name.y)).toBeLessThan(8)
  for (const width of [390, 320]) {
    const phone = await at(width)
    expect(phone.words.y + phone.words.height).toBeLessThanOrEqual(phone.name.y)
    expect(phone.choose.width).toBeGreaterThan(width * 0.8)
    expect(await sideways(page)).toBe(0)
  }
  expect(await tooSmall(page)).toEqual([])
  expect(await axe(page)).toEqual([])
})
