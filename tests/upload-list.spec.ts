// ubc-upload in a form of its own, with the layout "list": files that come and go, and a server that behaves badly.
import { expect, test as base, type Page } from '@playwright/test'
import { extrasReady } from './open.ts'
import { listen, pass, settle, sideways, stopClock, tooSmall } from './pages.ts'
import { refusal, startUploads } from './upload-server.ts'

type Uploads = Awaited<ReturnType<typeof startUploads>>
type Lab = Uploads & {
  /** Opens a page with this form, and says when the element is there. */
  open(html?: string): Promise<void>
}

const whole = (main: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lab 3</title>
  <link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script></head><body><ubc-app name="Lab reports"><h1>Lab 3</h1>${main}</ubc-app></body></html>`
const input = '<input type="file" name="file" accept=".pdf,.csv,image/*" multiple>'
/** A form of its own. `settings` go on the element, and `list` has the lines of the app's list. */
const form = ({ settings = 'max-files="5" max-mb="9" next="/next"', field = input, list = '', fields = '', action = '/files' } = {}) => whole(`
  <form method="post" action="${action}" enctype="multipart/form-data">${fields}
    <ubc-upload ${settings}><label>Your files <small>PDF, photos or CSV.</small> ${field}</label><ul>${list}</ul></ubc-upload>
    <button>Send files</button> <button name="save" value="draft" formnovalidate formaction="/answer">Save</button></form>`)
/** A line of the app's list. `at` is the address of its button. */
const line = (id: string, name: string, remove = true, at = '') =>
  `<li data-file="${id}">${name} <small>2.1 MB</small> ${remove ? `<button name="remove" value="${id}" ${at && `formaction="${at}"`} formnovalidate>Remove</button>` : ''}</li>`

const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    let html = ''
    const server = await startUploads({
      routes: { 'GET /lab': ({ send }) => send(200, html), 'GET /next': ({ send }) => send(200, '<!doctype html><title>Next</title><h1>Next</h1>'),
        'POST /late': async ({ request, send }) => { for await (const _ of request); await new Promise((done) => setTimeout(done, 1000)); send(204, '') },
        'POST /late-refuse': async ({ request, send }) => { for await (const _ of request); await new Promise((done) => setTimeout(done, 1000)); send(500, 'No') },
        'POST /refuse': async ({ request, send }) => { for await (const _ of request); send(500, 'No') } },
    })
    await use({
      ...server,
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

const file = (name: string, size: number | string = `words of ${name}`, mimeType = name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.csv') ? 'text/csv' : 'application/pdf') =>
  ({ name, mimeType, buffer: typeof size === 'number' ? Buffer.alloc(size, name) : Buffer.from(size) })
const choose = async (page: Page, ...files: ReturnType<typeof file>[]) => {
  await page.locator('ubc-upload input').setInputFiles(files)
  await settle(page)
}
const send = (page: Page) => page.getByRole('button', { name: 'Send files' }).click()
const button = (page: Page, name: string) => page.getByRole('button', { name })
/** Each line of the list, in order: the name, and the words of its state. */
const lines = (page: Page) => page.locator('ubc-upload').evaluate((el) => [...el.shadowRoot!.querySelectorAll('li')].map((li) =>
  [li.querySelector('.name')!, li.querySelector('.state')!].map((part) => part.textContent!.replace(/\s+/g, ' ').trim())))
const shows = (page: Page, ...all: string[][]) => expect.poll(() => lines(page)).toEqual(all)
const chosen = (page: Page) => page.locator('ubc-upload').evaluate((el) => ({
  files: (el as unknown as { files: File[] }).files.map(({ name }) => name),
  input: [...el.querySelector('input')!.files!].map(({ name }) => name),
}))
const names = (lab: Lab) => lab.stored.map(({ name }) => name)
/** Files dropped on the element. Only a real drop has folders, so this makes the parts of the event that the element reads. */
const drop = (page: Page, ...all: { name: string; type?: string; isFolder?: boolean }[]) => page.locator('ubc-upload').evaluate((el, all) => {
  const items = all.map(({ name, type = 'application/pdf', isFolder = false }) =>
    ({ kind: 'file', getAsFile: () => new File(isFolder ? [] : ['words'], name, { type: isFolder ? '' : type }), webkitGetAsEntry: () => ({ name, isDirectory: isFolder }) }))
  const event = new DragEvent('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], items } })
  return !el.dispatchEvent(event)
}, all)
const connection = 'Not stored. The connection is slow or lost, or you are signed out. Your file is still here.'
const signIn = 'Not stored. We could not store this file. You may need to sign in again, in a new tab. Then try again.'

test('one file and three files arrive whole, each in a post of its own, and the page goes to next', async ({ page, lab }) => {
  await lab.open(form({ fields: '<input type="hidden" name="token" value="t1"><input name="group" value="7">' }))
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose files Your files', exact: true }).click()
  await (await chooser).setFiles([file('one.pdf')])
  await shows(page, ['one.pdf', 'Ready'])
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
  await lab.open(form({ fields: '<input type="hidden" name="token" value="t1"><input name="group" value="7">' }).replace('<button>Send', '<button name="step" value="2">Send'))
  await choose(page, file('one.pdf'), file('two.pdf'))
  await send(page)
  await page.waitForURL('**/next')
  for (const { fields, accept } of lab.posts) {
    expect(fields).toEqual([['token', 't1'], ['group', '7'], ['step', '2'], ['upload-id', expect.stringMatching(/^[0-9a-f]{32}$/)]])
    expect(accept).toBe('application/json')
  }
})

test('without next, the page opens again', async ({ page, lab }) => {
  await lab.open(form({ settings: '' }))
  await page.evaluate(() => { document.title = 'Old' })
  await choose(page, file('one.pdf'))
  await send(page)
  await expect(page).toHaveTitle('Lab 3')
  expect(names(lab)).toEqual(['one.pdf'])
})

test('a formnovalidate button posts the form as usual, with the files that wait', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('one.pdf'), file('big.pdf', 9 * 1024 * 1024 + 1))
  await button(page, 'Save').click()
  await page.waitForURL('**/hand-in')
  expect(lab.posts.map(({ path, fields, files }) => ({ path, fields, files }))).toEqual([{ path: '/answer', fields: [['save', 'draft']], files: ['one.pdf'] }])
})

test('choosing twice adds; a sixth of five is refused in words; with a limit of one, the new file replaces the old', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'), file('2.pdf'))
  await choose(page, file('3.pdf'), file('4.pdf'), file('5.pdf'), file('6.pdf'))
  const five = ['1', '2', '3', '4', '5'].map((name) => [`${name}.pdf`, 'Ready'])
  await shows(page, ...five, ['6.pdf', 'Not stored. You can add at most 5 files. Remove one first.'])
  expect(await chosen(page)).toEqual({ files: five.map(([name]) => name), input: five.map(([name]) => name) })
  await button(page, 'Remove 2.pdf').click()
  await shows(page, ['1.pdf', 'Ready'], ['3.pdf', 'Ready'], ['4.pdf', 'Ready'], ['5.pdf', 'Ready'], ['6.pdf', 'Ready'])

  await lab.open(form({ settings: 'next="/next"', field: '<input type="file" name="file">', list: line('old', 'old.pdf') }))
  lab.stored.push({ id: 'old', name: 'old.pdf', bytes: Buffer.from('old'), person: 'nobody' })
  await expect(button(page, 'Choose another file')).toBeVisible()
  await choose(page, file('new.pdf'))
  await choose(page, file('newer.pdf'))
  await shows(page, ['old.pdf', 'Stored'], ['newer.pdf', 'Ready'])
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
  await lab.open(form({ settings: 'next="/next"', field: '<input type="file" name="file">', list: line('old', 'old.pdf', true, '/refuse') }))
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
  await shows(page, ['1.pdf', 'Ready'], ['3.pdf', 'Ready'])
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

test('too large, empty, the wrong kind and a dropped folder are said beside the file, and are not sent', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('big.pdf', 9 * 1024 * 1024 + 1), file('empty.pdf', ''), file('notes.txt', 'words', 'text/plain'), file('PHOTO.PDF', 'words', 'application/octet-stream'), file('photo.heic', 'words', ''))
  expect(await drop(page, { name: 'Photos', isFolder: true }, { name: 'dropped.pdf' })).toBe(true)
  const refused = [
    ['big.pdf', 'Not stored. This file is too large. It can have at most 9 MB.'],
    ['empty.pdf', 'Not stored. This file is empty.'],
    ['notes.txt', 'Not stored. This page does not take this kind of file.'],
  ]
  const folder = ['Photos', 'Not stored. This is a folder. Choose the files in it.']
  await shows(page, ...refused, ['PHOTO.PDF', 'Ready'], ['photo.heic', 'Ready'], folder, ['dropped.pdf', 'Ready'])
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
  lab.next('lose-answer', 'cut')
  await send(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Ready'], ['3.pdf', 'Ready'])
  await button(page, 'Try again 1.pdf').click()
  await shows(page, ['1.pdf', 'Stored'], ['2.pdf', connection], ['3.pdf', 'Ready'])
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

test('a file that the server can have stays in the list until the server says that it is gone', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['1.pdf', connection])
  await page.route('**/files', (route) => route.abort()) // still no connection
  await button(page, 'Remove 1.pdf').click()
  await shows(page, ['1.pdf', `${connection} Not removed. Try again.`])
  await page.unroute('**/files')
  await button(page, 'Remove 1.pdf').click()
  await shows(page)
  expect(names(lab)).toEqual([])
})

test('Remove while a file is sent stops it, and the others go on', async ({ page, lab }) => {
  await lab.open()
  lab.slow(500_000)
  await choose(page, file('1.pdf', 5_000_000), file('2.pdf'))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
  await button(page, 'Remove 1.pdf').click()
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['2.pdf'])
})

test('Send waits for a Remove that has no answer yet', async ({ page, lab }) => {
  for (const [at, goes] of [['/late', true], ['/late-refuse', false]] as const) {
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

test('sign-in page, redirect, 500 and 413: the words are there, and nothing says Stored', async ({ page, lab }) => {
  for (const [fault, words] of [
    ['sign-in', signIn], ['redirect-in', signIn], ['redirect-out', undefined], ['error', signIn],
    ['large', 'Not stored. This file is too large.'], ['words', `Not stored. ${refusal.words}`], ['html-words', `Not stored. ${refusal['html-words']}`],
  ] as const) {
    await lab.open()
    await choose(page, file('1.pdf'))
    lab.next(fault)
    await send(page)
    await expect.poll(async () => (await lines(page))[0]![1], fault).toMatch(/^Not stored\./)
    const [[, said]] = await lines(page) as [string[]]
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
  await shows(page, ['1.pdf', `Not stored. ${refusal.words}`], ['2.pdf', 'Not stored. This file is too large.'], ['3.pdf', signIn], ['4.pdf', 'Ready'])
  await expect(button(page, 'Try again')).toHaveCount(2) // a file that is too large stays too large
  await expect(button(page, 'Try again 1.pdf')).toBeFocused()
})

test('online again: one try by itself, and not a second', async ({ page, lab }) => {
  await lab.open()
  const online = () => page.evaluate(() => { dispatchEvent(new Event('online')) })
  await choose(page, file('1.pdf'), file('2.pdf'))
  await online()
  await settle(page)
  expect(lab.posts).toEqual([]) // nobody pressed the button yet
  lab.next('cut', 'cut')
  await send(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Ready'])
  await choose(page, file('3.pdf')) // it was not there at the press
  await online()
  await expect.poll(() => lab.posts.length).toBe(2)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Ready'], ['3.pdf', 'Ready'])
  await online()
  await settle(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Ready'], ['3.pdf', 'Ready'])
  expect(lab.posts.length).toBe(2)

  lab.next('cut')
  await send(page)
  await shows(page, ['1.pdf', connection], ['2.pdf', 'Ready'], ['3.pdf', 'Ready'])
  await online() // a press gives it one more
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf', '3.pdf'])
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

test('stored files of the app are in the one list; Remove asks the server; any answer but 204 keeps the file and says so', async ({ page, lab }) => {
  lab.stored.push({ id: 'a1', name: 'a.pdf', bytes: Buffer.from('a'), person: 'nobody' }, { id: 'c3', name: 'c.pdf', bytes: Buffer.from('c'), person: 'nobody' })
  await lab.open(form({ list: line('a1', 'a.pdf') + line('b2', 'b.pdf', true, '/refuse') + line('c3', 'c.pdf', true, '/hand-in/files') }))
  await choose(page, file('new.pdf'))
  await shows(page, ['a.pdf', 'Stored'], ['b.pdf', 'Stored'], ['c.pdf', 'Stored'], ['new.pdf', 'Ready'])
  await expect(page.locator('ubc-upload ul').first()).toBeHidden()

  await button(page, 'Remove b.pdf').click() // the server answers 500
  await shows(page, ['a.pdf', 'Stored'], ['b.pdf', 'Stored Not removed. Try again.'], ['c.pdf', 'Stored'], ['new.pdf', 'Ready'])
  await expect(page.locator('ubc-upload').getByRole('alert')).toHaveText('b.pdf. Not removed. Try again.')
  await expect(button(page, 'Remove b.pdf')).toBeFocused()

  await button(page, 'Remove a.pdf').click()
  await shows(page, ['b.pdf', 'Stored Not removed. Try again.'], ['c.pdf', 'Stored'], ['new.pdf', 'Ready'])
  await expect(button(page, 'Remove b.pdf')).toBeFocused()
  await button(page, 'Remove c.pdf').click()
  await expect.poll(() => names(lab)).toEqual([])
  expect(lab.posts.map(({ path, fields }) => [path, fields])).toEqual([['/files', [['remove', 'a1']]], ['/hand-in/files', [['remove', 'c3']]]])
})

test('stored files count in max-files, and a full list has no button', async ({ page, lab }) => {
  await lab.open(form({ settings: 'max-files="2" next="/next"', list: line('a1', 'a.pdf') }))
  await choose(page, file('b.pdf'), file('c.pdf'))
  await shows(page, ['a.pdf', 'Stored'], ['b.pdf', 'Ready'], ['c.pdf', 'Not stored. You can add at most 2 files. Remove one first.'])
  await button(page, 'Remove c.pdf').click()
  await page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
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
  await page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  lab.slow(700_000)
  await choose(page, file('b.pdf', 1_500_000), file('c.pdf', 1_500_000))
  await send(page)
  const draw = (html: string) => page.locator('ubc-upload ul').first().evaluate((ul, html) => { ul.innerHTML = html }, html)
  await draw(line('a1', 'a.pdf') + line('z9', 'z.pdf'))
  await expect.poll(async () => (await lines(page)).map(([name]) => name)).toEqual(['a.pdf', 'z.pdf', 'b.pdf', 'c.pdf'])
  await expect.poll(() => lab.stored.length, { timeout: 15_000 }).toBe(1)
  await draw(line('a1', 'a.pdf') + line(lab.stored[0]!.id, 'b.pdf'))
  await expect.poll(async () => (await lines(page)).map(([name]) => name)).toEqual(['a.pdf', 'b.pdf', 'c.pdf'])
  await expect.poll(() => lines(page), { timeout: 15_000 }).toEqual([['a.pdf', 'Stored'], ['b.pdf', 'Stored'], ['c.pdf', 'Stored']])
  expect(names(lab)).toEqual(['b.pdf', 'c.pdf'])
  await draw('')
  await shows(page, ['c.pdf', 'Stored']) // the app never had it in its list
})

test('the element leaves the page while a file is sent: the request stops, with no error', async ({ page, lab }) => {
  const said = listen(page)
  await lab.open()
  lab.slow(300_000)
  await choose(page, file('1.pdf', 3_000_000), file('2.pdf'))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Sending/)
  // An app that moves the element puts it back at once, and nothing stops.
  await page.locator('ubc-upload').evaluate((el) => { const { parentElement, nextSibling } = el; el.remove(); parentElement!.insertBefore(el, nextSibling) })
  await settle(page)
  expect((await lines(page))[0]![1]).toMatch(/^Sending/)
  await page.locator('ubc-upload').evaluate((el) => { Object.assign(window, { kept: el }); el.remove() })
  await expect.poll(() => lab.posts.length).toBe(1)
  lab.slow()
  await settle(page)
  expect(lab.stored).toEqual([])
  expect(await page.evaluate(() => dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true)

  await page.evaluate(() => { document.querySelector('form')!.prepend((window as unknown as { kept: Element }).kept) })
  await shows(page, ['1.pdf', 'Ready'], ['2.pdf', 'Ready'])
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
})

test('ubc-files and ubc-uploaded, and preventDefault stops the move', async ({ page, lab }) => {
  await lab.open(form({ list: line('a1', 'a.pdf') }))
  await page.evaluate(() => {
    const heard: unknown[] = []
    Object.assign(window, { heard })
    document.addEventListener('ubc-files', (event) => heard.push((event as CustomEvent<{ files: File[] }>).detail.files.map(({ name }) => name)))
    document.addEventListener('ubc-uploaded', (event) => { heard.push((event as CustomEvent).detail); event.preventDefault() })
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
  await page.locator('ubc-upload').evaluate((el) => Object.assign(el, { words: { choose: 'Choisir', sending: 'Envoi, {percent} %', lost: 'Pas de réseau.', chose: 'x' } }))
  await expect(button(page, 'Choisir Your files')).toBeVisible()
  expect(said).toEqual([expect.stringContaining('<ubc-upload> has no words with the name "chose". It has: choose, more, remove')])
  lab.slow(500_000)
  lab.next('cut')
  await choose(page, file('1.pdf', 2_000_000))
  await send(page)
  await expect.poll(async () => (await lines(page))[0]![1]).toMatch(/^Envoi, [1-9]\d* %$/)
  await shows(page, ['1.pdf', 'Not stored. Pas de réseau.'])
  // Our words say that they are English, and those of the app have the language of the page.
  expect(await page.locator('ubc-upload').evaluate((el) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.state [lang]')].map((part) => [part.lang, part.textContent])))
    .toEqual([['en', 'Not stored.'], ['en', 'Pas de réseau.'], ['fr', 'Pas de réseau.'], ['en', '']])
})

test('spoken lines: at most one in 10 s, and a failure at once', async ({ page, lab }) => {
  await stopClock(page)
  await lab.open()
  await page.locator('ubc-upload').evaluate((el) => {
    const heard: [number, string][] = []
    Object.assign(window, { heard })
    for (const region of el.shadowRoot!.querySelectorAll('.voice[role]'))
      new MutationObserver(() => { if (region.textContent) heard.push([Date.now(), region.textContent]) }).observe(region, { childList: true, characterData: true, subtree: true })
  })
  const heard = () => page.evaluate(() => (window as unknown as { heard: [number, string][] }).heard)
  await choose(page, file('1.pdf', 100), file('Slides.pdf', 4_000_000), file('3.pdf', 100))
  await pass(page, 200)
  expect((await heard()).map(([, text]) => text)).toEqual(['1.pdf, Ready Slides.pdf, Ready 3.pdf, Ready '])
  lab.slow(700_000)
  lab.next('error')
  await send(page)
  await pass(page, 200)
  // The first file fails, and that is said at once.
  await expect.poll(async () => (await lines(page))[0]![1]).toBe(signIn)
  await pass(page, 200)
  expect((await heard()).at(-1)![1]).toBe(`1.pdf. ${signIn}`)

  await button(page, 'Try again 1.pdf').click()
  await expect.poll(async () => (await lines(page))[1]![1]).toMatch(/^Sending, [1-9]/)
  const before = (await heard()).length
  for (let second = 0; second < 25; second++) {
    await pass(page, 1000)
    await page.waitForTimeout(100)
  }
  const during = (await heard()).slice(before).filter(([, text]) => !text.startsWith('3 files'))
  expect(during.length).toBeGreaterThan(0)
  expect(during.at(-1)![1]).toMatch(/^1 of 3 stored\. Slides\.pdf, \d+%\.$/)
  for (let at = 1; at < during.length; at++) expect(during[at]![0] - during[at - 1]![0]).toBeGreaterThanOrEqual(10_000)
})

test('at the end a person hears how many files are stored', async ({ page, lab }) => {
  await lab.open()
  await page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await choose(page, file('1.pdf'), file('2.pdf'), file('3.pdf'))
  await send(page)
  await expect(page.locator('ubc-upload').getByRole('status').filter({ hasText: '3 files stored.' })).toHaveCount(1)
})

test('clean-photos: the stored JPEG has no EXIF; a photo that was not cleaned says so', async ({ page, lab }) => {
  await lab.open(form({ settings: 'clean-photos next="/next"' }))
  await page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  const plain = Buffer.from(await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 40, height: 20 })
    canvas.getContext('2d')!.fillRect(0, 0, 20, 20)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg'))
    return [...new Uint8Array(await blob!.arrayBuffer())]
  }))
  const details = Buffer.concat([Buffer.from('Exif\0\0'), Buffer.from('MM\0*\0\0\0\x08\0\0\0\0\0\0'), Buffer.from('SecretPhone 12')])
  const photo = Buffer.concat([plain.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, details.length + 2]), details, plain.subarray(2)])
  await choose(page, { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: photo }, file('broken.jpg', 'no photo'), file('one.pdf'))
  await send(page)
  await shows(page, ['photo.jpg', 'Stored'], ['broken.jpg', 'Stored Hidden details were not removed.'], ['one.pdf', 'Stored'])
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
  await choose(page, file('قياسات الجليد البحري.csv'), file(html), file('y'.repeat(200) + '.txt', 'x', 'text/plain'))
  await shows(page, ['x'.repeat(2000), 'Stored'], ['قياسات الجليد البحري.csv', 'Ready'], [html, 'Ready'], ['y'.repeat(200) + '.txt', 'Not stored. This page does not take this kind of file.'])
  expect(await page.locator('ubc-upload').evaluate((el) => el.shadowRoot!.querySelectorAll('img').length)).toBe(0)
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 640 })
    await settle(page)
    expect(await sideways(page), `${width}`).toBe(0)
    expect(await tooSmall(page)).toEqual([])
    const cut = await page.locator('ubc-upload').evaluate((el) => {
      const { left, right } = el.getBoundingClientRect()
      return [...el.shadowRoot!.querySelectorAll<HTMLElement>('.name, .state, .size, .acts button')].filter((part) => {
        const box = part.getBoundingClientRect()
        return box.width && (box.left < left - 8.5 || box.right > right + 0.5)
      }).map((part) => part.className)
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
  expect(said).toEqual([expect.stringContaining('sends files only to this site, so it sends nothing to "https://example.com/files"')])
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
  await page.locator('ubc-upload label').evaluate((label) => { label.outerHTML = label.outerHTML })
  await settle(page)
  await shows(page, ['1.pdf', 'Ready'])
  expect((await chosen(page)).input).toEqual(['1.pdf'])
  await choose(page, file('2.pdf'))
  await send(page)
  await page.waitForURL('**/next')
  expect(names(lab)).toEqual(['1.pdf', '2.pdf'])
})

test('Enter in a text field sends the files, and never presses a Remove of the app', async ({ page, lab }) => {
  lab.stored.push({ id: 'a1', name: 'a.pdf', bytes: Buffer.from('a'), person: 'nobody' }, { id: 'z9', name: 'z.pdf', bytes: Buffer.from('z'), person: 'nobody' })
  // The field is after the list, and the list is before the button of the form.
  await lab.open(form({ list: line('a1', 'a.pdf') }).replace('<button>Send', '<input name="group" aria-label="Group"> <button>Send'))
  const prevent = () => page.locator('ubc-upload').evaluate((el) => el.addEventListener('ubc-uploaded', (event) => event.preventDefault()))
  await prevent()
  await choose(page, file('1.pdf'))
  await page.getByLabel('Group').press('Enter')
  await shows(page, ['a.pdf', 'Stored'], ['1.pdf', 'Stored'])
  expect(lab.posts.map(({ files }) => files)).toEqual([['1.pdf']])

  // The app draws its list again, and a person presses Enter in the same moment.
  await page.locator('ubc-upload ul').first().evaluate(async (ul, html) => {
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
  await lab.open(form({ settings: 'clean-photos max-mb="0.03"' }))
  const small = Buffer.from(await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 300 })
    const paint = canvas.getContext('2d')!
    let seed = 1
    for (let at = 0; at < 90_000; at += 4) { // spots, so that a good quality needs many bytes
      seed = (seed * 48_271) % 2_147_483_647
      paint.fillStyle = `rgb(${seed % 256} ${(seed >> 8) % 256} ${(seed >> 16) % 256})`
      paint.fillRect(at % 300, Math.floor(at / 300), 4, 1)
    }
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.05))
    return [...new Uint8Array(await blob!.arrayBuffer())]
  }))
  expect(small.length).toBeLessThan(0.03 * 1024 * 1024)
  await choose(page, { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: small }, file('one.pdf'))
  await shows(page, ['photo.jpg', 'Ready'], ['one.pdf', 'Ready'])
  await send(page)
  await shows(page, ['photo.jpg', 'Not stored. This file is too large. It can have at most 0.03 MB.'], ['one.pdf', 'Stored'])
  expect(lab.posts.map(({ files }) => files)).toEqual([['one.pdf']])
  await expect(button(page, 'Remove photo.jpg')).toBeFocused()
})

test('an input that goes and comes back keeps the id of its file, so there is no second copy', async ({ page, lab }) => {
  await lab.open()
  await choose(page, file('1.pdf'))
  lab.next('lose-answer')
  await send(page)
  await shows(page, ['1.pdf', connection])
  await page.locator('ubc-upload label').evaluate((label) => { Object.assign(window, { label }); label.remove() })
  await shows(page)
  await page.evaluate(() => { document.querySelector('ubc-upload')!.prepend((window as unknown as { label: Element }).label) })
  await shows(page, ['1.pdf', 'Ready'])
  await send(page)
  await page.waitForURL('**/next')
  expect(lab.posts.length).toBe(2)
  expect(names(lab)).toEqual(['1.pdf'])
})
