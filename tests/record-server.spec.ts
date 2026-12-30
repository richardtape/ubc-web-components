import { spawn } from 'node:child_process'
import { request as ask } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type Locator, type Page } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import { makeServer } from '../examples/record/server.js'
import { extrasReady } from './open.ts'
import { axe, listen } from './pages.ts'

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

const MB = 1024 * 1024
/** One second of a tone. */
function wav() {
  const [rate, size] = [8000, 16000]
  const bytes = Buffer.alloc(44 + size)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(36 + size, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(rate, 24)
  bytes.writeUInt32LE(rate * 2, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(size, 40)
  for (let i = 0; i < rate; i++) bytes.writeInt16LE(Math.round(9000 * Math.sin(i / 3)), 44 + i * 2)
  return bytes
}

/** What one person can do at this address, with an ordinary form and no script. */
const personAt = (url: string, person: string) => {
  const headers = { 'sec-fetch-site': 'same-origin', ...(person && { cookie: `person=${person}` }) }
  const get = (path: string, more = {}) => fetch(url + path, { headers: { ...headers, ...more } })
  const page = async (path: string) => (await get(path)).text()
  const send = async (file?: Buffer | string, fields: Record<string, string> = {}, more = {}) => {
    const form = new FormData()
    if (file !== undefined)
      form.append('morning', new File([new Uint8Array(Buffer.from(file))], 'morning.mp3', { type: 'audio/mpeg' }))
    for (const [name, value] of Object.entries(fields)) form.append(name, value)
    const answer = await fetch(`${url}/line`, {
      method: 'POST',
      redirect: 'manual',
      headers: { ...headers, ...more },
      body: form,
    })
    return { status: answer.status, path: answer.headers.get('location') ?? '', html: await answer.text() }
  }
  return { get, page, send }
}

async function start(options = {}) {
  const server = makeServer(options)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return {
    url,
    person: (name: string) => personAt(url, name),
    stop: () =>
      new Promise<void>((done) => {
        server.close(() => done())
        server.closeAllConnections()
      }),
  }
}
let server: Awaited<ReturnType<typeof start>>
test.beforeEach(async () => {
  server = await start()
})
test.afterEach(() => server.stop())

test.describe('the rules, with no page', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test('it runs with Node alone: an ordinary form brings a recording, and the next page gives it back with its real type', async () => {
    const node = spawn(process.execPath, ['examples/record/server.js'], {
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    try {
      const url = await new Promise<string>((done, fail) => {
        node.stdout.on('data', (words) => {
          const found = /http:\/\/[^/\s]+/.exec(String(words))
          if (found) done(found[0])
        })
        node.on('exit', (code) => fail(new Error(`It ended with ${code}`)))
      })
      const first = await fetch(url)
      expect(first.headers.get('content-security-policy')).toBe(
        "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'",
      )
      expect(first.headers.get('permissions-policy')).toBe('microphone=(self)')
      expect(first.headers.get('set-cookie')).toMatch(/^person=[\w-]{36}; HttpOnly; SameSite=Lax/)
      expect((await fetch(`${url}/ui/ubc.js`)).headers.get('content-type')).toBe('text/javascript; charset=utf-8')

      const ada = personAt(url, 'ada')
      for (const layout of ['line', 'button', 'takes'])
        expect(await ada.page(`/${layout}`)).toMatch(
          new RegExp(
            `<form method="post" action="/${layout}" enctype="multipart/form-data">\\s*<ubc-record layout="${layout}" max-seconds="\\d+" required>`,
          ),
        )
      const pad = Buffer.alloc(40)
      const kinds: [string, Buffer][] = [
        ['audio/wav', wav()],
        ['audio/mp4', Buffer.concat([Buffer.from('\0\0\0\x1cftypiso5'), pad])],
        [
          'audio/webm',
          Buffer.concat([Buffer.from('1a45dfa39f4286810142f7810142f2810442f381084282847765626d', 'hex'), pad]),
        ],
        ['audio/ogg', Buffer.concat([Buffer.from('OggS'), pad])],
        ['audio/mpeg', Buffer.concat([Buffer.from('ID3'), pad])],
        ['audio/mpeg', Buffer.concat([Buffer.from('fffb9064', 'hex'), pad])],
      ]
      for (const [type, bytes] of kinds) {
        const { status, path } = await ada.send(bytes)
        expect([status, path], type).toEqual([303, expect.stringMatching(/^\/answers\/[\w-]{36}$/)])
        const page = await ada.page(path)
        expect(page).toContain(`<audio controls src="${path}/audio">`)
        expect(page).toMatch(/<div data-heard lang="fr">.*<mark data-unsure>\w+<\/mark>/)
        expect(page).toContain('This is a sample.')
        const sound = await ada.get(`${path}/audio`)
        expect(Buffer.from(await sound.arrayBuffer()).equals(bytes), type).toBe(true)
        expect(
          ['content-type', 'x-content-type-options', 'cache-control'].map((name) => sound.headers.get(name)),
        ).toEqual([type, 'nosniff', 'private, no-store'])
      }
    } finally {
      node.kill()
    }
  })

  test('nobody hears, sees or adds to the answers of another person', async () => {
    const [ada, bo] = [server.person('ada'), server.person('bo')]
    const { path } = await ada.send(wav(), { hard: 'my own words' })
    expect(await ada.page('/')).toContain(`href="${path}"`)
    expect(await bo.page('/')).not.toContain('/answers/')
    const nothing = '/answers/00000000-0000-4000-8000-000000000000'
    for (const end of ['', '/audio']) {
      expect((await ada.get(path + end)).status).toBe(200)
      for (const stranger of [bo, server.person('')]) {
        const [theirs, none] = [await stranger.get(path + end), await stranger.get(nothing + end)]
        expect([theirs.status, none.status]).toEqual([404, 404])
        expect(await theirs.text(), 'the same as for one that is not there').toBe(await none.text())
      }
      expect((await bo.get(path + end, { range: 'bytes=0-1' })).status).toBe(404)
    }
    // A page of another site cannot send as this person, and a post never makes a person.
    for (const more of [
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': '', origin: 'https://other.example' },
      { 'sec-fetch-site': '' },
    ])
      expect((await bo.send(wav(), {}, more)).status).toBe(403)
    expect((await server.person('').send(wav())).status).toBe(401)
    expect(await bo.page('/')).not.toContain('/answers/')
  })

  test('what is no recording is refused in words, with the form and the other answer', async () => {
    const ada = server.person('ada')
    const photo = Buffer.concat([Buffer.from('\0\0\0\x1cftypheic'), Buffer.alloc(40)])
    const cases: [Buffer | string | undefined, number, string][] = [
      ['<script>alert(1)</script>', 415, 'This file is not a recording that we can play.'],
      [photo, 415, 'This file is not a recording that we can play.'],
      ['', 422, 'This recording is empty.'],
      [undefined, 422, 'There is no recording yet.'],
    ]
    for (const [file, status, words] of cases) {
      const answer = await ada.send(file, { hard: 'The word "sœur"\r\n</textarea><b>' })
      expect(answer.status).toBe(status)
      expect(answer.html).toContain(words)
      expect(answer.html).toContain('<ubc-record layout="line"')
      expect(answer.html).toContain('\nThe word &#34;sœur&#34;\n&#60;/textarea&#62;&#60;b&#62;</textarea>')
    }
    expect(await ada.page('/')).not.toContain('/answers/')
  })

  test('a post that is too large gets its answer while it still comes, and nothing is kept', async () => {
    const status = await new Promise<number>((done, fail) => {
      const request = ask(`${server.url}/line`, {
        method: 'POST',
        headers: {
          cookie: 'person=ada',
          'sec-fetch-site': 'same-origin',
          'content-type': 'multipart/form-data; boundary=b',
          'content-length': 40 * MB,
        },
      })
      request.on('error', fail).on('response', (response) => {
        done(response.statusCode!)
        request.destroy()
      })
      request.write(Buffer.alloc(11 * MB)) // and no more
    })
    expect(status).toBe(413)
    expect(await server.person('ada').page('/')).not.toContain('/answers/')
  })

  test('Range gives a part of the audio, as Safari asks for it', async () => {
    const ada = server.person('ada')
    const bytes = wav()
    const { path } = await ada.send(bytes)
    const part = async (range: string) => {
      const answer = await ada.get(`${path}/audio`, { range })
      return {
        status: answer.status,
        range: answer.headers.get('content-range'),
        type: answer.headers.get('content-type'),
        bytes: Buffer.from(await answer.arrayBuffer()),
      }
    }
    const [size, type] = [bytes.length, 'audio/wav']
    expect(await part('bytes=0-1')).toEqual({
      status: 206,
      range: `bytes 0-1/${size}`,
      type,
      bytes: bytes.subarray(0, 2),
    })
    expect(await part('bytes=100-')).toEqual({
      status: 206,
      range: `bytes 100-${size - 1}/${size}`,
      type,
      bytes: bytes.subarray(100),
    })
    expect(await part('bytes=-10')).toEqual({
      status: 206,
      range: `bytes ${size - 10}-${size - 1}/${size}`,
      type,
      bytes: bytes.subarray(-10),
    })
    expect(await part(`bytes=5-${size * 2}`)).toMatchObject({ status: 206, range: `bytes 5-${size - 1}/${size}` })
    expect(await part(`bytes=${size}-`)).toMatchObject({ status: 416, range: `bytes */${size}` })
    expect((await ada.get(`${path}/audio`)).headers.get('accept-ranges')).toBe('bytes')
  })

  test('words from a person or a service are never HTML, a false length is not shown, and a service that fails loses nothing', async () => {
    await server.stop()
    server = await start({
      makeWords: async () => ({ lang: 'fr"><i>', words: [{ text: '<img src=x>' }, { text: '<b>', isUnsure: true }] }),
    })
    const ada = server.person('ada')
    const { path } = await ada.send(wav(), { hard: '<script>alert(1)</script>', 'morning-seconds': '12.4' })
    const page = await ada.page(path)
    for (const tag of ['<script>', '<img', '<b>', '<i>']) expect(page).not.toContain(tag)
    expect(page).toContain('&#60;script&#62;alert(1)&#60;/script&#62;')
    expect(page).toContain('12 seconds')
    for (const seconds of ['<b>', '-5', '1e99', 'Infinity', ''])
      expect(await ada.page((await ada.send(wav(), { 'morning-seconds': seconds })).path)).not.toMatch(/ seconds?\b/)

    // The words are real here, so the page does not call them a sample.
    expect(page).not.toContain('This is a sample.')

    // A service can throw, reject with no value, or find no words.
    for (const makeWords of [
      () => {
        throw new Error('This test makes the service fail.')
      },
      () => Promise.reject(),
      async () => {},
    ]) {
      await server.stop()
      server = await start({ makeWords })
      const kept = await server.person('ada').page((await server.person('ada').send(wav())).path)
      expect(kept).toContain('<audio controls')
      expect(kept).not.toMatch(/data-heard|The words come soon/)
    }
  })

  test('while a slow service works, the page says that the words come soon', async () => {
    await server.stop()
    let finish = (_: object) => {}
    server = await start({
      makeWords: () =>
        new Promise((done) => {
          finish = done
        }),
    })
    const ada = server.person('ada')
    const { path } = await ada.send(wav())
    expect(await ada.page(path)).toContain('The words come soon. Load the page again to see them.')
    finish({ lang: 'fr', words: [{ text: 'Bonjour' }] })
    const page = await ada.page(path)
    expect(page).toContain('Bonjour</div>')
    expect(page).not.toContain('The words come soon')
  })

  test('it keeps the last 5 recordings of a person, for as long as the page says', async () => {
    for (const path of ['/', '/line', '/button', '/takes'])
      expect(await server.person('ada').page(path)).toContain('We keep your last 5, each for 1 hour.')
    await server.stop()
    server = await start({ keptFor: 1500 })
    const [ada, bo] = [server.person('ada'), server.person('bo')]
    const theirs = await bo.send(wav())
    const paths: string[] = []
    for (let i = 0; i < 6; i++) paths.push((await ada.send(wav())).path)
    expect(await Promise.all(paths.map(async (path) => (await ada.get(`${path}/audio`)).status))).toEqual([
      404, 200, 200, 200, 200, 200,
    ])
    expect((await bo.get(theirs.path)).status).toBe(200)
    await expect.poll(async () => (await ada.get(`${paths[5]}/audio`)).status).toBe(404)
  })
})

/** Opens the page of a task. WebKit has no pretend microphone, so it gets a tone. */
async function open(page: Page, browserName: string, link: string) {
  if (browserName === 'webkit')
    await page.addInitScript(() => {
      // On the prototype: WebKit can make a new `navigator.mediaDevices`, and a stand-in on the old one is gone.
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
        return end.stream
      }
    })
  await page.goto(server.url)
  await page.getByRole('link', { name: link }).click()
  await extrasReady(page)
}
/** Starts a recording that is long enough to keep. */
async function speak(page: Page) {
  await page.getByRole('button', { name: 'Record', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible()
  await page.waitForTimeout(1500)
}

test('a student records, sends it, and hears it on the next page', async ({ page, browserName }) => {
  const said = listen(page)
  await open(page, browserName, 'One line of a form')
  await speak(page)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeVisible()
  await page.getByLabel('What was hard to say?').fill('The word sœur')
  await page.getByRole('button', { name: 'Send answer' }).click()

  await expect(page.getByRole('heading', { name: 'Your recording is sent' })).toBeVisible()
  await expect(page.getByText('The word sœur')).toBeVisible()
  await expect(page.getByText('What we heard')).toBeVisible()
  await page.locator('h1').click()
  await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.play())
  await expect
    .poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.currentTime))
    .toBeGreaterThan(0.3)
  expect(await axe(page)).toEqual([])
  expect(said).toEqual([])
  await page.getByRole('link', { name: 'All tasks' }).click()
  await expect(page.getByRole('link', { name: 'Describe your morning in French' })).toBeVisible()
})

test('with the network off, or the sign-in over, the recording stays, and the next press sends it', async ({
  page,
  context,
  browserName,
}) => {
  await open(page, browserName, 'One line of a form')
  await speak(page)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await page.getByLabel('What was hard to say?').fill('The word sœur')
  const [send, listenTo] = ['Send answer', 'Listen'].map((name) => page.getByRole('button', { name, exact: true })) as [
    Locator,
    Locator,
  ]
  await context.setOffline(true)
  await send.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('ubc-message')).toContainText(
    'We could not send your answer. Look at your connection, and send it again. Your recording is still here.',
  )
  await expect(page.getByRole('alert')).toContainText('Your recording is still here.')
  await expect(send).toBeFocused()
  await expect(listenTo).toBeVisible()
  expect(await axe(page)).toEqual([])
  await context.setOffline(false)

  await context.clearCookies()
  await send.click()
  await expect(page.locator('ubc-message')).toContainText(
    'You are signed out. Sign in again in a new tab. Then try again. Your recording is still here.',
  )
  await (await context.newPage()).goto(server.url) // each page of the example signs a person in
  await expect(listenTo).toBeVisible()
  await send.click()
  await expect(page.getByRole('heading', { name: 'Your recording is sent' })).toBeVisible()
  await expect(page.getByText('The word sœur')).toBeVisible()
})

test('a press on Send while it records, and a server that fails: nobody records while it goes, and the next press sends it once', async ({
  page,
  browserName,
}) => {
  await open(page, browserName, 'One large button')
  let posts = 0
  await page.route('**/button', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    posts++
    await new Promise((done) => setTimeout(done, 1500)) // a slow line
    if (posts === 1) return route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' })
    await route.continue()
  })
  await speak(page)
  const send = page.getByRole('button', { name: 'Send answer' })
  const [again, stop] = [
    page.getByText('Record again', { exact: true }),
    page.getByRole('button', { name: 'Stop', exact: true }),
  ]
  await send.click()
  await expect(page.locator('ubc-message')).toContainText('Sending your answer…')
  await page.waitForTimeout(600) // the button does nothing for half a second after a recording ends
  await again.click({ force: true }) // a new recording would be lost when this one is sent
  await page.waitForTimeout(300)
  await expect(stop).toHaveCount(0)
  await expect(page.locator('ubc-message')).toContainText(
    'We could not send your answer. Try again. Your recording is still here.',
  )
  await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeVisible()
  await again.click()
  await expect(stop).toBeVisible()
  await page.waitForTimeout(1500)
  await stop.click()
  await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeVisible()
  await send.dblclick()
  await expect(page.locator('ubc-message')).toContainText('Sending your answer…')
  await send.click()
  await expect(page.getByRole('heading', { name: 'Your recording is sent' })).toBeVisible()
  expect(posts).toBe(2)
})

test.describe('with no script', () => {
  test.use({ javaScriptEnabled: false })
  test('a student sends a file, and a file that is too large is refused in words', async ({ page }) => {
    await page.goto(`${server.url}/button`)
    const send = async (buffer: Buffer) => {
      await page
        .getByLabel('Introduce yourself in French')
        .setInputFiles({ name: 'hello.wav', mimeType: 'audio/wav', buffer })
      await page.getByRole('button', { name: 'Send answer' }).click()
    }
    await send(Buffer.concat([wav(), Buffer.alloc(30 * MB)]))
    await expect(page.getByText('This recording is too large.')).toBeVisible()
    await send(wav())
    await expect(page.getByRole('heading', { name: 'Your recording is sent' })).toBeVisible()
    await expect(page.locator('audio')).toBeVisible()
  })
})
