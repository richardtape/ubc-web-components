// The layout `button` of ubc-record. What all layouts share is in tests/record-line.spec.ts.
import { expect, test, type Page } from '@playwright/test'
import { serveLocal } from './local.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall } from './pages.ts'

// No test opens a real microphone. See tests/microphone.spec.ts for the pretend ones.
test.use({
  launchOptions: ({ browserName }, use) => use(browserName === 'chromium'
    ? { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
    : browserName === 'firefox' ? { firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } } : {}),
})

const path = 'examples/record/button.html'
let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => { server = await serveLocal() })
test.afterAll(() => server.stop())

test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== 'webkit') return
  // On the prototype, because WebKit can forget what a script puts on `mediaDevices`.
  await page.addInitScript(() => {
    if (window.MediaDevices) window.MediaDevices.prototype.getUserMedia = async () => {
      const context = new AudioContext()
      const end = context.createMediaStreamDestination()
      const tone = context.createOscillator()
      tone.connect(end)
      tone.start()
      return end.stream
    }
  })
})

const start = async (page: Page, width = 1280, height = 844) => {
  await page.setViewportSize({ width, height })
  await page.goto(`${server.url}/${path}`)
  await extrasReady(page)
  await settle(page)
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const clock = (page: Page) => page.locator('ubc-record .clock')
const middle = async (page: Page, name: string) => {
  const box = (await button(page, name).boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2] as const
}

test('a keyboard records, listens and sends, and the focus is on the next thing to press', async ({ page, browserName }) => {
  const said = listen(page)
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await start(page)
  server.posts.length = 0
  await expect(clock(page)).toHaveText('0:00 of 1:00')
  await expect(page.getByText('Press to record. Nothing is sent until you say so.')).toBeVisible()
  await button(page, 'Send the recording').press('Enter')
  await expect(page.getByText('Record your answer first.')).toBeVisible()
  await expect(button(page, 'Record')).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(button(page, 'Stop')).toBeFocused()
  await expect(page.getByText('Press to stop')).toBeVisible()
  await expect(page.getByText('Recording', { exact: true })).toBeVisible()
  await expect(clock(page)).toHaveText('0:01 of 1:00')
  await page.waitForTimeout(300)
  await page.keyboard.press('Space')
  await expect(button(page, 'Listen')).toBeFocused() // so a second press by accident does not record again
  await expect(page.getByText('of 1:00')).toBeHidden() // the time is the length now
  await expect(clock(page)).toContainText('0:01')
  await page.keyboard.press('Enter')
  await expect(button(page, 'Pause')).toBeFocused()
  await expect(button(page, 'Listen')).toBeFocused() // it is at the end
  await page.keyboard.press(tab)
  await expect(button(page, 'Record again')).toBeFocused()
  await page.keyboard.press(tab)
  await expect(button(page, 'Send the recording')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(() => server.posts.length).toBe(1)
  expect(server.posts[0]).toMatch(/name="morning"; filename="morning\.\w+"/)
  expect(said).toEqual([])
})

test('on a phone on its side, all is in view, and a second press on Stop does not record again', async ({ page }) => {
  await start(page, 844, 390)
  for (const [name, help] of [['Record', 'Press to record. Nothing is sent until you say so.'], ['Stop', 'Press to stop']] as const) {
    await button(page, name).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    for (const part of [clock(page), button(page, name), page.getByText(help)]) await expect(part).toBeInViewport({ ratio: 1 })
    if (name === 'Record') await button(page, name).click()
  }
  const at = await middle(page, 'Stop')
  await page.waitForTimeout(1300)
  await page.mouse.click(...at)
  await expect(button(page, 'Listen')).toBeVisible()
  await page.mouse.click(...at)
  await page.waitForTimeout(500)
  await expect(button(page, 'Record again')).toBeVisible()
})

test('the page does not jump when the script comes', async ({ page }) => {
  const height = () => page.locator('ubc-record').evaluate((el) => el.getBoundingClientRect().height)
  for (const width of [390, 1280]) {
    await page.route('**/*.js', (route) => route.abort())
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`${server.url}/${path}`)
    const before = await height()
    await page.unroute('**/*.js')
    await start(page, width)
    expect(Math.abs(await height() - before)).toBeLessThan(2)
  }
})

for (const width of [390, 1280])
  for (const colorScheme of ['light', 'dark'] as const)
    test(`each state fits and is clear: ${width} px, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      const check = async (state: string) => {
        await settle(page)
        expect(await tooSmall(page), state).toEqual([])
        expect(await sideways(page), state).toBe(0)
        expect(await axe(page), state).toEqual([])
      }
      await start(page, width)
      await check('ready')
      await button(page, 'Record').click()
      await expect(button(page, 'Stop')).toBeVisible()
      await check('recording')
      await page.waitForTimeout(1000)
      await button(page, 'Stop').click()
      await expect(button(page, 'Listen')).toBeVisible()
      await check('recorded')
      if (width === 1280) return
      await page.setViewportSize({ width: 320, height: 844 }) // text of 200% on a small phone
      await adjust(page, ':root { font-size: 200% }')
      await check('recorded, large')
      await button(page, 'Record again').click()
      await expect(button(page, 'Stop')).toBeVisible()
      await check('recording, large')
    })

checkExamples([path])
