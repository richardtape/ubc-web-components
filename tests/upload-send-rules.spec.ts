// The rules of time in src/send-file.ts, in Node: a stand-in for XMLHttpRequest, and a clock that only the test moves. No browser.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { expect, test as base } from '@playwright/test'
import type { Sent } from '../src/send-file.ts'

type Module = typeof import('../src/send-file.ts')
const code = stripTypeScriptTypes(readFileSync(new URL('../src/send-file.ts', import.meta.url), 'utf8')).replace(
  /^export /gm,
  '',
)

/** The module with stand-ins of its own. The globals stay, because Playwright has timers too. */
function load(clock: Clock): Module {
  const own = {
    document: { baseURI: 'http://class.test/lab' },
    self: { origin: 'http://class.test' },
    XMLHttpRequest: Request,
    setTimeout: clock.set,
    clearTimeout: clock.clear,
    Date: { now: () => clock.now },
  }
  return new Function(...Object.keys(own), `${code}\nreturn { sendFile, removeFile }`)(...Object.values(own)) as Module
}

class Request {
  static last: Request
  upload: { onprogress: ((event: { loaded: number; total: number }) => void) | null; onload: (() => void) | null } = {
    onprogress: null,
    onload: null,
  }
  onreadystatechange: (() => void) | null = null
  onloadend: (() => void) | null = null
  readyState = 1
  status = 0
  responseURL = ''
  responseText = ''
  aborted = false
  constructor() {
    Request.last = this
  }
  open() {}
  setRequestHeader() {}
  send() {}
  progress(loaded: number, total = 100) {
    this.upload.onprogress?.({ loaded, total })
  }
  head(status: number, url = 'http://class.test/files') {
    Object.assign(this, { readyState: 2, status, responseURL: url })
    this.onreadystatechange?.()
  }
  body(text: string) {
    Object.assign(this, { readyState: 4, responseText: text })
    this.onloadend?.()
  }
  /** The line breaks. The browser then takes the status away. */
  fail() {
    Object.assign(this, { status: 0, responseURL: '' })
    this.body('')
  }
  abort() {
    this.aborted = true
    this.fail()
  }
}

/** A clock. Time goes with `pass`. In `sleep` it jumps, and the timers fire after it, as on a phone that wakes. */
class Clock {
  now = 0
  timers = new Map<number, { at: number; run: () => void }>()
  #id = 0
  set = (run: () => void, ms: number) => (this.timers.set(++this.#id, { at: this.now + ms, run }), this.#id)
  clear = (id: number) => void this.timers.delete(id)
  #fire(until: number, jumped: boolean) {
    for (;;) {
      const [id, timer] =
        [...this.timers].filter(([, { at }]) => at <= until).sort(([, a], [, b]) => a.at - b.at)[0] ?? []
      if (!timer) return
      this.timers.delete(id!)
      if (!jumped) this.now = timer.at
      timer.run()
    }
  }
  pass(ms: number) {
    const end = this.now + ms
    this.#fire(end, false)
    this.now = end
  }
  sleep(ms: number) {
    this.now += ms
    this.#fire(this.now, true)
  }
}

type Sending = { request: Request; percents: number[]; stop: AbortController; result(): Promise<Sent | undefined> }
const test = base.extend<{ clock: Clock; module: Module; start: (onProgress?: (percent: number) => void) => Sending }>({
  clock: async ({}, use) => use(new Clock()),
  module: async ({ clock }, use) => use(load(clock)),
  start: async ({ module }, use) => {
    await use((onProgress) => {
      const percents: number[] = []
      const stop = new AbortController()
      let result: Sent | undefined
      const options = {
        to: '/files',
        fields: [],
        name: 'file',
        file: new File(['x'], 'x.pdf'),
        id: 'a1',
        signal: stop.signal,
      }
      void module
        .sendFile({ ...options, onProgress: onProgress ?? ((percent) => percents.push(percent)) })
        .then((sent) => {
          result = sent
        })
      return {
        request: Request.last,
        percents,
        stop,
        result: async () => {
          for (let turn = 0; turn < 9; turn++) await Promise.resolve()
          return result
        },
      }
    })
  },
})
const lost = { ok: false, why: 'lost' }

test('30 s without progress is lost, also before the first byte', async ({ clock, start }) => {
  const { request, result } = start()
  clock.pass(29_999)
  expect(await result()).toBeUndefined()
  clock.pass(1)
  expect(request.aborted).toBe(true)
  expect(await result()).toEqual(lost)

  const second = start()
  clock.pass(20_000)
  second.request.progress(40)
  clock.pass(20_000)
  second.request.progress(40) // the same number again is no progress
  clock.pass(10_000)
  expect(await second.result()).toEqual(lost)
  expect(clock.timers.size).toBe(0)
})

test('a browser that starts again by itself makes progress, and the percent never goes back', async ({
  clock,
  start,
}) => {
  const { request, percents, result } = start()
  for (const loaded of [90, 10, 20, 60]) {
    request.progress(loaded)
    clock.pass(20_000)
  }
  expect(request.aborted).toBe(false)
  expect(percents).toEqual([90])
  request.progress(95)
  request.head(201)
  expect(await result()).toEqual({ ok: true })
  expect(percents).toEqual([90, 95, 100])
})

for (const [how, finish] of [
  ['loaded is total', (request: Request) => request.progress(100)],
  [
    'load, when the total is not known',
    (request: Request) => {
      request.progress(100, 0)
      request.upload.onload!()
    },
  ],
] as const) {
  test(`after the last byte the server has 90 s: ${how}`, async ({ clock, start }) => {
    const { request, result } = start()
    request.progress(50)
    clock.pass(29_000)
    finish(request)
    clock.pass(89_999)
    expect(await result()).toBeUndefined()
    clock.pass(1)
    expect(await result()).toEqual(lost)
  })
}

test('a browser that starts again after the last byte has 30 s again', async ({ clock, start }) => {
  const { request, result } = start()
  request.progress(100)
  request.progress(10)
  clock.pass(30_000)
  expect(await result()).toEqual(lost)
})

test('a small file with no progress event ends at 100', async ({ start }) => {
  const { request, percents, result } = start()
  request.head(201)
  expect(await result()).toEqual({ ok: true })
  expect(percents).toEqual([100])
  expect(request.aborted).toBe(false)
})

test('a 413 counts from its head: the line breaks, or its page never ends', async ({ clock, start }) => {
  const cut = start()
  cut.request.head(413)
  cut.request.fail()
  expect(await cut.result()).toEqual({ ok: false, why: 'large' })

  const slow = start()
  clock.pass(20_000)
  slow.request.head(413) // its words have 30 s from here
  clock.pass(29_999)
  expect(await slow.result()).toBeUndefined()
  clock.pass(1)
  expect(await slow.result()).toEqual({ ok: false, why: 'large' })

  // The person stopped it, so there is no answer to show.
  const stopped = start()
  stopped.request.head(413)
  stopped.stop.abort()
  expect(await stopped.result()).toEqual(lost)

  const elsewhere = start()
  elsewhere.request.head(413, 'http://class.test/sign-in')
  expect(await elsewhere.result()).toEqual({ ok: false, why: 'server' })
})

test('an answer with no words for the person ends at its head, and its page is not read', async ({ start }) => {
  for (const status of [200, 500]) {
    const { request, result } = start()
    request.head(status)
    expect(await result()).toEqual({ ok: false, why: 'server' })
    expect(request.aborted).toBe(true)
  }
})

test('words have at most 300 letters', async ({ start }) => {
  const { request, result } = start()
  request.head(422)
  request.body(JSON.stringify({ error: 'a'.repeat(5000) }))
  expect(await result()).toEqual({ ok: false, why: 'server', words: 'a'.repeat(300) })
})

test('a phone that slept gives the news 5 s, once', async ({ clock, start }) => {
  const woke = start()
  clock.sleep(600_000)
  expect(woke.request.aborted).toBe(false)
  woke.request.head(201)
  expect(await woke.result()).toEqual({ ok: true })

  const silent = start()
  clock.sleep(600_000)
  clock.sleep(60_000) // a tab in the background fires late each time
  expect(await silent.result()).toEqual(lost)
})

test('after the end, a late event does nothing', async ({ clock, start }) => {
  const { request, percents, result } = start()
  request.progress(50)
  request.fail()
  expect(await result()).toEqual(lost)
  request.progress(60)
  expect(percents).toEqual([50])
  expect(clock.timers.size).toBe(0)
})

test('an error in onProgress does not stop the answer', async ({ start }) => {
  const { request, result } = start(() => {
    throw new Error('of the app')
  })
  expect(() => request.head(201)).toThrow('of the app')
  expect(await result()).toEqual({ ok: true })
})

test('removeFile waits as long, and is true for 204', async ({ clock, module }) => {
  const ask = () => module.removeFile({ to: '/files', fields: [], id: 'a1', signal: new AbortController().signal })
  const good = ask()
  Request.last.head(204)
  expect(await good).toBe(true)
  const silent = ask()
  Request.last.upload.onload!()
  clock.pass(90_000)
  expect(await silent).toBe(false)
})
