import { expect, test, type Frame, type Page } from '@playwright/test'
import type { Microphone, MicProblem } from '../src/microphone.ts'
import type { Player } from '../src/play.ts'
import { serveLocal } from './local.ts'
import { open } from './open.ts'
import { background, listen } from './pages.ts'

// No test opens a real microphone. Chromium and Firefox have a pretend one. The test browser of WebKit has none, so there
// `getUserMedia` gives a real stream from an oscillator.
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

type Tools = {
  openMicrophone: typeof import('../src/microphone.ts').openMicrophone
  makePlayer: typeof import('../src/play.ts').makePlayer
  /** Opens a microphone that must work. */
  mic(options?: { maxSeconds?: number; signal?: AbortSignal }): Promise<Microphone>
  wait(ms: number): Promise<void>
  /** Waits until it is true, for 5 s at most. A sound output of a computer can take half a second to start, so no test gives it a fixed time. */
  until(isTrue: () => boolean): Promise<void>
  states(): string[]
  /** Each stream that the browser gave, and each AudioContext of the page. */
  streams: MediaStream[]
  contexts: AudioContext[]
  one: Microphone
  player: Player
}
declare global {
  interface Window {
    t: Tools
  }
}

let server: Awaited<ReturnType<typeof serveLocal>>
test.beforeAll(async () => {
  server = await serveLocal({ '/': '<main>Words</main>', '/in': 'Words' })
  server.pages['/frames'] =
    `<iframe name="shut" src="${server.other}/in"></iframe><iframe name="allowed" allow="microphone" src="${server.other}/in"></iframe>`
})
test.afterAll(() => server.stop())

test.beforeEach(async ({ page, browserName }) => {
  await page.addInitScript((standIn) => {
    const t = (window.t = { streams: [], contexts: [] } as unknown as Tools)
    const Real = window.AudioContext
    window.AudioContext = class extends Real {
      constructor() {
        super()
        t.contexts.push(this)
      }
    }
    if (!navigator.mediaDevices) return
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    // On the prototype: WebKit can make a new `navigator.mediaDevices`, and a stand-in on the old one is gone.
    MediaDevices.prototype.getUserMedia = async (asked) => {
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
      t.streams.push(stream)
      return stream
    }
  }, browserName === 'webkit')
})

/** Puts the two modules in a page or a frame. */
const load = (page: Page | Frame) =>
  page.evaluate(async () => {
    const { openMicrophone } = await import('/src/microphone.ts' as string)
    const { makePlayer } = await import('/src/play.ts' as string)
    Object.assign(window.t, {
      openMicrophone,
      makePlayer,
      mic: async (options = {}) => {
        const mic = await window.t.openMicrophone({ maxSeconds: 60, name: 'morning', ...options })
        if (typeof mic === 'string') throw new Error(mic)
        return mic
      },
      wait: (ms) => new Promise((done) => setTimeout(done, ms)),
      until: async (isTrue) => {
        for (let waited = 0; !isTrue() && waited < 5000; waited += 20) await window.t.wait(20)
      },
      states: () => window.t.streams.flatMap((stream) => stream.getTracks()).map((track) => track.readyState),
    } satisfies Partial<Tools>)
  })
const start = async (page: Page) => {
  await page.goto(server.url)
  await page.locator('main').click() // a person presses before a page may play
  await load(page)
}

test('a person records, and listens to it, under the strict policy', async ({ page }) => {
  const said = listen(page)
  await start(page)
  await page.evaluate(async () => {
    window.t.one = await window.t.mic()
  })
  await expect.poll(() => page.evaluate(() => window.t.one.level()), { intervals: [20] }).toBeGreaterThan(0.05)
  const heard = await page.evaluate(async () => {
    const { t } = window
    const { one } = t
    new AudioContext().createMediaStreamSource(one.stream) // as ubc-speak listens
    await t.wait(1500)
    const [level, live] = [one.level(), t.states()]
    const [{ file, seconds }, again] = await Promise.all([one.stop(), one.stop()])
    const after = { states: t.states(), why: await one.ended, level: one.level(), still: one.seconds() === seconds }
    const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await file.arrayBuffer())
    const player = await t.makePlayer(file)
    const playing = player.play()
    await t.until(() => player.at() > 0.2)
    const at = player.at()
    await playing
    return {
      level,
      live,
      seconds,
      name: file.name,
      type: file.type,
      same: again.file === file,
      after,
      at,
      end: player.at(),
      length: player.seconds,
      loudest: sound.getChannelData(0).reduce((most, x) => Math.max(most, x), 0),
    }
  })
  expect(heard.level).toBeLessThanOrEqual(1)
  expect(heard.live).toEqual(['live'])
  expect(heard.after).toEqual({ states: ['ended'], why: 'stopped', level: 0, still: true })
  expect(heard.same).toBe(true)
  expect(`${heard.name} ${heard.type}`).toMatch(/^morning\.(m4a audio\/mp4|webm audio\/webm|ogg audio\/ogg)$/)
  expect(heard.seconds).toBeGreaterThan(1.4)
  expect(Math.abs(heard.length - heard.seconds)).toBeLessThan(0.6)
  expect(heard.loudest).toBeGreaterThan(0.05) // it is not silence
  expect(heard.at).toBeGreaterThan(0.2)
  expect(heard.at).toBeLessThan(heard.length)
  expect(heard.end).toBe(heard.length)
  expect(said).toEqual([])
})

test('it says why it cannot record', async ({ page }) => {
  await start(page)
  const found = await page.evaluate(async () => {
    const { t } = window
    const ask = () => t.openMicrophone({ maxSeconds: 60, name: 'a' })
    const found: Record<string, unknown> = {}
    for (const name of ['NotAllowedError', 'NotFoundError', 'NotReadableError']) {
      MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('', name))
      found[name] = await ask()
    }
    Reflect.deleteProperty(window, 'MediaRecorder')
    found['no MediaRecorder'] = await ask()
    return found
  })
  expect(found).toEqual({
    NotAllowedError: 'refused',
    NotFoundError: 'none',
    NotReadableError: 'busy',
    'no MediaRecorder': 'cannot',
  } satisfies Record<string, MicProblem>)

  await open(page, 'examples/app/smallest.html') // this page is not secure
  await load(page)
  expect(await page.evaluate(() => window.t.openMicrophone({ maxSeconds: 60, name: 'a' }))).toBe('insecure')
})

test('a frame with no allow="microphone" is not the fault of the person', async ({ page, browserName }) => {
  await page.goto(`${server.url}/frames`)
  const ask = async (name: string, refuse: boolean) => {
    const frame = page.frame(name)!
    await load(frame)
    return frame.evaluate(async (refuse) => {
      if (refuse) MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
      return window.t.openMicrophone({ maxSeconds: 60, name: 'a' })
    }, refuse)
  }
  expect(await ask('shut', browserName === 'webkit')).toBe('frame') // the others refuse by themselves
  expect(await ask('allowed', true)).toBe('refused')
})

test('the microphone goes off when a person drops it, or leaves', async ({ page }) => {
  await start(page)
  const found = await page.evaluate(async () => {
    const { t } = window
    const dropped = await t.mic()
    dropped.drop()
    const drop = [t.states(), await dropped.ended, (await dropped.stop()).file.size]

    const leave = new AbortController()
    const left = await t.mic({ signal: leave.signal })
    leave.abort()
    const abort = [t.states(), await left.ended]

    // The person leaves while the browser still asks. The stream comes later.
    const give = navigator.mediaDevices.getUserMedia
    let allow = () => {}
    MediaDevices.prototype.getUserMedia = async (asked) => {
      await new Promise<void>((done) => {
        allow = done
      })
      return give.call(navigator.mediaDevices, asked)
    }
    const early = new AbortController()
    const asking = t.mic({ signal: early.signal }).then(
      () => 'opened',
      (error) => error.name,
    )
    early.abort()
    const answer = await asking
    allow()
    while (t.streams.length < 3) await t.wait(10)
    await t.wait(0)
    return { drop, abort, asking: [t.states(), answer] }
  })
  expect(found).toEqual({
    drop: [['ended'], 'dropped', 0],
    abort: [['ended', 'ended'], 'dropped'],
    asking: [['ended', 'ended', 'ended'], 'AbortError'],
  })
})

// A track that ends, as when headphones go away. A track that goes quiet, as when a phone rings. The test sends the event itself.
for (const why of ['limit', 'ended', 'mute'] as const)
  test(`nothing is lost: ${why}`, async ({ page }) => {
    await start(page)
    const found = await page.evaluate(async (why) => {
      const { t } = window
      const mic = await t.mic({ maxSeconds: why === 'limit' ? 1 : 60 })
      if (why !== 'limit') {
        await t.wait(1000)
        const track = mic.stream.getTracks()[0]!
        if (why === 'ended') track.stop()
        track.dispatchEvent(new Event(why))
      }
      const reason = await mic.ended
      const states = t.states()
      await t.wait(200) // the person presses a moment later
      const { file, seconds } = await mic.stop()
      return { reason, states, seconds, length: (await t.makePlayer(file)).seconds }
    }, why)
    expect(found).toMatchObject({ reason: why === 'limit' ? 'limit' : 'lost', states: ['ended'] })
    expect(found.seconds).toBeGreaterThanOrEqual(why === 'limit' ? 1 : 0.9)
    expect(found.seconds).toBeLessThan(1.2)
    expect(found.length).toBeGreaterThan(0.5)
  })

test('a press by accident gives a short recording, and no error', async ({ page }) => {
  await start(page)
  const found = await page.evaluate(async () => {
    const { file, seconds } = await (await window.t.mic()).stop()
    return { isFile: file instanceof File, seconds, states: window.t.states() }
  })
  expect(found).toMatchObject({ isFile: true, states: ['ended'] })
  expect(found.seconds).toBeLessThan(1)
})

test('a person stops the sound, and goes on from there. No sound stays open', async ({ page }) => {
  await start(page)
  const found = await page.evaluate(async () => {
    const { t } = window
    const mic = await t.mic()
    await t.wait(1500)
    const player = await t.makePlayer((await mic.stop()).file)
    let ended = false
    const first = player.play().then(() => {
      ended = true
    })
    await t.until(() => player.at() > 0.1)
    const early = ended
    player.pause()
    await first
    const paused = player.at()
    await t.wait(200)
    const still = player.at() === paused
    const second = player.play()
    const onward = player.at()
    await second
    void player.play()
    const again = player.at()
    void player.play(1)
    const from = player.at()
    player.pause()
    const broken = await t.makePlayer(new Blob(['no sound'])).then(
      () => 'a player',
      () => 'an error',
    )
    await t.wait(100)
    return {
      early,
      paused,
      still,
      onward: onward - paused,
      again,
      from,
      broken,
      contexts: t.contexts.map((context) => context.state),
    }
  })
  expect(found.early).toBe(false)
  expect(found.paused).toBeGreaterThan(0.1)
  expect(found).toMatchObject({ still: true, broken: 'an error' })
  expect(found.onward).toBeCloseTo(0, 1)
  expect(found.again).toBeCloseTo(0, 1)
  expect(found.from).toBeCloseTo(1, 1)
  expect(new Set(found.contexts)).toEqual(new Set(['closed']))
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true }) // the pointer is then coarse, in each browser

  test('a locked phone ends the recording, and keeps it', async ({ page }) => {
    await start(page)
    await page.evaluate(async () => {
      window.t.one = await window.t.mic()
      await window.t.wait(1000)
    })
    await background(page, true)
    expect(await page.evaluate(() => window.t.states())).toEqual(['ended'])
    await background(page, false)
    const found = await page.evaluate(async () => {
      const { one, makePlayer } = window.t
      const { file, seconds } = await one.stop()
      const player = await makePlayer(file)
      await player.play()
      return { why: await one.ended, seconds, length: player.seconds, played: player.at() }
    })
    expect(found.why).toBe('lost')
    expect(found.seconds).toBeGreaterThan(0.9)
    expect(found.length).toBeGreaterThan(0.5)
    expect(found.played).toBe(found.length)
  })

  test('a microphone that comes when the phone is locked goes off at once', async ({ page }) => {
    await start(page)
    await background(page, true)
    expect(
      await page.evaluate(async () => {
        const mic = await window.t.mic()
        return { states: window.t.states(), why: await Promise.race([mic.ended, window.t.wait(500)]) }
      }),
    ).toEqual({ states: ['ended'], why: 'lost' })
  })
})

test('on a laptop, the recording goes on behind another tab', async ({ page }) => {
  await start(page)
  await page.evaluate(async () => {
    window.t.one = await window.t.mic()
  })
  await background(page, true)
  expect(
    await page.evaluate(async () => {
      await window.t.wait(300)
      return { states: window.t.states(), seconds: window.t.one.seconds() > 0.25 }
    }),
  ).toEqual({ states: ['live'], seconds: true })
})
