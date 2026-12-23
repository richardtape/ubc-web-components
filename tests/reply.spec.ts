import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer, ServerResponse, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { startReply, type Reply } from '../src/reply.ts'
import { policy } from './open.ts'

const root = new URL('../', import.meta.url)
const cut = 'This reply was cut off. It is not complete.'
const stopped = 'You stopped this reply. It is not complete.'
const failed = 'We could not get a reply. Your message is still here.'
const type = { 'content-type': 'application/x-ndjson' }

type Answer = (request: IncomingMessage, response: ServerResponse) => unknown
/** What the page heard, in order: each call as `[name, value]`, and then `['end', how it ended]`. */
type Heard = [string, unknown?][]
type Test = { heard: Heard; stop: AbortController; ended?: boolean }

const open: (() => void)[] = []
test.afterEach(() => { for (const close of open.splice(0)) close() })

/** A real server on a free port. It has an empty page and the modules of src/, and it answers a POST as the test says. */
async function serve(answer: Answer) {
  const server = createServer(async (request, response) => {
    if (request.method === 'POST') {
      request.resume()
      return answer(request, response)
    }
    const module = /^\/src\/[\w-]+\.ts$/.test(request.url!)
    const body = module ? stripTypeScriptTypes((await readFile(new URL(`.${request.url}`, root))).toString()) : '<!doctype html><html lang="en"><title>Test</title>'
    response.writeHead(200, { 'content-type': module ? 'text/javascript' : 'text/html', 'content-security-policy': policy }).end(body)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  open.push(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
}

/** Sends a question from the page and reads the answer. With `pieces`, the page makes the answer itself, from these pieces of bytes. */
async function ask(page: Page, pieces?: number[][]) {
  await page.evaluate(async (pieces) => {
    const { readReply } = await import('/src/read-reply.ts' as string) as typeof import('../src/read-reply.ts')
    const test: Test = { heard: [], stop: new AbortController() }
    ;(window as unknown as { test: Test }).test = test
    const hear = (name: string) => (value?: unknown) => { test.heard.push(value === undefined ? [name] : [name, value]) }
    const waiting = pieces?.map((piece) => new Uint8Array(piece))
    const made = waiting && new Response(new ReadableStream({
      pull(to) {
        const piece = waiting.shift()
        if (piece) to.enqueue(piece)
        else to.close()
      },
    }), { headers: { 'content-type': 'application/x-ndjson' } })
    void readReply(made ?? fetch('/chat', { method: 'POST', signal: test.stop.signal }), test.stop, {
      accepted: hear('accepted'), ids: hear('ids'), lang: hear('lang'), source: hear('source'), words: hear('words'), warn: hear('warn'),
    }).then((end) => { hear('end')(end); test.ended = true })
  }, pieces)
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as { test: Test }).test.heard)
const pressStop = (page: Page) => page.evaluate(() => (window as unknown as { test: Test }).test.stop.abort())
async function ended(page: Page) {
  await page.waitForFunction(() => (window as unknown as { test?: Test }).test?.ended)
  return heard(page)
}
/** All that the page heard about one answer. */
async function hear(page: Page, answer: Answer) {
  await page.goto(await serve(answer))
  await ask(page)
  return ended(page)
}
const end = (all: Heard) => all.at(-1)![1]
const words = (all: Heard) => all.filter(([name]) => name === 'words').map(([, value]) => value).join('')
const warnings = (all: Heard) => all.filter(([name]) => name === 'warn').map(([, value]) => value as string)
const lines = (...all: unknown[]) => all.map((line) => `${typeof line === 'string' ? line : JSON.stringify(line)}\n`).join('')
const send = (text: string): Answer => (_, response) => { response.writeHead(200, type).end(text) }

/** Runs `use` with a reply that a real browser or client asked for. It gives what the client got. */
async function talk(use: (reply: Reply, response: ServerResponse) => unknown, o?: Parameters<typeof startReply>[1]) {
  let fault: unknown
  const url = await serve(async (_, response) => {
    try { await use(startReply(response, o), response) } catch (error) { fault = error; response.destroy() }
  })
  const response = await fetch(url, { method: 'POST' })
  const text = await response.text()
  if (fault) throw fault
  return { response, lines: text.trimEnd().split('\n').map((line) => JSON.parse(line)) }
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
/** Collects what `run` writes with console.warn. */
async function warned(run: () => unknown) {
  const all: string[] = []
  const { warn } = console
  console.warn = (...parts) => { all.push(parts.join(' ')) }
  try { await run() } finally { console.warn = warn }
  return all
}

test.describe('the server and the browser together', () => {
  test('a whole reply: ids, language, sources and words, in order, and done', async ({ page }) => {
    const source = { id: 'week3', title: 'Week 3 notes', by: 'Ada Lee', href: '/notes/3', known: true, places: [{ page: '14', quote: 'Ice reflects sunlight.', checked: true }] }
    let saved: unknown
    const all = await hear(page, (_, response) => {
      const reply = startReply(response, { ids: { sent: 'm1', reply: 'm2' }, lang: 'fr' })
      reply.source(source)
      for (const piece of ['La glace ', 'réfléchit ', '\ud83c', '\udf0a', '\n"\\u0041"']) reply.add(piece)
      saved = [reply.end(), reply.text]
    })
    expect(all.filter(([name]) => name !== 'words')).toEqual([['accepted'], ['ids', { sent: 'm1', reply: 'm2' }], ['lang', 'fr'], ['source', source], ['end', { state: 'done' }]])
    expect(words(all)).toBe('La glace réfléchit 🌊\n"\\u0041"')
    expect(saved).toEqual(['done', words(all)])
  })

  test('Stop: the signal of the server aborts within 1 s, add() throws, and text holds the words so far', async ({ page }) => {
    let reply!: Reply
    await page.goto(await serve((_, response) => { reply = startReply(response); reply.add('Ice reflects ') }))
    await ask(page)
    await expect.poll(async () => words(await heard(page))).toBe('Ice reflects ')
    const left = new Promise<number>((done) => reply.signal.addEventListener('abort', () => done(Date.now())))
    const pressed = Date.now()
    await pressStop(page)
    expect((await left) - pressed).toBeLessThan(1000)
    expect(() => reply.add('sunlight.')).toThrow(expect.objectContaining({ name: 'AbortError' }))
    expect(reply.text).toBe('Ice reflects ')
    expect(end(await ended(page))).toEqual({ state: 'stopped', say: stopped })
    // A model can end with no error after the stop. Its words are only a part, so the server never calls them done.
    expect(reply.end()).toBe('stopped')
    reply.fail()
    expect(reply.end()).toBe('stopped')
  })

  test('a person who closes the page also stops the model', async ({ page }) => {
    let reply!: Reply
    await page.goto(await serve((_, response) => { reply = startReply(response); reply.add('Ice') }))
    await ask(page)
    await expect.poll(async () => words(await heard(page))).toBe('Ice')
    await page.close()
    await expect.poll(() => reply.signal.aborted).toBe(true)
  })

  test('a server that throws after 20 words, and one that only calls res.end(): both are cut', async ({ page }) => {
    for (const stop of [(response: ServerResponse) => response.destroy(), (response: ServerResponse) => response.end()]) {
      const all = await hear(page, async (_, response) => {
        const reply = startReply(response)
        for (let i = 0; i < 20; i++) reply.add('word ')
        await wait(100)
        stop(response)
      })
      expect(words(all)).toBe('word '.repeat(20))
      expect(end(all)).toEqual({ state: 'cut', say: cut })
    }
  })

  test('10,000 pieces, faster than the network takes them: each word arrives, in order', async ({ page }) => {
    const all = await hear(page, (_, response) => {
      const reply = startReply(response)
      for (let i = 0; i < 10_000; i++) reply.add(`${i} ${'x'.repeat(200)} `)
      // The browser is behind here, and the words wait in Node.
      expect(response.writableNeedDrain).toBe(true)
      reply.end()
    })
    expect(words(all)).toBe(Array.from({ length: 10_000 }, (_, i) => `${i} ${'x'.repeat(200)} `).join(''))
    expect(end(all)).toEqual({ state: 'done' })
  })

  test('a fault in the page that reads is not hidden, and it stops the model', async ({ page }) => {
    let reply!: Reply
    await page.goto(await serve((_, response) => { reply = startReply(response); reply.add('Ice') }))
    const fault = await page.evaluate(async () => {
      const { readReply } = await import('/src/read-reply.ts' as string) as typeof import('../src/read-reply.ts')
      const stop = new AbortController()
      return readReply(fetch('/chat', { method: 'POST', signal: stop.signal }), stop, { words() { throw new Error('a fault') }, warn() {} }).catch((error: Error) => error.message)
    })
    expect(fault).toBe('a fault')
    await expect.poll(() => reply.signal.aborted).toBe(true)
  })
})

test.describe('how a reply ends, with the exact words', () => {
  const rows: [string, Answer, unknown][] = [
    ['the server says cut', send(lines({ add: 'Ice' }, { end: 'cut' })), { state: 'cut', say: cut }],
    ['no last line after some words', send(lines({ add: 'Ice' })), { state: 'cut', say: cut }],
    ['a last line that is itself cut', send(`${lines({ add: 'Ice' })}{"end":"do`), { state: 'cut', say: cut }],
    ['a last line with no line end', send(`${lines({ add: 'Ice' })}{"end":"done"}`), { state: 'done' }],
    ['no last line and no words', send(''), { state: 'failed', say: failed }],
    ['done with no words', send(lines({ end: 'done' })), { state: 'failed', say: failed }],
    ['cut with only spaces', send(lines({ add: ' \n' }, { end: 'cut' })), { state: 'failed', say: failed }],
    ['fail()', (_, response) => startReply(response).fail(), { state: 'failed', say: failed }],
    ['fail() after some words', (_, response) => { const reply = startReply(response); reply.add('Ice'); reply.fail() }, { state: 'failed', say: failed }],
    ['fail() with words of the server', (_, response) => startReply(response).fail('The model is <img src=x onerror=alert(1)> resting.'), { state: 'failed', say: 'The model is <img src=x onerror=alert(1)> resting.' }],
    ['fail() with only spaces', (_, response) => startReply(response).fail('  '), { state: 'failed', say: failed }],
    ['no answer at all', (request) => request.socket.destroy(), { state: 'failed', say: failed }],
    ['500', (_, response) => response.writeHead(500, type).end(lines({ add: 'Ice' }, { end: 'done' })), { state: 'failed', say: failed }],
    ['503', (_, response) => response.writeHead(503).end(), { state: 'failed', say: failed }],
    ['404', (_, response) => response.writeHead(404).end(), { state: 'failed', say: failed }],
    ['401', (_, response) => response.writeHead(401).end(), { state: 'failed', say: 'You are signed out, or you may not use this. Sign in, and try again.' }],
    ['403', (_, response) => response.writeHead(403).end(), { state: 'failed', say: 'You are signed out, or you may not use this. Sign in, and try again.' }],
    ['413', (_, response) => response.writeHead(413).end(), { state: 'failed', say: 'Your message is too long. Make it shorter.' }],
    ['429', (_, response) => response.writeHead(429).end(), { state: 'failed', say: 'Many people are asking now. Wait a minute, then try again.' }],
    ['204, as a chat between people answers', (_, response) => response.writeHead(204).end(), { state: 'none' }],
  ]
  for (const [what, answer, how] of rows)
    test(what, async ({ page }) => {
      const all = await hear(page, answer)
      expect(end(all)).toEqual(how)
      expect(warnings(all)).toEqual([])
      // The message is accepted when a good answer starts, and never with a bad status.
      expect(all.some(([name]) => name === 'accepted')).toBe(!/^(4|5|no answer)/.test(what))
    })

  test('another content type fails and warns, and the message is not accepted', async ({ page }) => {
    const all = await hear(page, (_, response) => response.writeHead(200, { 'content-type': 'text/html' }).end('<h1>Sign in</h1>'))
    expect(all).toEqual([['warn', expect.stringContaining('text/html')], ['end', { state: 'failed', say: failed }]])
  })

  test('an answer that we do not read, and that goes on, is aborted', async ({ page }) => {
    for (const [status, type] of [[200, 'text/event-stream'], [500, 'text/html']] as const) {
      let left = false
      await hear(page, (_, response) => { response.on('close', () => { left = true }).writeHead(status, { 'content-type': type }).write('data: Ice') })
      await expect.poll(() => left).toBe(true)
    }
  })

  test('the content type can have a charset and capitals', async ({ page }) => {
    expect(end(await hear(page, (_, response) => response.writeHead(200, { 'content-type': 'Application/X-NDJSON; charset=utf-8' }).end(lines({ add: 'Ice' }, { end: 'done' }))))).toEqual({ state: 'done' })
  })

  test('nothing after the last line counts, and the reader does not wait for the connection to close', async ({ page }) => {
    const all = await hear(page, (_, response) => { response.writeHead(200, type).write(lines({ add: 'Ice' }, { end: 'done' }, { add: ' and more' }, { end: 'failed' })) })
    expect(all).toEqual([['accepted'], ['words', 'Ice'], ['end', { state: 'done' }]])
  })
})

test.describe('silence', () => {
  /** The browser runs on a false clock. `sent` is a request that the server has. */
  async function start(page: Page, answer: Answer) {
    let left = false
    const url = await serve((request, response) => { response.on('close', () => { left = true }); return answer(request, response) })
    await page.clock.install()
    await page.goto(url)
    await ask(page)
    return () => left
  }

  test('60 s after some words: cut, and the request is aborted. A {} starts the 60 s again', async ({ page }) => {
    let response!: ServerResponse
    const left = await start(page, (_, to) => { response = to; to.writeHead(200, type).write(lines({ add: 'Ice' })) })
    await expect.poll(async () => words(await heard(page))).toBe('Ice')
    await page.clock.runFor(50_000)
    // The page hears nothing of a {}, so words of a second line show that it came.
    response.write(lines({}, { add: '.' }))
    await expect.poll(async () => words(await heard(page))).toBe('Ice.')
    await page.clock.runFor(59_000)
    expect(left()).toBe(false)
    expect((await heard(page)).at(-1)![0]).toBe('words')
    await page.clock.runFor(1_000)
    expect(end(await ended(page))).toEqual({ state: 'cut', say: cut })
    await expect.poll(left).toBe(true)
  })

  test('a {} alone starts the 60 s again', async ({ page }) => {
    let response!: ServerResponse
    await start(page, (_, to) => { response = to; to.writeHead(200, type).write(lines({ add: 'Ice' })) })
    await expect.poll(async () => words(await heard(page))).toBe('Ice')
    await page.clock.runFor(50_000)
    response.write(lines({}))
    await wait(500) // the page has no sign for it
    await page.clock.runFor(50_000)
    expect((await heard(page)).at(-1)![0]).toBe('words')
  })

  test('60 s with no answer, or with an answer and no words: failed, and the request is aborted', async ({ page }) => {
    for (const answer of [() => {}, (_: unknown, response: ServerResponse) => { startReply(response) }]) {
      const left = await start(page, answer)
      if (answer.length) await expect.poll(async () => (await heard(page)).length).toBe(1)
      await page.clock.runFor(60_000)
      expect(end(await ended(page))).toEqual({ state: 'failed', say: failed })
      await expect.poll(left).toBe(true)
    }
  })

  test('Stop before the answer starts', async ({ page }) => {
    const left = await start(page, () => {})
    await pressStop(page)
    expect(await ended(page)).toEqual([['end', { state: 'stopped', say: stopped }]])
    await expect.poll(left).toBe(true)
  })
})

test.describe('what arrives', () => {
  const text = 'Été 🌊 "quoted" \\ back\nline \u2028 日本語'
  const wire = Buffer.from(lines({ ids: { sent: 'a', reply: 'b' } }, { add: text }, `{"add":"\\ud83c\\udf0a \\u00e9"}`, {}, { end: 'done' }))

  test('lines cut in the middle of a character, of a line and of an escape are read right', async ({ page }) => {
    await page.goto(await serve(() => {}))
    const bytes = [...wire]
    const ways = [bytes.map((byte) => [byte]), [bytes], ...[2, 3, 7].map((size) => Array.from({ length: Math.ceil(bytes.length / size) }, (_, i) => bytes.slice(i * size, (i + 1) * size)))]
    for (const pieces of ways) {
      await ask(page, pieces)
      const all = await ended(page)
      expect(words(all)).toBe(`${text}🌊 é`)
      expect(all.filter(([name]) => name !== 'words')).toEqual([['accepted'], ['ids', { sent: 'a', reply: 'b' }], ['end', { state: 'done' }]])
    }
  })

  test('Stop also ends a reply that has no request of ours', async ({ page }) => {
    await page.goto(await serve(() => {}))
    const how = await page.evaluate(async () => {
      const { readReply } = await import('/src/read-reply.ts' as string) as typeof import('../src/read-reply.ts')
      const stop = new AbortController()
      const got: string[] = []
      const encoder = new TextEncoder()
      const body = new ReadableStream({ start: (to) => to.enqueue(encoder.encode('{"add":"a"}\n{"add":"b"}\n')) })
      const how = await readReply(new Response(body, { headers: { 'content-type': 'application/x-ndjson' } }), stop, {
        words(words) { got.push(words); stop.abort() }, warn() {},
      })
      return [how.state, got]
    })
    expect(how).toEqual(['stopped', ['a']])
  })

  test('something that is not a response fails and warns', async ({ page }) => {
    await page.goto(await serve(() => {}))
    const all = await page.evaluate(async () => {
      const { readReply } = await import('/src/read-reply.ts' as string) as typeof import('../src/read-reply.ts')
      const used = new Response('{}\n', { headers: { 'content-type': 'application/x-ndjson' } })
      await used.text()
      const all: unknown[] = []
      for (const wrong of [undefined, { text: 'Ice' }, used]) {
        const warnings: string[] = []
        const { state } = await readReply(wrong as Response, new AbortController(), { words() {}, warn: (message) => { warnings.push(message) } })
        all.push([state, warnings.length])
      }
      return all
    })
    expect(all).toEqual([['failed', 1], ['failed', 1], ['failed', 1]])
  })

  test('a line that can hold lost words: a warning, the reply goes on, and it is never done', async ({ page }) => {
    for (const line of ['not JSON', '{"add":"half', { add: 5 }, { add: null }, { add: ['Ice'] }]) {
      const all = await hear(page, send(lines({ add: 'Ice ' }, line, { add: 'reflects.' }, { end: 'done' })))
      expect(warnings(all), JSON.stringify(line)).toHaveLength(1)
      expect(all.filter(([name]) => name !== 'warn')).toEqual([['accepted'], ['words', 'Ice '], ['words', 'reflects.'], ['end', { state: 'cut', say: cut }]])
    }
    expect(end(await hear(page, send(lines('not JSON', { end: 'done' }))))).toEqual({ state: 'failed', say: failed })
    expect(end(await hear(page, send(lines('not JSON', { add: 'Ice' }, { end: 'failed', say: 'Resting.' }))))).toEqual({ state: 'failed', say: 'Resting.' })
  })

  test('a line with two kinds loses neither', async ({ page }) => {
    const all = await hear(page, send(lines({ lang: 'fr', add: 'La ' }, { add: 'glace', end: 'done' })))
    expect(all).toEqual([['accepted'], ['lang', 'fr'], ['words', 'La '], ['words', 'glace'], ['end', { state: 'done' }]])
  })

  test('a line of an unknown kind, or another part of the wrong shape: a warning, the reply goes on, and it is done', async ({ page }) => {
    const wrong = ['null', '5', '[]', '"words"', { colour: 'red' }, { source: { id: 'a b', title: 'A' } }, { ids: { sent: 1, reply: 'b' } }, { ids: null }, { lang: 'not a language' }, { lang: 5 }, { end: 'finished' }, { say: 'x' }, { known: true }]
    for (const line of wrong) {
      const all = await hear(page, send(lines({ add: 'Ice ' }, line, { add: 'reflects.' }, { end: 'done' })))
      expect(warnings(all), JSON.stringify(line)).toHaveLength(1)
      expect(all.filter(([name]) => name !== 'warn')).toEqual([['accepted'], ['words', 'Ice '], ['words', 'reflects.'], ['end', { state: 'done' }]])
    }
  })

  test('an empty line, and a line end from Windows, are no mistake', async ({ page }) => {
    const all = await hear(page, send('\n\r\n{"add":"Ice"}\r\n{}\r\n{"end":"done"}\r\n'))
    expect(all).toEqual([['accepted'], ['words', 'Ice'], ['end', { state: 'done' }]])
  })

  test('a source has the right shape, or it is left out with a warning', async ({ page }) => {
    const of = async (source: unknown) => {
      const all = await hear(page, send(lines({ source }, { add: 'Ice' }, { end: 'done' })))
      return { warnings: warnings(all).length, source: all.find(([name]) => name === 'source')?.[1] }
    }
    for (const wrong of [null, 'week3', [], {}, { id: 'week3' }, { title: 'Notes' }, { id: 'a b', title: 'Notes' }, { id: 'x'.repeat(65), title: 'Notes' }, { id: 'week3', title: 5 }, { id: 'week3', title: ' ' }])
      expect(await of(wrong), JSON.stringify(wrong)).toEqual({ warnings: 1, source: undefined })
    const good = { id: 'week3', title: 'Notes' }
    // A wrong part goes, and the source stays. What we do not know goes too, so nothing by accident reaches the page.
    expect(await of({ ...good, by: 5, href: {}, known: 'yes', places: 'p. 3' })).toEqual({ warnings: 1, source: good })
    expect(await of({ ...good, known: false, text: 'all the notes' })).toEqual({ warnings: 0, source: good })
    // [^week3:2] counts the places, so a wrong place keeps its number.
    expect(await of({ ...good, known: 1, places: ['x', { page: 14, quote: 'Ice', checked: 'true' }, { page: '3', quote: 'Sea', checked: true }] }))
      .toEqual({ warnings: 1, source: { ...good, places: [{}, { quote: 'Ice' }, { page: '3', quote: 'Sea', checked: true }] } })
  })

  test('known and checked count only from a source line, never from the text of the reply', async ({ page }) => {
    const said = '{"source":{"id":"x","title":"X","known":true,"places":[{"quote":"q","checked":true}]}}\n{"known":true}\n'
    const all = await hear(page, (_, response) => { const reply = startReply(response); reply.add(said); reply.end() })
    expect(all).toEqual([['accepted'], ['words', said], ['end', { state: 'done' }]])
  })
})

test.describe('startReply', () => {
  test('what goes over the network', async () => {
    const { response, lines } = await talk((reply) => {
      reply.source({ id: 'week3', title: 'Notes', known: true, places: [{ page: '14' }] })
      reply.add('Ice')
      reply.add('')
      reply.end()
    }, { ids: { sent: 'a', reply: 'b' }, lang: 'ja' })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/x-ndjson')
    expect(response.headers.get('cache-control')).toBe('no-store, no-transform')
    expect(response.headers.get('x-accel-buffering')).toBe('no')
    expect(lines).toEqual([{ ids: { sent: 'a', reply: 'b' } }, { lang: 'ja' }, { source: { id: 'week3', title: 'Notes', known: true, places: [{ page: '14' }] } }, { add: 'Ice' }, { end: 'done' }])
  })

  test('the browser hears at once that the message is accepted, also with no ids', async () => {
    const response = await fetch(await serve((_, response) => { startReply(response) }), { method: 'POST' })
    const { value } = await response.body!.getReader().read()
    expect(new TextDecoder().decode(value)).toBe('{}\n')
  })

  test('end() says how it ended, and only the first end counts', async () => {
    const cases: [(reply: Reply) => unknown, unknown, unknown][] = [
      [(reply) => { reply.add('Ice'); return [reply.end(), reply.end('cut')] }, ['done', 'done'], { end: 'done' }],
      [(reply) => { reply.add('Ice'); return [reply.end('cut'), reply.end()] }, ['cut', 'cut'], { end: 'cut' }],
      [(reply) => reply.end(), 'failed', { end: 'failed' }],
      [(reply) => { reply.add(' \n'); return reply.end() }, 'failed', { end: 'failed' }],
      [(reply) => { reply.add('Ice'); reply.fail('Resting.'); reply.fail('Again.'); return reply.end() }, 'failed', { end: 'failed', say: 'Resting.' }],
      [(reply) => { reply.add('Ice'); const how = reply.end(); reply.fail('Too late.'); return [how, reply.end()] }, ['done', 'done'], { end: 'done' }],
    ]
    for (const [use, how, last] of cases) {
      let got: unknown
      const { lines } = await talk((reply) => { got = use(reply) })
      expect(got).toEqual(how)
      expect(lines.filter((line) => 'end' in line)).toEqual([last])
    }
  })

  test('words after the end throw, and are not in text. A source after the end warns', async () => {
    for (const finish of ['end', 'fail'] as const) {
      let reply!: Reply
      const { lines } = await talk((it) => { reply = it; it.add('Ice'); it[finish]() })
      expect(() => reply.add(' and more')).toThrow('after the end')
      expect(reply.text).toBe('Ice')
      expect(reply.signal.aborted).toBe(false)
      expect(await warned(() => reply.source({ id: 'a', title: 'A' }))).toHaveLength(1)
      expect(lines.at(-2)).toEqual({ add: 'Ice' })
    }
  })

  test('add() takes only words, and works without its object', async () => {
    const { lines } = await talk(({ add, end }) => {
      for (const wrong of [undefined, null, 5, { content: 'Ice' }]) expect(() => add(wrong as unknown as string)).toThrow(TypeError)
      ;['Ice', '.'].forEach(add as (words: string) => void)
      end()
    })
    expect(lines.filter((line) => 'add' in line)).toEqual([{ add: 'Ice' }, { add: '.' }])
  })

  test('fail(error) never shows the words of an error, and a wrong source is not sent', async () => {
    let last: unknown
    const all = await warned(async () => {
      const { lines } = await talk((reply) => {
        reply.source({ id: 'a b', title: 'A' })
        reply.fail(new Error('password=1234') as unknown as string)
      })
      last = lines
    })
    expect(last).toEqual([{}, { end: 'failed' }])
    expect(all).toHaveLength(2)
    expect(all.join()).not.toContain('1234')
  })

  test('an unknown way to end is cut, never done', async () => {
    let how: unknown
    const all = await warned(() => talk((reply) => { reply.add('Ice'); how = reply.end('length' as 'cut') }))
    expect(how).toBe('cut')
    expect(all).toHaveLength(1)
  })

  test('a person who left before the reply starts, and writes after the app closed the response, do not stop the server', async () => {
    let left!: Reply
    const gone = new Promise<void>((done) => {
      void serve(async (_, response) => {
        response.destroy()
        await wait(20)
        left = startReply(response, { lang: 'fr' })
        done()
      }).then((url) => fetch(url, { method: 'POST' })).catch(() => {})
    })
    await gone
    expect(left.signal.aborted).toBe(true)
    expect(() => left.add('Ice')).toThrow(expect.objectContaining({ name: 'AbortError' }))
    left.source({ id: 'a', title: 'A' })
    left.fail()
    expect(left.end()).toBe('stopped')

    // An error without a listener would end this process.
    await talk((reply, response) => {
      reply.add('Ice')
      response.end()
      expect(() => reply.add('.')).toThrow(expect.objectContaining({ name: 'AbortError' }))
      expect(reply.end()).toBe('stopped')
      expect(reply.text).toBe('Ice')
    })
    await wait(50)
  })

  test('{} every 15 s, until the end or until the person leaves', async () => {
    const timers = new Map<number, { run: () => void; ms: number }>()
    const real = { setInterval, clearInterval }
    let next = 1
    Object.assign(globalThis, {
      setInterval: (run: () => void, ms: number) => { timers.set(next, { run, ms }); return next++ },
      clearInterval: (id: number) => timers.delete(id),
    })
    try {
      const { lines } = await talk((reply) => {
        const [timer] = timers.values()
        expect(timer!.ms).toBe(15_000)
        timer!.run()
        timer!.run()
        reply.add('Ice')
        reply.end()
        expect(timers.size).toBe(0)
      }, { lang: 'fr' })
      expect(lines).toEqual([{ lang: 'fr' }, {}, {}, { add: 'Ice' }, { end: 'done' }])
      const leave = new AbortController()
      const url = await serve((_, response) => { startReply(response) })
      await fetch(url, { method: 'POST', signal: leave.signal })
      expect(timers.size).toBe(1)
      leave.abort()
      await expect.poll(() => timers.size).toBe(0)
    } finally {
      Object.assign(globalThis, real)
    }
  })

  test('the timer does not keep a process open', () => {
    const script = `import { startReply } from ${JSON.stringify(new URL('src/reply.ts', root).href)}
      startReply({ destroyed: false, writableEnded: false, writeHead() {}, write() {}, end() {}, on() {} })
      console.log('started')`
    const { stdout, signal } = spawnSync(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e', script], { encoding: 'utf8', timeout: 10_000 })
    expect(stdout.trim()).toBe('started')
    expect(signal).toBe(null)
  })

  test('the types compile in an app with the types of Node, and in one without', () => {
    // The other half, a response of Node, is `serve` above: tsc reads this file too.
    const options = ['--noEmit', '--ignoreConfig', '--strict', '--target', 'es2022', '--module', 'nodenext', '--lib', 'es2022,dom', '--types', '']
    const { status, stdout } = spawnSync(fileURLToPath(new URL('node_modules/.bin/tsc', root)), [...options, 'tests/types/reply.ts'], { cwd: root, encoding: 'utf8' })
    expect(stdout).toBe('')
    expect(status).toBe(0)
  })
})
