import { spawn } from 'node:child_process'
import { createServer, request as ask } from 'node:http'
import { connect, type AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import { makeFiles } from '../examples/upload/files.js'
// @ts-ignore
import { readParts } from '../examples/upload/multipart.js'

// The rules of examples/upload/. No test here opens a page.
test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

const before = new Date('2027-01-14T20:00:00Z')
const closes = new Date('2027-01-15T00:00:00Z')
const after = new Date('2027-01-15T00:00:01Z')
const MB = 1024 * 1024

const pdf = (words = 'ice', size = 0) => Buffer.concat([Buffer.from(`%PDF-1.7\n${words}`), Buffer.alloc(size)])
const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
const id = (letter: string) => letter.repeat(32)

type Field = [string, string] | [string, Buffer, string]
const formOf = (fields: Field[]) => {
  const form = new FormData()
  for (const [name, value, file] of fields) {
    if (file === undefined) form.append(name, value as string)
    else form.append(name, new Blob([new Uint8Array(value as Buffer)]), file)
  }
  return form
}

/** The example on a free port. The name in the cookie is the person, and `lee` is staff. */
async function start() {
  let time = before
  const files = makeFiles({ closes, now: () => time, isStaff: (person: string) => person === 'lee' })
  const server = createServer((request, response) =>
    files.answer(request, response, /person=(\w+)/.exec(request.headers.cookie ?? '')?.[1]),
  )
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  const url = `http://127.0.0.1:${port}`
  const headers = (person: string, more = {}) => ({
    ...(person && { cookie: `person=${person}` }),
    'sec-fetch-site': 'same-origin',
    ...more,
  })

  /** A post of the script, unless `more` says otherwise. */
  async function post(person: string, fields: Field[], path = '/files', more = {}) {
    const answer = await fetch(url + path, {
      method: 'POST',
      redirect: 'manual',
      headers: headers(person, { accept: 'application/json', ...more }),
      body: formOf(fields),
    })
    const text = await answer.text()
    return {
      status: answer.status,
      location: answer.headers.get('location'),
      text,
      error: text.startsWith('{') ? (JSON.parse(text).error as string) : undefined,
    }
  }
  const plain = (person: string, fields: Field[], path = '/files') =>
    post(person, fields, path, { accept: 'text/html' })
  const page = async (person: string) => (await fetch(`${url}/week-3`, { headers: headers(person) })).text()
  /** The ids of the files in the page of a person. */
  const held = async (person: string) =>
    [...(await page(person)).matchAll(/data-file="([^"]*)"/g)].map((match) => match[1])
  const add = (person: string, name: string, bytes = pdf(), file = 'report.pdf') =>
    post(person, [
      ['upload-id', name],
      ['photo', bytes, file],
    ])
  /** A post that stops before its last bytes. `finish` sends them, and gives the status. */
  async function slowly(person: string, fields: Field[], path = '/files') {
    const whole = new Response(formOf(fields))
    const type = whole.headers.get('content-type')!
    const body = Buffer.from(await whole.arrayBuffer())
    const request = ask(url + path, {
      method: 'POST',
      headers: headers(person, { accept: 'application/json', 'content-type': type, 'content-length': body.length }),
    })
    const status = new Promise<number>((done, fail) => {
      request.on('error', fail).on('response', (response) => {
        response.resume()
        done(response.statusCode!)
      })
    })
    request.write(body.subarray(0, -20))
    await new Promise((done) => setTimeout(done, 100))
    return {
      finish: () => {
        request.end(body.subarray(-20))
        return status
      },
    }
  }
  const close = () =>
    new Promise<void>((done) => {
      server.close(() => done())
      server.closeAllConnections()
    })
  return {
    files,
    url,
    port,
    headers,
    post,
    plain,
    page,
    held,
    add,
    slowly,
    close,
    at: (now: Date) => {
      time = now
    },
  }
}
type Server = Awaited<ReturnType<typeof start>>
const withServer = (run: (server: Server) => Promise<void>) => async () => {
  const server = await start()
  try {
    await run(server)
  } finally {
    await server.close()
  }
}

test(
  '201 for a stored file, 303 for a page without the script, and the bytes come back whole',
  withServer(async (server) => {
    const bytes = pdf('--x\r\n--\r\n\r\n', 3 * MB)
    expect((await server.add('ada', id('a'), bytes, 'Sea "ice" é.pdf')).status).toBe(201)
    expect(await server.held('ada')).toEqual([id('a')])
    expect(await server.page('ada')).toContain('Sea &#34;ice&#34; é.pdf')
    expect(
      await server.plain('ada', [
        ['answer', 'It melts.'],
        ['photo', png, 'one.png'],
        ['photo', pdf(), 'two.pdf'],
      ]),
    ).toMatchObject({ status: 303, location: '/week-3' })
    expect(await server.held('ada')).toHaveLength(3)
    expect(await server.page('ada'), 'the words of the person are kept').toContain('\nIt melts.</textarea>')

    await server.post(
      'ada',
      [
        ['answer', 'It melts.'],
        ['upload-id', id('a')],
      ],
      '/answer',
    )
    const [, path] = /href="(\/files\/[^"]+)"/.exec(await server.page('ada'))!
    const back = await fetch(server.url + path, { headers: server.headers('ada') })
    expect(Buffer.from(await back.arrayBuffer()).equals(bytes)).toBe(true)
    expect(back.headers.get('content-type')).toBe('application/pdf')
    expect(back.headers.get('content-disposition')).toBe(
      `attachment; filename="file.pdf"; filename*=UTF-8''Sea%20%22ice%22%20%C3%A9.pdf`,
    )
    expect(back.headers.get('x-content-type-options')).toBe('nosniff')
    expect(back.headers.get('cache-control')).toBe('private, no-store')
    // Staff can open it. A classmate gets the answer of a file that is not there.
    expect((await fetch(server.url + path, { headers: server.headers('lee') })).status).toBe(200)
    expect((await fetch(server.url + path, { headers: server.headers('bo') })).status).toBe(404)
    expect((await fetch(`${server.url}/files/nothing`, { headers: server.headers('bo') })).status).toBe(404)
    expect(path, 'the address is not the upload-id').not.toContain(id('a'))
  }),
)

test(
  'the same upload-id again is 201 and one copy, also when both arrive at once, and after the work is closed',
  withServer(async (server) => {
    const both = await Promise.all([server.add('ada', id('a')), server.add('ada', id('a'))])
    expect(both.map(({ status }) => status)).toEqual([201, 201])
    server.at(after)
    expect((await server.add('ada', id('a'))).status).toBe(201)
    expect(await server.held('ada')).toEqual([id('a')])
  }),
)

test(
  'the upload-id of another person gives nothing, and changes nothing',
  withServer(async (server) => {
    await server.add('ada', id('a'), pdf('of Ada'), 'ada.pdf')
    expect((await server.add('bo', id('a'), pdf('of Bo'), 'bo.pdf')).status).toBe(201)
    expect(await server.page('bo')).not.toContain('ada.pdf')
    expect(await server.page('ada')).not.toContain('bo.pdf')
    await server.post('ada', [['upload-id', id('a')]], '/answer')
    const [, path] = /href="(\/files\/[^"]+)"/.exec(await server.page('ada'))!
    expect(await (await fetch(server.url + path, { headers: server.headers('ada') })).text()).toBe('%PDF-1.7\nof Ada')
  }),
)

test(
  'Remove is 204 for a file, for one that is gone, and for one of another person, which stays',
  withServer(async (server) => {
    await server.add('ada', id('a'))
    expect((await server.post('bo', [['remove', id('a')]])).status).toBe(204)
    expect(await server.held('ada')).toEqual([id('a')])
    expect((await server.post('ada', [['remove', id('a')]])).status).toBe(204)
    expect(await server.held('ada')).toEqual([])
    expect((await server.post('ada', [['remove', id('a')]])).status).toBe(204)
    // Without the script, the chosen files come with it. The person did not press Send, so they are not stored.
    await server.add('ada', id('b'))
    expect(
      (
        await server.plain('ada', [
          ['photo', png, 'one.png'],
          ['remove', id('b')],
        ])
      ).status,
    ).toBe(303)
    expect(await server.held('ada')).toEqual([])
  }),
)

test(
  'too large, too much in one post, the wrong kind, empty, and too many are refused in words, and nothing is stored',
  withServer(async (server) => {
    expect(await server.add('ada', id('a'), pdf('', 9 * MB))).toMatchObject({
      status: 413,
      error: 'This file is too large. It can have at most 9 MB.',
    })
    expect(
      await server.plain('ada', [
        ['photo', pdf('', 6 * MB), 'a.pdf'],
        ['photo', pdf('', 6 * MB), 'b.pdf'],
      ]),
    ).toMatchObject({ status: 413, text: expect.stringContaining('<ubc-message kind="failed">') })
    expect(await server.add('ada', id('a'), Buffer.from('<script>alert(1)</script>'), 'photo.jpg')).toMatchObject({
      status: 415,
      error: 'Send a PDF or a photo: JPEG, PNG or HEIC.',
    })
    expect(await server.add('ada', id('a'), Buffer.from('%P'), 'a.pdf')).toMatchObject({ status: 415 })
    expect(await server.add('ada', id('a'), Buffer.alloc(0), 'a.pdf')).toMatchObject({
      status: 422,
      error: 'This file is empty.',
    })
    expect(await server.post('ada', [])).toMatchObject({ status: 422, error: 'Choose a file first.' })
    expect(await server.post('ada', [['photo', Buffer.alloc(0), '']]), 'an input with no file').toMatchObject({
      status: 422,
      error: 'Choose a file first.',
    })
    expect(await server.add('ada', '../../etc')).toMatchObject({ status: 400 })
    expect(await server.held('ada')).toEqual([])

    const answers = await Promise.all([...'abcdefg'].map((letter) => server.add('ada', id(letter))))
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 201, 201, 201, 201, 422, 422])
    expect(await server.held('ada')).toHaveLength(5)

    for (const letter of 'abcd') expect((await server.add('bo', id(letter), pdf('', 8.9 * MB))).status).toBe(201)
    expect(await server.add('bo', id('e'), pdf('', 8.9 * MB)), 'the total of the person').toMatchObject({
      status: 422,
      error: 'Your files can have at most 40 MB together. Remove one first.',
    })
  }),
)

test(
  'one bad file in a post without the script: nothing is stored, and the words of the person are still there',
  withServer(async (server) => {
    const { status, text } = await server.plain(
      'ada',
      [
        ['answer', '<b>It melts.'],
        ['photo', png, 'one.png'],
        ['photo', Buffer.from('words, not a photo'), 'two.png'],
      ],
      '/answer',
    )
    expect(status).toBe(415)
    expect(text).toContain('Send a PDF or a photo')
    expect(text).toContain('\n&#60;b&#62;It melts.</textarea>')
    expect(await server.held('ada')).toEqual([])
  }),
)

test(
  'a file that is cut is not stored, and the next try is',
  withServer(async (server) => {
    const body = Buffer.from(
      `--b\r\nContent-Disposition: form-data; name="upload-id"\r\n\r\n${id('a')}\r\n--b\r\nContent-Disposition: form-data; name="photo"; filename="a.pdf"\r\n\r\n%PDF-1.7 and more words`,
    )
    const head = (length: number) =>
      `POST /files HTTP/1.1\r\nHost: x\r\nCookie: person=ada\r\nSec-Fetch-Site: same-origin\r\nAccept: application/json\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: ${length}\r\nConnection: close\r\n\r\n`
    const line = connect(server.port, '127.0.0.1')
    line.write(Buffer.concat([Buffer.from(head(5000)), body]))
    await new Promise((done) => setTimeout(done, 100))
    line.destroy()
    // The length is right, and the end mark is missing.
    const said = await new Promise<string>((done) => {
      let text = ''
      connect(server.port, '127.0.0.1')
        .on('data', (part) => {
          text += part
        })
        .on('close', () => done(text))
        .write(Buffer.concat([Buffer.from(head(body.length)), body]))
    })
    expect(said).toMatch(/^HTTP\/1.1 400 /)
    expect(await server.held('ada')).toEqual([])
    expect((await server.add('ada', id('a'))).status).toBe(201)
  }),
)

test(
  'a very large post ends early, and does not fill the memory',
  withServer(async (server) => {
    // A browser that still sends can miss the answer, so the test asks only that the line ends.
    const bytes = await new Promise<number>((done) => {
      let sent = 0
      const request = ask(`${server.url}/files`, {
        method: 'POST',
        headers: server.headers('ada', { 'content-type': 'multipart/form-data; boundary=b' }),
      })
      request
        .on('response', (response) => response.resume())
        .on('error', () => {})
        .on('close', () => done(sent))
      request.write(`--b\r\nContent-Disposition: form-data; name="photo"; filename="a.pdf"\r\n\r\n%PDF-1.7 and more`)
      const piece = Buffer.alloc(MB)
      const more = (error?: Error | null) => {
        if (error || request.destroyed) return
        if (sent > 200 * MB) return void request.destroy()
        sent += piece.length
        request.write(piece, more)
      }
      more()
    })
    expect(bytes).toBeGreaterThan(9 * MB)
    expect(bytes).toBeLessThan(60 * MB)
    expect(await server.held('ada'), 'the server goes on').toEqual([])
  }),
)

test(
  'nobody signed in is 401 in words, and another site is 403',
  withServer(async (server) => {
    expect(await server.add('', id('a'))).toMatchObject({
      status: 401,
      error: 'You are signed out. Sign in again in a new tab. Then try again.',
    })
    const from = (headers: Record<string, string>) =>
      server.post(
        'ada',
        [
          ['upload-id', id('a')],
          ['photo', pdf(), 'a.pdf'],
        ],
        '/files',
        headers,
      )
    for (const site of ['cross-site', 'same-site', 'none'])
      expect(await from({ 'sec-fetch-site': site }), site).toMatchObject({ status: 403 })
    // A browser that sends no Sec-Fetch-Site sends Origin.
    expect(await from({ 'sec-fetch-site': '', origin: 'https://other.example' })).toMatchObject({ status: 403 })
    expect(await from({ 'sec-fetch-site': '', origin: 'null' })).toMatchObject({ status: 403 })
    expect(await from({ 'sec-fetch-site': '' })).toMatchObject({ status: 403 })
    expect((await server.post('ada', [['answer', 'x']], '/answer', { 'sec-fetch-site': 'cross-site' })).status).toBe(
      403,
    )
    expect(await server.held('ada')).toEqual([])
    expect(await from({ 'sec-fetch-site': '', origin: server.url })).toMatchObject({ status: 201 })
  }),
)

test(
  'closed is decided by the clock of the server when the post starts',
  withServer(async (server) => {
    await server.add('ada', id('a'))
    server.at(after)
    expect(await server.add('ada', id('b'))).toMatchObject({ status: 403, error: 'Week 3 is closed. Ask Dr. Lee.' })
    expect((await server.post('ada', [['remove', id('a')]])).status).toBe(403)
    expect((await server.post('ada', [['upload-id', id('a')]], '/answer')).status).toBe(403)
    expect(await server.held('ada')).toEqual([id('a')])
  }),
)

test(
  'the larger form takes the files that it names, when each is a file of the person',
  withServer(async (server) => {
    await server.add('ada', id('a'), pdf(), 'one.pdf')
    await server.add('ada', id('c'), pdf(), 'two.pdf')
    await server.add('bo', id('b'))
    expect(
      await server.plain(
        'ada',
        [
          ['answer', 'It melts.'],
          ['upload-id', id('a')],
          ['upload-id', id('b')],
        ],
        '/answer',
      ),
    ).toMatchObject({ status: 422, text: expect.stringContaining('\nIt melts.</textarea>') })
    expect(
      await server.plain(
        'ada',
        [
          ['answer', 'It melts.'],
          ['upload-id', id('a')],
        ],
        '/answer',
      ),
    ).toMatchObject({ status: 303 })
    const page = await server.page('ada')
    expect(page).toContain('one.pdf')
    expect(page, 'a file that the form did not name').not.toContain('two.pdf')
    // The same post again changes nothing. A file that was handed in stays.
    expect(
      (
        await server.plain(
          'ada',
          [
            ['answer', 'Other words'],
            ['upload-id', id('a')],
          ],
          '/answer',
        )
      ).status,
    ).toBe(303)
    expect(await server.page('ada')).toBe(page)
    expect((await server.post('ada', [['remove', id('a')]])).status).toBe(403)
  }),
)

test(
  'without the script, the form brings its files, and takes those that were there',
  withServer(async (server) => {
    await server.plain('ada', [['photo', pdf(), 'one.pdf']])
    expect(
      (
        await server.plain(
          'ada',
          [
            ['answer', 'It melts.'],
            ['photo', png, 'two.png'],
          ],
          '/answer',
        )
      ).status,
    ).toBe(303)
    for (const name of ['one.pdf', 'two.png']) expect(await server.page('ada')).toContain(name)
  }),
)

test(
  'clear removes files that no form took, and keeps the others',
  withServer(async (server) => {
    await server.add('ada', id('a'))
    await server.add('ada', id('b'))
    await server.post('ada', [['upload-id', id('a')]], '/answer')
    await server.add('bo', id('c'))
    server.files.clear(before)
    expect(await server.held('bo'), 'not older than the time').toEqual([id('c')])
    server.files.clear(after)
    expect(await server.held('bo')).toEqual([])
    expect(await server.page('ada')).toContain('/files/')
  }),
)

test(
  'names are words: HTML, a path, marks that turn the text, and 2,000 letters',
  withServer(async (server) => {
    await server.add('ada', id('a'), pdf(), '<img src=x onerror=alert(1)>.pdf')
    await server.add('ada', id('b'), pdf(), '../../etc/passwd')
    await server.add('ada', id('c'), pdf(), 'report\u202Efdp.exe')
    await server.add('ada', id('d'), pdf(), `${'😀'.repeat(2000)}.pdf`)
    const page = await server.page('ada')
    expect(page).not.toContain('<img')
    expect(page).toContain('>passwd.pdf <')
    expect(page).toContain('>reportfdp.exe.pdf <')
    expect(page.match(/😀/gu)!.length).toBeLessThanOrEqual(200)
    expect(page, 'no letter is cut in two').not.toContain('\uFFFD')
  }),
)

test('the parser finds each part, however the bytes are cut', async () => {
  const body = Buffer.from(
    'words before\r\n--b-1\r\nContent-Disposition: form-data; name="a"\r\n\r\none\r\n--b-\r\n--b-1\r\ncontent-disposition: form-data; name="f"; filename="x;name=y.txt"\r\nContent-Type: text/plain\r\n\r\n\r\n--b-1\r\nContent-Disposition: form-data; name="c"\r\n\r\n\r\n\r\n--b-1--\r\n',
  )
  for (const size of [1, 2, 3, 7, 50, 1000]) {
    const pieces = {
      headers: { 'content-type': 'multipart/form-data; boundary="b-1"' },
      iterator: async function* () {
        for (let at = 0; at < body.length; at += size) yield body.subarray(at, at + size)
      },
    }
    const found: unknown[] = []
    for await (const { name, filename, data } of readParts(pieces, 10_000)) {
      let text = ''
      for await (const piece of data) text += piece
      found.push([name, filename, text])
    }
    expect(found, `${size} bytes`).toEqual([
      ['a', undefined, 'one\r\n--b-'],
      ['f', 'x;name=y.txt', ''],
      ['c', undefined, '\r\n'],
    ])
  }
})

test('a boundary that is longer than the web allows is refused, so small pieces cannot fill the memory', async () => {
  const read = async (length: number) => {
    const boundary = 'b'.repeat(length)
    const body = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="a"\r\n\r\none\r\n--${boundary}--\r\n`,
    )
    const names: string[] = []
    for await (const { name, data } of readParts(
      {
        headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
        iterator: async function* () {
          yield body
        },
      },
      10_000,
    )) {
      for await (const _ of data);
      names.push(name)
    }
    return names
  }
  expect(await read(70)).toEqual(['a'])
  await expect(read(71)).rejects.toMatchObject({ status: 400 })
})

test(
  'after the end, no post changes the written answer',
  withServer(async (server) => {
    await server.post('ada', [
      ['answer', 'In time'],
      ['remove', id('x')],
    ])
    const page = await server.page('ada')
    expect(page).toContain('In time')
    server.at(after)
    expect((await server.post('ada', [['answer', 'Too late']], '/answer')).status).toBe(403)
    expect(
      (
        await server.post('ada', [
          ['answer', 'Too late'],
          ['remove', id('x')],
        ])
      ).status,
    ).toBe(204)
    expect(await server.page('ada')).toBe(page)
  }),
)

test(
  'what is handed in has its own words, also when another tab posts in the middle',
  withServer(async (server) => {
    const last = await server.slowly(
      'ada',
      [
        ['answer', 'Final words'],
        ['photo', pdf(), 'a.pdf'],
      ],
      '/answer',
    )
    await server.post('ada', [
      ['answer', 'Old words'],
      ['remove', id('x')],
    ])
    expect(await last.finish()).toBe(303)
    expect(await server.page('ada')).toContain('<p>Final words</p>')
  }),
)

test(
  'a file that the person removed does not come back with a post that began before',
  withServer(async (server) => {
    const first = await server.slowly('ada', [
      ['upload-id', id('a')],
      ['photo', pdf(), 'a.pdf'],
    ])
    expect((await server.post('ada', [['remove', id('a')]])).status).toBe(204)
    expect(await first.finish()).toBe(409)
    await server.add('ada', id('b'))
    const again = await server.slowly('ada', [
      ['upload-id', id('b')],
      ['photo', pdf(), 'b.pdf'],
    ])
    expect((await server.post('ada', [['remove', id('b')]])).status).toBe(204)
    expect(await again.finish()).toBe(409)
    expect(await server.held('ada')).toEqual([])
    // The Remove of another person stops nothing.
    const own = await server.slowly('ada', [
      ['upload-id', id('c')],
      ['photo', pdf(), 'c.pdf'],
    ])
    await server.post('bo', [['remove', id('c')]])
    expect(await own.finish()).toBe(201)
    // `clear` forgets an old Remove, so the list of them does not grow for ever.
    const late = await server.slowly('ada', [
      ['upload-id', id('d')],
      ['photo', pdf(), 'd.pdf'],
    ])
    await server.post('ada', [['remove', id('d')]])
    server.files.clear(after)
    expect(await late.finish()).toBe(201)
  }),
)

test(
  'a post with very many ids ends at the limit',
  withServer(async (server) => {
    expect(
      await server.post(
        'ada',
        Array.from({ length: 100 }, (_, n): Field => ['upload-id', `${n}`.padStart(32, '0')]),
        '/answer',
      ),
    ).toMatchObject({ status: 422, error: 'You can add at most 5 files. Remove one first.' })
  }),
)

test(
  'one id on two files of one post is one file',
  withServer(async (server) => {
    const file: Field[] = [
      ['upload-id', id('a')],
      ['photo', pdf(), 'a.pdf'],
    ]
    expect((await server.post('ada', [...file, ...file])).status).toBe(201)
    expect(await server.held('ada')).toEqual([id('a')])
  }),
)

test(
  'in the larger form an id is never the name of a new file, and a refused form stores nothing',
  withServer(async (server) => {
    await server.add('ada', id('a'), pdf(), 'old.pdf')
    expect(
      (
        await server.post(
          'ada',
          [
            ['upload-id', id('b')],
            ['photo', png, 'new.png'],
          ],
          '/answer',
        )
      ).status,
    ).toBe(422)
    expect(await server.held('ada')).toEqual([id('a')])
    expect(
      (
        await server.post(
          'ada',
          [
            ['upload-id', id('a')],
            ['photo', png, 'new.png'],
          ],
          '/answer',
        )
      ).status,
    ).toBe(303)
    for (const name of ['old.pdf', 'new.png']) expect(await server.page('ada')).toContain(name)
  }),
)

test(
  'a post with no Host, Origin or Sec-Fetch-Site is refused, and a strange address is 404',
  withServer(async (server) => {
    const said = (words: string) =>
      new Promise<string>((done) => {
        let text = ''
        connect(server.port, '127.0.0.1')
          .on('data', (part) => {
            text += part
          })
          .on('close', () => done(text))
          .end(words)
      })
    const body = `--b\r\nContent-Disposition: form-data; name="remove"\r\n\r\n${id('a')}\r\n--b--\r\n`
    expect(
      await said(
        `POST /files HTTP/1.0\r\nCookie: person=ada\r\nAccept: application/json\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: ${body.length}\r\n\r\n${body}`,
      ),
    ).toMatch(/^HTTP\/1.1 403 /)
    for (const address of ['//', 'http://['])
      expect(
        await said(`GET ${address} HTTP/1.1\r\nHost: x\r\nCookie: person=ada\r\nConnection: close\r\n\r\n`),
        address,
      ).toMatch(/^HTTP\/1.1 404 /)
  }),
)

test(
  'the page says when files go that nobody handed in',
  withServer(async (server) => {
    expect(await server.page('ada')).toContain('A file that you do not hand in is removed after one day.')
  }),
)

test('server.js runs with Node alone: the page, the files of the elements, and a stored file', async () => {
  const server = spawn(process.execPath, ['examples/upload/server.js'], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  try {
    const url = await new Promise<string>((done, fail) => {
      server.stdout.on('data', (words) => {
        const found = /http:\S+/.exec(String(words))
        if (found) done(found[0])
      })
      server.on('exit', (code) => fail(new Error(`It ended with ${code}`)))
    })
    const site = new URL(url).origin
    const page = await fetch(url)
    expect(page.headers.get('content-security-policy')).toBe(
      "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'",
    )
    expect(await page.text()).toContain('<ubc-upload')
    const cookie = page.headers.get('set-cookie')!
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/SameSite=Lax/i)
    for (const [name, kind] of [
      ['theme.css', 'text/css'],
      ['ubc.js', 'text/javascript'],
    ]) {
      const file = await fetch(`${site}/ui/${name}`)
      expect([file.status, file.headers.get('content-type')]).toEqual([200, `${kind}; charset=utf-8`])
    }
    for (const path of ['/ui/../package.json', '/ui/%2e%2e%2fpackage.json', '/ui/nothing.js'])
      expect((await fetch(site + path)).status, path).toBe(404)
    const send = (headers: Record<string, string>) =>
      fetch(`${site}/files`, {
        method: 'POST',
        headers: { accept: 'application/json', 'sec-fetch-site': 'same-origin', ...headers },
        body: formOf([
          ['upload-id', id('a')],
          ['photo', pdf(), 'a.pdf'],
        ]),
      })
    expect((await send({ cookie: cookie.split(';')[0]! })).status).toBe(201)
    expect((await send({})).status, 'a post never makes a person').toBe(401)
  } finally {
    server.kill()
  }
})
