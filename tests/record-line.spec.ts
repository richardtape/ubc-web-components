import { expect, test, type Page } from '@playwright/test'
import { serveLocal } from './local.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, background, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

// No test opens a real microphone. See tests/microphone.spec.ts for the pretend ones.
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

declare global {
  interface Window {
    /** What the next question for the microphone gets: the pretend one, silence, or the name of an error. */
    gives: string
    given: MediaStream[]
    /** Each text of each status, in order. */
    spoken: string[]
    heard: { size: number; seconds: number }[]
  }
}

const field = (name: string, label: string, settings = 'max-seconds="60"') =>
  `<ubc-record ${settings}><label for="${name}">${label}</label><input id="${name}" type="file" name="${name}" accept="audio/*"></ubc-record>`
const form = (inside: string, action = '/refuse') =>
  `<form method="post" action="${action}" enctype="multipart/form-data">${inside}<button>Send answer</button></form>`
const pageOf = (inside: string) =>
  `<link rel="stylesheet" href="/ui/theme.css"><main>${inside}</main><script type="module" src="/ui/ubc.js"></script>`

let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => {
  server = await serveLocal({
    '/': pageOf(form(field('morning', 'Describe your morning'))),
    '/required': pageOf(
      form(
        `${field('morning', 'Describe your morning', 'required')}<label>How did it go?<textarea name="how" required></textarea></label>`,
        '/sent',
      ),
    ),
    '/two': pageOf(form(field('first', 'First answer') + field('second', 'Second answer'))),
    '/short': pageOf(form(field('morning', 'Describe your morning', 'max-seconds="15"'))),
    '/quiz': pageOf(form(`<fieldset>${field('morning', 'Describe your morning')}</fieldset>`)),
    '/plain': pageOf(
      form(
        field('morning', 'Describe your morning').replace('type="file"', 'type="file" required') +
          '<button name="then" value="next">Send and go on</button><button name="then" value="stop">Send and stop</button>',
        '/sent',
      ),
    ),
    '/sent': pageOf('<h1>We have it</h1>'),
  })
})
test.afterAll(() => server.stop())

test.beforeEach(async ({ page, browserName }) => {
  await page.addInitScript((standIn) => {
    Object.assign(window, { gives: 'sound', given: [], spoken: [], heard: [] })
    addEventListener('ubc-recorded', (event) => {
      const { file, seconds } = (event as CustomEvent<{ file: File; seconds: number }>).detail
      window.heard.push({ size: file.size, seconds })
    })
    if (!navigator.mediaDevices) return
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    MediaDevices.prototype.getUserMedia = async (asked) => {
      if (window.gives.endsWith('Error')) throw new DOMException('', window.gives)
      let stream: MediaStream
      if (standIn || window.gives === 'silence') {
        const context = new AudioContext()
        const end = context.createMediaStreamDestination()
        const tone = context.createOscillator()
        const loud = context.createGain()
        loud.gain.value = window.gives === 'silence' ? 0 : 0.5
        tone.connect(loud).connect(end)
        tone.start()
        // Its context starts with the sound output of the computer, and that can take half a second. A real microphone
        // comes with its sound. So the stand-in waits for its own, or a short recording is empty.
        for (let waited = 0; !context.currentTime && waited < 2000; waited += 10)
          await new Promise((done) => setTimeout(done, 10))
        stream = end.stream
      } else stream = await real(asked)
      window.given.push(stream)
      return stream
    }
  }, browserName === 'webkit')
})

const start = async (page: Page, path = '/', width = 1280) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto(server.url + path)
  await extrasReady(page)
  await settle(page)
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const note = (page: Page) => page.locator('ubc-record .note')
const live = (page: Page) => page.evaluate(() => window.given.map((stream) => stream.getTracks()[0]!.readyState))
/** Records for this long. */
const speak = async (page: Page, ms = 1300) => {
  await page.waitForTimeout(600) // the button does nothing for half a second after a recording ends
  await page
    .getByRole('button', { name: /^Record/ })
    .first()
    .click()
  await expect(button(page, 'Stop')).toBeVisible()
  await page.waitForTimeout(ms)
}
const record = async (page: Page) => {
  await speak(page)
  await button(page, 'Stop').click()
  await expect(button(page, 'Listen')).toBeVisible()
}
/** Each worker has its own server, and runs one test at a time. */
const posts = () => server.posts.splice(0)

test('a student records, listens, records again and sends it with the form', async ({ page }) => {
  const said = listen(page)
  await start(page)
  posts()
  await expect(page.getByText('Up to 1 minute')).toBeVisible()
  await expect(page.getByText('Nothing recorded yet')).toBeVisible()
  await expect(page.locator('input[type=file]')).toBeHidden()
  await speak(page)
  await expect(page.getByText('Recording', { exact: true })).toBeVisible()
  await expect(note(page)).toHaveText('Speak now, for up to 1 minute. Nothing is sent yet.')
  await expect
    .poll(() =>
      page
        .locator('ubc-record')
        .evaluate((el) =>
          Math.max(...[...el.shadowRoot!.querySelectorAll<HTMLElement>('.bars i')].map((bar) => bar.offsetHeight)),
        ),
    )
    .toBeGreaterThan(8)
  await button(page, 'Stop').click()
  await expect(note(page)).toHaveText('Recorded: 1 second. Nothing is sent yet.')
  expect(await live(page)).toEqual(['ended'])

  await button(page, 'Listen').click()
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(button(page, 'Listen')).toBeVisible() // it is at the end

  await button(page, 'Record again').click()
  await page.waitForTimeout(2200)
  await button(page, 'Stop').click()
  await expect(note(page)).toHaveText('Recorded: 2 seconds. Nothing is sent yet.')
  await button(page, 'Send answer').click()
  await expect.poll(() => server.posts.length).toBe(1)
  const [post] = posts() as [string]
  expect(post).toMatch(/name="morning"; filename="morning\.(m4a|webm|ogg)"\r\nContent-Type: audio\/(mp4|webm|ogg)/)
  expect(post.match(/name="morning"/g)).toHaveLength(1)
  expect(Number(/name="morning-seconds"\r\n\r\n([\d.]+)\r\n/.exec(post)![1])).toBeGreaterThan(2)
  expect(post.length).toBeGreaterThan(1500)
  expect((await page.evaluate(() => window.heard)).map(({ seconds }) => Math.floor(seconds))).toEqual([1, 2])
  expect(said).toEqual([])
})

for (const [what, ms] of [
  ['while it records', 1300],
  ['in the first moment of a recording', 200],
  ['with no recording', 0],
] as const)
  test(`when the time is up, a script sends the form ${what}`, async ({ page }) => {
    await start(page, '/required')
    posts()
    if (ms) await speak(page, ms)
    await page.evaluate(() => {
      const form = document.querySelector('form')!
      form.noValidate = true
      form.requestSubmit()
    })
    await expect.poll(() => server.posts.length).toBe(1)
    const [post] = posts() as [string]
    expect(post).toContain('name="how"')
    expect(post.includes('name="morning-seconds"')).toBe(ms > 1000)
    if (ms) expect(await live(page).catch(() => ['ended'])).not.toContain('live')
  })

test('a required answer stops an empty form in words, and the focus goes to Record', async ({ page }) => {
  await start(page, '/required')
  posts()
  await button(page, 'Send answer').click()
  await expect(page.getByText('Record your answer first.')).toBeVisible()
  await expect(button(page, 'Record')).toBeFocused()
  // Playwright does not read a description from outside the shadow root. A screen reader does.
  expect(
    await button(page, 'Record').evaluate((el) => el.ariaDescribedByElements!.map((each) => each.textContent)),
  ).toEqual(['Record your answer first.'])
  await speak(page)
  await expect(page.getByText('Record your answer first.')).toHaveCount(0)
  await button(page, 'Stop').click()
  await button(page, 'Send answer').click()
  await expect(page.getByRole('textbox')).toBeFocused()
  expect(posts()).toEqual([])
})

test('a press on Send while it records stops it, and sends it', async ({ page }) => {
  await start(page, '/required')
  posts()
  await page.getByRole('textbox').fill('Well')
  await speak(page)
  await button(page, 'Send answer').click()
  await expect(page.getByRole('heading', { name: 'We have it' })).toBeVisible()
  expect(posts()[0]).toMatch(/name="morning"; filename="morning\.\w+"/)
})

test('`required` on the input counts too, and the form goes with the button that was pressed', async ({ page }) => {
  await start(page, '/plain')
  posts()
  await button(page, 'Send and stop').click()
  await expect(page.getByText('Record your answer first.')).toBeVisible()
  await expect(button(page, 'Record')).toBeFocused()
  await speak(page)
  await button(page, 'Send and stop').click()
  await expect(page.getByRole('heading', { name: 'We have it' })).toBeVisible()
  const [post] = posts()
  expect(post).toMatch(/name="morning"; filename="morning\.\w+"/)
  expect(post).toMatch(/name="then"\r\n\r\nstop\r\n/)
})

test('the microphone goes off when the time of a quiz ends, and the recording stays', async ({ page }) => {
  await start(page, '/quiz')
  for (const [at, part] of ['input[type=file]', 'fieldset'].entries()) {
    // the app closes the field, or all fields
    await speak(page)
    await page.locator(part).evaluate((el) => {
      ;(el as HTMLInputElement).disabled = true
    })
    await expect(button(page, 'Listen')).toBeVisible()
    await expect(button(page, 'Record again')).toBeDisabled()
    expect(await live(page)).toEqual(Array(at + 1).fill('ended'))
    expect(await page.evaluate(() => window.heard.length)).toBe(at + 1)
    await page.locator(part).evaluate((el) => {
      ;(el as HTMLInputElement).disabled = false
    })
    await expect(button(page, 'Record again')).toBeEnabled()
  }
})

test('the page asks before it closes, until the recording is sent. A form that is refused loses nothing', async ({
  page,
}) => {
  let asked = 0
  page.on('dialog', async (dialog) => {
    expect(dialog.type()).toBe('beforeunload')
    asked++
    await dialog.dismiss()
  })
  const leave = async () => {
    const before = asked
    await page.evaluate(() => {
      setTimeout(() => {
        location.href = '/sent'
      })
    })
    await expect.poll(() => asked).toBe(before + 1)
  }
  await start(page)
  posts()
  await speak(page)
  await leave()
  await button(page, 'Stop').click()
  await expect(button(page, 'Listen')).toBeVisible()
  await leave()
  // The server answers with 204, so the page stays.
  await button(page, 'Send answer').click()
  await expect.poll(() => server.posts.length).toBe(1)
  expect(asked).toBe(2)
  await leave()
  // A script sends it, and the server refuses.
  await page.evaluate(() =>
    document.querySelector('form')!.addEventListener('submit', (event) => event.preventDefault()),
  )
  await button(page, 'Send answer').click()
  await leave()
  await expect(button(page, 'Listen')).toBeVisible()
  expect(
    await page.evaluate(() => (new FormData(document.querySelector('form')!).get('morning') as File).size),
  ).toBeGreaterThan(500)
  // The form that goes asks nothing.
  await page.evaluate(() => {
    const next = document.querySelector('form')!.cloneNode() as HTMLFormElement
    const old = document.querySelector('form')!
    next.action = '/sent'
    next.append(...old.childNodes)
    old.replaceWith(next)
  })
  await settle(page)
  await button(page, 'Send answer').click()
  await expect(page.getByRole('heading', { name: 'We have it' })).toBeVisible()
  expect(asked).toBe(4)
  expect(posts()[1]).toMatch(/filename="morning/)
})

test('a press by accident is not kept, and the recording before it stays', async ({ page }) => {
  await start(page)
  await speak(page, 0)
  await button(page, 'Stop').click()
  await expect(note(page)).toHaveText('That was too short. Speak for at least 1 second.')
  await expect(page.getByText('Nothing recorded yet')).toBeVisible()
  await record(page)
  await speak(page, 0)
  await button(page, 'Stop').click()
  await expect(note(page)).toHaveText(
    'That was too short. Speak for at least 1 second. Your last recording is still here.',
  )
  await expect(button(page, 'Listen')).toBeVisible()
  expect(await page.evaluate(() => window.heard.length)).toBe(1)
})

test('only one of two records or plays, and the other keeps what it has', async ({ page }) => {
  await start(page, '/two')
  const [first, second] = ['First answer', 'Second answer'].map((name) => page.getByRole('group', { name })) as [
    ReturnType<Page['getByRole']>,
    ReturnType<Page['getByRole']>,
  ]
  await first.getByRole('button', { name: 'Record' }).click()
  await expect(first.getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.waitForTimeout(2500)
  await second.getByRole('button', { name: 'Record' }).click()
  await expect(second.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(first.getByRole('button', { name: 'Listen' })).toBeVisible()
  expect(await live(page)).toEqual(['ended', 'live'])
  await page.waitForTimeout(1200)
  await first.getByRole('button', { name: 'Listen' }).click()
  await expect(second.getByRole('button', { name: 'Listen' })).toBeVisible()
  expect(await live(page)).toEqual(['ended', 'ended'])
  await expect(first.getByRole('button', { name: 'Pause' })).toBeVisible()
  await second.getByRole('button', { name: 'Listen' }).click()
  await expect(first.getByRole('button', { name: 'Listen' })).toBeVisible()
})

test('a screen reader hears the time only at the start, near the end and at the end. Silence is said too', async ({
  page,
}) => {
  test.setTimeout(45_000)
  await start(page, '/short')
  await page.evaluate(() => {
    window.gives = 'silence'
    const status = document.querySelector('ubc-record')!.shadowRoot.querySelector('[role=status]')!
    new MutationObserver(() => {
      const text = status.textContent.trim()
      if (text && window.spoken.at(-1) !== text) window.spoken.push(text)
    }).observe(status, { subtree: true, childList: true, characterData: true })
  })
  await button(page, 'Record').click()
  await expect(button(page, 'Listen')).toBeVisible({ timeout: 25_000 })
  expect(await page.evaluate(() => window.spoken)).toEqual([
    'Speak now, for up to 15 seconds. Nothing is sent yet.',
    'We hear nothing. Is the microphone on?',
    '10 seconds left.',
    'It stopped at 15 seconds, the longest that you can record. Nothing is sent yet.',
  ])
  expect(await live(page)).toEqual(['ended'])
})

test('with the microphone off, words say why, and the file field shows. Try again works', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    window.gives = 'NotAllowedError'
  })
  await button(page, 'Record').press('Enter') // in Safari, a press of the mouse does not move the focus
  await expect(button(page, 'Try again')).toBeFocused()
  await expect(note(page)).toContainText(
    'The microphone is off for this page. Allow it in the settings of your browser',
  )
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'phone.m4a', mimeType: 'audio/mp4', buffer: Buffer.from('sound') })
  expect(
    await page.evaluate(() =>
      [...new FormData(document.querySelector('form')!)].map(([name, value]) => [name, (value as File).name]),
    ),
  ).toEqual([['morning', 'phone.m4a']])
  await expect(page.getByText('phone.m4a')).toBeVisible()
  await page.evaluate(() => {
    window.gives = 'NotFoundError'
  })
  await button(page, 'Try again').click()
  await expect(note(page)).toContainText('We found no microphone.')
  await page.evaluate(() => {
    window.gives = 'sound'
  })
  await button(page, 'Try again').press('Enter')
  await expect(button(page, 'Stop')).toBeFocused()
  await expect(page.getByText('phone.m4a')).toBeVisible() // the form would post it until there is a recording
  await page.waitForTimeout(1300)
  await button(page, 'Stop').click()
  await expect(page.getByText('phone.m4a')).toBeHidden()
  await page.evaluate(() => {
    window.gives = 'NotReadableError'
  })
  await page.waitForTimeout(600)
  await button(page, 'Record again').click()
  await expect(note(page)).toHaveText(
    'Another app uses the microphone. Close that app, then press Record again. Your last recording is still here.',
  )
  await expect(button(page, 'Listen')).toBeVisible()

  // This page is not secure, and it says so before a press.
  await visit(page, 'examples/record/smallest.html')
  await expect(page.getByRole('button', { name: 'Choose a file' })).toBeVisible()
  await expect(note(page)).toContainText('https')
  await expect(button(page, 'Try again')).toHaveCount(0)
})

test('the microphone goes off when the element leaves the page, or nobody sees it. A reset empties it', async ({
  page,
}) => {
  await start(page, '/two')
  await speak(page)
  await page.evaluate(() => {
    document.querySelector('ubc-record')!.hidden = true
  })
  await expect.poll(() => live(page)).toEqual(['ended'])
  await page.evaluate(() => {
    document.querySelector('ubc-record')!.hidden = false
  })
  await expect(button(page, 'Listen')).toBeVisible()
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect(button(page, 'Listen')).toHaveCount(0)
  expect(
    await page.evaluate(() =>
      [...new FormData(document.querySelector('form')!)].map(([name, value]) => [name, (value as File).size]),
    ),
  ).toEqual([
    ['first', 0],
    ['second', 0],
  ])
  await speak(page)
  await page.evaluate(() => document.querySelector('ubc-record')!.remove())
  expect(await live(page)).toEqual(['ended', 'ended'])
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true })
  test('a locked phone ends it, and words say so', async ({ page }) => {
    await start(page, '/', 390)
    await speak(page)
    await background(page, true)
    await background(page, false)
    await expect(note(page)).toHaveText(
      'The recording stopped, because the microphone went away or the page was hidden. We kept 1 second. Nothing is sent yet.',
    )
    await expect(button(page, 'Listen')).toBeVisible()
  })
})

test('a keyboard is enough, and the focus is never lost', async ({ page, browserName }) => {
  await start(page)
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  await expect(button(page, 'Record')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Stop')).toBeFocused()
  await page.waitForTimeout(1300)
  await page.keyboard.press('Space')
  await expect(button(page, 'Listen')).toBeFocused() // so a second press by accident does not record again
  await page.keyboard.press('Enter')
  await expect(button(page, 'Pause')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Listen')).toBeFocused()
  await page.keyboard.press(tab)
  await expect(button(page, 'Record again')).toBeFocused()
})

test('an error of the app shows when there is a recording, and holds the form', async ({ page }) => {
  await start(page)
  await record(page)
  posts()
  const say = (words: string) =>
    page.locator('input[type=file]').evaluate((input: HTMLInputElement, words) => input.setCustomValidity(words), words)
  await say('This recording is too large.')
  await button(page, 'Send answer').click()
  await expect(button(page, 'Record again')).toBeFocused()
  await settle(page)
  await expect(page.getByText('This recording is too large.')).toBeVisible()
  await expect(button(page, 'Listen')).toBeVisible()
  await say('')
  await button(page, 'Send answer').click()
  await expect.poll(() => server.posts.length).toBe(1)
  await expect(page.getByText('This recording is too large.')).toHaveCount(0)
})

test('a key that is held down is one press', async ({ page }) => {
  await start(page)
  const hold = async (key: string) => {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.down(key)
      await page.waitForTimeout(100)
    }
    await page.keyboard.up(key)
  }
  await button(page, 'Record').focus()
  await hold('Enter')
  await expect(note(page)).toHaveText('Speak now, for up to 1 minute. Nothing is sent yet.')
  await page.waitForTimeout(600)
  await hold('Space')
  await expect(button(page, 'Listen')).toBeFocused()
  expect(await live(page)).toEqual(['ended'])
})

/** What the form would post now: each name, with the size of the file or the text. */
const posted = (page: Page) =>
  page.evaluate(() =>
    [...new FormData(document.querySelector('form')!)].map(([name, value]) => [
      name,
      typeof value === 'string' ? value : value.size,
    ]),
  )
/** The browser asks the person for the microphone, and the answer comes only after `allow`. */
const askSlowly = (page: Page) =>
  page.evaluate(() => {
    const give = MediaDevices.prototype.getUserMedia
    MediaDevices.prototype.getUserMedia = async function (asked) {
      await new Promise((done) => addEventListener('test-allow', done, { once: true }))
      return give.call(this, asked)
    }
  })
const allow = (page: Page) => page.evaluate(() => void dispatchEvent(new Event('test-allow')))

test('two presses on Send while it records send the form once. After a press by accident, Send works again', async ({
  page,
}) => {
  await start(page)
  // The app sends the form itself. The browser would drop the first of two posts, and hide the fault.
  await page.evaluate(() => {
    const form = document.querySelector('form')!
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const { size } = new FormData(form).get('morning') as File
      window.heard.push({ size, seconds: -1 })
    })
  })
  const sends = () => page.evaluate(() => window.heard.filter(({ seconds }) => seconds === -1).map(({ size }) => size))
  const sendTwice = () =>
    page.evaluate(() => {
      const form = document.querySelector('form')!
      form.requestSubmit()
      form.requestSubmit()
    })
  await speak(page, 0)
  await sendTwice()
  await expect(note(page)).toHaveText('That was too short. Speak for at least 1 second.')
  await page.waitForTimeout(300)
  expect(await sends(), 'there is no recording to send').toEqual([])
  await speak(page)
  await sendTwice()
  await expect.poll(sends).toHaveLength(1)
  await page.waitForTimeout(700)
  const all = await sends()
  expect(all).toHaveLength(1)
  expect(all[0]).toBeGreaterThan(500)
})

test('the recording stays in the form when the app draws a new input, or takes another layout', async ({ page }) => {
  await start(page)
  await record(page)
  const before = await posted(page)
  expect(before).toEqual([
    ['morning', expect.any(Number)],
    ['morning-seconds', expect.stringMatching(/^1(\.\d)?$/)],
  ])
  expect(before[0]![1]).toBeGreaterThan(500)
  await page.evaluate(() => {
    const old = document.querySelector('ubc-record input[type=file]')!
    const next = old.cloneNode() as HTMLInputElement
    next.value = ''
    old.replaceWith(next)
  })
  await expect.poll(() => posted(page)).toEqual(before)
  for (const layout of ['takes', 'button', 'line']) {
    await page.evaluate((layout) => document.querySelector('ubc-record')!.setAttribute('layout', layout), layout)
    await expect(page.getByRole('radio', { name: 'Take 1' })).toHaveCount(layout === 'takes' ? 1 : 0)
    // With several takes, the name says which one. In the other layouts there is only one.
    await expect(button(page, layout === 'takes' ? 'Listen to take 1' : 'Listen')).toBeVisible()
    expect(await posted(page)).toEqual(before)
  }
})

test('the microphone goes off when it comes after the element left, was closed or was reset', async ({ page }) => {
  await start(page)
  await askSlowly(page)
  const ways = [
    () => {
      const element = document.querySelector('ubc-record')!
      const { parentElement: parent, nextSibling: next } = element
      element.remove()
      setTimeout(() => parent!.insertBefore(element, next), 200)
    },
    () => {
      const input = document.querySelector<HTMLInputElement>('ubc-record input[type=file]')!
      input.disabled = true
      setTimeout(() => {
        input.disabled = false
      }, 200)
    },
    () => document.querySelector('form')!.reset(),
  ]
  for (const [at, leave] of ways.entries()) {
    await button(page, 'Record').click()
    await page.waitForTimeout(100)
    await page.evaluate(leave)
    await page.waitForTimeout(400)
    await allow(page)
    await expect.poll(() => page.evaluate(() => window.given.length)).toBe(at + 1)
    await expect.poll(() => live(page)).toEqual(Array(at + 1).fill('ended'))
    await expect(button(page, 'Record')).toBeEnabled()
  }
  // It came back, and it still records.
  await button(page, 'Record').click()
  await page.waitForTimeout(100)
  await allow(page)
  await expect(button(page, 'Stop')).toBeVisible()
  await page.waitForTimeout(1300)
  await button(page, 'Stop').click()
  await expect(button(page, 'Listen')).toBeVisible()
  expect(await page.evaluate(() => window.heard.length)).toBe(1)
})

test('a reset while it records keeps nothing, and the microphone goes off', async ({ page }) => {
  await start(page)
  await speak(page)
  await page.evaluate(() => document.querySelector('form')!.reset())
  await expect.poll(() => live(page)).toEqual(['ended'])
  await expect(page.getByText('Nothing recorded yet')).toBeVisible()
  await expect(note(page)).toHaveText('')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.heard)).toEqual([])
  expect(await posted(page)).toEqual([['morning', 0]])
})

test('an element that left the page holds nothing there. One that comes back sends once', async ({ page }) => {
  await start(page)
  posts()
  await speak(page, 2500)
  await button(page, 'Stop').click()
  await button(page, 'Listen').click()
  await expect(button(page, 'Pause')).toBeVisible()
  const asks = () =>
    page.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true })
      dispatchEvent(event)
      return event.defaultPrevented
    })
  expect(await asks()).toBe(true)
  await page.evaluate(() => {
    const element = document.querySelector('ubc-record')!
    Object.assign(window, { element, parent: element.parentElement })
    element.remove()
  })
  const says = () =>
    page.evaluate(
      () => (window as unknown as { element: HTMLElement }).element.shadowRoot!.querySelector('.player')!.textContent,
    )
  // The sound has 2 seconds more, so it cannot be at its end yet.
  await expect.poll(says, { timeout: 1200 }).toContain('Listen')
  expect(await asks()).toBe(false)
  await page.evaluate(() => {
    const { element, parent } = window as unknown as { element: HTMLElement; parent: HTMLElement }
    parent.prepend(element)
  })
  await expect(button(page, 'Listen')).toBeVisible()
  expect(await asks()).toBe(true)
  await speak(page)
  await button(page, 'Send answer').click()
  await expect.poll(() => server.posts.length).toBe(1)
  await page.waitForTimeout(500)
  expect(posts()).toHaveLength(1)
})

test('a screen reader hears the same problem again', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    window.gives = 'NotFoundError'
    const status = document.querySelector('ubc-record')!.shadowRoot.querySelector('[role=status]')!
    new MutationObserver(() => {
      const text = status.textContent.trim()
      if (window.spoken.at(-1) !== text) window.spoken.push(text)
    }).observe(status, { subtree: true, childList: true, characterData: true })
  })
  await button(page, 'Record').click()
  await expect(note(page)).toContainText('We found no microphone.')
  await button(page, 'Try again').click()
  const problem = expect.stringContaining('We found no microphone.')
  await expect.poll(() => page.evaluate(() => window.spoken)).toEqual([problem, '', problem])
})

test('after a press by accident, a required recording is still required', async ({ page }) => {
  await start(page, '/plain')
  posts()
  await speak(page, 0)
  await button(page, 'Stop').click()
  await expect(note(page)).toHaveText('That was too short. Speak for at least 1 second.')
  await button(page, 'Send and stop').click()
  await expect(page.getByText('Record your answer first.')).toBeVisible()
  expect(posts()).toEqual([])
})

test('a form that a script checks at each key leaves the person in the text. A press on the label goes to Record', async ({
  page,
}) => {
  let windows = 0
  page.on('filechooser', () => void windows++)
  await start(page, '/required')
  await page.evaluate(() => {
    const form = document.querySelector('form')!
    form.addEventListener('input', () => form.checkValidity())
  })
  await page.getByRole('textbox').click()
  await page.waitForTimeout(100) // a press can send a form, and for that moment the focus may move
  await page.keyboard.type('Well')
  await settle(page)
  await expect(page.getByRole('textbox')).toBeFocused()
  await expect(page.getByRole('textbox')).toHaveValue('Well')
  await page.getByText('Describe your morning').click()
  await expect(button(page, 'Record')).toBeFocused()
  await page.waitForTimeout(300)
  expect(windows).toBe(0)
})

test('a player of the app that starts ends the recording, and keeps it', async ({ page }) => {
  await start(page)
  await speak(page)
  await page.evaluate(() => {
    const audio = document.createElement('audio')
    document.querySelector('ubc-record')!.append(audio)
    audio.dispatchEvent(new Event('play'))
  })
  await expect(button(page, 'Listen')).toBeVisible()
  expect(await live(page)).toEqual(['ended'])
  expect((await posted(page))[0]![1]).toBeGreaterThan(500)
})

test('after the back button, no old words say that nothing is sent', async ({ page }) => {
  await start(page)
  await record(page)
  await expect(note(page)).toContainText('Nothing is sent yet.')
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await expect(note(page)).toHaveText('')
  await expect(button(page, 'Listen')).toBeVisible()
})

test('the words and the recording of one element are not those of another one', async ({ page }) => {
  await start(page, '/two')
  const [first, second] = ['First answer', 'Second answer'].map((name) => page.getByRole('group', { name })) as [
    ReturnType<Page['getByRole']>,
    ReturnType<Page['getByRole']>,
  ]
  await page.evaluate(() => {
    document.querySelector('ubc-record')!.words = { again: 'Once more' }
  })
  await second.getByRole('button', { name: 'Record' }).click()
  await page.waitForTimeout(1500)
  await second.getByRole('button', { name: 'Stop' }).click()
  await expect(second.getByRole('button', { name: 'Record again' })).toBeVisible()
  await expect(first.getByText('Nothing recorded yet')).toBeVisible()
  await expect(note(page).first()).toHaveText('')
  const all = await posted(page)
  expect(all.map(([name]) => name)).toEqual(['first', 'second', 'second-seconds'])
  expect(all[0]![1]).toBe(0)
})

test('after it is sent, words of a computer have a heading and a warning', async ({ page }) => {
  await visit(page, 'examples/record/heard.html')
  await expect(page.getByRole('heading', { name: 'What we heard' })).toBeVisible()
  await expect(
    page.getByText('A computer wrote this, and it can be wrong. It is not sure of the underlined words.'),
  ).toBeVisible()
  await expect(page.locator('ubc-record').getByRole('button')).toHaveCount(0)
  await page.evaluate(() => document.querySelector('mark')!.replaceWith('prends'))
  await expect(page.getByText('underlined')).toBeHidden()
  await page.evaluate(() => document.querySelector('[data-heard]')!.remove())
  await expect(page.getByRole('heading', { name: 'What we heard' })).toBeHidden()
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
    expect(Math.abs((await height()) - before)).toBeLessThan(2)
  }
})

test('the app can replace the words', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    document.documentElement.lang = 'fr'
    document.querySelector('ubc-record')!.words = { record: 'Enregistrer', limit: 'Au plus {time}' }
  })
  await expect(button(page, 'Enregistrer')).toBeVisible()
  await expect(page.getByText('Au plus 1:00')).toHaveAttribute('lang', 'fr')
})

for (const width of [390, 1280])
  for (const colorScheme of ['light', 'dark'] as const)
    test(`each state fits and is clear: ${width} px, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: colorScheme === 'dark' ? 'reduce' : 'no-preference' })
      const check = async (state: string) => {
        await settle(page)
        expect(await tooSmall(page), state).toEqual([])
        expect(await sideways(page), state).toBe(0)
        expect(await axe(page), state).toEqual([])
        const shots = process.env.SHOTS
        if (shots) await page.screenshot({ path: `${shots}/${state}-${width}-${colorScheme}.png` })
      }
      await start(page, '/required', width)
      await check('ready')
      await button(page, 'Send answer').click()
      await check('required')
      await speak(page)
      await check('recording')
      await button(page, 'Stop').click()
      await expect(button(page, 'Listen')).toBeVisible()
      await check('recorded')
      if (width === 390) {
        // text of 200% on a small phone
        await page.setViewportSize({ width: 320, height: 844 })
        await adjust(page, ':root { font-size: 200% }')
        await check('recorded-large')
        await page.waitForTimeout(600) // as a person would
        await button(page, 'Record again').click()
        await expect(button(page, 'Stop')).toBeVisible()
        await check('recording-large')
      }
      await start(page, '/', width)
      await page.evaluate(() => {
        window.gives = 'NotAllowedError'
      })
      await button(page, 'Record').click()
      await expect(button(page, 'Try again')).toBeVisible()
      await check('off')
      await visit(page, 'examples/record/heard.html', width, 844)
      await check('sent')
    })

checkExamples(['examples/record/smallest.html', 'examples/record/heard.html'])
