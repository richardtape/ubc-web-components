import { expect, test, type Page } from '@playwright/test'
import { serveLocal } from './local.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall } from './pages.ts'

// What `takes` adds. tests/record-line.spec.ts has what each layout does: the microphone, the problems, the time and the form.
// No test opens a real microphone: each browser records a tone.
declare global {
  interface Window {
    tracks: MediaStreamTrack[]
  }
}

const pageOf = (
  settings = '',
) => `<link rel="stylesheet" href="/ui/theme.css"><main><form method="post" action="/refuse" enctype="multipart/form-data">
  <ubc-record layout="takes" max-seconds="60" ${settings}><label for="morning">Describe your morning</label><input id="morning" type="file" name="morning" accept="audio/*"></ubc-record>
  <button>Send answer</button></form></main><script type="module" src="/ui/ubc.js"></script>`

let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => {
  server = await serveLocal({ '/': pageOf(), '/two': pageOf('max-takes="2"'), '/required': pageOf('required') })
})
test.afterAll(() => server.stop())

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    window.tracks = []
    // On the prototype: WebKit can forget what a test put on the object itself.
    if (navigator.mediaDevices)
      MediaDevices.prototype.getUserMedia = async () => {
        const context = new AudioContext()
        const end = context.createMediaStreamDestination()
        const tone = context.createOscillator()
        tone.connect(end)
        tone.start()
        // Its context starts with the sound output of the computer, and that can take half a second. A real microphone
        // comes with its sound. So the stand-in waits for its own, or a short recording is empty.
        for (let waited = 0; !context.currentTime && waited < 2000; waited += 10)
          await new Promise((done) => setTimeout(done, 10))
        window.tracks.push(...end.stream.getTracks())
        return end.stream
      }
  }),
)

const start = async (page: Page, path = '/', width = 1280) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto(server.url + path)
  await extrasReady(page)
  await settle(page)
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const take = (page: Page, number: number) => page.getByRole('radio', { name: `Take ${number}`, exact: true })
const note = (page: Page) => page.locator('ubc-record').getByRole('status')
const speak = async (page: Page, ms = 1300) => {
  await page.waitForTimeout(600) // as a person would: the button does nothing for half a second after a recording ends
  await page.getByRole('button', { name: /^Record/ }).click()
  await expect(button(page, 'Stop')).toBeVisible()
  await page.waitForTimeout(ms)
}
/** Records this take, and waits until it is in the list. */
const record = async (page: Page, number: number, ms?: number) => {
  await speak(page, ms)
  await button(page, 'Stop').click()
  await expect(take(page, number)).toBeChecked()
}
/** What the form would post: the size of the file, and its seconds. */
const inForm = (page: Page) =>
  page.evaluate(() => {
    const data = new FormData(document.querySelector('form')!)
    return {
      files: data.getAll('morning').filter((each) => (each as File).size).length,
      seconds: Number(data.get('morning-seconds')),
    }
  })

test('a student records three takes, chooses the second, and only that one is posted', async ({ page }) => {
  const said = listen(page)
  await start(page)
  server.posts.length = 0
  await expect(page.getByText('No takes yet. Record up to 5, and send the best one.')).toBeVisible()
  await record(page, 1)
  await expect(page.getByText('No takes yet')).toHaveCount(0)
  await record(page, 2, 3300)
  await record(page, 3)
  await expect(page.getByRole('group', { name: 'Your takes. Choose the one to send.' }).getByRole('radio')).toHaveCount(
    3,
  )
  await page.getByText('Take 2', { exact: true }).click()
  await expect(take(page, 2)).toBeChecked()
  await expect(take(page, 3)).not.toBeChecked()
  await button(page, 'Send answer').click()
  await expect.poll(() => server.posts.length).toBe(1)
  const post = server.posts[0]!
  expect(post.match(/filename="morning\.\w+"/g)).toHaveLength(1)
  expect(post.match(/name="morning-seconds"/g)).toHaveLength(1)
  expect(Number(/name="morning-seconds"\r\n\r\n([\d.]+)/.exec(post)![1])).toBeGreaterThan(3)
  expect(said).toEqual([])
})

test('Listen on an older take stops the recording, and keeps it as a new take', async ({ page }) => {
  await start(page)
  await record(page, 1, 2500)
  await speak(page)
  await expect(take(page, 1)).toBeVisible()
  await button(page, 'Listen to take 1').click()
  await expect(button(page, 'Pause take 1')).toBeVisible()
  await expect(button(page, 'Pause take 1')).toContainText('Pause')
  await expect(take(page, 2)).toBeChecked()
  expect(await page.evaluate(() => window.tracks.map((track) => track.readyState))).toEqual(['ended', 'ended'])
})

for (const end of ['Send answer', 'Stop'])
  test(`a take that a person chooses during a recording stays chosen: ${end}`, async ({ page }) => {
    await start(page)
    server.posts.length = 0
    await record(page, 1, 3300)
    await record(page, 2)
    await speak(page)
    await page.getByText('Take 1', { exact: true }).click()
    await button(page, end).click()
    await expect(take(page, 3)).toBeVisible()
    await expect(page.getByRole('radio')).toHaveCount(3)
    await expect(take(page, 1)).toBeChecked()
    if (end === 'Stop') {
      expect((await inForm(page)).seconds).toBeGreaterThan(3)
      await record(page, 4) // with no choice, the newest is chosen again
      return
    }
    await expect.poll(() => server.posts.length).toBe(1)
    expect(Number(/name="morning-seconds"\r\n\r\n([\d.]+)/.exec(server.posts[0]!)![1])).toBeGreaterThan(3)
  })

test('a take that is removed can come back, and the numbers stay. A reset empties the list', async ({ page }) => {
  await start(page)
  await record(page, 1)
  await record(page, 2, 3300)
  await record(page, 3)
  await take(page, 2).check()
  await button(page, 'Remove take 2').click()
  await expect(note(page)).toHaveText('Take 2 is removed. Take 3 is chosen now.')
  await expect(button(page, 'Put it back')).toBeFocused()
  await expect(page.getByRole('radio')).toHaveCount(2)
  await expect(take(page, 3)).toBeChecked()
  expect((await inForm(page)).seconds).toBeLessThan(3)

  await button(page, 'Put it back').click()
  await expect(take(page, 2)).toBeFocused()
  await expect(take(page, 2)).toBeChecked()
  await expect(note(page)).toHaveText('Take 2 is back.')
  await expect(button(page, 'Put it back')).toBeHidden()
  expect(
    await page.getByRole('radio').evaluateAll((all) => all.map((each) => each.closest('label')!.textContent)),
  ).toEqual(['Take 1', 'Take 2', 'Take 3'])
  expect((await inForm(page)).seconds).toBeGreaterThan(3)

  await button(page, 'Remove take 3').click()
  await expect(take(page, 2)).toBeChecked()
  await record(page, 4)
  await expect(button(page, 'Put it back')).toBeHidden()

  await button(page, 'Remove take 1').dblclick() // by accident. It does not remove the take that comes in its place
  await expect(button(page, 'Put it back')).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(2)
  for (const number of [2, 4]) await button(page, `Remove take ${number}`).click()
  await expect(page.getByText('No takes yet')).toBeVisible()
  expect((await inForm(page)).files).toBe(0)
  await button(page, 'Put it back').click() // also the last one
  await expect(take(page, 4)).toBeChecked()
  await button(page, 'Remove take 4').click()
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect(button(page, 'Put it back')).toBeHidden()
  await record(page, 1)
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect(page.getByRole('radio')).toHaveCount(0)
  expect((await inForm(page)).files).toBe(0)
})

test('the takes are there again after the app shows another layout, and a reset empties them there too', async ({
  page,
}) => {
  await start(page)
  await record(page, 1, 2300)
  await record(page, 2)
  await record(page, 3)
  await button(page, 'Remove take 2').click()
  await page.getByText('Take 1', { exact: true }).click()
  const { seconds } = await inForm(page)
  const show = async (layout: string) => {
    await page.evaluate((layout) => document.querySelector('ubc-record')!.setAttribute('layout', layout), layout)
    await settle(page)
  }
  await show('line')
  await expect(button(page, 'Listen')).toBeVisible()
  await show('takes')
  await expect(page.getByRole('radio')).toHaveCount(2)
  await expect(take(page, 1)).toBeChecked()
  await expect(button(page, 'Listen to take 3')).toBeVisible()
  expect((await inForm(page)).seconds).toBe(seconds)

  // A recording from the other layout is one more take.
  await show('button')
  await speak(page)
  await button(page, 'Stop').click()
  await expect(button(page, 'Listen')).toBeVisible()
  await show('takes')
  await expect(take(page, 4)).toBeChecked()
  await expect(page.getByRole('radio')).toHaveCount(3)

  await show('line')
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect(page.getByText('Nothing recorded yet')).toBeVisible()
  await show('takes')
  await expect(page.getByRole('radio')).toHaveCount(0)
})

test('a take that comes back does not take the place of one that a person chose since', async ({ page }) => {
  await start(page)
  for (const number of [1, 2, 3]) await record(page, number, number === 1 ? 3300 : undefined)
  await button(page, 'Remove take 3').click()
  await page.getByText('Take 1', { exact: true }).click()
  await button(page, 'Put it back').click()
  await expect(take(page, 3)).toBeFocused()
  await expect(take(page, 1)).toBeChecked()
  expect((await inForm(page)).seconds).toBeGreaterThan(3)
})

test('after a person chooses a take, no old words name another one', async ({ page }) => {
  await start(page)
  for (const number of [1, 2, 3]) await record(page, number)
  await button(page, 'Remove take 3').click()
  await expect(note(page)).toHaveText('Take 3 is removed. Take 2 is chosen now.')
  await page.getByText('Take 1', { exact: true }).click()
  await expect(take(page, 1)).toBeChecked()
  await expect(note(page)).not.toContainText('chosen')
  await speak(page)
  await page.getByText('Take 2', { exact: true }).click()
  await expect(take(page, 2)).toBeChecked()
  await expect(note(page)).toHaveText('Speak now, for up to 1 minute. Nothing is sent yet.')
})

test('an error of the app shows when there are takes, and the button says it too', async ({ page }) => {
  await start(page, '/two')
  for (const number of [1, 2]) await record(page, number)
  await page
    .locator('#morning')
    .evaluate((input: HTMLInputElement) => input.setCustomValidity('This recording is too large.'))
  await button(page, 'Send answer').click()
  const main = button(page, 'Record another')
  await expect(main).toBeFocused()
  await settle(page)
  await expect(page.getByText('This recording is too large.')).toBeVisible()
  expect(await main.evaluate((el) => el.ariaDescribedByElements!.map((each) => each.textContent))).toEqual([
    'This recording is too large.',
    'You can keep 2 at most. Remove one to record another.',
  ])
})

test('at the most takes, words say to remove one, and a keyboard is enough', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await start(page, '/two')
  await page.keyboard.press(tab)
  await expect(button(page, 'Record')).toBeFocused()
  for (const number of [1, 2]) {
    await button(page, number === 1 ? 'Record' : 'Record another').press('Enter')
    await expect(button(page, 'Stop')).toBeFocused()
    await page.waitForTimeout(1300)
    await page.keyboard.press('Space')
    await expect(button(page, `Listen to take ${number}`)).toBeFocused() // so a second press by accident does not record again
    await page.waitForTimeout(600)
  }
  await page.keyboard.press(tab)
  await expect(button(page, 'Remove take 2')).toBeFocused()
  await page.keyboard.press(tab)
  const main = button(page, 'Record another')
  await expect(main).toBeFocused()
  await expect(main).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText('You can keep 2 at most. Remove one to record another.')).toBeVisible()
  expect(await main.evaluate((el) => el.ariaDescribedByElements!.map((each) => each.textContent))).toEqual([
    'You can keep 2 at most. Remove one to record another.',
  ])
  if (process.env.SHOTS)
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.screenshot({ path: `${process.env.SHOTS}/full-${width}-light.png` })
    }
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.tracks.length)).toBe(2)

  await take(page, 2).focus()
  await page.keyboard.press('ArrowUp')
  await expect(take(page, 1)).toBeChecked()
  await button(page, 'Remove take 2').press('Enter')
  await expect(button(page, 'Put it back')).toBeFocused()
  await expect(page.getByText('You can keep 2 at most')).toBeHidden()
  await main.press('Enter')
  await expect(button(page, 'Stop')).toBeFocused()
})

test('the page does not jump when the script comes', async ({ page }) => {
  const height = () => page.locator('ubc-record').evaluate((el) => el.getBoundingClientRect().height)
  for (const width of [390, 1280]) {
    await page.route('**/*.js', (route) => route.abort())
    await page.setViewportSize({ width, height: 844 })
    await page.goto(server.url)
    const before = await height()
    await page.unroute('**/*.js')
    await start(page, '/', width)
    await expect(page.getByText('No takes yet')).toBeVisible()
    expect(Math.abs((await height()) - before)).toBeLessThan(2)
  }
})

for (const width of [390, 1280])
  for (const colorScheme of ['light', 'dark'] as const)
    test(`each state fits and is clear: ${width} px, ${colorScheme}`, async ({ page }) => {
      test.setTimeout(60_000)
      await page.emulateMedia({ colorScheme })
      const check = async (state: string) => {
        await settle(page)
        const shots = process.env.SHOTS
        if (shots) await page.screenshot({ path: `${shots}/${state}-${width}-${colorScheme}.png`, fullPage: true })
        expect(await tooSmall(page), state).toEqual([])
        expect(await sideways(page), state).toBe(0)
        expect(await axe(page), state).toEqual([])
      }
      await start(page, '/required', width)
      await check('none')
      for (const number of [1, 2, 3]) await record(page, number)
      await take(page, 2).check()
      await check('three')
      const edge = (number: number) =>
        take(page, number).evaluate((el) => getComputedStyle(el.closest('.take')!).borderTopColor)
      expect(await edge(2)).not.toBe(await edge(1))
      await page.emulateMedia({ forcedColors: 'active' })
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/forced-${width}-${colorScheme}.png` })
      // Not the app's own button: in the dark, axe reads its colour from before the browser forced it. A picture shows it clear.
      expect(
        (await axe(page)).flatMap(({ nodes }) => nodes).filter(({ html }) => html !== '<button>Send answer</button>'),
      ).toEqual([])
      expect(await edge(2)).not.toBe(await edge(1))
      await page.emulateMedia({ forcedColors: null })
      await button(page, 'Remove take 3').click()
      await expect(button(page, 'Put it back')).toBeVisible()
      await check('removed')
      await speak(page)
      await check('recording')
      if (width === 390) {
        // text of 200% on a small phone
        await page.setViewportSize({ width: 320, height: 844 })
        await adjust(page, ':root { font-size: 200% }')
        await check('recording-large')
        await button(page, 'Stop').click()
        await expect(take(page, 4)).toBeChecked()
        await check('three-large')
      }
    })

checkExamples(['examples/record/takes.html'])
