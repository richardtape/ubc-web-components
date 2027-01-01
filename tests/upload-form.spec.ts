// ubc-upload as a field in a larger form (`to`), two uploads in one form, and `at-once`. The order of things is in upload-form-rules.spec.ts.
import { writeFile } from 'node:fs/promises'
import { expect, test as base, type Page } from '@playwright/test'
import { extrasReady } from './open.ts'
import { listen, settle } from './pages.ts'
import { startUploads } from './upload-server.ts'

type Lab = Awaited<ReturnType<typeof startUploads>> & { open(html?: string): Promise<void>; show(html: string): void }

const whole = (
  main: string,
) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Week 3</title>
  <link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script></head><body><ubc-app name="Lab reports"><h1>Week 3</h1>${main}</ubc-app></body></html>`
const upload = ({
  settings = 'to="/files" max-mb="9"',
  name = 'photo',
  label = 'Your photos',
  more = '',
  list = '',
} = {}) =>
  `<ubc-upload ${settings}><label>${label} <input type="file" name="${name}" accept=".pdf" multiple ${more}></label><ul>${list}</ul></ubc-upload>`
const form = (uploads = upload(), { action = '/answer', attributes = '' } = {}) =>
  whole(`<form method="post" action="${action}" enctype="multipart/form-data" ${attributes}>
  <input type="hidden" name="token" value="t1"><label>Answer <textarea name="answer" required></textarea></label>${uploads}
  <button name="step" value="2">Send answer</button> <button name="save" value="draft" formnovalidate>Save</button> <button type="reset">Start again</button></form>`)

const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    let html = ''
    const server = await startUploads({
      routes: {
        'POST /hang': ({ request }) => {
          request.resume()
        }, // no answer ever comes
        'GET /lab': ({ send }) => send(200, html, { 'cache-control': 'no-store' }),
        'GET /next': ({ send }) => send(200, '<!doctype html><title>Next</title><h1>Next</h1>'),
      },
    })
    await use({
      ...server,
      show: (now) => {
        html = now
      },
      open: async (now = form()) => {
        html = now
        server.posts.length = server.stored.length = 0
        await page.goto(`${server.url}/lab`)
        await extrasReady(page)
        await settle(page)
      },
    })
    await server.close()
  },
})

const file = (name: string, size: number | string = `words of ${name}`) => ({
  name,
  mimeType: 'application/pdf',
  buffer: typeof size === 'number' ? Buffer.alloc(size, name) : Buffer.from(size),
})
const choose = async (page: Page, files: ReturnType<typeof file>[], at = 0) => {
  await page.locator('ubc-upload input').nth(at).setInputFiles(files)
  await settle(page)
}
const box = (page: Page) => page.getByLabel('Answer')
const button = (page: Page, name: string) => page.getByRole('button', { name })
const send = (page: Page) => button(page, 'Send answer').click()
const lines = (page: Page, at = 0) =>
  page
    .locator('ubc-upload')
    .nth(at)
    .evaluate((el) =>
      [...el.shadowRoot!.querySelectorAll('li')].map((li) =>
        [li.querySelector('.name')!, li.querySelector('.state')!].map((part) =>
          part.textContent.replace(/\s+/g, ' ').trim(),
        ),
      ),
    )
const shows = (page: Page, all: (string | RegExp)[][], at = 0) =>
  expect
    .poll(() => lines(page, at))
    .toEqual(all.map((line) => line.map((each) => (typeof each === 'string' ? each : expect.stringMatching(each)))))
const answers = (lab: Lab) => lab.posts.filter(({ path }) => path === '/answer')
const sent = (lab: Lab) => lab.posts.filter(({ path }) => path === '/files')
const ids = (lab: Lab, ...names: string[]) =>
  names.map((name) => ['upload-id', lab.stored.find((each) => each.name === name)!.id])
const names = (lab: Lab) => lab.stored.map(({ name }) => name).sort()
const done = (page: Page) => page.waitForURL('**/hand-in')

test('one press sends three files to `to`, then the form once, with three upload-id and no file', async ({
  page,
  lab,
}) => {
  const said = listen(page)
  await lab.open()
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf'), file('2.pdf'), file('3.pdf')])
  await send(page)
  await done(page)
  expect(lab.posts.map(({ path }) => path)).toEqual(['/files', '/files', '/files', '/answer'])
  const [post] = answers(lab)
  expect(post!.files).toEqual([])
  expect(post!.order).toEqual(['token', 'answer', 'step', 'upload-id', 'upload-id', 'upload-id'])
  expect(post!.fields).toEqual([
    ['token', 't1'],
    ['answer', 'Ice melts.'],
    ['step', '2'],
    ...ids(lab, '1.pdf', '2.pdf', '3.pdf'),
  ])
  expect(said).toEqual([])
})

test('a file post has the hidden fields and not the written answer', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf')])
  await send(page)
  await done(page)
  expect(sent(lab)[0]!.order).toEqual(['token', 'upload-id', 'photo'])
})

test('with no file the form goes as usual; with `required` it does not', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  await send(page)
  await done(page)
  expect(lab.posts.map(({ path, order }) => [path, order])).toEqual([['/answer', ['token', 'answer', 'step']]])

  await lab.open(form(upload({ more: 'required' })))
  await box(page).fill('Ice melts.')
  await send(page)
  await expect(page.getByText('Choose a file first.')).toBeVisible()
  await expect(button(page, 'Choose files')).toBeFocused()
  expect(lab.posts).toEqual([])
})

test('the name and value of the pressed button arrive, also when it is disabled or gone by then', async ({
  page,
  lab,
}) => {
  for (const change of ['none', 'disabled', 'gone']) {
    await lab.open()
    await box(page).fill('Ice melts.')
    lab.slow(500_000)
    await choose(page, [file('1.pdf', 1_500_000)])
    await send(page)
    await button(page, 'Send answer').evaluate((el, change) => {
      if (change === 'disabled') (el as HTMLButtonElement).disabled = true
      if (change === 'gone') el.remove()
    }, change)
    await done(page)
    lab.slow()
    expect(answers(lab).map(({ fields }) => fields.filter(([name]) => name === 'step'))).toEqual([[['step', '2']]])
  }
})

test('two presses, or a press while files are sent: one copy each, and one post of the form', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  lab.slow(500_000)
  await choose(page, [file('1.pdf', 3_000_000), file('2.pdf')])
  await button(page, 'Send answer').dblclick()
  await shows(page, [
    ['1.pdf', /^Sending/],
    ['2.pdf', 'Not sent yet'],
  ])
  await box(page).fill('Ice melts at 0 degrees.') // the last words count
  await send(page)
  await done(page)
  expect(names(lab)).toEqual(['1.pdf', '2.pdf'])
  expect(sent(lab).length).toBe(2)
  expect(answers(lab).map(({ fields }) => fields[1])).toEqual([['answer', 'Ice melts at 0 degrees.']])
})

test('a file that fails holds the form; the words stay in the box; after Try again and Send the form goes', async ({
  page,
  lab,
}) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf'), file('2.pdf')])
  lab.next('error')
  await send(page)
  await shows(page, [
    ['1.pdf', /^Not stored/],
    ['2.pdf', 'Not sent yet'],
  ])
  await expect(button(page, 'Try again 1.pdf')).toBeFocused()
  await expect(box(page)).toHaveValue('Ice melts.')
  await button(page, 'Try again 1.pdf').click()
  await shows(page, [
    ['1.pdf', 'Stored'],
    ['2.pdf', 'Stored'],
  ])
  await page.waitForTimeout(300)
  expect(answers(lab)).toEqual([])
  await send(page)
  await done(page)
  expect(answers(lab)[0]!.fields.slice(3)).toEqual(ids(lab, '1.pdf', '2.pdf'))
})

test('a refused file holds the form until it is removed', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf'), file('big.pdf', 9 * 1024 * 1024 + 1)])
  await send(page)
  await expect(button(page, 'Remove big.pdf')).toBeFocused()
  expect(answers(lab)).toEqual([])
  await button(page, 'Remove big.pdf').click()
  await send(page)
  await done(page)
  expect(answers(lab)[0]!.fields.slice(3)).toEqual(ids(lab, '1.pdf'))
})

test('a formnovalidate button goes at once, with no file in it', async ({ page, lab }) => {
  await lab.open(form(upload({ list: '<li data-file="a1">a.pdf</li>' })))
  await choose(page, [file('1.pdf')])
  await button(page, 'Save').click()
  await done(page)
  expect(lab.posts.map(({ path, files, fields }) => ({ path, files, fields }))).toEqual([
    {
      path: '/answer',
      files: [],
      fields: [
        ['token', 't1'],
        ['answer', ''],
        ['save', 'draft'],
        ['upload-id', 'a1'],
      ],
    },
  ])
})

test('another required field that is empty: no file is sent; with novalidate on the form it is', async ({
  page,
  lab,
}) => {
  await lab.open()
  await choose(page, [file('1.pdf')])
  await send(page)
  await expect(box(page)).toBeFocused()
  await page.waitForTimeout(300)
  expect(lab.posts).toEqual([])

  await lab.open(form(upload(), { attributes: 'novalidate' }))
  await choose(page, [file('1.pdf')])
  await send(page)
  await done(page)
  expect(lab.posts.map(({ path }) => path)).toEqual(['/files', '/answer'])
})

test('a field that is emptied while files are sent holds the form', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  lab.slow(500_000)
  await choose(page, [file('1.pdf', 1_500_000)])
  await send(page)
  await box(page).fill('')
  await shows(page, [['1.pdf', 'Stored']])
  await page.waitForTimeout(300)
  expect(answers(lab)).toEqual([])
  lab.slow()
  await box(page).fill('Ice melts.')
  await send(page)
  await done(page)
  expect([answers(lab).length, sent(lab).length]).toEqual([1, 1])
})

test('a submit listener of the app hears one submit, when the files are stored, and its FormData has the ids', async ({
  page,
  lab,
}) => {
  await lab.open()
  await page.evaluate(() => {
    const heard: unknown[] = []
    Object.assign(window, { heard })
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault()
      const states = [...document.querySelector('ubc-upload')!.shadowRoot.querySelectorAll('.state')].map((each) =>
        each.textContent.trim(),
      )
      heard.push({
        states,
        button: (event.submitter as HTMLButtonElement).value,
        names: [...new FormData(event.target as HTMLFormElement, event.submitter)].map(([name]) => name),
      })
    })
  })
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf')])
  await send(page)
  await shows(page, [['1.pdf', 'Stored']])
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)).toEqual([
    { states: ['Stored'], button: '2', names: ['token', 'answer', 'step', 'upload-id'] },
  ])
  expect(answers(lab)).toEqual([])
})

test('a form in a dialog: the files go, then it closes; Cancel sends nothing; Escape while files are sent is Cancel too', async ({
  page,
  lab,
}) => {
  const dialog = whole(
    `<dialog><form method="dialog">${upload()}<button value="ok">Add</button> <button value="cancel" formmethod="dialog">Cancel</button></form></dialog>`,
  )
  const start = async () => {
    await lab.open(dialog)
    await page.evaluate(() => {
      Object.assign(window, { heard: 0 })
      document.querySelector('form')!.addEventListener('submit', () => {
        ;(window as unknown as { heard: number }).heard++
      })
      document.querySelector('dialog')!.showModal()
    })
    await settle(page)
    await choose(page, [file('1.pdf', 3_000_000)])
  }
  const result = () =>
    page.evaluate(() => [document.querySelector('dialog')!.returnValue, (window as unknown as { heard: number }).heard])
  await start()
  await button(page, 'Add').click()
  await expect(page.locator('dialog')).toBeHidden()
  expect([await result(), names(lab)]).toEqual([['ok', 1], ['1.pdf']])

  await start()
  await button(page, 'Cancel').click()
  await expect(page.locator('dialog')).toBeHidden()
  await page.waitForTimeout(300)
  expect([await result(), lab.posts.length]).toEqual([['cancel', 1], 0])

  await start()
  lab.slow(1_000_000)
  await button(page, 'Add').click()
  await shows(page, [['1.pdf', /^Sending/]])
  await page.keyboard.press('Escape')
  await expect.poll(() => names(lab)).toEqual(['1.pdf'])
  await page.waitForTimeout(300)
  expect(await result()).toEqual(['', 0])
})

test('at-once: chosen files are sent with no press, and the page stays', async ({ page, lab }) => {
  for (const [html, end] of [
    [form(upload({ settings: 'to="/files" at-once' })), '**/hand-in'],
    [form(upload({ settings: 'at-once next="/next"' }), { action: '/files' }), '**/next'],
  ] as const) {
    await lab.open(html)
    await box(page).fill('Ice melts.')
    await choose(page, [file('1.pdf'), file('2.pdf')])
    await shows(page, [
      ['1.pdf', 'Stored'],
      ['2.pdf', 'Stored'],
    ])
    await page.waitForTimeout(300)
    expect(page.url()).toContain('/lab')
    expect([names(lab), answers(lab)]).toEqual([['1.pdf', '2.pdf'], []])
    await send(page)
    await page.waitForURL(end)
    expect(lab.stored.length).toBe(2)
  }
})

test('at-once: a file that is chosen before the script is there goes too', async ({ page, lab }) => {
  lab.show(form(upload({ settings: 'to="/files" at-once' })))
  let load = () => {}
  const gate = new Promise<void>((go) => {
    load = go
  })
  await page.route('**/ui/ubc.js', async (route) => {
    await gate
    await route.continue()
  })
  await page.goto(`${lab.url}/lab`, { waitUntil: 'commit' })
  await page.locator('ubc-upload input').setInputFiles([file('1.pdf')])
  load()
  await extrasReady(page)
  await shows(page, [['1.pdf', 'Stored']])
  expect(names(lab)).toEqual(['1.pdf'])
})

test('at-once: a press while a file is sent waits for it', async ({ page, lab }) => {
  await lab.open(form(upload({ settings: 'to="/files" at-once' })))
  await box(page).fill('Ice melts.')
  lab.slow(500_000)
  await choose(page, [file('1.pdf', 3_000_000)])
  await shows(page, [['1.pdf', /^Sending/]])
  await send(page)
  await done(page)
  expect(lab.posts.map(({ path }) => path)).toEqual(['/files', '/answer'])
  expect(answers(lab)[0]!.fields.slice(3)).toEqual(ids(lab, '1.pdf'))
})

test('two uploads in one form: each has its files and problems, and the form goes once', async ({ page, lab }) => {
  await lab.open(form(upload() + upload({ name: 'data', label: 'Your data' })))
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf')])
  await choose(page, [file('2.pdf'), file('empty.pdf', 0)], 1)
  await send(page)
  await shows(page, [['1.pdf', 'Stored']])
  await shows(
    page,
    [
      ['2.pdf', 'Stored'],
      ['empty.pdf', /^Not stored/],
    ],
    1,
  )
  await expect(button(page, 'Remove empty.pdf')).toBeFocused()
  expect(answers(lab)).toEqual([])
  await button(page, 'Remove empty.pdf').click()
  await send(page)
  await done(page)
  expect(answers(lab).map(({ fields, files }) => [fields.slice(3), files])).toEqual([[ids(lab, '1.pdf', '2.pdf'), []]])
  expect(
    sent(lab)
      .map(({ order }) => order.at(-1))
      .sort(),
  ).toEqual(['data', 'photo'])
})

test('two uploads in one form: leaving asks while one sends a file, also when the other has nothing to send', async ({
  page,
  lab,
}) => {
  await lab.open(form(upload() + upload({ name: 'data', label: 'Your data' })))
  await box(page).fill('Ice melts.')
  const asks = () => page.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })))
  lab.slow(500_000)
  await choose(page, [file('1.pdf', 2_000_000)])
  expect(await asks()).toBe(false)
  await send(page)
  await shows(page, [['1.pdf', /^Sending/]])
  expect(await asks()).toBe(true)
  lab.slow()
  await done(page)
})

test('two uploads in a form of its own: the files of both are sent, and the page goes on once', async ({
  page,
  lab,
}) => {
  const own = (more = '') =>
    whole(`<form method="post" action="/files" enctype="multipart/form-data">
    ${upload({ settings: 'next="/next"' })}${upload({ settings: '', name: 'data', label: 'Your data', more })}<button>Send answer</button></form>`)
  await lab.open(own())
  let moves = 0
  page.on('request', (request) => {
    if (request.url().endsWith('/next')) moves++
  })
  await send(page)
  await expect(page.getByText('Choose a file first.')).toHaveCount(1)
  lab.slow(500_000)
  await choose(page, [file('1.pdf')])
  await choose(page, [file('2.pdf', 1_500_000)], 1)
  await send(page)
  await page.waitForURL('**/next')
  expect([names(lab), moves]).toEqual([['1.pdf', '2.pdf'], 1])
  lab.slow()

  await lab.open(own('required'))
  await choose(page, [file('1.pdf')])
  await send(page)
  await expect(button(page, 'Choose files Your data')).toBeFocused()
  expect(lab.posts).toEqual([])
})

test('Back after Send, and a restored page: no file is shown that is not there', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf')])
  await send(page)
  await done(page)
  await page.goBack()
  await extrasReady(page)
  await settle(page)
  // A new page has only the list of the server. A page that the browser kept has the file, and the server has it too.
  for (const [name, state] of await lines(page)) expect([names(lab).includes(name!), state]).toEqual([true, 'Stored'])
  expect(await page.locator('ubc-upload input').evaluate((el) => (el as HTMLInputElement).files!.length)).toBe(0)

  // A file that waits is in the list and in the input, or in none of them.
  await lab.open()
  await choose(page, [file('2.pdf')])
  await page.goto(`${lab.url}/next`)
  await page.goBack()
  await extrasReady(page)
  await settle(page)
  const inInput = await page
    .locator('ubc-upload input')
    .evaluate((el) => [...(el as HTMLInputElement).files!].map(({ name }) => name))
  expect(inInput).toEqual((await lines(page)).map(([name]) => name))
  await expect(page.locator('ubc-upload input')).toHaveAttribute('autocomplete', 'off') // each browser puts files back in its own way
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await box(page).fill('Ice melts.')
  await send(page)
  await done(page)
  expect([names(lab), answers(lab)[0]!.fields.length - 3]).toEqual([inInput, inInput.length])
})

test('reset takes away what is chosen, and keeps what is stored', async ({ page, lab }) => {
  await lab.open(form(upload({ settings: 'to="/files" at-once' })))
  await choose(page, [file('1.pdf')])
  await shows(page, [['1.pdf', 'Stored']])
  await page.locator('ubc-upload').evaluate((el) => el.removeAttribute('at-once'))
  await choose(page, [file('2.pdf'), file('empty.pdf', 0)])
  await button(page, 'Start again').click()
  await shows(page, [['1.pdf', 'Stored']])
  await box(page).fill('Ice melts.')
  await send(page)
  await done(page)
  expect(answers(lab)[0]!.fields.slice(3)).toEqual(ids(lab, '1.pdf'))
  expect(names(lab)).toEqual(['1.pdf'])
})

test('the first of two uploads leaves the page while files are sent: the form never goes by itself later', async ({
  page,
  lab,
}) => {
  await lab.open(form(upload() + upload({ name: 'data', label: 'Your data' })))
  await box(page).fill('half a sen')
  lab.slow(700_000)
  await choose(page, [file('2.pdf', 2_500_000)], 1)
  lab.next('cut')
  await send(page)
  await shows(page, [['2.pdf', /^Sending/]], 1)
  await page
    .locator('ubc-upload')
    .first()
    .evaluate((el) => el.remove())
  await shows(page, [['2.pdf', /^Not stored/]])
  lab.slow()
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await shows(page, [['2.pdf', 'Stored']])
  await page.waitForTimeout(300)
  expect(answers(lab)).toEqual([])
  await box(page).fill('Half a sentence more.')
  await send(page)
  await done(page)
  expect(answers(lab).map(({ fields }) => fields.slice(1))).toEqual([
    [['answer', 'Half a sentence more.'], ['step', '2'], ...ids(lab, '2.pdf')],
  ])
})

test('a new press while the first upload is gone still sends the form', async ({ page, lab }) => {
  await lab.open(form(upload() + upload({ name: 'data', label: 'Your data' })))
  await box(page).fill('Ice melts.')
  lab.slow(700_000)
  await choose(page, [file('2.pdf', 2_500_000)], 1)
  await send(page)
  await shows(page, [['2.pdf', /^Sending/]], 1)
  await page
    .locator('ubc-upload')
    .first()
    .evaluate((el) => el.remove())
  await send(page)
  await done(page)
  expect(answers(lab).map(({ fields }) => fields.slice(3))).toEqual([ids(lab, '2.pdf')])
})

test('a form that leaves the page and comes back waits for a new press', async ({ page, lab }) => {
  await lab.open(form(upload({ settings: 'next="/next"' }), { action: '/files' }))
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf')])
  lab.next('error')
  await send(page)
  await shows(page, [['1.pdf', /^Not stored/]])
  await page.locator('form').evaluate(async (el) => {
    const { parentElement } = el
    el.remove()
    await new Promise((go) => setTimeout(go, 50))
    parentElement!.append(el)
  })
  await button(page, 'Try again 1.pdf').click()
  await shows(page, [['1.pdf', 'Stored']])
  await page.waitForTimeout(300)
  expect(page.url()).toContain('/lab')
})

test('at-once: a Remove that makes room, or takes a lost file away, sends the ones that wait', async ({
  page,
  lab,
}) => {
  await lab.open(form(upload({ settings: 'to="/files" at-once max-files="2"' })))
  await choose(page, [file('1.pdf'), file('2.pdf'), file('3.pdf')])
  await shows(page, [
    ['1.pdf', 'Stored'],
    ['2.pdf', 'Stored'],
    ['3.pdf', /at most 2 files/],
  ])
  await button(page, 'Remove 1.pdf').click()
  await shows(page, [
    ['2.pdf', 'Stored'],
    ['3.pdf', 'Stored'],
  ])
  expect(names(lab)).toEqual(['2.pdf', '3.pdf'])

  await lab.open(form(upload({ settings: 'to="/files" at-once' })))
  lab.next('cut')
  await choose(page, [file('1.pdf'), file('2.pdf'), file('3.pdf')])
  await shows(page, [
    ['1.pdf', /^Not stored/],
    ['2.pdf', 'Not sent yet'],
    ['3.pdf', 'Not sent yet'],
  ])
  await button(page, 'Remove 1.pdf').click()
  await shows(page, [
    ['2.pdf', 'Stored'],
    ['3.pdf', 'Stored'],
  ])
  expect(names(lab)).toEqual(['2.pdf', '3.pdf'])
})

test('without at-once, a Remove sends nothing; and a reset with at-once sends nothing', async ({ page, lab }) => {
  for (const settings of ['to="/files"', 'to="/files" at-once']) {
    await lab.open(form(upload({ settings })))
    await box(page).fill('Ice melts.')
    lab.next('cut')
    await choose(page, [file('1.pdf'), file('2.pdf'), file('3.pdf')])
    if (!settings.includes('at-once')) await send(page)
    await shows(page, [
      ['1.pdf', /^Not stored/],
      ['2.pdf', 'Not sent yet'],
      ['3.pdf', 'Not sent yet'],
    ])
    await page.waitForTimeout(200) // the start of the first sending is spoken a moment later
    await page.locator('ubc-upload').evaluate((el) => {
      // from here on
      const said: string[] = []
      Object.assign(window, { said })
      for (const region of el.shadowRoot!.querySelectorAll('[role="status"]'))
        new MutationObserver(() => said.push(region.textContent)).observe(region, {
          childList: true,
          subtree: true,
          characterData: true,
        })
    })
    await button(page, settings.includes('at-once') ? 'Start again' : 'Remove 1.pdf').click()
    await shows(
      page,
      settings.includes('at-once')
        ? []
        : [
            ['2.pdf', 'Not sent yet'],
            ['3.pdf', 'Not sent yet'],
          ],
    )
    await page.waitForTimeout(300)
    expect(lab.stored).toEqual([])
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said.join())).not.toContain('Sending')
  }
})

for (const [how, words] of [
  ['longer', 'other words, and more of them'],
  ['shorter', 'oth'],
] as const)
  test(`a file that changed on the disk, and is ${how}, is not stored, and the words help`, async ({
    page,
    lab,
    browserName,
  }, info) => {
    const path = info.outputPath('report.pdf')
    await writeFile(path, 'first words')
    await lab.open()
    await box(page).fill('Ice melts.')
    await page.locator('ubc-upload input').setInputFiles(path)
    await shows(page, [['report.pdf', 'Not sent yet']])
    await page.waitForTimeout(1100) // some disks keep the time in seconds
    await writeFile(path, words)
    await send(page)
    // Firefox reads a longer file, and sends a post without its end. The server cannot take it.
    const isSent = browserName === 'firefox' && how === 'longer'
    await shows(page, [
      [
        'report.pdf',
        isSent
          ? /If this file changed, remove it, and choose it again\.$/
          : 'Not stored. This file changed, or cannot be read. Remove it, and choose it again.',
      ],
    ])
    await expect(button(page, `${isSent ? 'Try again' : 'Remove'} report.pdf`)).toBeFocused()
    expect([sent(lab).length > 0, lab.stored]).toEqual([isSent, []])

    if (!isSent) await expect(button(page, 'Try again report.pdf')).toBeHidden()
    await button(page, 'Remove report.pdf').click()
    await shows(page, [])
    await page.locator('ubc-upload input').setInputFiles(path)
    await send(page)
    await done(page)
    expect(lab.stored.map(({ bytes }) => bytes.toString())).toEqual([words])
  })

test('a page that posts by script: a reset after the post takes the files that went, and only those', async ({
  page,
  lab,
}) => {
  await lab.open(form(upload({ list: '<li data-file="a1">a.pdf</li>' })))
  await page.evaluate(() => {
    const posts: unknown[] = []
    Object.assign(window, { posts })
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault()
      posts.push(new FormData(event.target as HTMLFormElement).getAll('upload-id').length)
    })
  })
  const again = async (name: string) => {
    await box(page).fill('Ice melts.')
    await choose(page, [file(name)])
    await send(page)
    await shows(page, [
      ['a.pdf', 'Stored'],
      [name, 'Stored'],
    ])
    await page.waitForTimeout(100)
    await button(page, 'Start again').click()
    await shows(page, [['a.pdf', 'Stored']])
  }
  await again('1.pdf')
  await again('2.pdf')
  expect(await page.evaluate(() => (window as unknown as { posts: number[] }).posts)).toEqual([2, 2])
})

test('a disabled fieldset sends no file and posts no id, and a failed file in it holds nothing', async ({
  page,
  lab,
}) => {
  const list = '<li data-file="a1">a.pdf</li>'
  await lab.open(form(`<fieldset>${upload({ list })}</fieldset>${upload({ name: 'data', label: 'Your data' })}`))
  await box(page).fill('Ice melts.')
  await choose(page, [file('1.pdf'), file('empty.pdf', 0)])
  await choose(page, [file('2.pdf')], 1)
  await page.locator('fieldset').evaluate((el) => {
    ;(el as HTMLFieldSetElement).disabled = true
  })
  await send(page)
  await done(page)
  expect(names(lab)).toEqual(['2.pdf'])
  expect(answers(lab).map(({ fields, files }) => [fields.slice(3), files])).toEqual([[ids(lab, '2.pdf'), []]])
})

test('`to` that goes away while files are sent: the answer still goes, with the ids', async ({ page, lab }) => {
  await lab.open()
  await box(page).fill('Ice melts.')
  lab.slow(700_000)
  await choose(page, [file('1.pdf', 1_500_000), file('2.pdf')])
  await send(page)
  await shows(page, [
    ['1.pdf', /^Sending/],
    ['2.pdf', 'Not sent yet'],
  ])
  await page.locator('ubc-upload').evaluate((el) => el.removeAttribute('to'))
  await done(page)
  expect(sent(lab).map(({ files }) => files)).toEqual([['1.pdf'], ['2.pdf']])
  expect(answers(lab).map(({ fields, files }) => [fields.slice(1), files])).toEqual([
    [[['answer', 'Ice melts.'], ['step', '2'], ...ids(lab, '1.pdf', '2.pdf')], []],
  ])
})

test('an input with form="id" gives no warning, and `to` with no form and no at-once does', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(
    whole(`<form id="work" method="post" action="/files" enctype="multipart/form-data"><button>Send answer</button></form>
    ${upload({ settings: 'next="/next"', more: 'form="work"' })}`),
  )
  await choose(page, [file('1.pdf')])
  await send(page)
  await page.waitForURL('**/next')
  expect([names(lab), said]).toEqual([['1.pdf'], []])
  await lab.open(whole(upload({ settings: 'to="/files" at-once' })))
  expect(said).toEqual([])
  await lab.open(whole(upload()))
  expect(said).toEqual([expect.stringContaining('is not in a form')])
})

test('at-once: a fieldset that is disabled for a moment, or at the start, holds nothing for ever', async ({
  page,
  lab,
}) => {
  const lock = (isLocked: boolean) =>
    page.locator('fieldset').evaluate((el, isLocked) => {
      ;(el as HTMLFieldSetElement).disabled = isLocked
    }, isLocked)
  await lab.open(form(`<fieldset disabled>${upload({ settings: 'to="/files" at-once' })}</fieldset>`))
  await expect(button(page, 'Choose files')).toBeDisabled()
  await lock(false)
  await expect(button(page, 'Choose files')).toBeEnabled()

  lab.slow(700_000)
  await choose(page, [file('1.pdf', 1_500_000), file('2.pdf'), file('3.pdf')])
  await shows(page, [
    ['1.pdf', /^Sending/],
    ['2.pdf', 'Not sent yet'],
    ['3.pdf', 'Not sent yet'],
  ])
  await lock(true)
  await shows(page, [
    ['1.pdf', 'Stored'],
    ['2.pdf', 'Not sent yet'],
    ['3.pdf', 'Not sent yet'],
  ])
  await page.waitForTimeout(300)
  expect(names(lab)).toEqual(['1.pdf'])
  lab.slow()
  await lock(false)
  await shows(page, [
    ['1.pdf', 'Stored'],
    ['2.pdf', 'Stored'],
    ['3.pdf', 'Stored'],
  ])

  // The browser knows the element as a part of the form now. It is no field: it posts nothing, and holds nothing.
  await box(page).fill('Ice melts.')
  expect(
    await page
      .locator('form')
      .evaluate((el) => [
        (el as HTMLFormElement).checkValidity(),
        [...new FormData(el as HTMLFormElement)].map(([name]) => name),
      ]),
  ).toEqual([true, ['token', 'answer', 'upload-id', 'upload-id', 'upload-id']])
  expect(await page.locator('ubc-upload label').evaluate((el) => (el as HTMLLabelElement).control?.localName)).toBe(
    'input',
  )
})

test('at-once: a higher max-files sends the file that was one too many', async ({ page, lab }) => {
  await lab.open(form(upload({ settings: 'to="/files" at-once max-files="2"' })))
  await choose(page, [file('1.pdf'), file('2.pdf'), file('3.pdf')])
  await shows(page, [
    ['1.pdf', 'Stored'],
    ['2.pdf', 'Stored'],
    ['3.pdf', /at most 2 files/],
  ])
  await page.locator('ubc-upload').evaluate((el) => el.setAttribute('max-files', '3'))
  await shows(page, [
    ['1.pdf', 'Stored'],
    ['2.pdf', 'Stored'],
    ['3.pdf', 'Stored'],
  ])
})

test('the upload that heard the press leaves while its Remove waits: the form never goes by itself', async ({
  page,
  lab,
}) => {
  const list =
    '<li data-file="a1">a.pdf <button name="remove" value="a1" formaction="/hang" formnovalidate>Remove</button></li>'
  await lab.open(form(upload({ list }) + upload({ name: 'data', label: 'Your data' })))
  await box(page).fill('half a sen')
  await choose(page, [file('2.pdf')], 1)
  await button(page, 'Remove a.pdf').click()
  lab.next('cut')
  await send(page)
  await shows(page, [['2.pdf', /^Not stored/]], 1)
  await page
    .locator('ubc-upload')
    .first()
    .evaluate((el) => el.remove())
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await shows(page, [['2.pdf', 'Stored']])
  await page.waitForTimeout(300)
  expect(answers(lab)).toEqual([])
})

test('a reset after a submit that the app refused keeps the stored files; after a draft that a script posts, it takes them', async ({
  page,
  lab,
}) => {
  const start = async (posts: boolean) => {
    await lab.open()
    await page.evaluate(
      (posts) =>
        document.querySelector('form')!.addEventListener('submit', (event) => {
          event.preventDefault()
          if (posts) new FormData(event.target as HTMLFormElement)
        }),
      posts,
    )
    await box(page).fill('Ice')
    await choose(page, [file('1.pdf')])
    await send(page)
    await shows(page, [['1.pdf', 'Stored']])
    await page.waitForTimeout(100)
  }
  await start(false)
  await button(page, 'Start again').click()
  await page.waitForTimeout(200)
  await shows(page, [['1.pdf', 'Stored']])
  await box(page).fill('Ice melts.')
  await start(true)
  await button(page, 'Start again').click()
  await shows(page, [])

  await lab.open(form(upload({ settings: 'to="/files" at-once' })))
  await page.evaluate(() =>
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault()
      new FormData(event.target as HTMLFormElement)
    }),
  )
  await choose(page, [file('1.pdf')])
  await shows(page, [['1.pdf', 'Stored']])
  await button(page, 'Save').click()
  await button(page, 'Start again').click()
  await shows(page, [])
})

test('the form goes away while files are sent, and the upload is outside it: no error', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(
    whole(
      `<form id="work" method="post" action="/answer"><button>Send answer</button></form>${upload({ more: 'form="work"' })}`,
    ),
  )
  lab.slow(700_000)
  await choose(page, [file('1.pdf', 1_500_000)])
  await send(page)
  await shows(page, [['1.pdf', /^Sending/]])
  await page.locator('form').evaluate((el) => el.remove())
  await shows(page, [['1.pdf', 'Stored']])
  await page.waitForTimeout(300)
  expect(said.filter((each) => /Error|null|undefined/.test(each))).toEqual([])
})

test('at the end of a time limit, a script sends half an answer with its files: noValidate, and then requestSubmit()', async ({
  page,
  lab,
}) => {
  const question = `<ubc-question kind="number" required><fieldset><legend>How fast?</legend>
    <p><input name="speed" aria-label="Speed, in m/s"> m/s</p></fieldset></ubc-question>`
  await lab.open(form(question + upload()))
  await choose(page, [file('a.pdf')])
  // No words in the box, and no number: a press of the button would stop here.
  await page.evaluate(() => {
    const quiz = document.querySelector('form')!
    quiz.noValidate = true
    quiz.requestSubmit()
  })
  await expect.poll(() => lab.stored.length).toBe(1)
  await expect.poll(() => lab.posts.some(({ path }) => path === '/answer')).toBe(true)
  const post = lab.posts.find(({ path }) => path === '/answer')!
  expect(JSON.stringify(post)).toContain('upload-id')
  expect(JSON.stringify(post)).toContain('speed')
})
