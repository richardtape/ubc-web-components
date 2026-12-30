// ubc-upload in a form of its own, with the layout "list": files that come and go, and a server that behaves badly.
import { expect, test as base, type Page } from '@playwright/test'
import { extrasReady } from './open.ts'
import { listen, pass, settle, sideways, stopClock, tooSmall } from './pages.ts'
import { refusal, startUploads } from './upload-server.ts'

type Uploads = Awaited<ReturnType<typeof startUploads>>
type Lab = Uploads & {
  /** Opens a page with this form, and says when the element is there. */
  open(html?: string): Promise<void>
  /** What came to `/hold`, in order: `came <id>`, `stored <id>` or `removed <id>`. A file there is stored after `let()`. */
  held: string[]
  let(): void
}

const whole = (
  main: string,
) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lab 3</title>
  <link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script></head><body><ubc-app name="Lab reports"><h1>Lab 3</h1>${main}</ubc-app></body></html>`
const input = '<input type="file" name="file" accept=".pdf,.csv,image/*" multiple>'
/** A form of its own. `settings` go on the element, and `list` has the lines of the app's list. */
const form = ({
  settings = 'max-files="5" max-mb="9" next="/next"',
  field = input,
  list = '',
  fields = '',
  action = '/files',
} = {}) =>
  whole(`
  <form method="post" action="${action}" enctype="multipart/form-data">${fields}
    <ubc-upload ${settings}><label>Your files <small>PDF, photos or CSV.</small> ${field}</label><ul>${list}</ul></ubc-upload>
    <button>Send files</button> <button name="save" value="draft" formnovalidate formaction="/answer">Save</button></form>`)
/** A line of the app's list. `at` is the address of its button. */
const line = (id: string, name: string, remove = true, at = '') =>
  `<li data-file="${id}">${name} <small>2.1 MB</small> ${remove ? `<button name="remove" value="${id}" ${at && `formaction="${at}"`} formnovalidate>Remove</button>` : ''}</li>`

const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    let html = ''
    let release = () => {}
    const gate = new Promise<void>((done) => {
      release = done
    })
    const held: string[] = []
    const server = await startUploads({
      routes: {
        'GET /lab': ({ send }) => send(200, html),
        'GET /next': ({ send }) => send(200, '<!doctype html><title>Next</title><h1>Next</h1>'),
        'POST /hold': async ({ request, send }) => {
          let body = ''
          for await (const part of request) body += part
          const [, what, id] = body.match(/name="(upload-id|remove)"\r\n\r\n(.*)\r\n/)!
          if (what === 'remove') {
            held.push(`removed ${id}`)
            return send(204, '')
          }
          held.push(`came ${id}`)
          await gate
          held.push(`stored ${id}`)
          send(201, '{}')
        },
        // The first file is refused, and the others wait.
        'POST /refuse-then-hold': async ({ request, send }) => {
          for await (const _ of request);
          held.push('came')
          if (held.length === 1) return send(422, JSON.stringify({ error: refusal.words }))
          await gate
          send(201, '{}')
        },
        // A file is never read to its end, and a Remove waits.
        'POST /never-read': async ({ request, send }) => {
          if (Number(request.headers['content-length']) > 1_000_000) return
          for await (const _ of request);
          await gate
          send(204, '')
        },
        // The first file waits, then its line breaks. The others are stored.
        'POST /hold-cut': async ({ request, send }) => {
          const { socket } = request
          let body = ''
          for await (const part of request) body += part
          if (body.includes('name="remove"')) return send(204, '')
          held.push('came')
          if (held.length > 1) return send(201, '{}')
          await gate
          socket.destroy()
        },
        'POST /moved': async ({ request, send }) => {
          for await (const _ of request);
          send(303, '', { location: '/gone' })
        },
        'GET /gone': ({ response }) => void response.writeHead(204).end(),
        'POST /late': async ({ request, send }) => {
          for await (const _ of request);
          await new Promise((done) => setTimeout(done, 1000))
          send(204, '')
        },
        'POST /late-refuse': async ({ request, send }) => {
          for await (const _ of request);
          await new Promise((done) => setTimeout(done, 1000))
          send(500, 'No')
        },
        'POST /refuse': async ({ request, send }) => {
          for await (const _ of request);
          send(500, 'No')
        },
      },
    })
    await use({
      ...server,
      held,
      let: () => release(),
      open: async (now = form()) => {
        html = now
        await page.goto(`${server.url}/lab`)
        await extrasReady(page)
        await settle(page)
      },
    })
    await server.close()
  },
})

const file = (
  name: string,
  size: number | string = `words of ${name}`,
  mimeType = name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.csv') ? 'text/csv' : 'application/pdf',
) => ({ name, mimeType, buffer: typeof size === 'number' ? Buffer.alloc(size, name) : Buffer.from(size) })
const choose = async (page: Page, ...files: ReturnType<typeof file>[]) => {
  await page.locator('ubc-upload input').setInputFiles(files)
  await settle(page)
}
const send = (page: Page) => page.getByRole('button', { name: 'Send files' }).click()
const button = (page: Page, name: string) => page.getByRole('button', { name })
/** Each line of the list, in order: the name, and the words of its state. */
const lines = (page: Page) =>
  page
    .locator('ubc-upload')
    .evaluate((el) =>
      [...el.shadowRoot!.querySelectorAll('li')].map((li) =>
        [li.querySelector('.name')!, li.querySelector('.state')!].map((part) =>
          part.textContent.replace(/\s+/g, ' ').trim(),
        ),
      ),
    )
const shows = (page: Page, ...all: string[][]) => expect.poll(() => lines(page)).toEqual(all)
const chosen = (page: Page) =>
  page.locator('ubc-upload').evaluate((el) => ({
    files: (el as unknown as { files: File[] }).files.map(({ name }) => name),
    input: [...el.querySelector('input')!.files!].map(({ name }) => name),
  }))
const names = (lab: Lab) => lab.stored.map(({ name }) => name)
/** The events go on, and the page does not. */
const stay = (page: Page) =>
  page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
const removals = (lab: Lab) => lab.posts.filter(({ fields }) => fields.some(([name]) => name === 'remove')).length
/** Files dropped on the element. Only a real drop has folders, so this makes the parts of the event that the element reads. */
const drop = (page: Page, ...all: { name: string; type?: string; isFolder?: boolean }[]) =>
  page.locator('ubc-upload').evaluate((el, all) => {
    const items = all.map(({ name, type = 'application/pdf', isFolder = false }) => ({
      kind: 'file',
      getAsFile: () => new File(isFolder ? [] : ['words'], name, { type: isFolder ? '' : type }),
      webkitGetAsEntry: () => ({ name, isDirectory: isFolder }),
    }))
    const event = new DragEvent('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], items } })
    return !el.dispatchEvent(event)
  }, all)
const connection =
  'Not stored. The connection is slow or lost, you are signed out, or this file changed. Your file is still here.'
const mayStay = 'The server did not confirm this. It may have this file. To take it off this list, choose Remove again.'
const signIn =
  'Not stored. We could not store this file. You may need to sign in again, in a new tab. Then try again. If this file changed, remove it, and choose it again.'

test('one file and three files arrive whole, each in a post of its own, and the page goes to next', async ({
  page,
  lab,
}) => {
  await lab.open(form({ fields: '<input type="hidden" name="token" value="t1"><input name="group" value="7">' }))
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose files Your files', exact: true }).click()
  await (await chooser).setFiles([file('one.pdf')])
  await shows(page, ['one.pdf', 'Not sent yet'])
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.stored.map(({ name, bytes }) => [name, bytes.toString()])).toEqual([['one.pdf', 'words of one.pdf']])

  await lab.open()
  lab.posts.length = 0
  const big = [file('a.pdf', 3_000_000), file('b.csv'), file('c.jpg', 200_000)]
  await choose(page, ...big)
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts.map(({ files }) => files)).toEqual([['a.pdf'], ['b.csv'], ['c.jpg']])
  expect(lab.stored.slice(1).every(({ bytes }, at) => bytes.equals(big[at]!.buffer))).toBe(true)
})

test('the other fields go with each file, and the button that was pressed', async ({ page, lab }) => {
  await lab.open(
    form({ fields: '<input type="hidden" name="token" value="t1"><input name="group" value="7">' }).replace(
      '<button>Send',
      '<button name="step" value="2">Send',
    ),
  )
  await choose(page, file('one.pdf'), file('two.pdf'))
  await send(page)
  await page.waitForURL('**/next')
  for (const { fields, accept } of lab.posts) {
    expect(fields).toEqual([
      ['token', 't1'],
      ['group', '7'],
      ['step', '2'],
      ['upload-id', expect.stringMatching(/^[0-9a-f]{32}$/)],
    ])
    expect(accept).toBe('application/json')
  }
})

test('without next, the page opens again', async ({ page, lab }) => {
  await lab.open(form({ settings: '' }))
  await page.evaluate(() => {
    document.title = 'Old'
  })
  await choose(page, file('one.pdf'))
  await send(page)
  await expect(page).toHaveTitle('Lab 3')
  expect(names(lab)).toEqual(['one.pdf'])
})

test('a submit listener of the app hears only a button that posts the form as usual', async ({ page, lab }) => {
  await lab.open()
  await stay(page)
  await page.evaluate(() => {
    const heard: (string | undefined)[] = []
    Object.assign(window, { heard })
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault()
      heard.push(event.submitter?.textContent)
    })
  })
  await choose(page, file('one.pdf'))
  await send(page)
  await shows(page, ['one.pdf', 'Stored'])
  await button(page, 'Save').click()
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual(['Save'])
})

test('a formnovalidate button posts the form as usual, with the files that wait', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('one.pdf'), file('big.pdf', 9 * 1024 * 1024 + 1))
  await button(page, 'Save').click()
  await page.waitForURL('**/hand-in')
  expect(lab.posts.map(({ path, fields, files }) => ({ path, fields, files }))).toEqual([
    { path: '/answer', fields: [['save', 'draft']], files: ['one.pdf'] },
  ])
})

test('choosing twice adds; a sixth of five is refused in words; with a limit of one, the new file replaces the old', async ({
  page,
  lab,
}) => {
  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf'))
  await choose(page, file('3.pdf'), file('4.pdf'), file('5.pdf'), file('6.pdf'))
  const five = ['1', '2', '3', '4', '5'].map((name) => [`${name}.pdf`, 'Not sent yet'])
  await shows(page, ...five, ['6.pdf', 'Not stored. You can add at most 5 files. Remove one first.'])
  expect(await chosen(page)).toEqual({ files: five.map(([name]) => name), input: five.map(([name]) => name) })
  await button(page, 'Remove 2.pdf').click()
  await shows(
    page,
    ['1.pdf', 'Not sent yet'],
    ['3.pdf', 'Not sent yet'],
    ['4.pdf', 'Not sent yet'],
    ['5.pdf', 'Not sent yet'],
    ['6.pdf', 'Not sent yet'],
  )

  await lab.open(
    form({ settings: 'next="/next"', field: '<input type="file" name="file">', list: line('old', 'old.pdf') }),
  )
  lab.stored.push({ id: 'old', name: 'old.pdf', bytes: Buffer.from('old'), person: 'nobody' })
  await expect(button(page, 'Choose another file')).toBeVisible()
  await choose(page, file('new.pdf'))
  await choose(page, file('newer.pdf'))
  await shows(page, ['old.pdf', 'Stored'], ['newer.pdf', 'Not sent yet'])
  expect(names(lab)).toEqual(['old.pdf'])
  lab.next('error')
  await send(page)
  await shows(page, ['old.pdf', 'Stored'], ['newer.pdf', signIn])
  expect(names(lab)).toEqual(['old.pdf'])
  await button(page, 'Try again newer.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['newer.pdf'])
  expect(lab.posts.map(({ fields }) => fields[0]![0])).toEqual(['upload-id', 'upload-id', 'remove'])
})

test('with a limit of one, an old file that does not go keeps the page', async ({ page, lab }) => {
  await lab.open(
    form({
      settings: 'next="/next"',
      field: '<input type="file" name="file">',
      list: line('old', 'old.pdf', true, '/refuse'),
    }),
  )
  await choose(page, file('new.pdf'))
  await send(page)
  await shows(page, ['old.pdf', 'Stored Not removed. Try again.'], ['new.pdf', 'Stored'])
  await expect(button(page, 'Remove old.pdf')).toBeFocused()
  expect(page.url()).toContain('/lab')
})

test('removing the second of three sends two, and the focus is on the next Remove', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf'), file('3.pdf'))
  await button(page, 'Remove 2.pdf').click()
  await expect(button(page, 'Remove 3.pdf')).toBeFocused()
  await shows(page, ['1.pdf', 'Not sent yet'], ['3.pdf', 'Not sent yet'])
  await send(page)
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '3.pdf'])

  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf'))
  await button(page, 'Remove 2.pdf').focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Choose more files')).toBeFocused()
  await button(page, 'Remove 1.pdf').click()
  await expect(button(page, 'Choose files')).toBeFocused()
  await expect(page.getByText('No file chosen yet.')).toBeVisible()
})

test('two files with one name are both sent, and Remove takes the right one', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('image.jpg', 'first'))
  await choose(page, file('image.jpg', 'second'))
  await choose(page, file('image.jpg', 'third'))
  await button(page, 'Remove image.jpg').nth(1).click()
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.stored.map(({ bytes }) => bytes.toString())).toEqual(['first', 'third'])
})

test('too large, empty, the wrong kind and a dropped folder are said beside the file, and are not sent', async ({
  page,
  lab,
}) => {
  await lab.open()
  await choose(
    page,
    file('big.pdf', 9 * 1024 * 1024 + 1),
    file('empty.pdf', ''),
    file('notes.txt', 'words', 'text/plain'),
    file('PHOTO.PDF', 'words', 'application/octet-stream'),
    file('photo.heic', 'words', ''),
  )
  expect(await drop(page, { name: 'Photos', isFolder: true }, { name: 'dropped.pdf' })).toBe(true)
  const refused = [
    ['big.pdf', 'Not stored. This file is too large. It can have at most 9 MB.'],
    ['empty.pdf', 'Not stored. This file is empty.'],
    ['notes.txt', 'Not stored. This page does not take this kind of file.'],
  ]
  const folder = ['Photos', 'Not stored. This is a folder. Choose the files in it.']
  await shows(page, ...refused, ['PHOTO.PDF', 'Not sent yet'], ['photo.heic', 'Not sent yet'], folder, [
    'dropped.pdf',
    'Not sent yet',
  ])
  expect((await chosen(page)).files).toEqual(['PHOTO.PDF', 'photo.heic', 'dropped.pdf'])
  await expect(page.locator('ubc-upload').getByRole('alert')).toContainText('Photos, Not stored. This is a folder.')

  await send(page)
  await shows(page, ...refused, ['PHOTO.PDF', 'Stored'], ['photo.heic', 'Stored'], folder, ['dropped.pdf', 'Stored'])
  await expect(button(page, 'Remove big.pdf')).toBeFocused()
  expect(names(lab)).toEqual(['PHOTO.PDF', 'photo.heic', 'dropped.pdf'])
  expect(page.url()).toContain('/lab')
})

test('cut at 90%, then Try again: one copy, and the others are not sent again', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf', 2_000_000), file('3.pdf'))
  lab.next('lose-answer', undefined!, 'cut') // the second post of 1.pdf goes well
  await send(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Not sent yet'], ['3.pdf', 'Not sent yet'])
  await button(page, 'Try again 1.pdf').click()
  await shows(page, ['1.pdf', 'Stored'], ['2.pdf', connection], ['3.pdf', 'Not sent yet'])
  await expect(button(page, 'Try again 2.pdf')).toBeFocused()
  expect(page.url()).toContain('/lab')
  await button(page, 'Try again 2.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf', '3.pdf'])
  expect(lab.posts.map(({ files }) => files[0])).toEqual(['1.pdf', '1.pdf', '2.pdf', '2.pdf', '3.pdf'])
  expect(lab.stored[1]!.bytes.length).toBe(2_000_000)
})

test('the answer was lost: Try again stores no second copy', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['1.pdf', connection])
  expect(names(lab)).toEqual(['1.pdf'])
  await button(page, 'Try again 1.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf'])
})

test('Remove after a lost answer takes the file from the server too', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['1.pdf', connection])
  await button(page, 'Remove 1.pdf').click()
  await expect.poll(() => names(lab)).toEqual([])
  await shows(page)
})

test('a file that the server can have stays in the list until the server says that it is gone', async ({
  page,
  lab,
}) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['1.pdf', connection])
  await page.route('**/files', (route) => route.abort()) // still no connection
  await button(page, 'Remove 1.pdf').click()
  await shows(page, ['1.pdf', `${connection} ${mayStay}`])
  await page.unroute('**/files')
  await button(page, 'Try again 1.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf'])
})

test('a file that is not known as stored can always leave the list: the second Remove is enough', async ({
  page,
  lab,
}) => {
  await lab.open(form({ action: '/refuse' })) // each answer is 500, also to a Remove
  await choose(page, file('1.pdf'))
  await send(page)
  await shows(page, ['1.pdf', signIn])
  await button(page, 'Remove 1.pdf').click()
  await shows(page, ['1.pdf', `${signIn} ${mayStay}`])
  await expect(button(page, 'Remove 1.pdf')).toBeFocused()
  const asked = page.waitForRequest('**/refuse') // the server can answer again by now, so it is asked once more
  await page.keyboard.press('Enter')
  await asked
  await shows(page)
  await expect(button(page, 'Choose files')).toBeFocused()

  await lab.open(form({ action: 'https://example.com/files' })) // nothing is ever sent there, so one is enough
  await choose(page, file('1.pdf'))
  await send(page)
  await shows(page, ['1.pdf', signIn])
  await button(page, 'Remove 1.pdf').click()
  await shows(page)
})

test('Remove while a file is sent stops it, asks the server, and the others go on', async ({ page, lab }) => {
  await lab.open()
  lab.slow(500_000)
  await choose(page, file('1.pdf', 5_000_000), file('2.pdf'))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
  await button(page, 'Remove 1.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['2.pdf'])
  expect(removals(lab)).toBe(1)
})

test('when all bytes are sent, Remove waits for the answer and asks after it', async ({ page, lab }) => {
  await lab.open(form({ action: '/hold' }))
  await choose(page, file('1.pdf'), file('2.pdf'))
  await send(page)
  await shows(page, ['1.pdf', 'Sending, 100%'], ['2.pdf', 'Not sent yet'])
  await button(page, 'Remove 1.pdf').click()
  await page.waitForTimeout(300)
  expect(lab.held.length).toBe(1)
  lab.let()
  await page.waitForURL('**/next')
  const [first, second] = lab.held.filter((each) => each.startsWith('came')).map((each) => each.slice(5))
  const ofFirst = lab.held.filter((each) => each.endsWith(first!))
  expect(ofFirst).toEqual([`came ${first}`, `stored ${first}`, `removed ${first}`])
  expect(lab.held).toContain(`stored ${second}`)
})

test('an empty list never goes to next: Remove during sending, Remove before Send, and an input that goes', async ({
  page,
  lab,
}) => {
  const isEmpty = async () => {
    await shows(page)
    await expect(button(page, 'Choose files')).toBeFocused()
    await expect(page.locator('ubc-upload .error')).toHaveText('Choose a file first.')
    await page.waitForTimeout(300)
    expect(page.url()).toContain('/lab')
  }
  for (const field of [input, input.replace('multiple', 'multiple required')]) {
    await lab.open(form({ field }))
    lab.slow(500_000)
    await choose(page, file('1.pdf', 5_000_000))
    await send(page)
    await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
    await button(page, 'Remove 1.pdf').click()
    await isEmpty()
    await expect(page.locator('ubc-upload').getByRole('alert')).toHaveText('Choose a file first.') // the focus was there already
    lab.slow()
  }

  await lab.open(form({ list: line('a1', 'a.pdf', true, '/late') }))
  await button(page, 'Remove a.pdf').click()
  await send(page)
  await isEmpty()

  await lab.open()
  lab.slow(500_000)
  await choose(page, file('1.pdf', 5_000_000))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
  await page.locator('ubc-upload label').evaluate((label) => label.remove())
  await page.waitForTimeout(500)
  expect(page.url()).toContain('/lab')
})

test('Send waits for a Remove that has no answer yet', async ({ page, lab }) => {
  for (const [at, goes] of [
    ['/late', true],
    ['/late-refuse', false],
  ] as const) {
    await lab.open(form({ list: line('a1', 'a.pdf', true, at) + line('b2', 'b.pdf') }))
    await button(page, 'Remove a.pdf').click()
    await send(page)
    await page.waitForTimeout(300)
    expect(page.url()).toContain('/lab')
    if (goes) await page.waitForURL('**/next')
    else {
      await shows(page, ['a.pdf', 'Stored Not removed. Try again.'], ['b.pdf', 'Stored'])
      await expect(button(page, 'Remove a.pdf')).toBeFocused()
      expect(page.url()).toContain('/lab')
    }
  }
})

test('a Remove that fails while another file is sent holds the page, until a new press', async ({ page, lab }) => {
  await lab.open(form({ list: line('a1', 'a.pdf', true, '/refuse') }))
  lab.slow(600_000)
  await choose(page, file('b.pdf', 2_500_000))
  await send(page)
  await expect.poll(async () => (await lines(page))[1]![1]).toMatch(/^Sending/)
  await button(page, 'Remove a.pdf').click()
  await expect.poll(async () => (await lines(page))[0]![1]).toBe('Stored Not removed. Try again.')
  expect((await lines(page))[1]![1]).toMatch(/^Sending/) // the answer came first
  lab.slow() // the slow file has no more to show
  await shows(page, ['a.pdf', 'Stored Not removed. Try again.'], ['b.pdf', 'Stored'])
  await page.waitForTimeout(300)
  expect(page.url()).toContain('/lab')
  // The person keeps it, and an old note does not take the focus from a new problem.
  lab.next('words')
  await choose(page, file('c.pdf'))
  await send(page)
  await shows(page, ['a.pdf', 'Stored'], ['b.pdf', 'Stored'], ['c.pdf', `Not stored. ${refusal.words}`])
  await expect(button(page, 'Try again c.pdf')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.waitForURL('**/next')
})

test('a second Enter on Try again, and a key that is held down, remove nothing', async ({ page, lab }) => {
  await lab.open()
  await stay(page)
  await choose(page, file('1.pdf', 2_500_000))
  lab.next('cut')
  await send(page)
  await shows(page, ['1.pdf', connection])
  lab.slow(700_000)
  const again = button(page, 'Try again 1.pdf')
  await expect(again).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(again).toBeFocused()
  await expect(again).toHaveAttribute('aria-disabled', 'true')
  await expect.poll(() => lines(page), { timeout: 15_000 }).toEqual([['1.pdf', 'Stored']])
  await expect(again).toHaveCount(0)
  expect(await page.evaluate(() => document.querySelector('ubc-upload')!.shadowRoot.activeElement?.localName)).toBe(
    'li',
  )
  await page.keyboard.press('Enter')
  await settle(page)
  expect(removals(lab)).toBe(0)

  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf'), file('3.pdf'))
  await button(page, 'Remove 1.pdf').focus()
  for (let times = 0; times < 4; times++) await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await shows(page, ['2.pdf', 'Not sent yet'], ['3.pdf', 'Not sent yet'])
})

test('a later "no" does not make us forget that the server can have the file', async ({ page, lab }) => {
  for (const fault of ['words', 'large'] as const) {
    await lab.open()
    await choose(page, file('1.pdf'))
    lab.next('lose-answer', fault)
    await send(page)
    await shows(page, ['1.pdf', connection])
    expect(names(lab)).toEqual(['1.pdf'])
    await button(page, 'Try again 1.pdf').click()
    await expect.poll(async () => (await lines(page))[0]![1]).toMatch(fault === 'words' ? /Lab 3 closed/ : /too large/)
    await button(page, 'Remove 1.pdf').click()
    await shows(page)
    expect(names(lab), fault).toEqual([])
  }
})

test('with a limit of one, a file with a lost answer stays in the list until the server says that it is gone', async ({
  page,
  lab,
}) => {
  await lab.open(form({ settings: 'next="/next"', field: '<input type="file" name="file">' }))
  await choose(page, file('old.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['old.pdf', connection])
  await choose(page, file('new.pdf'))
  await shows(page, ['old.pdf', connection], ['new.pdf', 'Not sent yet'])
  await expect(button(page, 'Try again')).toHaveCount(0) // another file takes its place
  await button(page, 'Remove new.pdf').click()
  await expect(button(page, 'Try again old.pdf')).toBeVisible() // and now it does not
  await choose(page, file('new.pdf'))
  await send(page)
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['new.pdf'])
})

test('Try again counts while the sending only waits for a Remove', async ({ page, lab }) => {
  await lab.open(form({ list: line('a1', 'a.pdf', true, '/late') }))
  await choose(page, file('1.pdf'))
  lab.next('words')
  await button(page, 'Remove a.pdf').click()
  await send(page)
  await button(page, 'Try again 1.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf'])
})

test('sign-in page, redirect, 500 and 413: the words are there, and nothing says Stored', async ({ page, lab }) => {
  for (const [fault, words] of [
    ['sign-in', signIn],
    ['redirect-in', signIn],
    ['redirect-out', undefined],
    ['error', signIn],
    ['large', 'Not stored. This file is too large.'],
    ['words', `Not stored. ${refusal.words}`],
    ['html-words', `Not stored. ${refusal['html-words']}`],
  ] as const) {
    await lab.open()
    await choose(page, file('1.pdf'))
    lab.next(fault)
    await send(page)
    await expect.poll(async () => (await lines(page))[0]![1], fault).toMatch(/^Not stored\./)
    const [[, said]] = (await lines(page)) as [string[]]
    // The strict policy, or the browser, cuts a redirect to another site. Then there is no answer at all.
    if (words) expect(said, fault).toBe(words)
    else expect([signIn, connection]).toContain(said)
    await expect(page.locator('ubc-upload img')).toHaveCount(0)
    expect(page.url(), fault).toContain('/lab')
    expect(lab.stored, fault).toEqual([])
  }
})

test('words of the server are for one file, so the others go on; without words, they wait', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf'), file('3.pdf'), file('4.pdf'))
  lab.next('words', 'large', 'error')
  await send(page)
  await shows(
    page,
    ['1.pdf', `Not stored. ${refusal.words}`],
    ['2.pdf', 'Not stored. This file is too large.'],
    ['3.pdf', signIn],
    ['4.pdf', 'Not sent yet'],
  )
  await expect(button(page, 'Try again')).toHaveCount(2) // a file that is too large stays too large
  await expect(button(page, 'Try again 1.pdf')).toBeFocused()
})

test('online again: one try by itself, and not a second', async ({ page, lab }) => {
  await lab.open()
  const online = () =>
    page.evaluate(() => {
      dispatchEvent(new Event('online'))
    })
  await choose(page, file('1.pdf'), file('2.pdf'))
  await online()
  await settle(page)
  expect(lab.posts).toEqual([]) // nobody pressed the button yet
  lab.next('cut', 'cut')
  await send(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Not sent yet'])
  await choose(page, file('3.pdf')) // it was not there at the press
  await online()
  await expect.poll(() => lab.posts.length).toBe(2)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Not sent yet'], ['3.pdf', 'Not sent yet'])
  await online()
  await settle(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Not sent yet'], ['3.pdf', 'Not sent yet'])
  expect(lab.posts.length).toBe(2)

  lab.next('cut')
  await send(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Not sent yet'], ['3.pdf', 'Not sent yet'])
  await online() // a press gives it one more
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf', '3.pdf'])
})

test('online while the lost request still hangs: it tries when that request ends', async ({ page, lab }) => {
  await lab.open()
  lab.slow(700_000)
  lab.next('cut')
  await choose(page, file('1.pdf', 2_000_000))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
  await page.evaluate(() => {
    dispatchEvent(new Event('online'))
  })
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf'])
  expect(lab.posts.length).toBe(2)
})

test('a file that is not stored keeps the page, and has the focus', async ({ page, lab }) => {
  await lab.open(form({ fields: '<textarea name="note" aria-label="Note"></textarea>' }))
  await choose(page, file('1.pdf'), file('2.pdf'))
  lab.next('words')
  await send(page)
  await shows(page, ['1.pdf', `Not stored. ${refusal.words}`], ['2.pdf', 'Stored'])
  const again = button(page, 'Try again 1.pdf')
  await expect(again).toBeFocused()
  await expect(again).toHaveAccessibleDescription(`Not stored. ${refusal.words}`)
  expect(page.url()).toContain('/lab')

  // A person who writes somewhere else by now stays there.
  lab.slow(400_000)
  lab.next('error')
  await choose(page, file('3.pdf', 1_500_000))
  await button(page, 'Remove 1.pdf').click()
  await send(page)
  await page.getByLabel('Note').focus()
  await shows(page, ['2.pdf', 'Stored'], ['3.pdf', signIn])
  await expect(page.getByLabel('Note')).toBeFocused()
})

test('stored files of the app are in the one list; Remove asks the server; any answer but 204 keeps the file and says so', async ({
  page,
  lab,
}) => {
  lab.stored.push(
    { id: 'a1', name: 'a.pdf', bytes: Buffer.from('a'), person: 'nobody' },
    { id: 'c3', name: 'c.pdf', bytes: Buffer.from('c'), person: 'nobody' },
  )
  await lab.open(
    form({
      list: line('a1', 'a.pdf') + line('b2', 'b.pdf', true, '/refuse') + line('c3', 'c.pdf', true, '/hand-in/files'),
    }),
  )
  await choose(page, file('new.pdf'))
  await shows(page, ['a.pdf', 'Stored'], ['b.pdf', 'Stored'], ['c.pdf', 'Stored'], ['new.pdf', 'Not sent yet'])
  await expect(page.locator('ubc-upload ul').first()).toBeHidden()

  await button(page, 'Remove b.pdf').click() // the server answers 500
  await shows(
    page,
    ['a.pdf', 'Stored'],
    ['b.pdf', 'Stored Not removed. Try again.'],
    ['c.pdf', 'Stored'],
    ['new.pdf', 'Not sent yet'],
  )
  await expect(page.locator('ubc-upload').getByRole('alert')).toHaveText('b.pdf. Not removed. Try again.')
  await expect(button(page, 'Remove b.pdf')).toBeFocused()

  await button(page, 'Remove a.pdf').click()
  await shows(page, ['b.pdf', 'Stored Not removed. Try again.'], ['c.pdf', 'Stored'], ['new.pdf', 'Not sent yet'])
  await expect(button(page, 'Remove b.pdf')).toBeFocused()
  await button(page, 'Remove c.pdf').click()
  await expect.poll(() => names(lab)).toEqual([])
  expect(lab.posts.map(({ path, fields }) => [path, fields])).toEqual([
    ['/files', [['remove', 'a1']]],
    ['/hand-in/files', [['remove', 'c3']]],
  ])
})

test('stored files count in max-files, and a full list has no button', async ({ page, lab }) => {
  await lab.open(form({ settings: 'max-files="2" next="/next"', list: line('a1', 'a.pdf') }))
  await choose(page, file('b.pdf'), file('c.pdf'))
  await shows(
    page,
    ['a.pdf', 'Stored'],
    ['b.pdf', 'Not sent yet'],
    ['c.pdf', 'Not stored. You can add at most 2 files. Remove one first.'],
  )
  await button(page, 'Remove c.pdf').click()
  await page
    .locator('ubc-upload')
    .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await send(page)
  await shows(page, ['a.pdf', 'Stored'], ['b.pdf', 'Stored'])
  await expect(page.getByText('2 of 2 files stored. To add another, remove one first.')).toBeVisible()
  await expect(button(page, 'Choose')).toHaveCount(0)
  await button(page, 'Remove b.pdf').click()
  await expect(button(page, 'Choose more files')).toBeFocused()
})

test('a stored file with no Remove button has none here', async ({ page, lab }) => {
  await lab.open(form({ list: line('a1', 'a.pdf', false) }))
  await shows(page, ['a.pdf', 'Stored'])
  await expect(button(page, 'Remove')).toHaveCount(0)
  await expect(page.getByText('2.1 MB').filter({ visible: true })).toHaveCount(1)

  await lab.open(whole(`<ubc-upload><ul>${line('a1', 'a.pdf', false)}</ul></ubc-upload>`)) // what was handed in
  await shows(page, ['a.pdf', 'Stored'])
  await expect(page.locator('ubc-upload').getByRole('button')).toHaveCount(0)
})

test('the app draws its list again while a file is sent: each file is there once', async ({ page, lab }) => {
  await lab.open(form({ list: line('a1', 'a.pdf') }))
  await page
    .locator('ubc-upload')
    .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  lab.slow(700_000)
  await choose(page, file('b.pdf', 1_500_000), file('c.pdf', 1_500_000))
  await send(page)
  const draw = (html: string) =>
    page
      .locator('ubc-upload ul')
      .first()
      .evaluate((ul, html) => {
        ul.innerHTML = html
      }, html)
  await draw(line('a1', 'a.pdf') + line('z9', 'z.pdf') + line('a1', 'a.pdf')) // one line comes twice by mistake
  await expect.poll(async () => (await lines(page)).map(([name]) => name)).toEqual(['a.pdf', 'z.pdf', 'b.pdf', 'c.pdf'])
  await expect.poll(() => lab.stored.length, { timeout: 15_000 }).toBe(1)
  await draw(line('a1', 'a.pdf') + line(lab.stored[0]!.id, 'b.pdf'))
  await expect.poll(async () => (await lines(page)).map(([name]) => name)).toEqual(['a.pdf', 'b.pdf', 'c.pdf'])
  await expect
    .poll(() => lines(page), { timeout: 15_000 })
    .toEqual([
      ['a.pdf', 'Stored'],
      ['b.pdf', 'Stored'],
      ['c.pdf', 'Stored'],
    ])
  expect(names(lab)).toEqual(['b.pdf', 'c.pdf'])
  await draw('')
  await shows(page, ['c.pdf', 'Stored']) // the app never had it in its list
})

test('the list of the app has the file before its answer, or after a lost one: it is stored, and is not sent again', async ({
  page,
  lab,
}) => {
  const draw = (html: string) =>
    page
      .locator('ubc-upload ul')
      .first()
      .evaluate((ul, html) => {
        ul.innerHTML = html
      }, html)
  await lab.open(form({ action: '/hold' }))
  await choose(page, file('1.pdf'))
  await send(page)
  await expect.poll(() => lab.held.length).toBe(1)
  await draw(line(lab.held[0]!.slice(5), '1.pdf'))
  await shows(page, ['1.pdf', 'Stored'])
  lab.let()
  await page.waitForURL('**/next')
  expect(lab.held.length).toBe(2)

  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await expect(button(page, 'Try again 1.pdf')).toBeFocused()
  await draw(line(lab.stored[0]!.id, '1.pdf'))
  await shows(page, ['1.pdf', 'Stored'])
  await expect(button(page, 'Remove 1.pdf')).not.toBeFocused() // Enter on its way to Try again must not remove it
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts.length).toBe(1)
})

test('two forms on a page: each sends its own files, and shows its own problems', async ({ page, lab }) => {
  const one = form().match(/<form[^]*<\/form>/)![0]
  await lab.open(whole(one + one))
  const each = [0, 1].map((at) => page.locator('ubc-upload').nth(at))
  const states = () =>
    Promise.all(
      each.map((el) =>
        el.evaluate((el) =>
          [...el.shadowRoot!.querySelectorAll('li')].map((li) => li.textContent.includes('Lab 3 closed')),
        ),
      ),
    )
  await each[0]!.locator('input').setInputFiles([file('1.pdf')])
  await each[1]!.locator('input').setInputFiles([file('2.pdf')])
  await settle(page)
  lab.next('words')
  await page.getByRole('button', { name: 'Send files' }).nth(1).click()
  await expect.poll(states).toEqual([[false], [true]])
  await page.getByRole('button', { name: 'Send files' }).first().click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf'])
})

test('the element leaves the page while a file is sent: the request stops, with no error', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open()
  lab.slow(300_000)
  await choose(page, file('1.pdf', 8_000_000), file('2.pdf')) // much more than the computer keeps on the way
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
  // An app that moves the element puts it back at once, and nothing stops.
  await page.locator('ubc-upload').evaluate((el) => {
    const { parentElement, nextSibling } = el
    el.remove()
    parentElement!.insertBefore(el, nextSibling)
  })
  await settle(page)
  expect((await lines(page))[0]![1]).toMatch(/^Sending/)
  await page.locator('ubc-upload').evaluate((el) => {
    Object.assign(window, { kept: el })
    el.remove()
  })
  lab.slow() // a slow server first reads what is on the way, and then finds that the line is gone
  await expect.poll(() => lab.posts.length).toBe(1)
  expect(lab.stored).toEqual([])
  expect(await page.evaluate(() => dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true)

  await page.evaluate(() => {
    document.querySelector('form')!.prepend((window as unknown as { kept: Element }).kept)
  })
  await shows(page, ['1.pdf', 'Not sent yet'], ['2.pdf', 'Not sent yet'])
  expect(lab.posts.length).toBe(1) // it waits for a new press
  await send(page)
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf'])
  expect(said).toEqual([])
})

test('leaving asks only while a file is sent', async ({ page, lab }) => {
  await lab.open()
  const asks = () => page.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })))
  expect(await asks()).toBe(false)
  lab.slow(500_000)
  await choose(page, file('1.pdf', 2_000_000))
  expect(await asks()).toBe(false)
  lab.next('error')
  await send(page)
  await expect.poll(asks).toBe(true)
  await expect(page.getByText('Keep this page open until your files are stored.')).toBeVisible()
  await shows(page, ['1.pdf', signIn])
  expect(await asks()).toBe(false)
  await expect(page.getByText('Keep this page open')).toBeHidden()
})

test('two presses send one copy of each file', async ({ page, lab }) => {
  await lab.open()
  lab.slow(500_000)
  await choose(page, file('1.pdf', 1_500_000), file('2.pdf'))
  await send(page)
  await send(page)
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf'])
  expect(lab.posts.length).toBe(2)
})

test('required: nothing chosen says so and has the focus; a stored file is enough', async ({ page, lab }) => {
  const field = input.replace('multiple', 'multiple required')
  await lab.open(form({ field }))
  await send(page)
  const choice = button(page, 'Choose files')
  await expect(choice).toBeFocused()
  await expect(choice).toHaveAccessibleDescription('Choose a file first.')
  await expect(page.getByText('Choose a file first.')).toBeVisible()
  expect(lab.posts).toEqual([])
  await choose(page, file('1.pdf'))
  await expect(page.getByText('Choose a file first.')).toBeHidden()

  await lab.open(form({ field, list: line('a1', 'a.pdf') }))
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts).toEqual([])

  // Everything is removed. Then the app turns it off, in each way that an app has, and on again.
  await lab.open(form({ settings: 'to="/files"', field, list: line('a1', 'a.pdf') }))
  await button(page, 'Remove a.pdf').click()
  await shows(page)
  const isRequired = (how: string) =>
    page.locator('ubc-upload input').evaluate((el, how) => {
      const field = el as HTMLInputElement
      if (how === 'property') field.required = false
      if (how === 'attribute') field.removeAttribute('required')
      if (how === 'on') field.setAttribute('required', '')
      return new Promise<boolean>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(field.required))),
      )
    }, how)
  expect([
    await isRequired(''),
    await isRequired('property'),
    await isRequired('on'),
    await isRequired('attribute'),
  ]).toEqual([true, false, true, false])
  await isRequired('on')
  expect(await page.locator('form').evaluate((el) => (el as HTMLFormElement).checkValidity())).toBe(true) // the browser never holds the form

  await lab.open(form({ field, list: line('a1', 'a.pdf') }))
  await button(page, 'Remove a.pdf').click()
  await shows(page)
  await send(page)
  await expect(page.getByText('Choose a file first.')).toBeVisible()
  await expect(choice).toBeFocused()
})

test('ubc-files and ubc-uploaded, and preventDefault stops the move', async ({ page, lab }) => {
  await lab.open(form({ list: line('a1', 'a.pdf') }))
  await page.evaluate(() => {
    const heard: unknown[] = []
    Object.assign(window, { heard })
    document.addEventListener('ubc-files', (event) =>
      heard.push((event as CustomEvent<{ files: File[] }>).detail.files.map(({ name }) => name)),
    )
    document.addEventListener('ubc-uploaded', (event) => {
      heard.push((event as CustomEvent).detail)
      event.preventDefault()
    })
  })
  const heard = () => page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)
  await choose(page, file('1.pdf'), file('2.pdf'))
  await button(page, 'Remove 1.pdf').click()
  await send(page)
  await shows(page, ['a.pdf', 'Stored'], ['2.pdf', 'Stored'])
  await expect.poll(heard).toEqual([['1.pdf', '2.pdf'], ['2.pdf'], [], { stored: 2 }])
  expect(await chosen(page)).toEqual({ files: [], input: [] })
  expect(page.url()).toContain('/lab')
})

test('words: the app’s words show, {percent} is filled in, and an unknown name warns', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form({ settings: 'lang="fr" max-files="5"' }))
  await page.locator('ubc-upload').evaluate((el) =>
    Object.assign(el, {
      words: { choose: 'Choisir', sending: 'Envoi, {percent} %', lost: 'Pas de réseau.', chose: 'x' },
    }),
  )
  await expect(button(page, 'Choisir Your files')).toBeVisible()
  expect(said).toEqual([
    expect.stringContaining('<ubc-upload> has no words with the name "chose". It has: choose, more, remove'),
  ])
  lab.slow(500_000)
  lab.next('cut')
  await choose(page, file('1.pdf', 2_000_000))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Envoi, [1-9]\d* %$/)
  await shows(page, ['1.pdf', 'Not stored. Pas de réseau.'])
  // Our words say that they are English, and those of the app have the language of the page.
  expect(
    await page
      .locator('ubc-upload')
      .evaluate((el) =>
        [...el.shadowRoot!.querySelectorAll<HTMLElement>('.state [lang]')].map((part) => [part.lang, part.textContent]),
      ),
  ).toEqual([
    ['en', 'Not stored.'],
    ['en', 'Pas de réseau.'],
    ['fr', 'Pas de réseau.'],
    ['en', ''],
  ])
})

test('spoken lines: at most one in 10 s, and a failure at once', async ({ page, lab }) => {
  await stopClock(page)
  await lab.open()
  await pass(page, 100) // the first drawing
  await page.locator('ubc-upload').evaluate((el) => {
    const heard: [number, string][] = []
    Object.assign(window, { heard })
    for (const region of el.shadowRoot!.querySelectorAll('.voice[role]'))
      new MutationObserver(() => {
        if (region.textContent) heard.push([Date.now(), region.textContent])
      }).observe(region, { childList: true, characterData: true, subtree: true })
  })
  const heard = () => page.evaluate(() => (window as unknown as { heard: [number, string][] }).heard)
  await choose(page, file('1.pdf', 100), file('Slides.pdf', 9_000_000), file('3.pdf', 100))
  await pass(page, 200)
  expect((await heard()).map(([, text]) => text)).toEqual([
    '1.pdf, Not sent yet Slides.pdf, Not sent yet 3.pdf, Not sent yet ',
  ])
  lab.slow(700_000)
  lab.next('error')
  await send(page)
  await pass(page, 200)
  // The first file fails, and that is said at once.
  await expect.poll(async () => (await lines(page))[0]![1]).toBe(signIn)
  await pass(page, 200)
  expect((await heard()).at(-1)![1].trim()).toBe(`1.pdf. ${signIn}`)
  // The same words again are said again.
  lab.next('error')
  const count = (await heard()).length
  await button(page, 'Try again 1.pdf').click()
  await expect.poll(async () => (await lines(page))[0]![1]).toBe(signIn)
  await pass(page, 200)
  expect((await heard()).slice(count).map(([, text]) => text.trim())).toContain(`1.pdf. ${signIn}`)

  await button(page, 'Try again 1.pdf').click()
  await expect.poll(async () => (await lines(page))[1]![1]).toMatch(/^Sending, [1-9]/)
  await pass(page, 200)
  expect((await heard()).at(-1)![1]).toBe('Sending 3 files.')
  const before = (await heard()).length
  const linesNow = async () => (await heard()).slice(before - 1).filter(([, text]) => !text.startsWith('3 files'))
  for (let second = 0; second < 60 && (await linesNow()).length < 3; second++) {
    await pass(page, 1000)
    await page.waitForTimeout(100)
  }
  const during = await linesNow() // the first line, and two lines of progress
  expect(during.length).toBe(3)
  expect(during.at(-1)![1]).toMatch(/^1 of 3 stored\. Slides\.pdf, \d+%\.$/)
  for (let at = 1; at < during.length; at++) expect(during[at]![0] - during[at - 1]![0]).toBeGreaterThanOrEqual(10_000)
})

test('at the end a person hears how many files are stored', async ({ page, lab }) => {
  await lab.open()
  await page
    .locator('ubc-upload')
    .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await choose(page, file('1.pdf'), file('2.pdf'), file('3.pdf'))
  await send(page)
  await expect(page.locator('ubc-upload').getByRole('status').filter({ hasText: '3 files stored.' })).toHaveCount(1)
})

test('clean-photos: the stored JPEG has no EXIF; a photo that was not cleaned says so', async ({ page, lab }) => {
  await lab.open(form({ settings: 'clean-photos next="/next"' }))
  await page
    .locator('ubc-upload')
    .evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  const plain = Buffer.from(
    await page.evaluate(async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 40, height: 20 })
      canvas.getContext('2d')!.fillRect(0, 0, 20, 20)
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg'))
      return [...new Uint8Array(await blob!.arrayBuffer())]
    }),
  )
  const details = Buffer.concat([
    Buffer.from('Exif\0\0'),
    Buffer.from('MM\0*\0\0\0\x08\0\0\0\0\0\0'),
    Buffer.from('SecretPhone 12'),
  ])
  const photo = Buffer.concat([
    plain.subarray(0, 2),
    Buffer.from([0xff, 0xe1, 0, details.length + 2]),
    details,
    plain.subarray(2),
  ])
  await choose(
    page,
    { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: photo },
    file('broken.jpg', 'no photo'),
    file('one.pdf'),
  )
  await send(page)
  await shows(
    page,
    ['photo.jpg', 'Stored'],
    ['broken.jpg', 'Stored Hidden details were not removed.'],
    ['one.pdf', 'Stored'],
  )
  expect(names(lab)).toEqual(['photo.jpg', 'broken.jpg', 'one.pdf'])
  expect(lab.stored[0]!.bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]))
  expect(lab.stored[0]!.bytes.includes('SecretPhone')).toBe(false)
  expect(lab.stored[0]!.bytes.includes('Exif')).toBe(false)
  expect(lab.stored[1]!.bytes.toString()).toBe('no photo')
})

test('a name of 2,000 letters, in Arabic, or with HTML is words, and fits 320 px', async ({ page, lab }) => {
  const html = '<img src=x onerror=alert(1)>.pdf'
  await page.setViewportSize({ width: 320, height: 640 })
  await lab.open(form({ settings: 'max-files="5"', list: line('a1', 'x'.repeat(2000)) }))
  const long = `${'z'.repeat(1996)}.pdf`
  await choose(
    page,
    file(long),
    file('قياسات الجليد البحري.csv'),
    file(html),
    file('y'.repeat(200) + '.txt', 'x', 'text/plain'),
  )
  await shows(
    page,
    ['x'.repeat(2000), 'Stored'],
    [long, 'Not sent yet'],
    ['قياسات الجليد البحري.csv', 'Not sent yet'],
    [html, 'Not sent yet'],
    ['y'.repeat(200) + '.txt', 'Not stored. This page does not take this kind of file.'],
  )
  expect(await page.locator('ubc-upload').evaluate((el) => el.shadowRoot!.querySelectorAll('img').length)).toBe(0)
  // Each name has a direction of its own, so an Arabic one does not turn the words around it.
  expect(
    await page
      .locator('ubc-upload')
      .evaluate((el) =>
        [...el.shadowRoot!.querySelectorAll('.name')].map(
          (name) => name.children.length === 1 && name.firstElementChild!.localName,
        ),
      ),
  ).toEqual(Array(5).fill('bdi'))
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 640 })
    await settle(page)
    expect(await sideways(page), `${width}`).toBe(0)
    expect(await tooSmall(page)).toEqual([])
    const cut = await page.locator('ubc-upload').evaluate((el) => {
      const { left, right } = el.getBoundingClientRect()
      return [...el.shadowRoot!.querySelectorAll<HTMLElement>('.name, .state, .size, .acts button')]
        .filter((part) => {
          const box = part.getBoundingClientRect()
          return box.width && (box.left < left - 8.5 || box.right > right + 0.5)
        })
        .map((part) => part.className)
    })
    expect(cut, `${width}`).toEqual([])
  }
})

test('no request before a press; an action on another origin warns and sends nothing', async ({ page, lab }) => {
  const asked: string[] = []
  await lab.open()
  page.on('request', (request) => asked.push(request.url()))
  await choose(page, file('1.pdf'))
  await button(page, 'Remove 1.pdf').click()
  await choose(page, file('2.pdf'))
  await settle(page)
  expect(asked).toEqual([])

  const said = listen(page)
  await lab.open(form({ action: 'https://example.com/files' }))
  expect(said).toEqual([
    expect.stringContaining('sends files only to this site, so it sends nothing to "https://example.com/files"'),
  ])
  asked.length = 0
  await choose(page, file('1.pdf'))
  await send(page)
  await shows(page, ['1.pdf', signIn])
  expect(asked).toEqual([])
})

test('the input and max-files must agree, and a limit must be a number', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open(form({ settings: 'max-files="5" max-mb="many"', field: '<input type="file" name="file">' }))
  expect(said).toEqual([
    expect.stringContaining('has max-mb="many". Write a number'),
    expect.stringContaining('has max-files="5", so it added multiple to its input'),
  ])
  await expect(page.locator('ubc-upload input')).toHaveJSProperty('multiple', true)
  said.length = 0
  await lab.open(form({ settings: 'max-files="1"' }))
  expect(said).toEqual([expect.stringContaining('has max-files="1", so it took multiple away from its input')])
  await expect(button(page, 'Choose a file')).toBeVisible()
})

test('an app that makes a new input keeps the files that wait', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  await page.locator('ubc-upload label').evaluate((label) => {
    label.outerHTML = label.outerHTML
  })
  await settle(page)
  await shows(page, ['1.pdf', 'Not sent yet'])
  expect((await chosen(page)).input).toEqual(['1.pdf'])
  await choose(page, file('2.pdf'))
  await send(page)
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf'])
})

test('Enter in a text field sends the files, and never presses a Remove of the app', async ({ page, lab }) => {
  lab.stored.push(
    { id: 'a1', name: 'a.pdf', bytes: Buffer.from('a'), person: 'nobody' },
    { id: 'z9', name: 'z.pdf', bytes: Buffer.from('z'), person: 'nobody' },
  )
  // The field is after the list, and the list is before the button of the form.
  await lab.open(
    form({ list: line('a1', 'a.pdf') }).replace('<button>Send', '<input name="group" aria-label="Group"> <button>Send'),
  )
  const prevent = () =>
    page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await prevent()
  await choose(page, file('1.pdf'))
  await page.getByLabel('Group').press('Enter')
  await shows(page, ['a.pdf', 'Stored'], ['1.pdf', 'Stored'])
  expect(lab.posts.map(({ files }) => files)).toEqual([['1.pdf']])

  // The app draws its list again, and a person presses Enter in the same moment.
  await page
    .locator('ubc-upload ul')
    .first()
    .evaluate(async (ul, html) => {
      ul.innerHTML = html
      await Promise.resolve()
      const all = [...document.querySelectorAll<HTMLButtonElement>('form button')]
      Object.assign(window, { first: all.find(({ type }) => type === 'submit')!.textContent })
    }, line('z9', 'z.pdf') + line('a1', 'a.pdf'))
  expect(await page.evaluate(() => (window as unknown as { first: string }).first)).toBe('Send files')
  await page.getByLabel('Group').press('Enter')
  await settle(page)
  expect(lab.posts.length).toBe(1)
  expect(names(lab)).toEqual(['a.pdf', 'z.pdf', '1.pdf'])
})

test('a cleaned photo that is larger than max-mb is refused, and the others go on', async ({ page, lab }) => {
  await lab.open()
  const [bytes, saved] = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 300 })
    const paint = canvas.getContext('2d')!
    let seed = 1
    for (let at = 0; at < 90_000; at += 4) {
      // spots, so that a good quality needs many bytes
      seed = (seed * 48_271) % 2_147_483_647
      paint.fillStyle = `rgb(${seed % 256} ${(seed >> 8) % 256} ${(seed >> 16) % 256})`
      paint.fillRect(at % 300, Math.floor(at / 300), 4, 1)
    }
    const save = (quality: number) =>
      new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), 'image/jpeg', quality))
    const small = await save(0.3)
    paint.drawImage(await createImageBitmap(small), 0, 0)
    return [[...new Uint8Array(await small.arrayBuffer())], (await save(0.92)).size] as const
  })
  const small = Buffer.from(bytes)
  expect(saved).toBeGreaterThan(small.length * 1.2)
  const limit = ((small.length + saved) / 2 / 1024 / 1024).toFixed(4)
  await lab.open(form({ settings: `clean-photos max-mb="${limit}"` }))
  await choose(page, { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: small }, file('one.pdf'))
  await shows(page, ['photo.jpg', 'Not sent yet'], ['one.pdf', 'Not sent yet'])
  await send(page)
  await shows(
    page,
    ['photo.jpg', `Not stored. This file is too large. It can have at most ${limit} MB.`],
    ['one.pdf', 'Stored'],
  )
  expect(lab.posts.map(({ files }) => files)).toEqual([['one.pdf']])
  await expect(button(page, 'Remove photo.jpg')).toBeFocused()
})

test('an input that goes and comes back keeps the id of its file, so there is no second copy', async ({
  page,
  lab,
}) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['1.pdf', connection])
  await page.locator('ubc-upload label').evaluate((label) => {
    Object.assign(window, { label })
    label.remove()
  })
  await shows(page)
  await page.evaluate(() => {
    document.querySelector('ubc-upload')!.prepend((window as unknown as { label: Element }).label)
  })
  await shows(page, ['1.pdf', 'Not sent yet'])
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts.length).toBe(2)
  expect(names(lab)).toEqual(['1.pdf'])
})

test('two failures at almost the same time are both said', async ({ page, lab }) => {
  await stopClock(page)
  await lab.open()
  await pass(page, 100) // the first drawing
  await choose(page, file('1.pdf'), file('2.pdf'))
  await pass(page, 200)
  lab.next('words', 'large')
  await send(page)
  await shows(page, ['1.pdf', `Not stored. ${refusal.words}`], ['2.pdf', 'Not stored. This file is too large.'])
  const alert = page.locator('ubc-upload').getByRole('alert')
  await expect(alert).toBeEmpty() // no time has passed
  await pass(page, 200)
  await expect(alert).toHaveText(`1.pdf. Not stored. ${refusal.words} 2.pdf. Not stored. This file is too large.`)
})

test('a redirect or a page is no answer to Remove', async ({ page, lab }) => {
  await page.route('**/page', (route) => route.fulfill({ status: 200, body: 'Sign in' }))
  await lab.open(form({ list: line('a1', 'a.pdf', true, '/page') }))
  await button(page, 'Remove a.pdf').click()
  await shows(page, ['a.pdf', 'Stored Not removed. Try again.'])
  await lab.open(form({ list: line('a1', 'a.pdf', true, '/moved') }))
  await button(page, 'Remove a.pdf').click()
  await shows(page, ['a.pdf', 'Stored Not removed. Try again.'])
})

test('a file that leaves at 100% with no answer does not stop the others', async ({ page, lab }) => {
  await lab.open(form({ action: '/hold-cut' }))
  await choose(page, file('1.pdf'), file('2.pdf'))
  await send(page)
  await shows(page, ['1.pdf', 'Sending, 100%'], ['2.pdf', 'Not sent yet'])
  await button(page, 'Remove 1.pdf').click()
  lab.let()
  await page.waitForURL('**/next')
})

// Nothing else draws while the server thinks about the last bytes of another file.
for (const layout of ['list', 'sheets', 'line', 'places'])
  test(`${layout}: a press on Try again shows at once, also while the server thinks about another file`, async ({
    page,
    lab,
  }) => {
    await lab.open(form({ action: '/refuse-then-hold', settings: `layout="${layout}" max-mb="9" next="/next"` }))
    await choose(page, file('1.pdf'), file('2.pdf'))
    await send(page)
    await shows(page, ['1.pdf', `Not stored. ${refusal.words}`], ['2.pdf', 'Sending, 100%'])
    const again = button(page, 'Try again 1.pdf')
    await expect(page.locator('ubc-upload').getByRole('alert')).toContainText('Not stored') // words come a moment after the lines
    await page.locator('ubc-upload').evaluate((el) => {
      // what a screen reader hears from here on
      const heard: string[] = []
      Object.assign(window, { heard })
      for (const region of el.shadowRoot!.querySelectorAll('.voice[role]'))
        new MutationObserver(() => void (region.textContent && heard.push(region.textContent))).observe(region, {
          childList: true,
          characterData: true,
          subtree: true,
        })
    })
    await again.focus()
    await page.keyboard.press('Enter')
    await shows(page, ['1.pdf', 'Not sent yet'], ['2.pdf', 'Sending, 100%'])
    await expect(again).toHaveAttribute('aria-disabled', 'true')
    await expect(again).toBeFocused()
    await expect(again).toBeInViewport()
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { heard: string[] }).heard))
      .toEqual(['Sending 1 file.'])
    expect(lab.held).toEqual(['came', 'came']) // the first one waits for its turn
    lab.let()
    await page.waitForURL('**/next')
    expect(lab.held).toEqual(['came', 'came', 'came'])
  })

test('a press on Send shows at once too, while the server thinks about another file', async ({ page, lab }) => {
  await lab.open(form({ action: '/refuse-then-hold', list: line('a1', 'a.pdf', true, '/refuse') }))
  await button(page, 'Remove a.pdf').click()
  await shows(page, ['a.pdf', 'Stored Not removed. Try again.'])
  await choose(page, file('1.pdf'), file('2.pdf'))
  await send(page)
  await shows(page, ['a.pdf', 'Stored'], ['1.pdf', `Not stored. ${refusal.words}`], ['2.pdf', 'Sending, 100%'])
  await button(page, 'Remove a.pdf').click()
  await shows(
    page,
    ['a.pdf', 'Stored Not removed. Try again.'],
    ['1.pdf', `Not stored. ${refusal.words}`],
    ['2.pdf', 'Sending, 100%'],
  )
  await send(page)
  await shows(page, ['a.pdf', 'Stored'], ['1.pdf', 'Not sent yet'], ['2.pdf', 'Sending, 100%'])
  lab.let()
  await page.waitForURL('**/next')
})

test('the only file on its way is removed: the page does not ask to stay open, also when the server does not answer', async ({
  page,
  lab,
}) => {
  await lab.open(form({ action: '/never-read', settings: 'next="/next"' }))
  await choose(page, file('1.pdf', 45_000_000)) // more than the computer takes at once
  await send(page)
  const keep = page.getByText('Keep this page open until your files are stored.')
  await expect(keep).toBeVisible()
  await button(page, 'Remove 1.pdf').click()
  await expect(button(page, 'Remove 1.pdf')).toHaveAttribute('aria-disabled', 'true')
  await expect(keep).toBeHidden()
  await shows(page, ['1.pdf', 'Not sent yet']) // it waits for the answer of the server
  lab.let()
  await shows(page)
})

test('Try again has no grey button when nothing is sent', async ({ page, lab }) => {
  await lab.open(form({ action: '/refuse-then-hold' }))
  await choose(page, file('1.pdf'), file('2.pdf'))
  await send(page)
  await shows(page, ['1.pdf', `Not stored. ${refusal.words}`], ['2.pdf', 'Sending, 100%']) // the server holds it, as long as the test wants
  await button(page, 'Try again 1.pdf').click()
  await shows(page, ['1.pdf', 'Not sent yet'], ['2.pdf', 'Sending, 100%'])
  await expect(button(page, 'Try again 1.pdf')).toHaveAttribute('aria-disabled', 'true')
  await page.locator('ubc-upload').evaluate((el) => {
    const { parentElement } = el
    el.remove()
    setTimeout(() => parentElement!.prepend(el), 50)
  })
  await shows(page, ['1.pdf', 'Not sent yet'], ['2.pdf', 'Not sent yet'])
  await expect(button(page, 'Try again')).toHaveCount(0)
  expect(lab.held).toEqual(['came', 'came'])
})

test('with a limit of one, an old file that the server does not confirm as gone holds the page, and can leave', async ({
  page,
  lab,
}) => {
  await lab.open(form({ settings: 'next="/next"', field: '<input type="file" name="file">' }))
  await choose(page, file('old.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['old.pdf', connection])
  await choose(page, file('new.pdf'))
  await page.route('**/files', (route) =>
    route.request().postDataBuffer()?.includes('name="remove"') ? route.abort() : route.fallback(),
  )
  await send(page)
  await shows(page, ['old.pdf', `${connection} ${mayStay}`], ['new.pdf', 'Stored'])
  const remove = button(page, 'Remove old.pdf')
  await expect(remove).toBeFocused()
  expect(page.url()).toContain('/lab')
  await remove.click()
  await shows(page, ['new.pdf', 'Stored'])
  await send(page)
  await page.waitForURL('**/next')
})

test('a Remove button for another site warns, and asks nothing', async ({ page, lab }) => {
  const said = listen(page)
  const asked: string[] = []
  await lab.open(form({ list: line('a1', 'a.pdf', true, 'https://example.com/files') }))
  page.on('request', (request) => asked.push(request.url()))
  expect(said).toEqual([expect.stringContaining('has a Remove button with formaction="https://example.com/files"')])
  await button(page, 'Remove a.pdf').click()
  await shows(page, ['a.pdf', 'Stored Not removed. Try again.'])
  expect(asked).toEqual([])
})

test('with a disabled input, a dropped file is held and not taken', async ({ page, lab }) => {
  await lab.open(form({ field: input.replace('multiple', 'multiple disabled') }))
  expect(await drop(page, { name: '1.pdf' })).toBe(true)
  await shows(page)
  await expect(button(page, 'Choose files')).toBeDisabled()
})

test('the list of the app has the file while its photo is cleaned for a second try: nothing breaks', async ({
  page,
  lab,
}) => {
  const said = listen(page)
  // A photo that the browser reads only when the test says so.
  await page.addInitScript(() => {
    const real = createImageBitmap
    Object.assign(window, {
      calls: 0,
      createImageBitmap: async (...all: unknown[]) => {
        if (++(window as unknown as { calls: number }).calls === 2)
          await new Promise((done) => Object.assign(window, { read: done }))
        return (real as (...all: unknown[]) => Promise<ImageBitmap>)(...all)
      },
    })
  })
  await lab.open(form({ settings: 'clean-photos next="/next"' }))
  await choose(page, {
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  })
  lab.next('lose-answer')
  await send(page)
  await expect(button(page, 'Try again photo.jpg')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => 'read' in window)
  await page
    .locator('ubc-upload ul')
    .first()
    .evaluate(
      (ul, html) => {
        ul.innerHTML = html
      },
      line(lab.stored[0]!.id, 'photo.jpg'),
    )
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Stored/)
  await page.evaluate(() => (window as unknown as { read(): void }).read())
  await page.waitForURL('**/next')
  expect(lab.posts.length).toBe(1)
  expect(said.filter((each) => /Error/.test(each))).toEqual([])
})

test('next on another origin, or a script: it warns, and this page opens again', async ({ page, lab }) => {
  const said = listen(page)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  for (const next of ['https://example.com/check', '//example.com/check', 'javascript:document.title=1']) {
    await lab.open(form({ settings: `next="${next}"` }))
    await page.evaluate(() => {
      document.title = 'Old'
    })
    await choose(page, file('one.pdf'))
    await send(page)
    await expect(page).toHaveTitle('Lab 3')
    expect(page.url()).toMatch(/\/lab$/)
    expect(said.join()).toContain(`has next="${next}", and goes only to this site, so it shows this page again.`)
  }
  expect(asked.filter((url) => url.includes('example.com'))).toEqual([])
})

test('the answer is lost, and the list of the app has the file by then: nobody hears that it failed', async ({
  page,
  lab,
}) => {
  await lab.open()
  lab.slow(1_000_000)
  await choose(page, file('1.pdf', 3_000_000))
  await page.locator('ubc-upload').evaluate((el) => {
    const heard: string[] = []
    Object.assign(window, { heard })
    const append = FormData.prototype.append
    Object.assign(FormData.prototype, {
      append(this: FormData, ...all: unknown[]) {
        if (all[0] === 'upload-id') Object.assign(window, { id: all[1] })
        Reflect.apply(append, this, all)
      },
    })
    new MutationObserver(() => heard.push(el.shadowRoot!.querySelector('[role="alert"]')!.textContent)).observe(
      el.shadowRoot!.querySelector('[role="alert"]')!,
      { childList: true, subtree: true, characterData: true },
    )
  })
  await stay(page)
  lab.next('lose-answer')
  await send(page)
  const id = await (await page.waitForFunction(() => (window as unknown as { id?: string }).id)).jsonValue()
  await page
    .locator('ubc-upload ul')
    .first()
    .evaluate(
      (ul, html) => {
        ul.innerHTML = html
      },
      line(id!, '1.pdf'),
    )
  await shows(page, ['1.pdf', 'Stored'])
  await expect.poll(() => lab.posts.length).toBe(1)
  await page.waitForTimeout(500)
  await shows(page, ['1.pdf', 'Stored'])
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(''))).toBe('')
})

test('a word of the app with {constructor} shows it as it is', async ({ page, lab }) => {
  await lab.open(form({ settings: '' }))
  await page.locator('ubc-upload').evaluate((el) => {
    ;(el as unknown as { words: object }).words = { choose: 'Choose {constructor}' }
  })
  await expect(button(page, 'Choose {constructor}')).toBeVisible()
})

test('a required place that has no button, because the others are full, is said', async ({ page, lab }) => {
  const place = (id: string, more: string, list = '') =>
    `<div><label>${id} <input type="file" name="${id}" ${more}></label><ul>${list}</ul></div>`
  await lab.open(
    whole(`<form method="post" action="/files" enctype="multipart/form-data"><ubc-upload layout="places" max-files="1">
    ${place('report', '', line('a1', 'a.pdf'))}${place('data', 'required')}</ubc-upload><button>Send files</button></form>`),
  )
  await send(page)
  await expect(page.locator('ubc-upload').getByRole('alert')).toContainText('Choose a file first.')
})

for (const layout of ['list', 'line', 'places'])
  test(`${layout}: on a phone, the two buttons of a failed file are below its words`, async ({ page, lab }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await lab.open(
        layout === 'places'
          ? form({ settings: 'layout="places" next="/next"' })
              .replace('<label>', '<div><label>')
              .replace('</ul>', '</ul></div>')
          : form({ settings: `layout="${layout}" next="/next"` }),
      )
      await choose(page, file('measurements.csv'))
      lab.next('error')
      await send(page)
      await expect(button(page, 'Try again measurements.csv')).toBeFocused()
      const { name, state, acts, line } = await page.locator('ubc-upload').evaluate((el) => {
        const li = el.shadowRoot!.querySelector('li')!
        const box = (part: Element) => {
          const { top, bottom, width, height } = part.getBoundingClientRect()
          return { top, bottom, width, height }
        }
        return {
          name: box(li.querySelector('.name bdi')!),
          state: box(li.querySelector('.state')!),
          acts: box(li.querySelector('.acts')!),
          line: box(li),
        }
      })
      expect(name.height).toBeLessThan(30) // one line
      expect(acts.top).toBeGreaterThanOrEqual(state.bottom - 1)
      expect(state.width).toBeGreaterThan(line.width * 0.6)
      expect(await sideways(page)).toBe(0)
    }
  })
