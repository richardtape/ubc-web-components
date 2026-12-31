// The file field of ubc-record, when the microphone cannot be used.
import { expect, test, type Page } from '@playwright/test'
import { serveLocal } from './local.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, settle, sideways, tooSmall } from './pages.ts'

const form = (
  settings: string,
  action = '/refuse',
) => `<link rel="stylesheet" href="/ui/theme.css"><main><form method="post" action="${action}" enctype="multipart/form-data">
  <ubc-record max-seconds="60" ${settings}><label for="morning">Describe your morning</label><input id="morning" type="file" name="morning" accept="audio/*"></ubc-record>
  <button>Send answer</button></form></main><script type="module" src="/ui/ubc.js"></script>`

let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => {
  server = await serveLocal({
    '/': form(''),
    '/required': form('required'),
    '/goes': form('', '/sent'),
    '/sent': '<h1>We have it</h1>',
  })
})
test.afterAll(() => server.stop())

// No test opens a real microphone. Here, each question for it is refused.
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    if (navigator.mediaDevices)
      MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
  }),
)

/** A tone of two seconds, 8,000 samples each. */
function wav(): Buffer {
  const count = 16_000
  const file = Buffer.alloc(44 + count, 128)
  file.write('RIFF', 0)
  file.writeUInt32LE(36 + count, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20) // plain samples
  file.writeUInt16LE(1, 22) // one channel
  file.writeUInt32LE(8000, 24)
  file.writeUInt32LE(8000, 28)
  file.writeUInt16LE(1, 32)
  file.writeUInt16LE(8, 34)
  file.write('data', 36)
  file.writeUInt32LE(count, 40)
  for (let i = 0; i < count; i++) file[44 + i] = 128 + Math.round(20 * Math.sin(i / 3))
  return file
}
const sound = { name: 'phone.wav', mimeType: 'audio/wav', buffer: wav() }

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const chooseFile = (page: Page) => button(page, 'Choose a file Describe your morning')
const chosen = (page: Page) =>
  page
    .locator('ubc-record')
    .getByRole('status')
    .filter({ hasText: /chosen|sen[dt]/ })
/** Opens the page, and asks for the microphone, which is refused. */
const start = async (page: Page, path = '/', width = 1280) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto(server.url + path)
  await extrasReady(page)
  await settle(page)
  server.posts.splice(0)
  await button(page, 'Record').press('Enter')
  await expect(button(page, 'Try again')).toBeFocused()
}
const send = async (page: Page) => {
  await button(page, 'Send answer').click()
  await expect.poll(() => server.posts.length).toBe(1)
  return server.posts[0]!
}

test('with no microphone, a keyboard is enough to choose a file, and the form posts it', async ({
  page,
  browserName,
}) => {
  await start(page)
  await expect(page.locator('input[type=file]')).toBeHidden()
  await expect(chosen(page)).toHaveText('No file chosen yet.')
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(chooseFile(page)).toBeFocused()
  const chooser = page.waitForEvent('filechooser')
  await settle(page) // the browser must know that somebody waits for its window, before the press
  await page.keyboard.press('Enter')
  const window = await chooser
  await window.setFiles(sound)
  await expect(chosen(page)).toHaveText('phone.wav Not sent yet')
  await expect(button(page, 'Choose another file')).toBeFocused()
  const post = await send(page)
  expect(post).toMatch(/name="morning"; filename="phone\.wav"/)
  expect(post).not.toContain('morning-seconds') // it is for recordings only
})

test('Listen plays the chosen file, and Remove takes it away. The look follows a script and a reset', async ({
  page,
}) => {
  await start(page)
  await page.locator('input[type=file]').setInputFiles(sound)
  await button(page, 'Listen phone.wav').press('Enter')
  await expect(button(page, 'Pause phone.wav')).toBeFocused()
  await expect(button(page, 'Listen phone.wav')).toBeFocused() // it is at the end
  await button(page, 'Remove phone.wav').press('Enter')
  await expect(chosen(page)).toHaveText('No file chosen yet.')
  await expect(chooseFile(page)).toBeFocused()
  const size = () => page.evaluate(() => (new FormData(document.querySelector('form')!).get('morning') as File).size)
  expect(await size()).toBe(0)

  await page.evaluate(() => {
    const data = new DataTransfer()
    data.items.add(new File(['sound'], 'script.wav', { type: 'audio/wav' }))
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!
    input.files = data.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await expect(chosen(page)).toContainText('script.wav')
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect(chosen(page)).toHaveText('No file chosen yet.')
  expect(await size()).toBe(0)
})

test('after the back button, a file that was sent does not say "Not sent yet"', async ({ page }) => {
  await start(page, '/goes')
  const input = page.locator('input[type=file]')
  await input.setInputFiles(sound)
  await expect(page.getByText('Not sent yet')).toBeVisible()
  await button(page, 'Send answer').click()
  await expect(page.getByRole('heading', { name: 'We have it' })).toBeVisible()
  await page.goBack()
  await extrasReady(page)
  await settle(page)
  // One browser empties the field, and another puts the file back.
  if (await input.evaluate((el) => (el as HTMLInputElement).files!.length))
    await expect(page.getByText('phone.wav')).toBeVisible()
  await expect(page.getByText('Not sent yet')).toHaveCount(0)
  await input.setInputFiles({ ...sound, name: 'second.wav' })
  await expect(chosen(page)).toHaveText('second.wav Not sent yet')
})

test('a required file that is missing holds the form in words, and the focus goes to the button', async ({ page }) => {
  await start(page, '/required')
  await button(page, 'Send answer').click()
  await expect(page.getByText('Choose a recording first.')).toBeVisible()
  await expect(chooseFile(page)).toBeFocused()
  // Playwright does not read a description from outside the shadow root. A screen reader does.
  expect(await chooseFile(page).evaluate((el) => el.ariaDescribedByElements!.map((each) => each.textContent))).toEqual([
    'Choose a recording first.',
  ])
  expect(server.posts).toEqual([])
  await page.locator('input[type=file]').setInputFiles(sound)
  await expect(page.getByText('Choose a recording first.')).toHaveCount(0)
  await send(page)
})

test('a file that the browser cannot play has no Listen, and the form still posts it', async ({ page }) => {
  await start(page)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'old.xyz', mimeType: 'audio/x-nothing', buffer: Buffer.from('sound') })
  await expect(button(page, /^Remove/)).toBeVisible()
  await expect(button(page, /^Listen/)).toHaveCount(0)
  // The kind of this one is good, and only a press shows that it does not play.
  await page.locator('input[type=file]').setInputFiles({ ...sound, buffer: Buffer.from('sound') })
  await button(page, /^Listen/).press('Enter')
  await expect(chosen(page)).toHaveText('phone.wav This browser cannot play your recording. You can still send it.')
  await expect(button(page, /^Listen/)).toHaveCount(0)
  await expect(button(page, 'Choose another file')).toBeFocused()
  expect(await send(page)).toContain('filename="phone.wav"')
})

for (const width of [390, 1280])
  for (const colorScheme of ['light', 'dark'] as const)
    test(`the file field fits and is clear: ${width} px, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      const check = async (state: string) => {
        await settle(page)
        expect(await tooSmall(page), state).toEqual([])
        expect(await sideways(page), state).toBe(0)
        expect(await axe(page), state).toEqual([])
        const shots = process.env.SHOTS
        if (shots) await page.screenshot({ path: `${shots}/${state}-${width}-${colorScheme}.png`, fullPage: true })
      }
      await start(page, '/required', width)
      await check('nothing')
      await button(page, 'Send answer').click()
      await check('error')
      await page.locator('input[type=file]').setInputFiles(sound)
      await expect(button(page, /^Listen/)).toBeVisible()
      await check('file')
      await page
        .locator('input[type=file]')
        .setInputFiles({ ...sound, name: `${'my_morning_in_french_'.repeat(6)}.wav` })
      await expect(chosen(page)).toContainText('my_morning')
      await check('long')
      if (width === 390) {
        // text of 200% on a small phone
        await page.setViewportSize({ width: 320, height: 844 })
        await adjust(page, ':root { font-size: 200% }')
        await check('long-large')
      }
    })
