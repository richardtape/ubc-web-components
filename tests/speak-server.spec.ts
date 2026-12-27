// The rules of examples/speak/server.js, and both ways to get words, from a pretend microphone to the box.
import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { expect, test } from '@playwright/test'
import { listen } from './pages.ts'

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
let server: ChildProcess, url: string
test.beforeAll(async () => {
  server = spawn(process.execPath, ['examples/speak/server.js'], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  url = await new Promise<string>((done, fail) => {
    server.stdout!.once('data', (line) => done(String(line).trim().replace('localhost', '127.0.0.1')))
    server.once('exit', () => fail(new Error('the server stopped')))
  })
})
test.afterAll(() => server.kill())

const signIn = async () => (await fetch(url)).headers.get('set-cookie')!.split(';')[0]!
const post = (cookie: string, size: number, headers = {}) => {
  const body = new FormData()
  body.append('sound', new File([new Uint8Array(size)], 'speech.webm', { type: 'audio/webm' }))
  return fetch(`${url}/words`, {
    method: 'POST',
    body,
    headers: { cookie, 'sec-fetch-site': 'same-origin', ...headers },
  }).then(
    ({ status }) => status,
    () => 0,
  )
}
/** The first line of the answer to a request for a socket. */
const knock = (headers: Record<string, string>) =>
  new Promise<string>((done) => {
    const { host, port } = new URL(url)
    const socket = connect(Number(port), '127.0.0.1', () =>
      socket.write(
        `GET /words HTTP/1.1\r\nHost: ${host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n${Object.entries(
          headers,
        )
          .map(([name, value]) => `${name}: ${value}\r\n`)
          .join('')}\r\n`,
      ),
    )
    socket.once('data', (data) => {
      done(String(data).split('\r\n')[0]!)
      socket.destroy()
    })
    socket.once('close', () => done('closed'))
  })

test.describe('the server', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test('takes sound only from a person who is signed in, from its own pages, and not too much', async () => {
    const cookie = await signIn()
    expect(await post('', 100)).toBe(401)
    expect(await post(cookie, 100, { 'sec-fetch-site': 'cross-site' })).toBe(403)
    expect(await post(cookie, 100)).toBe(200)
    expect([413, 0]).toContain(await post(cookie, 21_000_000)) // it closes the line, and fetch can miss the answer
    const { origin } = new URL(url)
    expect(await knock({ cookie, origin })).toContain('101')
    expect(await knock({ origin })).toContain('401')
    expect(await knock({ cookie, origin: 'https://bad.example' })).toContain('403')
    expect(await knock({ cookie })).toContain('403')
  })

  test('gives each person a number of recordings, so nobody can spend the money of the class', async () => {
    const cookie = await signIn()
    const all = []
    for (let i = 0; i < 31; i++) all.push(await post(cookie, 10))
    expect(all.slice(0, 30)).toEqual(Array(30).fill(200))
    expect(all[30]).toBe(429)
    expect(await post(await signIn(), 10), 'another person').toBe(200)
  })
})

test('a service that fails, and a line that is lost, stop nobody: the next recording works', async ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'it is the same for each browser')
  const folder = `${process.cwd()}/examples/speak`
  const code = readFileSync(`${folder}/server.js`, 'utf8')
    .replace("'./socket.js'", `'${folder}/socket.js'`)
    .replace('import.meta.dirname', `'${folder}'`)
    .replace(
      'function writeDownLive(say, signal) {',
      "async function writeDownLive(say, signal) {\n  if (isFirst) { isFirst = false; throw Object.assign(new Error('the words of a student'), { key: 'SECRET' }) }",
    )
    .replace('const open = ', 'let isFirst = true\nconst open = ')
    .replace(
      'hear(piece) {',
      "hear(piece) {\n      if (piece.length === 2) throw new Error('the service is full')\n      signal.addEventListener('abort', () => console.log('let go'), { once: true })",
    )
  const other = spawn(process.execPath, ['--input-type=module', '-e', code], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  try {
    let said = '',
      log = ''
    other.stderr.on('data', (line) => {
      log += line
    })
    other.stdout.on('data', (line) => {
      said += line
    })
    await expect.poll(() => said).toContain('http')
    const at = said.trim().replace('localhost', '127.0.0.1')
    const cookie = (await fetch(at)).headers.get('set-cookie')!.split(';')[0]!
    /** A socket that sends one piece of this many bytes, as a browser does. */
    const say = (bytes: number) =>
      new Promise<{ line: string; socket: Socket }>((done) => {
        const { host, port, origin } = new URL(at)
        const socket = connect(Number(port), '127.0.0.1', () =>
          socket.write(
            `GET /words HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${origin}\r\nCookie: ${cookie}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`,
          ),
        )
        socket.on('error', () => {})
        socket.once('data', (data) => {
          socket.write(Buffer.from([0x82, 0x80 | bytes, 0, 0, 0, 0, ...Array<number>(bytes).fill(0)]))
          done({ line: String(data).split('\r\n')[0]!, socket })
        })
      })
    const refused = await say(4) // the service says no at its start, and a line to a service is often async
    expect(refused.line).toContain('101')
    await new Promise((done) => {
      refused.socket.once('close', done)
    })
    const failed = await say(2)
    expect(failed.line).toContain('101')
    await new Promise((done) => {
      failed.socket.once('close', done)
    })
    expect((await fetch(at)).status, 'the server still runs').toBe(200)

    const silent = await say(4) // the phone changed its network: this line never ends by itself
    const next = await say(4)
    expect(next.line).toContain('101')
    await expect.poll(() => said, 'the service hears that nobody waits').toContain('let go')
    expect(log).toContain('The words did not come')
    expect(log, 'an error can hold a key, or the words').not.toMatch(/SECRET|student/)
    next.socket.on('data', () => {})
    const flood = Buffer.from([0x82, 0xfe, 0x20, 0, 0, 0, 0, 0, ...Array<number>(8192).fill(0)])
    for (let i = 0; i < 3000; i++) next.socket.write(flood) // 24 MB, and five minutes are 14.4 MB
    await expect.poll(() => next.socket.destroyed, 'one line has a limit').toBe(true)
    silent.socket.destroy()
    next.socket.destroy()
  } finally {
    other.kill()
  }
})

for (const [path, name] of [
  ['/after', 'after the stop'],
  ['/while', 'while the person speaks'],
] as const)
  test(`a person speaks, and the words of the server come ${name}`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'its test browser has no microphone')
    const said = listen(page)
    await page.goto(url + path)
    await expect(page.getByText('The words are made up.', { exact: true })).toBeVisible()
    await page.locator('ubc-speak').getByRole('button', { name: 'Speak' }).click()
    await expect(page.locator('ubc-writing > .ubc-spoken')).toContainText('Listening')
    if (path === '/while') await expect(page.locator('textarea')).toHaveValue(/^These words/)
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Stop, and use the words' }).click()
    await expect(page.locator('ubc-writing > .ubc-spoken')).toContainText('Check the words')
    await expect(page.locator('textarea')).toHaveValue(
      path === '/while' ? /We got [1-9][\d.]* seconds of sound\.$/ : /We got [1-9]\d* KB of sound\.$/,
    )
    if (path === '/while') {
      // a drop is no fault
      await page.locator('ubc-speak').getByRole('button', { name: 'Speak' }).click()
      await expect(page.locator('ubc-writing > .ubc-spoken')).toContainText('Listening')
      await expect(page.locator('textarea')).toHaveValue(/sound\. These words/)
      await page.getByRole('button', { name: 'Stop, and drop what I said' }).click()
    }
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByRole('paragraph').filter({ hasText: 'There is no AI here.' })).toBeVisible() // a screen reader hears it from another part
    expect(said.filter((each) => !each.includes('execution of microtasks'))).toEqual([]) // Firefox says that about its own order
  })
