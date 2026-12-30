import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as crypto from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import jsqr from 'jsqr'
import * as ubc from 'ubc-web-components'
import { encode } from 'uqr'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import { withPictures } from '../examples/join/build.ts'
import { joinCode, squaresOf } from '../src/join.ts'
import { open } from './open.ts'
import { pass, settle, stopClock } from './pages.ts'

const require = createRequire(import.meta.url)
// Without this, the decoder asks another site for its own code.
prepareZXingModule({
  overrides: {
    wasmBinary: new Uint8Array(readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'))).buffer,
  },
})
// The package is CommonJS, so its types and its value do not agree about `default`.
const readWithJsqr = jsqr.default ?? (jsqr as unknown as typeof jsqr.default)

const letters = 'abcdefghijkmnpqrstuvwxyz23456789-_/?=&.~%'
/** An address of exactly this many bytes, with different letters for each `seed`. */
function addressOf(length: number, seed = length): string {
  let address = length < 14 ? 'http://' : 'https://poll.example.ca/'.slice(0, Math.max(12, length - 2))
  if (length < 14) address += 'a.b'
  for (let i = seed; address.length < length; i = (i * 31 + 7) % 10007) address += letters[i % letters.length]
  return address
}

/** Draws the svg that a page gets, a few pixels for each square. It reads only the text of the svg. */
function draw(svg: string, scale = 4) {
  const size = Number(/viewBox="0 0 (\d+) \1"/.exec(svg)![1])
  const width = size * scale
  const data = new Uint8ClampedArray(width * width * 4).fill(255)
  for (const [, x, y, run] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g))
    for (let py = Number(y) * scale; py < (Number(y) + 1) * scale; py++)
      for (let px = Number(x) * scale; px < (Number(x) + Number(run)) * scale; px++)
        data.fill(0, (py * width + px) * 4, (py * width + px) * 4 + 3)
  return { data, width, height: width, size }
}

const lengths = Array.from({ length: 204 }, (_, i) => i + 10)

test('jsqr and zxing both read every length from 10 to 213 bytes, and versions 1 to 10 all occur', async () => {
  test.setTimeout(120_000)
  const versions = new Set<number>()
  for (const length of lengths) {
    const address = addressOf(length)
    expect(address).toHaveLength(length)
    const picture = draw(joinCode(address, 'QR code'))
    const found = readWithJsqr(picture.data, picture.width, picture.height, { inversionAttempts: 'dontInvert' })
    expect(found?.data, `jsqr, ${length} bytes`).toBe(address)
    const [other, ...more] = await readBarcodes(
      { ...picture, colorSpace: 'srgb' },
      {
        formats: ['QRCode'],
        tryInvert: false,
        tryHarder: false,
      },
    )
    expect(more).toHaveLength(0)
    expect(other?.text, `zxing, ${length} bytes`).toBe(address)
    expect(other!.ecLevel).toBe('M')
    versions.add(found!.version)
    expect(picture.size).toBe(17 + 4 * found!.version + 8) // 4 quiet squares at each side
  }
  expect([...versions].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})

test('the squares equal those of uqr for the same version and mask, 8 masks, 20 addresses', () => {
  const versions = new Set<number>()
  for (let i = 0; i < 20; i++) {
    const address = addressOf(14 + Math.round((i * 199) / 19), i + 1)
    const bytes = [...new TextEncoder().encode(address)]
    for (let mask = 0; mask < 8; mask++) {
      const theirs = encode(bytes, { ecc: 'M', boostEcc: false, maskPattern: mask, border: 0 })
      versions.add(theirs.version)
      expect(squaresOf(address, mask), `${address.length} bytes, mask ${mask}`).toEqual(theirs.data)
    }
  }
  expect(versions.size).toBe(10)
})

test('it chooses one of the eight masks, and the same one each time', () => {
  for (const length of [30, 90, 213]) {
    const address = addressOf(length)
    const chosen = JSON.stringify(squaresOf(address))
    expect(JSON.stringify(squaresOf(address))).toBe(chosen)
    expect([0, 1, 2, 3, 4, 5, 6, 7].filter((mask) => JSON.stringify(squaresOf(address, mask)) === chosen)).toHaveLength(
      1,
    )
  }
})

test('the svg is black on its own white ground, says what it is, and has no style or script', () => {
  const svg = joinCode('https://poll.example.ca/KMPT', 'QR code for poll.example.ca, code KMPT')
  expect(svg).toMatch(
    /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll\.example\.ca, code KMPT"/,
  )
  expect(svg).toContain('<path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000"')
  expect(svg).not.toMatch(/style|script/)
})

test('a label with <img onerror> is words', () => {
  const svg = joinCode('https://poll.example.ca/KMPT', `"><img src=x onerror="alert(1)"> & 'more' &lt;`)
  expect(svg).toContain(
    'aria-label="&quot;&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;more&#39; &amp;lt;"',
  )
  expect(svg.match(/</g)).toHaveLength(4) // svg, two paths, and the end of svg
})

test('only a whole http or https address is accepted', () => {
  for (const wrong of [
    'javascript:alert(1)',
    'data:text/html,hello',
    'mailto:a@example.ca',
    'ftp://example.ca/a',
    'poll.example.ca/KMPT',
    '/KMPT',
    'https:poll.example.ca',
    'https://',
    '',
    ' ',
  ])
    expect(() => joinCode(wrong, 'QR code'), wrong).toThrow(/http:\/\/ or https:\/\//)
  expect(() => joinCode(undefined as unknown as string, 'QR code')).toThrow(/http:\/\/ or https:\/\//)
  expect(() => joinCode('HTTP://EXAMPLE.CA/KMPT', 'QR code')).not.toThrow()
})

test('an address over 213 bytes is refused, with its length', () => {
  expect(() => joinCode(addressOf(213), 'QR code')).not.toThrow()
  expect(() => joinCode(addressOf(214), 'QR code')).toThrow(/214 bytes.*213/)
  // Each of these letters is 6 bytes in an address.
  expect(() => joinCode(`https://poll.example.ca/${'é'.repeat(40)}`, 'QR code')).toThrow(/264 bytes.*213/)
})

test('an address with other letters is written as a browser sends it', () => {
  const picture = draw(joinCode('https://poll.example.ca/été 1', 'QR code'))
  expect(readWithJsqr(picture.data, picture.width, picture.height)?.data).toBe(
    'https://poll.example.ca/%C3%A9t%C3%A9%201',
  )
})

test('an empty label is refused, because a screen reader would say nothing', () => {
  for (const empty of ['', '  \n ', undefined as unknown as string, null as unknown as string])
    expect(() => joinCode('https://poll.example.ca/KMPT', empty), JSON.stringify(empty)).toThrow(
      /joinCode: give the picture a label/,
    )
})

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const withAPicture = globSync('examples/join/*.html', { cwd: new URL('../', import.meta.url).pathname })
  .sort()
  .filter((path) => read(path).includes('<svg'))

test('the picture in each example is what joinCode makes now', () => {
  expect(withAPicture.length).toBeGreaterThan(6)
  for (const path of withAPicture)
    expect(withPictures(read(path)) === read(path), `run \`node examples/join/build.ts\`: ${path}`).toBe(true)
})

test('each example with a picture shows the address and the code as text', () => {
  for (const path of withAPicture) {
    const html = read(path)
    const [, host, code] = /aria-label="QR code for ([^",]+), code (\w+)"/.exec(html)!
    const textOf = (name: string) =>
      new RegExp(`<(\\w+) class="${name}">(.*?)</\\1>`).exec(html)?.[2]!.replaceAll('<wbr>', '')
    expect(textOf('join-address'), path).toBe(host)
    expect(textOf('join-code'), path).toBe(code)
  }
})

// The rules of examples/join/server.js. express is not installed, so the test gives the file its imports:
// the package itself, and a small stand-in for express, with no network.

type Reply = { status: number; headers: Record<string, string>; body: string }
type Handler = (request: unknown, response: unknown, next: () => void) => unknown

function serve(env: Record<string, string> = {}) {
  const routes: { method?: string; path?: string; run: Handler[] }[] = []
  const given: { name: string; options: object }[] = []
  const printed: string[] = []
  const logged: unknown[] = []
  const through: Handler = (_, __, next) => next()
  const app = {
    use: (...all: (Handler | string)[]) => {
      if (typeof all[0] === 'function') routes.push({ run: all as Handler[] })
    },
    get: (path: string, ...run: Handler[]) => {
      routes.push({ method: 'GET', path, run })
    },
    post: (path: string, ...run: Handler[]) => {
      routes.push({ method: 'POST', path, run })
    },
    listen: (_port: unknown, ready?: () => void) => ready?.(),
  }
  const express = Object.assign(() => app, { static: () => through, urlencoded: () => through })
  const modules: Record<string, unknown> = { express, 'node:crypto': crypto, 'ubc-web-components': ubc }
  const source = read('examples/join/server.js').replace(
    /^import (\{[^}]*\}|\w+) from '(.*?)'$/gm,
    "const $1 = modules['$2']",
  )
  const inside: { wrong: Map<string, unknown> } = new Function(
    'modules',
    'process',
    'console',
    `${source}\nreturn { wrong }`,
  )(
    modules,
    { env },
    {
      log: (words: string) => printed.push(words),
      warn: (words: string) => printed.push(words),
      error: (error: unknown) => logged.push(error),
    },
  )

  /** One browser, with its own cookies. */
  function browser() {
    const cookies = new Map<string, string>()
    function send(method: string, url: string, body?: Record<string, unknown>): Reply {
      const { pathname, searchParams } = new URL(url, 'http://localhost')
      const reply: Reply = { status: 200, headers: {}, body: '' }
      const response = {
        status: (status: number) => ((reply.status = status), response),
        set: (name: string, value: string) => ((reply.headers[name.toLowerCase()] = value), response),
        cookie: (name: string, value: string, options: object) => {
          cookies.set(name, value)
          given.push({ name, options })
          return response
        },
        redirect: (status: number, to: string) => {
          reply.status = status
          reply.headers.location = to
        },
        send: (text: string) => {
          reply.body = text
        },
        end: () => {},
        json: (data: unknown) => {
          reply.body = JSON.stringify(data)
        },
      }
      const request = {
        method,
        headers: { cookie: [...cookies].map((each) => each.join('=')).join('; ') || undefined },
        body,
        params: {} as Record<string, string>,
        query: Object.fromEntries(searchParams),
        originalUrl: url,
      }
      // As in express: HEAD goes to the routes of GET, and a handler with four parts is for errors.
      const matches = routes.filter((route) => {
        if (!route.method) return true
        if (route.method !== (method === 'HEAD' ? 'GET' : method)) return false
        if (route.path === '/:code') return /^\/[^/]+$/.test(pathname)
        return route.path === pathname
      })
      const handlers = matches.flatMap(({ run }) => run)
      let at = 0
      const fail = (error: unknown) => {
        const handler = handlers.find((each) => each.length === 4) as ((...all: unknown[]) => void) | undefined
        if (!handler) throw error
        handler(error, request, response, () => {})
      }
      const next = () => {
        let handler = handlers[at++]
        while (handler?.length === 4) handler = handlers[at++]
        if (handler) handler(request, response, next)
        else reply.status = 404
      }
      try {
        // express reads the part of the address that a route names, and fails when it is not well formed.
        if (matches.some((route) => route.path === '/:code'))
          request.params.code = decodeURIComponent(pathname.slice(1))
        next()
      } catch (error) {
        fail(Object.assign(error as Error, { status: error instanceof URIError ? 400 : undefined }))
      }
      return reply
    }
    return {
      cookies,
      get: (url: string) => send('GET', url),
      head: (url: string) => send('HEAD', url),
      post: (url: string, body: Record<string, unknown> = {}) => send('POST', url, body),
    }
  }

  /** The presenter opens the link that the server printed. */
  const presenter = () => {
    const each = browser()
    each.get(new URL(printed.join(' ').match(/https?:\S+\/host\?key=\S+/)![0]).href)
    return each
  }
  const openClass = () => {
    const host = presenter()
    host.post('/host/open')
    return { host, code: /class="join-code">(\w+)</.exec(host.get('/wall').body)![1]! }
  }
  return { browser, presenter, openClass, given, logged, wrong: inside.wrong }
}

const countOn = (host: ReturnType<ReturnType<typeof serve>['browser']>) =>
  JSON.parse(host.get('/wall.json').body).count as number
/** A code of the right shape that is not the code of the class. */
const otherThan = (code: string) => (code === 'ZZZZ' ? 'YYYY' : 'ZZZZ')

test.describe('the server of the join code', () => {
  test('a code has 4 letters, none of them 0, O, 1, I or L, and each class has a new one', () => {
    const { presenter } = serve()
    const host = presenter()
    const codes = new Set<string>()
    for (let i = 0; i < 200; i++) {
      host.post('/host/open')
      const code = /class="join-code">(\w+)</.exec(host.get('/wall').body)![1]!
      expect(code).toMatch(/^[A-HJKMNP-Z]{4}$/)
      codes.add(code)
    }
    expect(codes.size).toBeGreaterThan(195)
  })

  test('the wall shows the picture of joinCode, and the address and the code in words', () => {
    const { openClass } = serve({ PUBLIC_ADDRESS: 'https://poll.example.ca' })
    const { host, code } = openClass()
    const wall = host.get('/wall').body
    expect(wall).toContain(ubc.joinCode(`https://poll.example.ca/${code}`, `QR code for poll.example.ca, code ${code}`))
    expect(wall).toContain('<strong class="join-address">poll.<wbr>example.<wbr>ca</strong>')
  })

  test('a typed code joins in capital or small letters, and so does the address in the picture', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    for (const typed of [code, code.toLowerCase(), ` ${code.slice(0, 2)} ${code.slice(2).toLowerCase()} `])
      expect(browser().post('/join', { code: typed })).toMatchObject({ status: 303, headers: { location: '/in?new' } })
    expect(browser().get(`/${code.toLowerCase()}`)).toMatchObject({ status: 303, headers: { location: '/in?new' } })
    expect(countOn(host)).toBe(4)
  })

  test('one browser is counted one time, and the wall gets a count and never a name', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    const person = browser()
    person.post('/join', { code, name: 'Sam Example' })
    person.post('/join', { code })
    person.get(`/${code}`)
    expect(Object.keys(JSON.parse(host.get('/wall.json').body))).toEqual(['count', 'page'])
    expect(countOn(host)).toBe(1)
    expect(host.get('/wall').body).toContain('<strong>1</strong> has joined')
    expect(host.get('/wall').body).not.toContain('Sam Example')
  })

  test('only the presenter sees the wall, or opens, starts or ends a class', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    const person = browser()
    person.post('/join', { code })
    for (const url of ['/wall', '/wall.json', '/host', '/host?key=guess']) {
      const reply = person.get(url)
      expect(reply.status, url).toBe(403)
      expect(reply.body, url).not.toContain(code)
    }
    for (const url of ['/host/open', '/host/start', '/host/end']) expect(person.post(url).status, url).toBe(403)
    expect(host.get('/wall').body).toContain(code)
    expect(JSON.parse(person.get('/question.json').body)).toEqual({ open: false, joined: true })
  })

  test('the presenter starts the question, and only a browser that joined sees it', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    const person = browser()
    const stranger = browser()
    person.post('/join', { code })
    expect(JSON.parse(person.get('/question.json').body)).toEqual({ open: false, joined: true })
    expect(person.get('/question').headers.location).toBe('/in')
    const before = JSON.parse(host.get('/wall.json').body).page
    host.post('/host/start')
    expect(JSON.parse(host.get('/wall.json').body).page).not.toBe(before)
    expect(JSON.parse(person.get('/question.json').body)).toEqual({ open: true, joined: true })
    expect(person.get('/question').status).toBe(200)
    expect(JSON.parse(stranger.get('/question.json').body)).toEqual({ open: false, joined: false })
    expect(stranger.get('/question').status).toBe(303)
    stranger.post('/join', { code: otherThan(code) }) // now it has a cookie, and it has not joined
    expect(stranger.get('/in').headers.location).toBe('/?ended')
    expect(host.get('/wall').body).toContain('slot="aside" class="join')
  })

  test('the code ends with the class: when the presenter ends it, or after three hours', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    const person = browser()
    person.post('/join', { code })
    host.post('/host/start')
    host.post('/host/end')
    expect(browser().post('/join', { code }).body).toContain('the class may have ended')
    expect(JSON.parse(person.get('/question.json').body)).toEqual({ open: false, joined: false })
    expect(host.get('/wall').body).toContain('No class is open')

    const second = openClass()
    const now = Date.now
    try {
      const start = now()
      Date.now = () => start + 3 * 60 * 60 * 1000 + 1000
      expect(browser().post('/join', { code: second.code }).status).toBe(422)
    } finally {
      Date.now = now
    }
  })

  test('after 8 wrong codes a browser waits one minute, and no other browser does', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    const person = browser()
    for (let i = 0; i < 8; i++) expect(person.post('/join', { code: otherThan(code) }).status).toBe(422)
    const refused = person.post('/join', { code })
    expect(refused.status).toBe(429)
    expect(refused.body).toContain('Wait one minute')
    expect(person.get(`/${code}`).status, 'the picture is no way around it').toBe(429)
    // Each request of the test has no network address at all, as a room behind one address has only one.
    expect(browser().post('/join', { code }).status).toBe(303)
    const now = Date.now
    try {
      const start = now()
      Date.now = () => start + 61_000
      expect(person.post('/join', { code }).status).toBe(303)
    } finally {
      Date.now = now
    }
    expect(countOn(host)).toBe(2)
  })

  test('a browser that throws its cookie away can guess again, so the limit is not a lock', () => {
    const { browser, openClass } = serve()
    const { code } = openClass()
    const person = browser()
    for (let i = 0; i < 9; i++) person.post('/join', { code: otherThan(code) })
    person.cookies.clear()
    expect(person.post('/join', { code }).status).toBe(303)
  })

  test('words from a person are words in the page of a wrong code', () => {
    const { browser, openClass } = serve()
    openClass()
    for (const typed of ['"><img src=x>', ['<b>', '<i>'] as unknown as string]) {
      const reply = browser().post('/join', { code: typed })
      expect(reply.status).toBe(422)
      expect(reply.body).not.toMatch(/<img|<b>|<i>/i)
      expect(reply.body).toContain('aria-invalid="true" aria-describedby="wrong"')
      expect(reply.body, 'it puts the focus in the box').toContain('<script type="module" src="wrong.js"></script>')
    }
  })

  test('a phone of an ended class is told that it has not joined, also when the next class has started', () => {
    const { browser, openClass } = serve()
    const first = openClass()
    const person = browser()
    person.post('/join', { code: first.code })
    const second = openClass()
    second.host.post('/host/start')
    expect(JSON.parse(person.get('/question.json').body)).toEqual({ open: false, joined: false })
    expect(person.get('/in').headers.location).toBe('/?ended')
    expect(person.get('/?ended').body).toContain('>You are not in a class now. The class may have ended.</p>')
  })

  test('the example of the answer to /question.json has the same names as the answer', () => {
    const { browser, openClass } = serve()
    openClass()
    const answer = JSON.parse(browser().get('/question.json').body)
    expect(Object.keys(JSON.parse(read('examples/join/question.json')))).toEqual(Object.keys(answer))
    expect(read('pages/join.html')).toContain('<code>{ "open": false, "joined": true }</code>')
  })

  test('a cookie that is not a UUID gets a new one, and is never kept', () => {
    const { browser, openClass, wrong } = serve()
    const { code } = openClass()
    for (const id of ['x'.repeat(15_000), 'me', '00000000-0000-0000-0000-00000000000', `${crypto.randomUUID()}x`]) {
      const person = browser()
      person.cookies.set('browser', id)
      person.post('/join', { code: otherThan(code) })
      expect(person.cookies.get('browser'), id.slice(0, 40)).toMatch(
        /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/,
      )
      expect(wrong.has(id)).toBe(false)
    }
    const person = browser()
    const id = crypto.randomUUID()
    person.cookies.set('browser', id)
    person.post('/join', { code: otherThan(code) })
    expect(person.cookies.get('browser')).toBe(id)
    expect(wrong.has(id)).toBe(true)
  })

  test('the counts whose minute is over are deleted', () => {
    const { browser, openClass, wrong } = serve()
    const { code } = openClass()
    const now = Date.now
    try {
      const start = now()
      Date.now = () => start
      for (let i = 0; i < 5; i++) browser().post('/join', { code: otherThan(code) })
      Date.now = () => start + 30_000
      const later = browser()
      later.post('/join', { code: otherThan(code) })
      expect(wrong.size).toBe(6)
      Date.now = () => start + 61_000
      browser().post('/join', { code: otherThan(code) })
      expect(wrong.size).toBe(2)
      expect(wrong.has(later.cookies.get('browser')!)).toBe(true)
    } finally {
      Date.now = now
    }
  })

  test('with cookies blocked, a right code leads to a page that says why', () => {
    const { browser, openClass } = serve()
    const { code } = openClass()
    const person = browser()
    expect(person.post('/join', { code }).headers.location).toBe('/in?new')
    person.cookies.clear() // the browser kept nothing
    expect(person.get('/in?new').headers.location).toBe('/?again')
    expect(person.get('/in').headers.location, 'a person who opens a link has done nothing wrong').toBe('/')
    const page = person.get('/?again').body
    expect(page).toContain(
      '<p id="wrong" class="join-wrong">This browser did not keep your place. Allow cookies, then type the code again.</p>',
    )
    expect(page).toContain('<title>Not joined, Join the poll</title>')
    expect(page).toContain('aria-describedby="wrong"')
    expect(page, 'no code was wrong').not.toContain('aria-invalid')
    expect(person.get('/').body).not.toContain('join-wrong')
  })

  test('an empty code asks for the code, and is not a guess', () => {
    const { browser, openClass, wrong } = serve()
    openClass()
    for (const body of [{ code: '   ' }, {}, { 'code[]': ['a', 'b'] }]) {
      const reply = browser().post('/join', body)
      expect(reply.status).toBe(422)
      expect(reply.body).toContain('>Type the code on the wall.</p>')
      expect(reply.body).not.toContain('No open poll')
    }
    expect(wrong.size).toBe(0)
  })

  test('the wall says 1 has joined, and have for all other numbers', () => {
    const { browser, openClass } = serve()
    const { host, code } = openClass()
    expect(host.get('/wall').body).toContain('<strong>0</strong> have joined')
    browser().post('/join', { code })
    expect(host.get('/wall').body).toContain('<strong>1</strong> has joined')
    browser().post('/join', { code })
    expect(host.get('/wall').body).toContain('<strong>2</strong> have joined')
  })

  test('a request with HEAD only looks: it does not join, and is not a guess', () => {
    const { browser, openClass, wrong } = serve()
    const { host, code } = openClass()
    for (const url of [`/${code}`, `/${otherThan(code)}`]) {
      const reply = browser().head(url)
      expect(reply.status, url).toBe(200)
      expect(reply.headers.location, url).toBeUndefined()
    }
    expect(countOn(host)).toBe(0)
    expect(wrong.size).toBe(0)
  })

  test('a malformed address gets a short page, with no folder of the server', () => {
    const { browser } = serve()
    const reply = browser().get('/%E0%A4')
    expect(reply.status).toBe(400)
    expect(reply.body).toContain('<h1>This did not work</h1>')
    expect(reply.body).not.toMatch(/URIError|node_modules|server\.js:| at /)
  })

  /** A form as its tags and words, so that the order of attributes and the spaces between lines do not count. */
  const formOf = (page: string) =>
    /<form[\s\S]*?<\/form>/
      .exec(page)![0]
      .replace(
        /<(\w+)\s+([^>]*)>/g,
        (_, tag: string, all: string) =>
          `<${tag} ${all
            .match(/[\w-]+(="[^"]*")?/g)!
            .sort()
            .join(' ')}>`,
      )
      .replace(/>\s+</g, '><')

  test('the form of the server is the form of type.html and of wrong.html', () => {
    const { browser, openClass } = serve()
    openClass()
    expect(formOf(browser().get('/').body)).toBe(formOf(read('examples/join/type.html')))
    expect(formOf(browser().post('/join', { code: 'kmpf' }).body)).toBe(formOf(read('examples/join/wrong.html')))
  })

  test('cookies are HttpOnly and SameSite=Lax, Secure with https, and each page has the strict policy', () => {
    for (const [PUBLIC_ADDRESS, secure] of [
      ['https://poll.example.ca', true],
      ['http://localhost:3000', false],
    ] as const) {
      const { browser, openClass, given } = serve({ PUBLIC_ADDRESS })
      openClass()
      const reply = browser().post('/join', { code: 'ZZZZ' })
      expect(reply.headers['content-security-policy']).toBe("default-src 'self'; style-src 'self'; script-src 'self'")
      expect(given.map(({ name }) => name)).toEqual(expect.arrayContaining(['staff', 'browser']))
      for (const { options } of given) expect(options).toEqual({ httpOnly: true, sameSite: 'lax', secure })
    }
  })
})

// wall.js in a browser, on the wall page that the server makes. The app behind it answers as the test says.
test.describe('wall.js asks the app', () => {
  async function onTheWall(page: Page) {
    const server = serve()
    const { host, code } = server.openClass()
    const app = {
      asked: 0,
      loaded: 0,
      status: 200,
      hang: false,
      join: () => {
        server.browser().post('/join', { code })
      },
      start: () => {
        host.post('/host/start')
      },
    }
    await stopClock(page)
    // `open` serves the files, and a route that comes later goes first.
    await open(page, 'examples/join/type.html')
    await page.route('http://ubc.test/wall', (route) => {
      app.loaded++
      const forbidden = app.status === 403
      return route.fulfill({
        status: app.status,
        contentType: 'text/html',
        body: forbidden
          ? '<!doctype html><title>Presenter only</title><h1>Presenter only</h1>'
          : host.get('/wall').body,
      })
    })
    await page.route('http://ubc.test/wall.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: read('examples/join/wall.js') }),
    )
    await page.route('http://ubc.test/wall.json', async (route) => {
      app.asked++
      if (app.hang) return
      await route.fulfill({
        status: app.status,
        contentType: 'application/json',
        body: app.status === 200 ? host.get('/wall.json').body : '{}',
      })
    })
    await page.goto('http://ubc.test/wall')
    await expect.poll(() => app.asked).toBe(1)
    await settle(page)
    return app
  }

  test('it shows the count, with has for one and have for more', async ({ page }) => {
    const app = await onTheWall(page)
    const count = page.locator('.join-count')
    for (const [asked, words] of [
      [2, '1 has joined'],
      [3, '2 have joined'],
    ] as const) {
      app.join()
      await pass(page, 3000)
      await expect.poll(() => app.asked).toBe(asked)
      await expect(count).toHaveText(words)
    }
    expect(app.loaded).toBe(1)
  })

  test('it loads the page again when the presenter starts', async ({ page }) => {
    const app = await onTheWall(page)
    app.start()
    await pass(page, 3000).catch(() => {}) // the page goes away
    await expect.poll(() => app.loaded).toBe(2)
    await expect(page.getByText('Answer on your phone.')).toBeVisible()
  })

  test('a request with no answer ends after 10 seconds, and it asks again', async ({ page }) => {
    const app = await onTheWall(page)
    app.hang = true
    await pass(page, 3000)
    await expect.poll(() => app.asked).toBe(2)
    await pass(page, 9000)
    expect(app.asked, 'it still waits for the answer').toBe(2)
    app.hang = false
    await pass(page, 1000) // the end of the 10 seconds
    await pass(page, 3000)
    await expect.poll(() => app.asked).toBe(3)
  })

  test('after a 403 it loads the page again, so that no old code stays on the wall', async ({ page }) => {
    const app = await onTheWall(page)
    app.status = 403
    await pass(page, 3000).catch(() => {}) // the page goes away
    await expect(page.getByRole('heading', { name: 'Presenter only' })).toBeVisible()
    expect(app.loaded).toBe(2)
  })
})
