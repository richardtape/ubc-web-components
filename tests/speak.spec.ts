import { expect, test, type Frame, type Page } from '@playwright/test'
import { serveLocal } from './local.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const [answer, toolbar, line] = ['examples/speak/smallest.html', 'examples/speak/toolbar.html', 'examples/speak/line.html'] as const
checkExamples([answer, toolbar, line])

// No test opens a real microphone: see tests/microphone.spec.ts.
test.use({
  launchOptions: ({ browserName }, use) => use(browserName === 'chromium'
    ? { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
    : browserName === 'firefox' ? { firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } } : {}),
})

type Rig = {
  /** How often the page asked for the microphone, and each stream that came. */
  asked: number
  streams: MediaStream[]
  /** The browser waits with its answer until `allow`. */
  isHeld: boolean
  allow: () => void
  /** The name of the error that the browser gives. */
  error?: string
  heard: { signal: AbortSignal; recording: Promise<{ file: File; seconds: number }>; answer: (words: Promise<unknown>) => void }[]
  /** Set after `own`: the test answers in place of the app. */
  give?: (words: unknown) => void
  fail?: () => void
  why?: unknown
  sent: number
}
declare global { interface Window { speaking: Rig } }

let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => {
  server = await serveLocal()
  server.pages['/frame'] = `<iframe name="shut" title="App" width="900" height="700" src="${server.other}/${answer}"></iframe>`
})
test.afterAll(() => server.stop())

test.beforeEach(async ({ page, browserName }) => {
  await page.addInitScript((standIn) => {
    const rig: Rig = window.speaking = { asked: 0, streams: [], isHeld: false, allow: () => {}, heard: [], sent: 0 }
    addEventListener('ubc-speak', (event) => { rig.heard.push((event as CustomEvent).detail) })
    addEventListener('ubc-send', () => { rig.sent++ }, true)
    addEventListener('submit', (event) => { if (!event.defaultPrevented) { rig.sent++; event.preventDefault() } })
    if (!navigator.mediaDevices) return
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (asked) => {
      rig.asked++
      if (rig.isHeld) await new Promise<void>((done) => { rig.allow = done })
      if (rig.error) throw new DOMException('', rig.error)
      let stream: MediaStream
      if (standIn) {
        const context = new AudioContext()
        const tone = context.createOscillator()
        const end = context.createMediaStreamDestination()
        tone.connect(end)
        tone.start()
        stream = end.stream
      } else stream = await real(asked)
      rig.streams.push(stream)
      return stream
    }
  }, browserName === 'webkit')
})

/** Opens an example on a secure page. `/words` answers when the test calls what this returns. */
async function start(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 })
  let go = () => {}
  const isAsked = new Promise<void>((done) => { go = done })
  const posted: string[] = []
  await page.route('**/words', async (route) => {
    posted.push(route.request().postDataBuffer()?.toString('latin1') ?? '')
    await isAsked
    await route.fulfill({ json: { text: 'Some gases take in heat.', unsure: ['gases'] } }).catch(() => {}) // the person can be gone
  })
  await page.goto(`${server.url}/${path}`)
  await extrasReady(page)
  await settle(page)
  return { answerNow: () => go(), posted }
}
const button = (page: Page | Frame, name: string | RegExp) => page.locator('ubc-speak').getByRole('button', { name, exact: true })
const speak = (page: Page | Frame) => button(page, 'Speak')
const stop = (page: Page) => button(page, 'Stop, and use the words')
const below = (page: Page | Frame) => page.locator('ubc-writing > [slot="below"]')
const box = (page: Page) => page.locator('ubc-writing textarea')
const states = (page: Page) => page.evaluate(() => window.speaking.streams.flatMap((stream) => stream.getTracks()).map((track) => track.readyState))
/** The bytes of the sound that the app got. Playwright gives no file of a post in WebKit, so the page counts them. */
const sound = (page: Page) => page.evaluate(async () => (await window.speaking.heard.at(-1)!.recording).file.size)
const listening = async (page: Page) => {
  await speak(page).click()
  await expect(below(page)).toContainText('Listening')
}
/** The app of the example goes, and the test answers. It ignores `signal`, as a careless app does. */
const own = (page: Page) => page.evaluate(() => {
  const old = document.querySelector('ubc-speak')!
  old.replaceWith(old.cloneNode())
  addEventListener('ubc-speak', (event) => {
    (event as CustomEvent).detail.answer(new Promise((done, stop) => Object.assign(window.speaking, { give: done, fail: () => stop(new Error('no words')) })))
  })
})
/** A person speaks and stops. The words are on their way then. */
const say = async (page: Page) => {
  await listening(page)
  await page.waitForTimeout(400)
  await page.locator('ubc-speak').getByRole('button', { name: 'Stop, and use the words' }).click()
  await expect(button(page, 'Writing it down')).toBeVisible()
}
const give = (page: Page, words: unknown) => page.evaluate((words) => window.speaking.give!(words), words)
const fail = (page: Page) => page.evaluate(() => window.speaking.fail!())
const select = (page: Page, from: number, to = from) => box(page).evaluate((each: HTMLTextAreaElement, [from, to]) => { each.focus(); each.setSelectionRange(from!, to!) }, [from, to])
const caret = (page: Page) => box(page).evaluate((each: HTMLTextAreaElement) => [each.selectionStart, each.selectionEnd])
const takeOut = (page: Page) => page.getByRole('button', { name: 'Take out what I said' })

test('a person speaks with the keyboard: one button starts and stops, and the app gets the sound', async ({ page }) => {
  const said = listen(page)
  const { answerNow, posted } = await start(page, toolbar)
  await box(page).fill('I read the notes.')
  await speak(page).focus()
  await page.keyboard.press('Enter')
  await expect(stop(page)).toBeFocused()
  await expect(page.locator('ubc-speak').getByRole('status')).toHaveText(/Listening/)
  await expect(page.locator('ubc-speak .time')).toHaveText('0:01')
  await expect(page.getByRole('button', { name: 'Send' })).toBeHidden()
  await expect.poll(() => page.locator('ubc-speak .wave i').evaluateAll((all) => Math.max(...all.map((bar) => bar.getBoundingClientRect().height)))).toBeGreaterThan(6) // the real level
  expect(await page.locator('ubc-speak [aria-pressed]').count()).toBe(0)

  await page.keyboard.press('Enter')
  await expect(button(page, 'Writing it down')).toBeFocused()
  expect(await states(page)).toEqual(['ended'])
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0]).toMatch(/name="sound"; filename="speech\.\w+"/)
  expect(await sound(page)).toBeGreaterThan(500)
  await page.keyboard.press('Enter') // a second press by accident drops nothing
  await expect(button(page, 'Writing it down')).toBeFocused()
  answerNow()
  await expect(box(page)).toBeFocused()
  await expect(box(page)).toBeEditable()
  await expect(box(page)).toHaveValue('I read the notes. Some gases take in heat.')
  await expect(below(page)).toContainText('Check the words. We are not sure of “gases”.')
  await expect(page.locator('ubc-speak').getByRole('status')).toHaveText('Check the words. We are not sure of “gases”.')
  expect(await page.evaluate(() => [window.speaking.sent, window.speaking.asked])).toEqual([0, 1])
  expect(said).toEqual([])
})

test('Escape drops nothing, and only the drop button drops', async ({ page }) => {
  await start(page, answer)
  await box(page).fill('Short answer.')
  await listening(page)
  await page.keyboard.press('Escape')
  await box(page).press('Escape')
  await settle(page)
  expect(await states(page)).toEqual(['live'])
  await button(page, 'Drop it').click()
  await expect(speak(page)).toBeFocused()
  expect(await states(page)).toEqual(['ended'])
  expect(await page.evaluate(async () => [window.speaking.heard[0]!.signal.aborted, await window.speaking.heard[0]!.recording.then(() => 'sound', () => 'nothing')])).toEqual([true, 'nothing'])
  await expect(box(page)).toHaveValue('Short answer.')
  await expect(box(page)).toBeEditable()

  // The service can be slow, and the person must not wait for ever.
  await listening(page)
  await button(page, 'Stop, and use the words').click()
  await button(page, 'Drop it').click()
  await expect(speak(page)).toBeFocused()
  await expect(box(page)).toBeEditable()
})

test('the developer hears about a wrong place, and about an app that does not answer', async ({ page }) => {
  const said = listen(page)
  await start(page, answer)
  await page.evaluate(() => {
    document.querySelector('ubc-speak')!.addEventListener('ubc-speak', (event) => event.stopImmediatePropagation(), true)
    document.querySelector('h1')!.after(Object.assign(document.createElement('ubc-speak'), { id: 'lost' }))
  })
  await expect(page.locator('#lost').getByRole('button')).toHaveCount(0)
  await expect.poll(() => said.join()).toContain('<ubc-speak> stands outside')
  // Our listener comes after the one of the example, so take the element without it.
  await page.evaluate(() => { const old = document.querySelector('ubc-writing ubc-speak')!; old.replaceWith(old.cloneNode()) })
  await speak(page).click()
  await expect.poll(() => said.join()).toContain('answer')
  await expect(below(page)).toContainText('You can still type.')
  await expect(speak(page)).toBeVisible()
  expect(await states(page)).toEqual(['ended'])
})

test('without a microphone, words say why and what to do, and the person can type and try again', async ({ page, browserName }) => {
  await start(page, answer)
  const words: Record<string, RegExp> = { NotAllowedError: /settings of your browser/, NotFoundError: /no microphone/, NotReadableError: /[Aa]nother app/, OtherError: /cannot record/ }
  for (const [error, why] of Object.entries(words)) {
    await page.evaluate((error) => { window.speaking.error = error }, error)
    await speak(page).click()
    await expect(below(page)).toHaveText(why)
    await expect(below(page)).toContainText('You can still type.')
    await expect(page.locator('ubc-speak').getByRole('status')).toHaveText(why)
    await box(page).fill('I type.')
  }
  await page.evaluate(() => { delete window.speaking.error })
  await listening(page)

  await page.goto(`${server.url}/frame`)
  const frame = page.frame('shut')!
  await extrasReady(frame)
  if (browserName === 'webkit') await frame.evaluate(() => { window.speaking.error = 'NotAllowedError' })
  await speak(frame).click()
  await expect(below(frame)).toHaveText(/settings of your browser.*own tab/)

  await visit(page, answer) // this page is not secure
  await speak(page).click()
  await expect(below(page)).toHaveText(/https.*You can still type\./)
})

test('the microphone goes off when the box goes, is hidden or the page closes, and stays on when the box moves', async ({ page }) => {
  await start(page, toolbar)
  await listening(page)
  await page.evaluate(() => {
    const chat = document.querySelector('ubc-chat')!
    const place = document.createElement('div')
    chat.replaceWith(place)
    place.append(chat)
  })
  await page.waitForTimeout(300)
  expect(await states(page)).toEqual(['live'])
  await expect(stop(page)).toBeVisible()

  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')))
  expect(await states(page)).toEqual(['ended'])
  await expect(box(page)).toBeEditable()

  await listening(page)
  await page.evaluate(() => { document.querySelector('ubc-chat')!.hidden = true })
  await expect.poll(() => states(page)).toEqual(['ended', 'ended'])
  await page.evaluate(() => { document.querySelector('ubc-chat')!.hidden = false })

  await listening(page)
  await page.evaluate(() => document.querySelector('ubc-speak')!.remove()) // the app takes the tool away, and the box is as before
  await expect.poll(() => states(page)).toEqual(['ended', 'ended', 'ended'])
  await expect(box(page)).toBeEditable()
  await expect(below(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
})

test('a second press while the browser asks does not ask twice, and a box that goes then never listens', async ({ page }) => {
  await start(page, toolbar)
  await page.evaluate(() => { window.speaking.isHeld = true })
  await speak(page).click()
  await speak(page).evaluate((each: HTMLElement) => { each.click(); each.click() })
  await expect(below(page)).toContainText('Allow')
  await box(page).fill('I can type.')
  expect(await page.evaluate(() => window.speaking.asked)).toBe(1)
  await page.evaluate(() => document.querySelector('ubc-chat')!.remove())
  await page.evaluate(() => window.speaking.allow())
  await expect.poll(() => states(page)).toEqual(['ended'])
  expect(await page.evaluate(() => window.speaking.heard.length)).toBe(0)
})

for (const why of ['limit', 'lost'] as const) test(`the recording ends by itself, and the sound is kept: ${why}`, async ({ page }) => {
  if (why === 'limit') await page.clock.install()
  const { posted, answerNow } = await start(page, toolbar)
  await listening(page)
  await page.waitForTimeout(800)
  if (why === 'limit') await page.clock.fastForward(5 * 60_000)
  else await page.evaluate(() => { const [track] = window.speaking.streams[0]!.getTracks(); track!.stop(); track!.dispatchEvent(new Event('ended')) })
  await expect(button(page, 'Writing it down')).toBeFocused()
  await expect(below(page)).toHaveText(why === 'limit' ? /5 minutes.*kept/ : /microphone went off.*kept/)
  await expect.poll(() => posted.length).toBe(1)
  expect(await sound(page)).toBeGreaterThan(500)
  answerNow()
  await expect(speak(page)).toBeVisible()
})

test('Send waits while a person speaks and while the words are on their way', async ({ page }) => {
  await start(page, toolbar)
  await box(page).fill('I read the notes.')
  await listening(page)
  await box(page).press('Enter')
  await expect(below(page)).toHaveText(/Stop first/)
  await stop(page).click()
  await box(page).press('Enter')
  await expect(below(page)).toHaveText(/Wait for your words/)
  const send = page.getByRole('button', { name: 'Send' })
  await expect(send).toHaveAttribute('aria-disabled', 'true')
  await send.evaluate((each: HTMLElement) => each.click())
  await settle(page)
  expect(await page.evaluate(() => window.speaking.sent)).toBe(0)
  await expect(page.locator('ubc-turn')).toHaveCount(0)
  await button(page, 'Stop, and drop what I said').click()
  await expect(send).not.toHaveAttribute('aria-disabled')
  await page.evaluate(() => { document.querySelector('ubc-chat')!.addEventListener('ubc-send', (event) => event.stopImmediatePropagation(), true) })
  await send.click()
  await expect.poll(() => page.evaluate(() => window.speaking.sent)).toBeGreaterThan(0)
})

test('nobody types while it listens, words say why, and the offer of an earlier draft stays', async ({ page }) => {
  await start(page, answer)
  await page.evaluate(() => {
    const writing = document.querySelector('ubc-writing')!
    writing.querySelector('textarea')!.autocomplete = 'off'
    writing.setAttribute('keep', 'a')
  })
  await settle(page)
  await box(page).fill('My earlier answer')
  await page.evaluate(() => { document.querySelector('ubc-writing')!.take() })
  await page.reload()
  await extrasReady(page)
  await page.evaluate(() => { document.querySelector('ubc-writing')!.setAttribute('keep', 'a') })
  const offer = page.locator('.offer')
  await expect(offer).toBeVisible()
  await page.evaluate(() => {
    const offer = document.querySelector('ubc-writing')!.shadowRoot!.querySelector<HTMLElement>('.offer')!
    new MutationObserver(() => { offer.dataset.flashed = '' }).observe(offer, { attributeFilter: ['hidden'] })
  })
  await listening(page)
  await box(page).click()
  await page.keyboard.type('x')
  await expect(box(page)).toHaveValue('')
  await expect(offer.getByRole('button', { name: /Put back/ })).toBeDisabled() // or its words go in below the spoken ones
  await expect(box(page)).toHaveAccessibleDescription(/Listening.*to type/)
  await button(page, 'Drop it').click()
  await page.locator('h1').click()
  await settle(page)
  await expect(offer).toBeVisible()
  await expect(offer).not.toHaveAttribute('data-flashed')
  await offer.getByRole('button', { name: /Put back/ }).click()
  await expect(box(page)).toHaveValue('My earlier answer')
})

test('the words go in where the caret was, with one space where it is needed, and nothing that was typed goes', async ({ page }) => {
  await start(page, toolbar)
  await own(page)
  const cases = [
    ['I read the notes.', 6, 6, 'I read Some gases. the notes.', 18],
    ['I read the notes.', 7, 10, 'I read the Some gases. notes.', 22], // selected words stay
    ['The heat stays, I think', 14, 14, 'The heat stays Some gases., I think', 26],
    ['One.\n\nTwo.', 5, 5, 'One.\nSome gases.\nTwo.', 16],
    ['', 0, 0, 'Some gases.', 11],
  ] as const
  for (const [text, from, to, after, end] of cases) {
    await box(page).fill(text)
    await select(page, from, to)
    await say(page)
    await box(page).click() // a press on the box moves its caret, and the words do not go there
    await give(page, { text: ' Some gases. ' })
    await expect(box(page)).toHaveValue(after)
    await expect(box(page)).toBeFocused()
    expect(await caret(page), after).toEqual([end, end])
  }
  // Words between typed words are not an earlier draft of the person.
  await box(page).fill('I read the notes.')
  await select(page, 6)
  await say(page)
  await give(page, { text: 'and heard' })
  await expect(box(page)).toHaveValue('I read and heard the notes.')
  await settle(page)
  await expect(page.locator('.offer')).toBeHidden()
  await page.reload() // `keep` has them
  await extrasReady(page)
  await expect(box(page)).toHaveValue('I read and heard the notes.')

  // Nobody was in this box, so its caret says nothing.
  await page.goto(`${server.url}/${answer}`)
  await extrasReady(page)
  await own(page)
  await box(page).evaluate((each: HTMLTextAreaElement) => { each.defaultValue = 'From the server.' })
  await say(page)
  await give(page, { text: 'And more.' })
  await expect(box(page)).toHaveValue('From the server. And more.')
})

test('a person takes the words out again, or changes them, or speaks two times', async ({ page }) => {
  await start(page, toolbar)
  await own(page)
  await box(page).fill('I read  the notes')
  await select(page, 2, 6)
  await say(page)
  await give(page, { text: 'Heat rises.' })
  await takeOut(page).click()
  await expect(box(page)).toHaveValue('I read  the notes')
  await expect(box(page)).toBeFocused()
  expect(await caret(page)).toEqual([2, 6])
  await expect(below(page)).toHaveCount(0)

  await select(page, 17)
  await say(page)
  await give(page, { text: 'and more' })
  await say(page)
  await expect(takeOut(page)).toHaveCount(0)
  await give(page, { text: 'and again' })
  await expect(box(page)).toHaveValue('I read  the notes and more and again')
  await page.keyboard.type('!') // the box has the focus
  await expect(box(page)).toHaveValue('I read  the notes and more and again!')
  await expect(below(page)).toHaveCount(0)
})

test('words over the limit all stay, and the person hears how many are too many', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await box(page).fill('a'.repeat(590))
  await say(page)
  await give(page, { text: 'Some gases take in heat.' })
  await expect(box(page)).toHaveValue(`${'a'.repeat(590)} Some gases take in heat.`)
  await expect(page.locator('ubc-writing .count')).toHaveText('15 characters too many')
  await expect(page.locator('ubc-speak').getByRole('status')).toHaveText('Check the words. Characters too many: 15.')
})

test('when it fails, the typed words and the sound stay: Try again, or drop it', async ({ page }) => {
  await start(page, toolbar)
  await own(page)
  await box(page).fill('I read the notes.')
  await say(page)
  await fail(page)
  await expect(below(page)).toContainText('We could not write it down.')
  await expect(page.locator('ubc-speak').getByRole('status')).toHaveText('We could not write it down.')
  await expect(box(page)).toHaveValue('I read the notes.')
  await box(page).fill('I read all the notes.')
  await select(page, 6)
  const again = page.getByRole('button', { name: 'Try again' })
  await again.click()
  await expect(button(page, 'Writing it down')).toBeFocused()
  await expect(box(page)).not.toBeEditable()
  expect(await page.evaluate(async () => {
    const [first, second] = window.speaking.heard
    return [window.speaking.asked, (await first!.recording).file === (await second!.recording).file, first!.signal === second!.signal, second!.signal.aborted]
  })).toEqual([1, true, false, false])
  await fail(page) // and once more
  await again.click()
  await give(page, { text: 'slowly' })
  await expect(box(page)).toHaveValue('I read slowly all the notes.')
  await expect(again).toHaveCount(0)

  await say(page)
  await fail(page)
  await page.getByRole('button', { name: 'Drop it' }).click()
  await expect(speak(page)).toBeFocused()
  await expect(below(page)).toHaveCount(0)
  await expect(box(page)).toHaveValue('I read slowly all the notes.')
})

test('a kept sound goes when the message is sent, and stays when ubc-chat asks to wait', async ({ page }) => {
  await start(page, toolbar)
  await own(page)
  await page.route('**/chat', () => {}) // the reply never ends
  await box(page).fill('First question')
  await box(page).press('Enter')
  await expect(page.locator('ubc-turn')).not.toHaveCount(0)
  await box(page).fill('Second question')
  await say(page)
  await fail(page)
  await box(page).press('Enter')
  await settle(page)
  await expect(box(page)).toHaveValue('Second question')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await box(page).press('Enter')
  await expect(box(page)).toHaveValue('')
  await expect(below(page)).toHaveCount(0)
})

test('words that come too late do not go in, and what the app wrote stays', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await box(page).fill('Mine.')
  await say(page)
  await button(page, 'Drop it').click()
  await give(page, { text: 'Too late.' })
  await settle(page)
  await expect(box(page)).toHaveValue('Mine.')
  await expect(below(page)).toHaveCount(0)

  await say(page)
  await box(page).evaluate((each: HTMLTextAreaElement) => { each.value = 'New'; each.dispatchEvent(new Event('input', { bubbles: true })) })
  await give(page, { text: 'words' })
  await expect(box(page)).toHaveValue('New words')

  await say(page)
  await page.evaluate(() => document.querySelector('ubc-speak')!.remove())
  await give(page, { text: 'Too late.' })
  await settle(page)
  await expect(box(page)).toHaveValue('New words')
  await expect(box(page)).toBeEditable()
})

for (const how of ['the form is reset', 'the person signs out'] as const) test(`nothing of one person stays for the next one when ${how}`, async ({ page }) => {
  await start(page, answer)
  await own(page)
  const end = () => page.evaluate((how) => {
    if (how === 'the form is reset') return document.querySelector('form')!.reset()
    ;(customElements.get('ubc-writing') as unknown as { clearAll(): void }).clearAll()
    document.querySelector('textarea')!.value = ''
  }, how)
  await say(page)
  await fail(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await end()
  await expect(below(page), 'a kept sound').toHaveCount(0)

  await say(page)
  await end()
  await expect(speak(page), 'words on their way').toBeVisible()
  await give(page, { text: 'The words of the first person.' })
  await settle(page)
  await expect(box(page)).toHaveValue('')

  await listening(page)
  await end()
  await expect(speak(page), 'a person still speaks').toBeVisible()
  expect(new Set(await states(page))).toEqual(new Set(['ended']))
})

test('at sign-out the microphone goes off in a component of the app too, with no keep', async ({ page }) => {
  await start(page, answer)
  await page.evaluate(() => {
    const host = document.createElement('div')
    document.querySelector('main, ubc-app')!.append(host)
    host.attachShadow({ mode: 'open' }).append(document.querySelector('form')!)
  })
  await own(page).catch(() => page.evaluate(() => addEventListener('ubc-speak', (event) => (event as CustomEvent).detail.answer(new Promise(() => {})))))
  await listening(page)
  await page.evaluate(() => (customElements.get('ubc-writing') as unknown as { clearAll(): void }).clearAll())
  await expect(speak(page)).toBeVisible()
  expect(await states(page)).toEqual(['ended'])
  expect(await page.evaluate(() => window.speaking.heard.at(-1)!.signal.aborted)).toBe(true)
})

test('words find their place when the app draws the box again, and when a person comes to Speak with Tab', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await box(page).fill('I read the notes.')
  await say(page)
  await page.evaluate(() => { const old = document.querySelector('textarea')!; const next = old.cloneNode() as HTMLTextAreaElement; next.removeAttribute('readonly'); old.replaceWith(next); next.value = 'I read the notes.' })
  await give(page, { text: 'Some gases take in heat.' })
  await expect(box(page)).toHaveValue('I read the notes. Some gases take in heat.')

  await start(page, answer)
  await own(page)
  await page.evaluate(() => { const box = document.querySelector('textarea')!; box.defaultValue = 'From the server.'; box.setSelectionRange(0, 0) })
  await settle(page) // the new ubc-speak listens now
  await box(page).focus()
  await page.keyboard.press('Shift') // as Tab, and Shift and Tab, do
  await say(page)
  await give(page, { text: 'And more.' })
  await expect(box(page)).toHaveValue('From the server. And more.')
})

test('a kept sound stays when the microphone does not come for a new one, and the developer reads why the words failed', async ({ page }) => {
  const said = listen(page)
  await start(page, answer)
  await own(page)
  await say(page)
  await fail(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(said.join()).toMatch(/ubc-speak.*no words/)
  await page.evaluate(() => { window.speaking.error = 'NotAllowedError' })
  await speak(page).click()
  await expect(below(page)).toContainText('The microphone is off for this page.')
  await page.getByRole('button', { name: 'Try again' }).click()
  await give(page, { text: 'Some gases take in heat.' })
  await expect(box(page)).toHaveValue('Some gases take in heat.')
})

test('hostile words are only text, and an answer with no words says so', async ({ page }) => {
  const said = listen(page)
  await start(page, answer)
  await own(page)
  const hostile = '<img src=x onerror=alert(1)>'
  await say(page)
  await give(page, { text: hostile, unsure: [hostile, 'مرحبا', 3, 'a', 'b', 'c', 'd', 'a'] })
  await expect(box(page)).toHaveValue(hostile)
  await expect(below(page)).toContainText(`We are not sure of “${hostile}”, “مرحبا”, “a”, “b”, “c” and 1 more.`)
  expect(await page.locator('img').count()).toBe(0)
  for (const words of [{ text: ' ' }, 'only text', null]) {
    await say(page)
    await give(page, words)
    await expect(below(page)).toHaveText('We heard no words. Press Speak to try again, or type.')
    await expect(box(page)).toHaveValue(hostile)
  }
  expect(said.filter((each) => each.includes('{ text }'))).toHaveLength(1)
})

for (const how of ['readOnly', 'disabled'] as const) test(`a box that the app closes while a person speaks stays closed: ${how}`, async ({ page }) => {
  await start(page, answer)
  await own(page)
  await box(page).fill('In time.')
  await say(page)
  await give(page, { text: 'Also in time.' })
  await expect(takeOut(page)).toBeVisible()
  await box(page).evaluate((each: HTMLTextAreaElement, how) => { each[how] = true }, how)
  await takeOut(page).click()
  await expect(below(page)).toHaveText('Nobody can write in this box now.')
  await box(page).evaluate((each: HTMLTextAreaElement, how) => { each[how] = false }, how)

  await listening(page)
  await page.waitForTimeout(400)
  await box(page).evaluate((each: HTMLTextAreaElement, how) => { each[how] = true }, how)
  await stop(page).click()
  await give(page, { text: 'Too late.' })
  await expect(below(page)).toHaveText('Nobody can write in this box now, so your words did not go in.')
  await expect(box(page)).toHaveValue('In time. Also in time.')
  expect(await box(page).evaluate((each: HTMLTextAreaElement, how) => each[how], how)).toBe(true)
})

for (const path of [answer, toolbar, line]) test(`each state fits a phone of 320 px with large text, and axe finds nothing: ${path}`, async ({ page }) => {
  await start(page, path, 320)
  await own(page)
  const check = async (what: string) => {
    for (const size of ['100%', '200%']) {
      await adjust(page, `:root { font-size: ${size} }`)
      await settle(page)
      await settle(page)
      expect(await sideways(page), `${what} ${size}`).toBe(0)
      expect(await tooSmall(page), `${what} ${size}`).toEqual([])
      const frame = await page.locator('ubc-writing .frame').evaluate((each) => each.getBoundingClientRect().toJSON())
      for (const part of await page.locator('ubc-speak').locator('button:visible, .time:visible').all()) {
        const { left, right, bottom } = await part.evaluate((each) => each.getBoundingClientRect().toJSON())
        expect(left, `${what} ${size}`).toBeGreaterThanOrEqual(frame.left)
        expect(right, `${what} ${size}`).toBeLessThanOrEqual(frame.right)
        expect(bottom, `${what} ${size}`).toBeLessThanOrEqual(frame.bottom)
      }
    }
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      expect(await axe(page), `${what} ${colorScheme}`).toEqual([])
    }
  }
  await box(page).fill('Why?')
  await check('ready')
  await listening(page)
  if (path === line) {
    await expect(box(page)).toBeHidden()
    await expect(page.locator('ubc-speak .wave')).toBeVisible()
  } else await expect(box(page)).toBeVisible()
  await check('listening')
  await page.locator('ubc-speak').getByRole('button', { name: /^Stop, and use/ }).click()
  await check('writing it down')
  await expect(box(page)).toBeVisible()
  await expect(box(page)).toHaveValue('Why?')
  await fail(page)
  await check('it failed')
  await page.getByRole('button', { name: 'Try again' }).click()
  await give(page, { text: 'Some gases take in heat.', unsure: ['gases', 'x'.repeat(200)] })
  await expect(takeOut(page)).toBeVisible()
  await check('check the words')
})
