import { expect, test as base, type Page } from '@playwright/test'
import type { Sent } from '../src/send-file.ts'
import { open } from './open.ts'
import { pass, stopClock } from './pages.ts'
import { refusal, startUploads } from './upload-server.ts'

type Server = Awaited<ReturnType<typeof startUploads>>
type Module = typeof import('../src/send-file.ts')
/** What the page keeps of one sending. */
type Kept = { percents: number[]; result?: Sent; stop: AbortController }
declare global {
  interface Window {
    kept: Kept
  }
}

const test = base.extend<{ server: Server }>({
  server: async ({}, use) => {
    const server = await startUploads({
      routes: {
        'GET /no-policy': ({ send }) =>
          send(200, '<!doctype html><title>No policy</title>', { 'content-security-policy': '' }),
        'POST /moved': ({ send }) => send(303, '', { location: '/gone' }),
        'GET /gone': ({ send }) => send(204, ''),
      },
    })
    await use(server)
    await server.close()
  },
})

/** The file that the page sends: each byte follows from its place, so a part that is missing or moved shows. */
const bytesOf = (size: number) => Buffer.from(Uint8Array.from({ length: size }, (_, at) => (at * 31 + (at >> 8)) % 256))

/** Starts to send in the page, and does not wait. */
async function start(
  page: Page,
  { id = 'a1', size = 1000, name = 'report.pdf', to = '/files', fields = [] as [string, string][] } = {},
) {
  await page.evaluate(
    async ({ id, size, name, to, fields }) => {
      const { sendFile } = (await import('/src/send-file.ts' as string)) as Module
      const file = new File([Uint8Array.from({ length: size }, (_, at) => (at * 31 + (at >> 8)) % 256)], name)
      const kept: Kept = (window.kept = { percents: [], stop: new AbortController() })
      void sendFile({
        to,
        fields,
        name: 'file',
        file,
        id,
        onProgress: (percent) => kept.percents.push(percent),
        signal: kept.stop.signal,
      }).then((result) => {
        kept.result = result
      })
    },
    { id, size, name, to, fields },
  )
}
const percents = (page: Page) => page.evaluate(() => window.kept.percents)
const result = (page: Page) => page.evaluate(() => window.kept.result)

/** Sends, and waits for the end. */
async function send(page: Page, what?: Parameters<typeof start>[1]) {
  await start(page, what)
  await page.waitForFunction(() => window.kept.result)
  return result(page)
}

const remove = (page: Page, id: string, to = '/files') =>
  page.evaluate(
    async ({ id, to }) => {
      const { removeFile } = (await import('/src/send-file.ts' as string)) as Module
      return removeFile({ to, fields: [['token', 't1']], id, signal: new AbortController().signal })
    },
    { id, to },
  )

test('a file arrives whole, after every field, then upload-id, then the file', async ({ page, server }) => {
  await page.goto(server.url)
  const name = 'تقرير "ice" <b>.pdf'
  expect(
    await send(page, {
      size: 300_000,
      name,
      to: '/hand-in/files#here',
      fields: [
        ['token', 't1'],
        ['lab', '3'],
        ['lab', 'été'],
      ],
    }),
  ).toEqual({ ok: true })
  expect(server.posts).toEqual([
    {
      path: '/hand-in/files',
      files: [name],
      accept: 'application/json',
      fields: [
        ['token', 't1'],
        ['lab', '3'],
        ['lab', 'été'],
        ['upload-id', 'a1'],
      ],
      order: ['token', 'lab', 'lab', 'upload-id', 'file'],
    },
  ])
  expect(server.stored).toHaveLength(1)
  expect(server.stored[0]).toMatchObject({ id: 'a1', name, person: 'nobody' })
  expect(server.stored[0]!.bytes.equals(bytesOf(300_000))).toBe(true)
})

test('an empty address is that of the page, as in a form', async ({ page, server }) => {
  await page.goto(`${server.url}/no-policy`)
  expect(await send(page, { to: '' })).toEqual({ ok: false, why: 'server' }) // the page is there, but takes no post
})

test('progress goes up, ends at 100, and never goes back', async ({ page, server }) => {
  await page.goto(server.url)
  server.slow(6_000_000)
  expect(await send(page, { size: 8_000_000 })).toEqual({ ok: true })
  const seen = await percents(page)
  expect(seen.length).toBeGreaterThan(2)
  expect(seen).toEqual([...new Set(seen)].sort((a, b) => a - b))
  expect(seen[0]).toBeGreaterThan(0)
  expect(seen.at(-1)).toBe(100)
})

test('cut at 90%, then a second try with the same id: one copy', async ({ page, server }) => {
  await page.goto(server.url)
  server.next('cut')
  expect(await send(page, { size: 2_000_000 })).toEqual({ ok: false, why: 'lost' })
  expect(server.stored).toEqual([])
  expect(server.posts).toHaveLength(1) // the browser did not send it again by itself
  expect(await send(page, { size: 2_000_000 })).toEqual({ ok: true })
  expect(server.stored).toHaveLength(1)
  expect(server.stored[0]!.bytes.equals(bytesOf(2_000_000))).toBe(true)
})

test('the answer is lost after storing: why is lost, and a second try gives ok and one copy', async ({
  page,
  server,
}) => {
  await page.goto(server.url)
  server.next('lose-answer')
  expect(await send(page)).toEqual({ ok: false, why: 'lost' })
  expect(server.stored).toHaveLength(1)
  expect(server.posts).toHaveLength(1)
  expect(await send(page)).toEqual({ ok: true })
  expect(server.stored).toHaveLength(1)
})

test('200 with a sign-in page, a redirect to another site and a redirect in ours are not ok', async ({
  page,
  server,
}) => {
  await page.goto(server.url)
  server.next('sign-in', 'redirect-in', 'redirect-out')
  expect(await send(page)).toEqual({ ok: false, why: 'server' })
  expect(await send(page)).toEqual({ ok: false, why: 'server' }) // the page at the end answers 201
  expect(await send(page)).toEqual({ ok: false, why: 'lost' }) // the policy stops it, and the browser does not say why
  // Without the policy, the browser follows it to a 201 there.
  await page.goto(`${server.url}/no-policy`)
  server.next('redirect-out')
  expect(await send(page)).toMatchObject({ ok: false })
  expect(server.stored).toEqual([])
  expect(server.posts).toHaveLength(4)
})

test('307 to another origin that allows it: under the strict policy nothing arrives there', async ({
  page,
  server,
}) => {
  await page.goto(server.url)
  server.next('redirect-307')
  expect(await send(page)).toEqual({ ok: false, why: 'lost' })
  expect(server.elsewhere).toEqual([])
  // Without the policy the file goes there, and no script can stop that. It is still not stored.
  await page.goto(`${server.url}/no-policy`)
  server.next('redirect-307')
  expect(await send(page)).toEqual({ ok: false, why: 'server' })
  expect(server.elsewhere).toContain('POST')
  expect(server.stored).toEqual([])
})

test('413 before the end of its page, then the line breaks: large', async ({ page, server }) => {
  await page.goto(server.url)
  server.next('large-early')
  expect(await send(page)).toEqual({ ok: false, why: 'large' })
  // With a large file, a browser can miss an answer that comes while it sends.
  server.next('large-early')
  const { ok, why } = (await send(page, { size: 12_000_000 })) as { ok: boolean; why: string }
  test.info().annotations.push({ type: 'an early 413 for a large file', description: why })
  console.log(`${test.info().project.name}: an early 413 for a large file is ${why}`)
  expect(ok).toBe(false)
  expect(['large', 'lost']).toContain(why)
})

test('413 is large; 422 gives its words; words with HTML stay text; 500 is server with no words', async ({
  page,
  server,
}) => {
  await page.goto(server.url)
  server.next('large', 'words', 'html-words', 'error')
  expect(await send(page)).toEqual({ ok: false, why: 'large' })
  expect(await send(page)).toEqual({ ok: false, why: 'server', words: refusal.words })
  expect(await send(page)).toEqual({ ok: false, why: 'server', words: refusal['html-words'] })
  expect(await send(page)).toEqual({ ok: false, why: 'server' })
  expect(server.stored).toEqual([])
})

test('words count only as text in a 4xx answer', async ({ page, server }) => {
  await page.goto(server.url)
  const answers: [number, string, object][] = [
    [413, '{"error":"At most 9 MB."}', { ok: false, why: 'large', words: 'At most 9 MB.' }],
    [500, '{"error":"stack"}', { ok: false, why: 'server' }],
    [200, '{"error":"no"}', { ok: false, why: 'server' }],
    ...['{"error":7}', '{"error":" "}', 'null', '[]', '', '{'].map((body): [number, string, object] => [
      422,
      body,
      { ok: false, why: 'server' },
    ]),
  ]
  for (const [status, body, expected] of answers) {
    await page.route('**/files', (route) => route.fulfill({ status, body, contentType: 'application/json' }))
    expect(await send(page), `${status} ${body}`).toEqual(expected)
    await page.unroute('**/files')
  }
})

test('no answer for 90 s after the last byte is lost', async ({ page, server }) => {
  await stopClock(page)
  await page.goto(server.url)
  server.next('silent')
  await start(page)
  await expect.poll(() => percents(page)).toContain(100)
  await expect.poll(() => server.posts.length).toBe(1)
  await pass(page, 89_000)
  expect(await result(page)).toBeUndefined()
  await pass(page, 1100)
  await page.waitForFunction(() => window.kept.result)
  expect(await result(page)).toEqual({ ok: false, why: 'lost' })
})

test('a slow file that goes on is not lost, however long it takes', async ({ page, server }) => {
  await stopClock(page)
  await page.goto(server.url)
  server.slow(4_000_000)
  await start(page, { size: 12_000_000 })
  // 20 s go by after each of three signs of progress.
  for (let seen = 0, times = 0; times < 3; times++) {
    await expect.poll(async () => (await percents(page)).at(-1) ?? 0).toBeGreaterThan(seen)
    seen = (await percents(page)).at(-1)!
    expect(seen).toBeLessThan(100)
    await page.clock.runFor(20_000)
  }
  server.slow()
  await page.waitForFunction(() => window.kept.result)
  expect(await result(page)).toEqual({ ok: true })
})

test('abort stops the request, and the promise ends with lost', async ({ page, server }) => {
  await page.goto(server.url)
  server.slow(500_000)
  await start(page, { size: 12_000_000 })
  await expect.poll(async () => (await percents(page)).length).toBeGreaterThan(0)
  await page.evaluate(() => window.kept.stop.abort())
  await page.waitForFunction(() => window.kept.result)
  expect(await result(page)).toEqual({ ok: false, why: 'lost' })
  server.slow()
  await expect.poll(() => server.posts.length).toBe(1) // the line broke
  expect(server.stored).toEqual([])

  // A signal that has already stopped sends nothing.
  const late = await page.evaluate(async () => {
    const { sendFile } = (await import('/src/send-file.ts' as string)) as Module
    return sendFile({
      to: '/files',
      fields: [],
      name: 'file',
      file: new File(['x'], 'x'),
      id: 'b2',
      onProgress: () => {},
      signal: AbortSignal.abort(),
    })
  })
  expect(late).toEqual({ ok: false, why: 'lost' })
  expect(server.posts).toHaveLength(1)
})

test('removeFile is true only for 204', async ({ page, server }) => {
  await page.goto(server.url)
  await send(page)
  expect(await remove(page, 'a1')).toBe(true)
  expect(server.stored).toEqual([])
  expect(server.posts.at(-1)).toMatchObject({
    fields: [
      ['token', 't1'],
      ['remove', 'a1'],
    ],
    files: [],
    accept: 'application/json',
  })
  expect(await remove(page, 'a1')).toBe(true) // a second try, when the first answer was lost

  for (const status of [200, 201, 500]) {
    await page.route('**/files', (route) => route.fulfill({ status }))
    expect(await remove(page, 'a1'), String(status)).toBe(false)
    await page.unroute('**/files')
  }
  expect(await remove(page, 'a1', '/moved')).toBe(false) // the page at the end answers 204
  await page.route('**/files', (route) => route.abort())
  expect(await remove(page, 'a1')).toBe(false)
})

test('isOurs refuses another origin, data: and javascript:', async ({ page, server }) => {
  await page.goto(server.url)
  const other = server.url.replace('127.0.0.1', 'localhost')
  const ask = (addresses: string[]) =>
    page.evaluate(async (all) => {
      const { isOurs } = (await import('/src/send-file.ts' as string)) as Module
      return all.filter(isOurs)
    }, addresses)
  const ours = ['', '/files', 'files?lab=3', '#top', `${server.url}/files`]
  expect(await ask(ours)).toEqual(ours)
  expect(
    await ask([
      other,
      '//example.com/files',
      'https://example.com',
      server.url.replace('http:', 'https:'),
      'data:text/html,x',
      'javascript:alert(1)',
      `blob:${server.url}/1`,
      'file:///etc/hosts',
      'mailto:a@example.com',
      'http://',
    ]),
  ).toEqual([])

  // The two that send also refuse, and ask the network for nothing.
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.method() !== 'GET') asked.push(request.url())
  })
  expect(await send(page, { to: `${other}/files` })).toEqual({ ok: false, why: 'server' })
  expect(await remove(page, 'a1', `${other}/files`)).toBe(false)
  expect(asked).toEqual([])
})

test('makeId works on a plain http: page', async ({ page }) => {
  await open(page, 'examples/message/failed.html')
  const { secure, ids } = await page.evaluate(async () => {
    const { makeId } = (await import('/src/send-file.ts' as string)) as Module
    return { secure: isSecureContext, ids: Array.from({ length: 200 }, makeId) }
  })
  expect(secure).toBe(false)
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{32}$/)
  expect(new Set(ids).size).toBe(200)
})

test('the server: a person sees and removes only their own, and one post can have all the files', async ({
  server,
}) => {
  const as = (person: string) => ({ cookie: `person=${encodeURIComponent(person)}` })
  const form = new FormData()
  form.append('file', new File(['one'], 'image.jpg'))
  form.append('file', new File(['two'], '<img src=x>.jpg'))
  const plain = await fetch(`${server.url}/files`, {
    method: 'POST',
    body: form,
    headers: as('Ada Lee'),
    redirect: 'manual',
  })
  expect([plain.status, plain.headers.get('location')]).toEqual([303, '/hand-in'])
  expect(server.stored.map(({ name, person }) => [name, person])).toEqual([
    ['image.jpg', 'Ada Lee'],
    ['<img src=x>.jpg', 'Ada Lee'],
  ])

  const read = async (person: string) => (await fetch(`${server.url}/hand-in`, { headers: as(person) })).text()
  expect(await read('Ada Lee')).toContain('&#60;img src=x&#62;.jpg')
  expect(await read('Sam Roy')).not.toContain('image.jpg')

  const [first, second] = server.stored.map(({ id }) => id) as [string, string]
  const removeAs = (person: string, accept: string, id = first) =>
    fetch(`${server.url}/hand-in/files`, {
      method: 'POST',
      body: new URLSearchParams({ remove: id }),
      headers: { ...as(person), accept },
      redirect: 'manual',
    })
  // The file of another person stays, and the answer does not say that there is one.
  expect((await removeAs('Sam Roy', 'application/json')).status).toBe(204)
  expect((await removeAs('Sam Roy', 'text/html')).status).toBe(303)
  expect(server.stored).toHaveLength(2)
  expect((await removeAs('Ada Lee', 'application/json')).status).toBe(204)
  expect(server.stored.map(({ id }) => id)).toEqual([second])
  // A file that is already gone.
  expect((await removeAs('Ada Lee', 'application/json')).status).toBe(204)
  expect((await removeAs('Ada Lee', 'text/html')).status).toBe(303)
  expect(server.stored.map(({ id }) => id)).toEqual([second])
  expect((await removeAs('Ada Lee', 'text/html', second)).status).toBe(303)
  expect(server.stored).toEqual([])
})

test('the server: 307 sends the file on, an early 413 breaks off, and no file is 422', async ({ server }) => {
  const send = (...files: string[]) => {
    const form = new FormData()
    form.append('upload-id', 'a1')
    for (const name of files) form.append('file', new File(['one'], name))
    return fetch(`${server.url}/files`, { method: 'POST', body: form })
  }
  server.next('redirect-307', 'large-early')
  expect((await send('one.pdf')).status).toBe(201)
  expect(server.elsewhere).toEqual(['POST'])
  const early = await send('one.pdf')
  expect(early.status).toBe(413)
  await expect(early.text()).rejects.toThrow()
  const none = await send()
  expect([none.status, none.headers.get('content-type')]).toEqual([422, 'text/html; charset=utf-8'])
  expect(server.stored).toEqual([])
})

test('the server: a file in a post without its end is 400, and is not stored', async ({ server }) => {
  const post = (end: string) =>
    fetch(`${server.url}/files`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'multipart/form-data; boundary=here' },
      body: `--here\r\nContent-Disposition: form-data; name="file"; filename="one.pdf"\r\n\r\none${end}`,
    })
  for (const end of ['', '\r\n--he', '\r\n--here']) expect((await post(end)).status).toBe(400)
  expect(server.stored).toEqual([])
  expect((await post('\r\n--here--\r\n')).status).toBe(201)
  expect(server.stored.map(({ bytes }) => bytes.toString())).toEqual(['one'])
})

test('the server: only a post with a file takes a fault, and an ordinary form is kept', async ({ server }) => {
  server.next('error')
  const answer = await fetch(`${server.url}/answer`, {
    method: 'POST',
    body: new URLSearchParams([
      ['words', 'Ice'],
      ['upload-id', 'a1'],
      ['upload-id', 'a2'],
    ]),
    redirect: 'manual',
  })
  expect([answer.status, answer.headers.get('location')]).toEqual([303, '/hand-in'])
  expect(server.posts[0]).toMatchObject({
    path: '/answer',
    fields: [
      ['words', 'Ice'],
      ['upload-id', 'a1'],
      ['upload-id', 'a2'],
    ],
    files: [],
  })
  expect(
    (
      await fetch(`${server.url}/files`, {
        method: 'POST',
        body: new URLSearchParams({ remove: 'none' }),
        headers: { accept: 'application/json' },
      })
    ).status,
  ).toBe(204)
  const form = new FormData()
  form.append('file', new File(['one'], 'one.pdf'))
  expect((await fetch(`${server.url}/files`, { method: 'POST', body: form })).status).toBe(500)
  expect(server.stored).toEqual([])
})
