import { expect, test, type Frame, type Page } from '@playwright/test'
import { serveLocal } from './local.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const [answer, toolbar, line, during] = [
  'examples/speak/smallest.html',
  'examples/speak/toolbar.html',
  'examples/speak/line.html',
  'examples/speak/while.html',
] as const
checkExamples([answer, toolbar, line, during])

// No test opens a real microphone: see tests/microphone.spec.ts.
test.use({
  launchOptions: ({ browserName }, use) =>
    use(
      browserName === 'chromium'
        ? { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
        : browserName === 'firefox'
          ? { firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } }
          : {},
    ),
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
  heard: {
    signal: AbortSignal
    recording: Promise<{ file: File; seconds: number }>
    answer: (words: Promise<unknown>) => void
  }[]
  /** Each AudioContext of the element. */
  contexts: AudioContext[]
  /** Set after `live`: the next text of the list, and its end. */
  hear?: (words: unknown) => void
  end?: () => void
  /** Set after `own`: the test answers in place of the app. */
  give?: (words: unknown) => void
  fail?: () => void
  why?: unknown
  sent: number
  /** The listener of the example hears nothing, because the test answers. */
  isOwn?: boolean
}
declare global {
  interface Window {
    speaking: Rig
  }
}

let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => {
  server = await serveLocal()
  const box = (name: string) =>
    `<ubc-writing name="${name}"><label for="${name}">Answer ${name}</label><textarea id="${name}" name="${name}"></textarea><ubc-speak slot="tools"></ubc-speak></ubc-writing>`
  server.pages['/two'] =
    `<link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><main><h1>Two</h1><form>${box('a')}${box('b')}<button>Save</button></form><dialog>${box('c')}</dialog></main>`
  server.pages['/frame'] =
    `<iframe name="shut" title="App" width="900" height="700" src="${server.other}/${answer}"></iframe>`
})
test.afterAll(() => server.stop())

test.beforeEach(async ({ page, browserName }) => {
  await page.addInitScript((standIn) => {
    const rig: Rig = (window.speaking = {
      asked: 0,
      streams: [],
      isHeld: false,
      allow: () => {},
      heard: [],
      sent: 0,
      contexts: [],
    })
    const Real = AudioContext
    window.AudioContext = class extends Real {
      constructor(options?: AudioContextOptions) {
        super(options)
        rig.contexts.push(this)
      }
    }
    addEventListener('ubc-speak', (event) => {
      rig.heard.push((event as CustomEvent).detail)
    })
    const add = document.addEventListener.bind(document) as (
      name: string,
      act: (event: Event) => void,
      more?: unknown,
    ) => void
    document.addEventListener = (name: string, act: unknown, more?: unknown) =>
      add(
        name,
        name === 'ubc-speak'
          ? (event) => {
              if (!rig.isOwn) (act as (event: Event) => void)(event)
            }
          : (act as (event: Event) => void),
        more,
      )
    addEventListener(
      'ubc-send',
      () => {
        rig.sent++
      },
      true,
    )
    addEventListener('submit', (event) => {
      if (!event.defaultPrevented) {
        rig.sent++
        event.preventDefault()
      }
    })
    if (!navigator.mediaDevices) return
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (asked) => {
      rig.asked++
      if (rig.isHeld)
        await new Promise<void>((done) => {
          rig.allow = done
        })
      if (rig.error) throw new DOMException('', rig.error)
      let stream: MediaStream
      if (standIn) {
        const context = new Real()
        const tone = context.createOscillator()
        const end = context.createMediaStreamDestination()
        tone.connect(end)
        tone.start()
        // Its context starts with the sound output of the computer, and that can take half a second. A real microphone
        // comes with its sound. So the stand-in waits for its own, or a short recording is empty.
        for (let waited = 0; !context.currentTime && waited < 2000; waited += 10)
          await new Promise((done) => setTimeout(done, 10))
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
  const isAsked = new Promise<void>((done) => {
    go = done
  })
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
const button = (page: Page | Frame, name: string | RegExp) =>
  page.locator('ubc-speak').getByRole('button', { name, exact: true })
const speak = (page: Page | Frame) => button(page, 'Speak')
const stop = (page: Page) => button(page, 'Stop, and use the words')
const below = (page: Page | Frame) => page.locator('ubc-writing > .ubc-spoken')
const box = (page: Page) => page.locator('ubc-writing textarea')
const states = (page: Page) =>
  page.evaluate(() => window.speaking.streams.flatMap((stream) => stream.getTracks()).map((track) => track.readyState))
/** The bytes of the sound that the app got. Playwright gives no file of a post in WebKit, so the page counts them. */
const sound = (page: Page) => page.evaluate(async () => (await window.speaking.heard.at(-1)!.recording).file.size)
const listening = async (page: Page) => {
  await speak(page).click()
  await expect(below(page)).toContainText('Listening')
}
/** The app of the example goes, and the test answers. It ignores `signal`, as a careless app does. */
const own = (page: Page) =>
  page.evaluate(() => {
    window.speaking.isOwn = true
    addEventListener('ubc-speak', (event) => {
      ;(event as CustomEvent).detail.answer(
        new Promise((done, stop) =>
          Object.assign(window.speaking, { give: done, fail: () => stop(new Error('no words')) }),
        ),
      )
    })
  })
/** The same, and the app answers with a list that goes on. */
const live = (page: Page) =>
  page.evaluate(() => {
    window.speaking.isOwn = true
    addEventListener('ubc-speak', (event) => {
      const list = new ReadableStream({
        start: (to) => {
          Object.assign(window.speaking, {
            hear: (words: unknown) => to.enqueue(words),
            end: () => to.close(),
            fail: () => to.error(new Error('the connection is lost')),
          })
        },
      }).getReader()
      ;(event as CustomEvent).detail.answer(
        (async function* () {
          for (;;) {
            const { done, value } = await list.read()
            if (done) return
            yield value
          }
        })(),
      )
    })
  })
const hear = (page: Page, text: string, unsure?: string[]) =>
  page.evaluate((words) => window.speaking.hear!(words), { text, unsure })
const end = (page: Page) => page.evaluate(() => window.speaking.end!())
const contexts = (page: Page) => page.evaluate(() => window.speaking.contexts.map((each) => each.state))
/** A person speaks and stops. The words are on their way then. */
const say = async (page: Page) => {
  await listening(page)
  await page.waitForTimeout(400)
  await page.locator('ubc-speak').getByRole('button', { name: 'Stop, and use the words' }).click()
  await expect(button(page, 'Writing it down')).toBeVisible()
}
const give = (page: Page, words: unknown) => page.evaluate((words) => window.speaking.give!(words), words)
const fail = (page: Page) => page.evaluate(() => window.speaking.fail!())
const select = (page: Page, from: number, to = from) =>
  box(page).evaluate(
    (each: HTMLTextAreaElement, [from, to]) => {
      each.focus()
      each.setSelectionRange(from!, to!)
    },
    [from, to],
  )
const caret = (page: Page) =>
  box(page).evaluate((each: HTMLTextAreaElement) => [each.selectionStart, each.selectionEnd])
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
  await expect
    .poll(() =>
      page
        .locator('ubc-speak .wave i')
        .evaluateAll((all) => Math.max(...all.map((bar) => bar.getBoundingClientRect().height))),
    )
    .toBeGreaterThan(6) // the real level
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
  expect(
    await page.evaluate(async () => [
      window.speaking.heard[0]!.signal.aborted,
      await window.speaking.heard[0]!.recording.then(
        () => 'sound',
        () => 'nothing',
      ),
    ]),
  ).toEqual([true, 'nothing'])
  await expect(box(page)).toHaveValue('Short answer.')
  await expect(box(page)).toBeEditable()

  // The service can be slow, and the person must not wait for ever.
  await listening(page)
  await expect(page.locator('ubc-speak .time')).toHaveText('0:01') // with no sound yet, it says so and stops by itself
  await button(page, 'Stop, and use the words').click()
  await button(page, 'Drop it').click()
  await expect(speak(page)).toBeFocused()
  await expect(box(page)).toBeEditable()
})

test('the developer hears about a wrong place, and about an app that does not answer', async ({ page }) => {
  const said = listen(page)
  await start(page, answer)
  await page.evaluate(() => {
    document
      .querySelector('ubc-speak')!
      .addEventListener('ubc-speak', (event) => event.stopImmediatePropagation(), true)
    document.querySelector('h1')!.after(Object.assign(document.createElement('ubc-speak'), { id: 'lost' }))
  })
  await expect(page.locator('#lost').getByRole('button')).toHaveCount(0)
  await expect.poll(() => said.join()).toContain('<ubc-speak> stands outside')
  await page.evaluate(() => {
    window.speaking.isOwn = true
  })
  await speak(page).click()
  await expect.poll(() => said.join()).toContain('answer')
  await expect(below(page)).toContainText('You can still type.')
  await expect(speak(page)).toBeVisible()
  expect(await states(page)).toEqual(['ended'])
})

test('without a microphone, words say why and what to do, and the person can type and try again', async ({
  page,
  browserName,
}) => {
  await start(page, answer)
  const words: Record<string, RegExp> = {
    NotAllowedError: /settings of your browser/,
    NotFoundError: /no microphone/,
    NotReadableError: /[Aa]nother app/,
    OtherError: /cannot record/,
  }
  for (const [error, why] of Object.entries(words)) {
    await page.evaluate((error) => {
      window.speaking.error = error
    }, error)
    await speak(page).click()
    await expect(below(page)).toHaveText(why)
    await expect(below(page)).toContainText('You can still type.')
    await expect(page.locator('ubc-speak').getByRole('status')).toHaveText(why)
    await box(page).fill('I type.')
  }
  await page.evaluate(() => {
    delete window.speaking.error
  })
  await listening(page)

  await page.goto(`${server.url}/frame`)
  const frame = page.frame('shut')!
  await extrasReady(frame)
  if (browserName === 'webkit')
    await frame.evaluate(() => {
      window.speaking.error = 'NotAllowedError'
    })
  await speak(frame).click()
  await expect(below(frame)).toHaveText(/settings of your browser.*own tab/)

  await visit(page, answer) // this page is not secure
  await speak(page).click()
  await expect(below(page)).toHaveText(/https.*You can still type\./)
})

test('the microphone goes off when the box goes, is hidden or the page closes, and stays on when the box moves', async ({
  page,
}) => {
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
  await page.evaluate(() => {
    document.querySelector('ubc-chat')!.hidden = true
  })
  await expect.poll(() => states(page)).toEqual(['ended', 'ended'])
  await page.evaluate(() => {
    document.querySelector('ubc-chat')!.hidden = false
  })

  await listening(page)
  await page.evaluate(() => document.querySelector('ubc-speak')!.remove()) // the app takes the tool away, and the box is as before
  await expect.poll(() => states(page)).toEqual(['ended', 'ended', 'ended'])
  await expect(box(page)).toBeEditable()
  await expect(below(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
})

test('a second press while the browser asks does not ask twice, and a box that goes then never listens', async ({
  page,
}) => {
  await start(page, toolbar)
  await page.evaluate(() => {
    window.speaking.isHeld = true
  })
  await speak(page).click()
  await speak(page).evaluate((each: HTMLElement) => {
    each.click()
    each.click()
  })
  await expect(below(page)).toContainText('Allow')
  await box(page).fill('I can type.')
  expect(await page.evaluate(() => window.speaking.asked)).toBe(1)
  await page.evaluate(() => document.querySelector('ubc-chat')!.remove())
  await page.evaluate(() => window.speaking.allow())
  await expect.poll(() => states(page)).toEqual(['ended'])
  expect(await page.evaluate(() => window.speaking.heard.length)).toBe(0)
})

for (const why of ['limit', 'lost'] as const)
  test(`the recording ends by itself, and the sound is kept: ${why}`, async ({ page }) => {
    if (why === 'limit') await page.clock.install()
    const { posted, answerNow } = await start(page, toolbar)
    await listening(page)
    await page.waitForTimeout(800)
    if (why === 'limit') await page.clock.fastForward(5 * 60_000)
    else
      await page.evaluate(() => {
        const [track] = window.speaking.streams[0]!.getTracks()
        track!.stop()
        track!.dispatchEvent(new Event('ended'))
      })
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
  await page.waitForTimeout(400) // or there is no sound yet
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
  await page.evaluate(() => {
    document.querySelector('ubc-chat')!.addEventListener('ubc-send', (event) => event.stopImmediatePropagation(), true)
  })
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
  await page.evaluate(() => {
    document.querySelector('ubc-writing')!.take()
  })
  await page.reload()
  await extrasReady(page)
  await page.evaluate(() => {
    document.querySelector('ubc-writing')!.setAttribute('keep', 'a')
  })
  const offer = page.locator('.offer')
  await expect(offer).toBeVisible()
  await page.evaluate(() => {
    const offer = document.querySelector('ubc-writing')!.shadowRoot.querySelector<HTMLElement>('.offer')!
    new MutationObserver(() => {
      offer.dataset.flashed = ''
    }).observe(offer, { attributeFilter: ['hidden'] })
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

test('the words go in where the caret was, with one space where it is needed, and nothing that was typed goes', async ({
  page,
}) => {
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
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.defaultValue = 'From the server.'
  })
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
  expect(
    await page.evaluate(async () => {
      const [first, second] = window.speaking.heard
      return [
        window.speaking.asked,
        (await first!.recording).file === (await second!.recording).file,
        first!.signal === second!.signal,
        second!.signal.aborted,
      ]
    }),
  ).toEqual([1, true, false, false])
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
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.value = 'New'
    each.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await give(page, { text: 'words' })
  await expect(box(page)).toHaveValue('New words')

  await say(page)
  await page.evaluate(() => document.querySelector('ubc-speak')!.remove())
  await give(page, { text: 'Too late.' })
  await settle(page)
  await expect(box(page)).toHaveValue('New words')
  await expect(box(page)).toBeEditable()
})

for (const how of ['the form is reset', 'the person signs out'] as const)
  test(`nothing of one person stays for the next one when ${how}`, async ({ page }) => {
    await start(page, answer)
    await own(page)
    const end = () =>
      page.evaluate((how) => {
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
  await own(page)
  await listening(page)
  await page.evaluate(() => (customElements.get('ubc-writing') as unknown as { clearAll(): void }).clearAll())
  await expect(speak(page)).toBeVisible()
  expect(await states(page)).toEqual(['ended'])
  expect(await page.evaluate(() => window.speaking.heard.at(-1)!.signal.aborted)).toBe(true)
})

test('words find their place when the app draws the box again, and when a person comes to Speak with Tab', async ({
  page,
}) => {
  await start(page, answer)
  await own(page)
  await box(page).fill('I read the notes.')
  await say(page)
  await page.evaluate(() => {
    const old = document.querySelector('textarea')!
    const next = old.cloneNode() as HTMLTextAreaElement
    next.removeAttribute('readonly')
    old.replaceWith(next)
    next.value = 'I read the notes.'
  })
  await give(page, { text: 'Some gases take in heat.' })
  await expect(box(page)).toHaveValue('I read the notes. Some gases take in heat.')

  await start(page, answer)
  await own(page)
  await page.evaluate(() => {
    const box = document.querySelector('textarea')!
    box.defaultValue = 'From the server.'
    box.setSelectionRange(0, 0)
  })
  await settle(page) // the new ubc-speak listens now
  await box(page).focus()
  await page.keyboard.press('Shift') // as Tab, and Shift and Tab, do
  await say(page)
  await give(page, { text: 'And more.' })
  await expect(box(page)).toHaveValue('From the server. And more.')
})

test('a kept sound stays when the microphone does not come for a new one, and the developer reads why the words failed', async ({
  page,
}) => {
  const said = listen(page)
  await start(page, answer)
  await own(page)
  await say(page)
  await fail(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(said.join()).toMatch(/ubc-speak.*no words/)
  await page.evaluate(() => {
    window.speaking.error = 'NotAllowedError'
  })
  await speak(page).click()
  await expect(below(page)).toContainText('The microphone is off for this page.')
  await page.getByRole('button', { name: 'Try again' }).click()
  await give(page, { text: 'Some gases take in heat.' })
  await expect(box(page)).toHaveValue('Some gases take in heat.')
})

test('a kept sound stays while the app has closed the box, and goes in when the box is open again', async ({
  page,
}) => {
  await start(page, answer)
  await own(page)
  await say(page)
  await fail(page)
  const again = page.getByRole('button', { name: 'Try again' })
  const close = (isClosed: boolean) =>
    box(page).evaluate((each: HTMLTextAreaElement, isClosed) => {
      each.readOnly = isClosed
    }, isClosed)
  await expect(again).toBeVisible()
  await close(true)
  for (const press of [again, speak(page)]) {
    await press.click()
    await expect(below(page)).toContainText('Nobody can write in this box now.')
    await expect(again).toBeVisible()
    await expect(speak(page)).toBeFocused()
  }
  expect(await page.evaluate(() => [window.speaking.asked, window.speaking.heard.length])).toEqual([1, 1])
  await close(false)
  await again.click()
  await give(page, { text: 'Some gases take in heat.' })
  await expect(box(page)).toHaveValue('Some gases take in heat.')
  expect(
    await page.evaluate(async () => {
      const [first, second] = window.speaking.heard
      return (await first!.recording).file === (await second!.recording).file
    }),
  ).toBe(true)
})

test('"Take out what I said" in a box that the app closed takes nothing out, and the kept sound stays', async ({
  page,
}) => {
  await start(page, toolbar)
  await live(page)
  await listening(page)
  await hear(page, 'Some gases')
  await expect(box(page)).toHaveValue('Some gases')
  await fail(page)
  await page.waitForTimeout(300)
  await stop(page).click()
  await expect(takeOut(page)).toBeVisible()
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.readOnly = true
  })
  await takeOut(page).focus()
  await page.keyboard.press('Enter')
  await expect(below(page)).toContainText('Nobody can write in this box now.')
  await expect(speak(page)).toBeFocused()
  await expect(box(page)).toHaveValue('Some gases')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.readOnly = false
  })
  await takeOut(page).click()
  await expect(box(page)).toHaveValue('')
})

test.describe('more than one box', () => {
  const at = (page: Page, name: string) => page.locator(`ubc-writing[name="${name}"]`)
  const press = (page: Page, name: string, button: string | RegExp) =>
    at(page, name).getByRole('button', { name: button }).click()
  /** The test answers each recording by its number. */
  const two = async (page: Page) => {
    await start(page, 'two')
    await page.evaluate(() => {
      const all: { give: (words: unknown) => void; fail: () => void; box: string }[] = Object.assign(window, {
        all: [],
      }).all
      addEventListener('ubc-speak', (event) =>
        (event as CustomEvent).detail.answer(
          new Promise((give, stop) => {
            all.push({
              give,
              fail: () => stop(new Error('no words')),
              box: (event.target as Element).parentElement!.getAttribute('name')!,
            })
          }),
        ),
      )
    })
  }
  const answer = (page: Page, at: number, text?: string) =>
    page.evaluate(
      ([at, text]) => {
        const one = (window as unknown as { all: { give: (words: unknown) => void; fail: () => void }[] }).all[at]!
        if (text) one.give({ text })
        else one.fail()
      },
      [at, text] as const,
    )

  test('a person speaks in the second box and forgot to stop the first: that one ends, and keeps its words', async ({
    page,
  }) => {
    await two(page)
    await press(page, 'a', 'Speak')
    await expect(at(page, 'a').locator('.ubc-spoken')).toContainText('Listening')
    await page.waitForTimeout(400)
    await press(page, 'b', 'Speak')
    await expect(at(page, 'b').locator('.ubc-spoken')).toContainText('Listening')
    await expect(at(page, 'a').getByRole('button', { name: 'Writing it down' })).toBeVisible()
    expect(await states(page)).toEqual(['ended', 'live'])
    await answer(page, 0, 'For the first.')
    await expect(page.locator('#a')).toHaveValue('For the first.')
    await expect(at(page, 'b').getByRole('button', { name: 'Stop, and use the words' })).toBeFocused()
  })

  test('a kept sound stays when the app stops the form, and goes when the app clears the box after its own send', async ({
    page,
  }) => {
    await two(page)
    await page.evaluate(() =>
      document.querySelector('form')!.addEventListener('submit', (event) => event.preventDefault()),
    )
    await press(page, 'a', 'Speak')
    await page.waitForTimeout(400)
    await press(page, 'a', 'Stop, and use the words')
    await answer(page, 0)
    const again = at(page, 'a').getByRole('button', { name: 'Try again' })
    await expect(again).toBeVisible()
    await page.getByRole('button', { name: 'Save' }).click()
    await settle(page)
    await expect(again).toBeVisible()
    await page.evaluate(() => (document.querySelector('ubc-writing') as HTMLElement & { clear(): void }).clear())
    await expect(again).toHaveCount(0)
  })

  test('after the app moves it to another box, the box before does not change it', async ({ page }) => {
    await two(page)
    await page.evaluate(() => {
      document.querySelector('ubc-writing[name="b"] ubc-speak')!.remove()
      document
        .querySelector('ubc-writing[name="b"]')!
        .append(document.querySelector('ubc-writing[name="a"] ubc-speak')!)
    })
    await settle(page)
    await press(page, 'b', 'Speak')
    await expect(at(page, 'b').locator('.ubc-spoken')).toContainText('Listening')
    await page.waitForTimeout(400)
    await press(page, 'b', 'Stop, and use the words')
    await answer(page, 0, 'For the second.')
    const takeOut = at(page, 'b').getByRole('button', { name: 'Take out what I said' })
    await expect(takeOut).toBeVisible()
    await page.locator('#a').pressSequentially('Typed.')
    await expect(takeOut).toBeVisible()
    await page.locator('#b').press('End')
    await page.keyboard.type('!') // its own box still counts
    await expect(takeOut).toHaveCount(0)
  })

  test('a slow double click on Speak does not drop the recording', async ({ page }) => {
    await two(page)
    const { x, y, width, height } = (await at(page, 'a').getByRole('button', { name: 'Speak' }).boundingBox())!
    await page.mouse.click(x + width / 2, y + height / 2)
    await expect(at(page, 'a').locator('.ubc-spoken')).toContainText('Listening')
    await page.mouse.down({ clickCount: 2 })
    await page.mouse.up({ clickCount: 2 })
    await page.waitForTimeout(200)
    expect(await states(page)).toEqual(['live'])
  })

  test('words that come after the dialog closed do not go in, and the sound stays', async ({ page }) => {
    await two(page)
    await page.evaluate(() => document.querySelector('dialog')!.showModal())
    await press(page, 'c', 'Speak')
    await page.waitForTimeout(400)
    await press(page, 'c', 'Stop, and use the words')
    await page.keyboard.press('Escape')
    await answer(page, 0, 'Late words.')
    await settle(page)
    await expect(page.locator('#c')).toHaveValue('')
    await page.evaluate(() => document.querySelector('dialog')!.showModal())
    await expect(at(page, 'c').getByRole('button', { name: 'Try again' })).toBeVisible()
    await expect(page.locator('#c')).toBeEditable()
  })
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

for (const how of ['readOnly', 'disabled'] as const)
  test(`a box that the app closes while a person speaks stays closed: ${how}`, async ({ page }) => {
    await start(page, answer)
    await own(page)
    await box(page).fill('In time.')
    await say(page)
    await give(page, { text: 'Also in time.' })
    await expect(takeOut(page)).toBeVisible()
    await box(page).evaluate((each: HTMLTextAreaElement, how) => {
      each[how] = true
    }, how)
    await takeOut(page).click()
    await expect(below(page)).toHaveText('Nobody can write in this box now.')
    await box(page).evaluate((each: HTMLTextAreaElement, how) => {
      each[how] = false
    }, how)

    await listening(page)
    await page.waitForTimeout(400)
    await box(page).evaluate((each: HTMLTextAreaElement, how) => {
      each[how] = true
    }, how)
    await stop(page).click()
    await give(page, { text: 'Too late.' })
    await expect(below(page)).toContainText('Nobody can write in this box now, so your words did not go in.')
    await expect(box(page)).toHaveValue('In time. Also in time.')
    expect(await box(page).evaluate((each: HTMLTextAreaElement, how) => each[how], how)).toBe(true)

    // The sound stays, also when the app closes the box during Try again.
    const again = page.getByRole('button', { name: 'Try again' })
    const close = (isClosed: boolean) =>
      box(page).evaluate(
        (each: HTMLTextAreaElement, [how, isClosed]) => {
          each[how] = isClosed
        },
        [how, isClosed] as const,
      )
    await close(false)
    await again.click()
    await expect(button(page, 'Writing it down')).toBeVisible()
    await close(true)
    await give(page, { text: 'Too late again.' })
    await expect(below(page)).toContainText('so your words did not go in.')
    await close(false)
    await again.click()
    await give(page, { text: 'And now.' })
    await expect(box(page)).toHaveValue('In time. Also in time. And now.')
  })

test('the words from before Try again stay when the app closes the box during it', async ({ page }) => {
  await start(page, toolbar)
  await live(page)
  await listening(page)
  await hear(page, 'Some gases')
  await expect(box(page)).toHaveValue('Some gases')
  await fail(page)
  await page.waitForTimeout(300)
  await stop(page).click()
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(button(page, 'Writing it down')).toBeVisible()
  await hear(page, 'Some gases take')
  await expect(box(page)).toHaveValue('Some gases take')
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.disabled = true
  })
  await end(page)
  await expect(below(page)).toContainText('so your words did not go in.')
  await expect(box(page)).toHaveValue('Some gases')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()

  // Words that the app took away in that time do not come back.
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.disabled = false
  })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(button(page, 'Writing it down')).toBeVisible()
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.value = ''
    each.disabled = true
  })
  await end(page)
  await expect(below(page)).toContainText('so your words did not go in.')
  await expect(box(page)).toHaveValue('')
})

for (const path of [answer, toolbar, line])
  test(`each state fits a phone of 320 px with large text, and axe finds nothing: ${path}`, async ({ page }) => {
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
    await page
      .locator('ubc-speak')
      .getByRole('button', { name: /^Stop, and use/ })
      .click()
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

test('an app gets the sound in pieces while the person speaks, and the browser lets it go at the stop and at a drop', async ({
  page,
}) => {
  await start(page, answer)
  await page.evaluate(() => {
    window.speaking.isOwn = true
    addEventListener('ubc-speak', (event) => {
      const { pieces, answer } = (event as CustomEvent).detail
      const got = { samples: 0, sizes: [] as number[], loud: 0, end: '' }
      Object.assign(window, { got })
      const all = (pieces as ReadableStream<ArrayBuffer>).pipeTo(
        new WritableStream({
          write(piece) {
            const samples = new Int16Array(piece)
            got.samples += samples.length
            got.sizes.push(samples.length)
            for (const each of samples) got.loud = Math.max(got.loud, Math.abs(each))
          },
        }),
      )
      answer(
        all
          .then(
            () => {
              got.end = 'closed'
            },
            () => {
              got.end = 'broken'
            },
          )
          .then(() => Promise.reject(new Error('there is no service'))),
      )
    })
  })
  const got = () =>
    page.evaluate(
      () => (window as unknown as { got: { samples: number; sizes: number[]; loud: number; end: string } }).got,
    )
  // The pieces are the sound while the element listens. The recording begins before that, when the microphone comes, and a
  // busy computer needs a second to start the thread of the sound. So the page measures how long the element listened.
  // It looks with a timer: a slow computer can draw no frame for a second, and then the end came after the test had read it.
  await page.evaluate(() => {
    const speak = document.querySelector('ubc-speak')!
    const listened = { from: 0, to: 0 }
    Object.assign(window, { listened })
    const look = () => {
      const isOn = speak.matches(':state(listening)')
      if (isOn && !listened.from) listened.from = performance.now()
      if (!isOn && listened.from) listened.to = performance.now()
      else setTimeout(look, 10)
    }
    look()
  })
  await listening(page)
  await expect.poll(async () => (await got()).sizes.length).toBeGreaterThan(12)
  expect((await got()).sizes[0]).toBe(2400) // 100 ms
  await button(page, 'Stop, and use the words').click()
  await expect.poll(async () => (await got()).end).toBe('closed')
  await expect.poll(() => contexts(page)).toEqual(['closed', 'closed']) // the level, and the pieces
  const first = await got()
  const seconds = await page.evaluate(async () => (await window.speaking.heard[0]!.recording).seconds)
  const listened = () => page.evaluate(() => (window as unknown as { listened: { from: number; to: number } }).listened)
  await expect.poll(async () => (await listened()).to).toBeGreaterThan(0)
  const { from, to } = await listened()
  expect(Math.abs(first.samples / 24_000 - (to - from) / 1000)).toBeLessThan(0.5)
  expect(first.samples / 24_000).toBeLessThan(seconds + 0.1) // never more than the recording has
  expect(first.loud).toBeGreaterThan(500)

  await page.getByRole('button', { name: 'Try again' }).click() // the same sound, from the file
  await expect
    .poll(async () => {
      const { end, samples } = await got()
      return end && Math.abs(samples / 24_000 - seconds)
    })
    .toBeLessThan(0.5)
  expect((await got()).loud).toBeGreaterThan(500)

  await listening(page)
  await button(page, 'Drop it').click()
  await expect.poll(async () => (await got()).end).toBe('broken')
  await expect
    .poll(async () => [...new Set([...(await contexts(page)), ...(await states(page))])].sort())
    .toEqual(['closed', 'ended'])
})

test('the stand-in for the microphone has sound from its first moment, also when the sound output of the computer wakes slowly', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'webkit', 'only WebKit has the stand-in, a tone in place of a microphone')
  // The tone holds its context for 700 ms, as a sound output that sleeps does: a display with speakers took 470 ms.
  await page.addInitScript(() => {
    const { start } = OscillatorNode.prototype
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      const context = this.context as AudioContext
      void context.suspend().then(() => setTimeout(() => void context.resume(), 700))
      return start.call(this, when)
    }
  })
  await start(page, answer)
  await own(page)
  await say(page)
  expect(await sound(page)).toBeGreaterThan(0)
})

test('with a sound device that wakes slowly, it says "Listening" only when the pieces come', async ({ page }) => {
  await page.addInitScript(() => {
    const { resume } = AudioContext.prototype
    AudioContext.prototype.resume = async function (this: AudioContext) {
      await this.suspend()
      await new Promise((done) => setTimeout(done, 1000))
      Object.assign(window, { isAwake: true })
      return resume.call(this)
    }
  })
  await start(page, answer)
  await page.evaluate(() => {
    window.speaking.isOwn = true
    addEventListener('ubc-speak', (event) => {
      const { pieces, answer } = (event as CustomEvent).detail
      answer((pieces as ReadableStream).pipeTo(new WritableStream()).then(() => ({ text: 'Words.' })))
    })
  })
  await listening(page)
  expect(await page.evaluate(() => 'isAwake' in window)).toBe(true)
})

test('the example sends the pieces to the server of the app, and shows its words as they come', async ({ page }) => {
  const got: (string | number)[] = []
  await page.routeWebSocket('**/words', (socket) =>
    socket.onMessage((message) => {
      got.push(typeof message === 'string' ? message : message.length)
      if (message === 'end') {
        socket.send(JSON.stringify({ text: 'Some gases take in heat.', unsure: ['gases'] }))
        return void socket.close({ code: 1000 })
      }
      socket.send(JSON.stringify({ text: 'Some gasses' }))
    }),
  )
  await start(page, during)
  await listening(page)
  await expect(box(page)).toHaveValue('Some gasses')
  await stop(page).click()
  await expect(below(page)).toContainText('Check the words. We are not sure of “gases”.')
  await expect(box(page)).toHaveValue('Some gases take in heat.')
  expect(got[0]).toBe(4800)
  expect(got.at(-1)).toBe('end')
})

test('words come while the person speaks: they do not flicker, and the app and a screen reader get them once, at the end', async ({
  page,
}) => {
  await start(page, toolbar)
  await live(page)
  await box(page).fill('I read the notes.')
  await select(page, 6)
  await page.evaluate(() => {
    const box = document.querySelector('textarea')!
    const seen = { inputs: 0, frames: [] as string[], said: [] as string[] }
    Object.assign(window, { seen })
    box.addEventListener('input', () => {
      seen.inputs++
    })
    const look = () => {
      if (seen.frames.at(-1) !== box.value) seen.frames.push(box.value)
      requestAnimationFrame(look)
    }
    look()
    const status = document.querySelector('ubc-speak')!.shadowRoot.querySelector('[role="status"]')!
    new MutationObserver(() => {
      if (status.textContent) seen.said.push(status.textContent)
    }).observe(status, { childList: true, characterData: true, subtree: true })
  })
  const seen = () =>
    page.evaluate(() => (window as unknown as { seen: { inputs: number; frames: string[]; said: string[] } }).seen)
  await listening(page)
  await expect(page.locator('ubc-speak').getByRole('status')).toHaveText('Listening. Stop to type.')
  const texts = ['Some', 'Some gasses', 'Some gases take in', 'Some gases take in heat.']
  for (const text of texts.slice(0, 3)) {
    await hear(page, text)
    await expect(box(page)).toHaveValue(`I read ${text} the notes.`)
    await settle(page)
  }
  await page.locator('h1').click()
  await settle(page)
  await expect(page.locator('.offer')).toBeHidden() // the typed words are no earlier draft
  await expect(box(page)).not.toBeEditable()
  expect((await seen()).inputs).toBe(0)
  await stop(page).click()
  await expect(button(page, 'Writing it down')).toBeVisible() // the last words are on their way
  await hear(page, texts[3]!, ['gases'])
  await expect(box(page)).toHaveValue('I read Some gases take in heat. the notes.')
  await expect(box(page)).not.toBeEditable()
  await end(page)
  await expect(below(page)).toContainText('Check the words. We are not sure of “gases”.')
  await expect(box(page)).toBeFocused()
  expect(await caret(page)).toEqual([31, 31])
  await expect(page.locator('ubc-speak').getByRole('status')).toHaveText(/Check the words/)
  await expect(page.locator('.offer')).toBeHidden()
  const { inputs, frames, said } = await seen()
  expect(inputs).toBe(1)
  expect(frames).toEqual(['I read the notes.', ...texts.map((text) => `I read ${text} the notes.`)])
  expect(said.filter((each) => each.includes('Some'))).toEqual([])
  expect(await page.evaluate(() => window.speaking.sent)).toBe(0)
  await expect.poll(() => contexts(page)).toEqual(['closed']) // an app that does not take the pieces has only the level
  await takeOut(page).click()
  await expect(box(page)).toHaveValue('I read the notes.')
})

test('when the connection goes, the words that came stay with the sound, and Try again puts the new ones in their place', async ({
  page,
}) => {
  await start(page, toolbar)
  await live(page)
  await box(page).fill('I read the notes.')
  await listening(page)
  await hear(page, 'Some gases')
  await expect(box(page)).toHaveValue('I read the notes. Some gases')
  await fail(page)
  await expect(below(page)).toHaveText(/Your sound is still kept/)
  expect(await states(page)).toEqual(['live'])
  await page.waitForTimeout(300)
  await stop(page).click()
  await expect(below(page)).toContainText('We could not write all of it down.')
  await expect(box(page)).toHaveValue('I read the notes. Some gases')
  await expect(takeOut(page)).toBeVisible()
  await box(page).press('End')
  await page.keyboard.type('!') // the words are the person's now, and the sound stays
  await expect(takeOut(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(box(page)).toHaveValue('I read the notes. Some gases!')
  await hear(page, 'Some gases take in heat.')
  await expect(box(page)).toHaveValue('I read the notes. Some gases take in heat.!')
  await end(page)
  await expect(below(page)).toContainText('Check the words.')
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await page.reload() // `keep` has them, and offers nothing else
  await extrasReady(page)
  await expect(box(page)).toHaveValue('I read the notes. Some gases take in heat.!')

  // Try again can fail too, after a part of the words. The longer words stay, also in the draft.
  await live(page)
  await box(page).fill('Mine.')
  await listening(page)
  await hear(page, 'one two three four')
  await expect(box(page)).toHaveValue('Mine. one two three four')
  await fail(page)
  await page.waitForTimeout(300)
  await stop(page).click()
  await page.getByRole('button', { name: 'Try again' }).click()
  await hear(page, 'one two')
  await expect(box(page)).toHaveValue('Mine. one two')
  await fail(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(box(page)).toHaveValue('Mine. one two three four')
  expect(await page.evaluate(() => window.speaking.heard.at(-1)!.signal.aborted), 'the app can close its line').toBe(
    true,
  )
  await page.reload()
  await extrasReady(page)
  await expect(box(page)).toHaveValue('Mine. one two three four')

  // A connection can also end with no error, while the person still speaks.
  await live(page)
  await box(page).fill('Mine.')
  await listening(page)
  await hear(page, 'Some gases')
  await expect(box(page)).toHaveValue('Mine. Some gases')
  await end(page)
  await expect(below(page)).toHaveText(/Your sound is still kept/)
  await page.waitForTimeout(300)
  await stop(page).click()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await takeOut(page).click()
  await expect(box(page)).toHaveValue('Mine.')
  await expect(below(page)).toHaveCount(0)
})

test('a service that says nothing more, or heard nothing, does not lock the box: the words and the sound stay', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // the seconds of the wait are short
    const real = window.setInterval
    window.setInterval = ((act: () => void, ms: number) => real(act, ms === 1000 ? 30 : ms)) as typeof setInterval
  })
  await start(page, toolbar)
  await live(page)
  await box(page).fill('Mine.')
  await listening(page)
  await hear(page, 'Some gases')
  await expect(box(page)).toHaveValue('Mine. Some gases')
  await page.waitForTimeout(700) // longer than the wait, but the person still speaks
  await expect(below(page)).toContainText('Listening')
  await stop(page).click()
  await expect(below(page)).toContainText('We could not write all of it down.')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(box(page)).toHaveValue('Mine. Some gases')
  await expect(box(page)).toBeEditable()
  await hear(page, 'Some gases take in heat.') // too late
  await settle(page)
  await expect(box(page)).toHaveValue('Mine. Some gases')

  await takeOut(page).click()
  await listening(page)
  await page.waitForTimeout(300)
  await stop(page).click()
  await end(page) // the pieces did not come, so the service heard nothing
  await expect(below(page)).toContainText('We heard no words.')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('a drop and a reset take away the words that came, and no words come from the recording before', async ({
  page,
}) => {
  await start(page, answer)
  await live(page)
  await box(page).fill('Mine.')
  await listening(page)
  await hear(page, 'First words')
  await expect(box(page)).toHaveValue('Mine. First words')
  const old = await page.evaluateHandle(() => window.speaking.hear!)
  await button(page, 'Drop it').click()
  await expect(box(page)).toHaveValue('Mine.')
  await listening(page)
  await old.evaluate((hear) => hear({ text: 'Too late' }))
  await hear(page, 'Second')
  await expect(box(page)).toHaveValue('Mine. Second')
  await settle(page)
  await expect(box(page)).toHaveValue('Mine. Second')

  // Try again, and then a drop: all of it goes.
  await fail(page)
  await page.waitForTimeout(300)
  await button(page, 'Stop, and use the words').click()
  await page.getByRole('button', { name: 'Try again' }).click()
  await hear(page, 'Second words')
  await expect(box(page)).toHaveValue('Mine. Second words')
  await button(page, 'Drop it').click()
  await expect(box(page)).toHaveValue('Mine.')

  await listening(page)
  await hear(page, 'Third')
  await expect(box(page)).toHaveValue('Mine. Third')
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect(speak(page)).toBeVisible()
  await hear(page, 'Third words')
  await settle(page)
  await expect(box(page)).toHaveValue('')
  expect(new Set(await states(page))).toEqual(new Set(['ended']))
})

test('when the pieces do not come the sound is kept, and words find a box that the app draws again', async ({
  page,
}) => {
  const said = listen(page)
  await page.routeWebSocket('**/words', () => {})
  await start(page, during)
  server.pages['/ui/speak-pieces.js'] = 'This is no script.' // page.route does not see the request of a worklet
  await speak(page).click()
  await expect(below(page)).toHaveText(/Your sound is still kept/)
  delete server.pages['/ui/speak-pieces.js']
  expect(said.join()).toContain('speak-pieces.js')
  await page.waitForTimeout(400)
  await stop(page).click()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(await sound(page)).toBeGreaterThan(500)
  await expect.poll(async () => [...new Set(await contexts(page))]).toEqual(['closed'])

  await live(page)
  await box(page).fill('I read.')
  await listening(page)
  await hear(page, 'Some')
  await expect(box(page)).toHaveValue('I read. Some')
  await page.evaluate(() => {
    const old = document.querySelector('textarea')!
    const next = old.cloneNode() as HTMLTextAreaElement
    next.removeAttribute('readonly')
    old.replaceWith(next)
    next.value = 'I read.'
  })
  await expect(box(page)).not.toBeEditable()
  await expect(box(page)).toHaveValue('I read. Some')
  await hear(page, 'Some gases')
  await expect(box(page)).toHaveValue('I read. Some gases')
  await stop(page).click()
  await end(page)
  await expect(takeOut(page)).toBeVisible()
  await expect(box(page)).toHaveValue('I read. Some gases')
  await expect(box(page)).toBeEditable()
})

for (const path of [answer, toolbar, line])
  test(`the newest words and the button to stop stay in view on a phone, with a long text: ${path}`, async ({
    page,
  }) => {
    await start(page, path, 320)
    await live(page)
    await box(page).fill('Why?')
    await listening(page)
    const long = 'The sun warms the ground, and the ground gives off heat. '.repeat(30)
    const main = page.locator('ubc-speak').getByRole('button', { name: /^Stop, and use/ })
    for (const size of ['100%', '200%']) {
      await adjust(page, `:root { font-size: ${size} }`)
      await main.scrollIntoViewIfNeeded()
      await hear(page, `${long} ${size}`)
      await settle(page)
      await settle(page)
      await expect(main, size).toBeInViewport({ ratio: 1 })
      expect(await sideways(page), size).toBe(0)
      expect(await tooSmall(page), size).toEqual([])
      if (path === line) {
        const { left, right, ends, starts, rows } = await page.locator('ubc-speak .tail').evaluate((tail) => {
          const range = document.createRange()
          range.selectNodeContents(tail)
          const words = range.getBoundingClientRect(),
            { left, right } = tail.getBoundingClientRect()
          return {
            left,
            right,
            starts: words.left,
            ends: words.right,
            rows: words.height / parseFloat(getComputedStyle(tail).lineHeight),
          }
        })
        expect(right - left, size).toBeGreaterThan(40)
        expect(starts, size).toBeLessThan(left)
        expect(Math.abs(ends - right), size).toBeLessThan(20) // the space beside them
        expect(rows, size).toBeLessThan(1.5)
      } else
        expect(
          await box(page).evaluate((each) => each.scrollHeight - each.clientHeight - each.scrollTop),
          size,
        ).toBeLessThan(2)
    }
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      expect(await axe(page), colorScheme).toEqual([])
    }
  })

test('a person who leaves before it listens: the microphone goes off, the box is free, and nothing says that it failed', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // the sound device wakes only when the test says so
    const { resume } = AudioContext.prototype
    const waking = new Promise<void>((done) => Object.assign(window, { wake: done }))
    AudioContext.prototype.resume = async function (this: AudioContext) {
      await this.suspend()
      await waking
      return resume.call(this)
    }
  })
  await start(page, answer)
  await page.evaluate(() => {
    window.speaking.isOwn = true
    window.speaking.isHeld = true
    addEventListener('ubc-speak', (event) => {
      const { pieces, answer } = (event as CustomEvent).detail
      answer((pieces as ReadableStream).pipeTo(new WritableStream()).then(() => ({ text: 'Words.' })))
    })
  })
  const reset = () => page.evaluate(() => document.querySelector('form')!.reset())
  const isFree = async () => {
    await expect(speak(page)).toBeVisible()
    await expect(box(page)).toBeEditable()
    await expect(below(page)).toHaveCount(0)
  }
  // The browser still asks.
  await speak(page).click()
  await expect(below(page)).toContainText('Allow')
  await reset()
  await page.evaluate(() => window.speaking.allow())
  await expect.poll(() => states(page)).toEqual(['ended'])
  await settle(page)
  await isFree()
  expect(await page.evaluate(() => window.speaking.heard.length)).toBe(0)

  // The microphone is there, and the pieces are not.
  await page.evaluate(() => {
    window.speaking.isHeld = false
  })
  await speak(page).click()
  await expect.poll(() => page.evaluate(() => window.speaking.heard.length)).toBe(1)
  await reset()
  expect(new Set(await states(page))).toEqual(new Set(['ended']))
  await page.evaluate(() => (window as unknown as { wake: () => void }).wake())
  await page.waitForTimeout(300)
  await isFree()
})

test('when a new microphone does not come, Try again still puts the words in the place of the ones that came', async ({
  page,
}) => {
  await start(page, answer)
  await live(page)
  await box(page).fill('I read.')
  await listening(page)
  await hear(page, 'Some')
  await expect(box(page)).toHaveValue('I read. Some')
  await fail(page)
  await page.waitForTimeout(300)
  await button(page, 'Stop, and use the words').click()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.evaluate(() => {
    window.speaking.error = 'NotReadableError'
  })
  await speak(page).click()
  await expect(below(page)).toContainText('Another app uses the microphone.')
  await page.getByRole('button', { name: 'Try again' }).click()
  await hear(page, 'Some gases')
  await end(page)
  await expect(below(page)).toContainText('Check the words.')
  await expect(box(page)).toHaveValue('I read. Some gases')
})

test('what the app writes and closes in that time is its own: the text, the box and its buttons', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await page.evaluate(() => {
    const waits = Object.assign(document.createElement('button'), { id: 'waits', textContent: 'Not yet' })
    waits.setAttribute('aria-disabled', 'true')
    document.querySelector('form')!.append(waits)
  })
  const waits = page.locator('#waits')
  await say(page)
  await give(page, { text: 'Spoken.' })
  await expect(takeOut(page)).toBeVisible()
  await expect(waits).toHaveAttribute('aria-disabled', 'true')
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.value = 'From the app.' // and no event says so
  })
  await takeOut(page).click()
  await expect(box(page)).toHaveValue('From the app.')

  await page.evaluate(() => {
    window.speaking.isHeld = true
  })
  await speak(page).click()
  await box(page).evaluate((each: HTMLTextAreaElement) => {
    each.readOnly = true
  })
  await page.evaluate(() => window.speaking.allow())
  await expect(below(page)).toContainText('Listening')
  await button(page, 'Drop it').click()
  await expect(speak(page)).toBeVisible()
  expect(await box(page).evaluate((each: HTMLTextAreaElement) => each.readOnly)).toBe(true)
})

test('a sound device that never wakes does not stop the person: after two seconds it listens', async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () => new Promise(() => {})
  })
  await start(page, answer)
  await page.evaluate(() => {
    window.speaking.isOwn = true
    addEventListener('ubc-speak', (event) => {
      const { pieces, answer } = (event as CustomEvent).detail
      answer((pieces as ReadableStream).pipeTo(new WritableStream()).then(() => ({ text: 'Words.' })))
    })
  })
  await listening(page)
  expect(await states(page)).toEqual(['live'])
})

test('a person speaks in the second box while the browser asks for the first: only the second listens, and another form can go', async ({
  page,
}) => {
  await start(page, 'two')
  await own(page)
  const at = (name: string) => page.locator(`ubc-writing[name="${name}"]`)
  await page.evaluate(() => {
    window.speaking.isHeld = true
    document.querySelector('main')!.append(document.createElement('form'))
  })
  await at('a').getByRole('button', { name: 'Speak' }).click()
  await expect(at('a').locator('.ubc-spoken')).toContainText('Allow')
  await page.evaluate(() => {
    window.speaking.isHeld = false
  })
  await at('b').getByRole('button', { name: 'Speak' }).click()
  await expect(at('b').locator('.ubc-spoken')).toContainText('Listening')
  await page.evaluate(() => window.speaking.allow())
  await expect.poll(() => states(page)).toEqual(['live', 'ended'])
  expect(await page.evaluate(() => window.speaking.heard.length)).toBe(1)
  await expect(at('a').getByRole('button', { name: 'Speak' })).toBeVisible()
  await expect(at('a').locator('.ubc-spoken')).toHaveCount(0)
  await expect(page.locator('#a')).toBeEditable()
  await page.evaluate(() => document.querySelector<HTMLFormElement>('form:last-of-type')!.requestSubmit())
  expect(await page.evaluate(() => window.speaking.sent)).toBe(1)
})

test('an element that leaves the page and comes back works one time for each press', async ({ page }) => {
  await start(page, answer)
  await own(page)
  for (let n = 0; n < 2; n++)
    await page.evaluate(async () => {
      const speak = document.querySelector('ubc-speak')!
      const writing = speak.parentElement!
      speak.remove()
      await new Promise((done) => setTimeout(done, 50))
      writing.append(speak)
    })
  await settle(page)
  await say(page)
  await give(page, { text: 'Once.' })
  await expect(box(page)).toHaveValue('Once.')
  await expect(below(page)).toHaveCount(1)
  expect(await page.evaluate(() => [window.speaking.asked, window.speaking.heard.length])).toEqual([1, 1])
})

test('the focus stays on the tools when the button that has it goes', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await say(page)
  await button(page, 'Drop it').focus()
  await fail(page)
  await expect(below(page)).toContainText('We could not write it down.')
  await expect(speak(page)).toBeFocused()
})

test('the server has the message from before while the person speaks: the new recording goes on', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await listening(page)
  await page.evaluate(() => document.querySelector('ubc-speak')!.dispatchEvent(new Event('sent'))) // as ubc-writing does
  await page.waitForTimeout(200)
  expect(await states(page)).toEqual(['live'])
  await expect(below(page)).toContainText('Listening')
})

test('the second press of a double click does not stop what the first one started', async ({ page }) => {
  await start(page, answer)
  await own(page)
  await listening(page)
  await page
    .locator('ubc-speak')
    .getByRole('button', { name: /^Stop, and use/ })
    .evaluate((each) => each.dispatchEvent(new MouseEvent('click', { detail: 2 })))
  await page.waitForTimeout(200)
  expect(await states(page)).toEqual(['live'])
})
