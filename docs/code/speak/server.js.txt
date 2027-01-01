// Takes the sound of ubc-speak, and gives back words: after the stop, or while the person speaks. It needs only Node: `node server.js`.
// It needs socket.js beside it, and the pages with their scripts. NO SERVICE HEARS THE SOUND HERE: the words are made up, and each page says so.
// The sound is only in memory, until its words are there. Nothing writes it on the disk or in a log.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir, startReply } from 'ubc-web-components'
import { accept, refuse } from './socket.js'

// ---- Put your service here. Its key stays on this server, and never goes in a page. Ask first if your data level allows this service.

/** After the stop: `sound` is a File. The kind is audio/mp4, audio/webm or audio/ogg. `signal` aborts when the person drops the sound. */
async function writeDown(sound, signal) {
  signal.throwIfAborted()
  return { text: `These words are made up. We got ${Math.ceil(sound.size / 1000)} KB of sound.`, unsure: ['made up'] }
}

/**
 * While the person speaks: this server calls `hear` with each piece, and `end` after the last one. `say` sends the whole text until now to the page.
 * The socket closes when `end` is done. So let `end` wait for the last text of your service, or the last words of the person are lost.
 * `signal` aborts when nobody waits any more: the person dropped the sound or left, or the line is lost. Close your line to the service then.
 * It can be async, for a service that takes time to open. When something here throws or rejects, the person can try again.
 */
function writeDownLive(say, signal) {
  const made = 'These words are made up. They come while you speak, and they stop before you do.'.split(' ')
  let seconds = 0
  return {
    hear(piece) {
      if (signal.aborted) return
      const before = Math.floor(seconds * 3)
      seconds += piece.length / 2 / 24_000 // 16-bit, one channel, 24,000 a second
      const now = Math.floor(seconds * 3)
      if (now > before) say({ text: made.slice(0, now).join(' ') })
    },
    async end() {
      const text = made.slice(0, Math.max(5, Math.floor(seconds * 3))).join(' ')
      say({ text: `${text} We got ${seconds.toFixed(1)} seconds of sound.`, unsure: ['made up'] })
    },
  }
}

// ---- The rules

/** Says that something failed, and never why: an error of a service can hold its key, the sound or the words of the person. */
const log = (what, error) => console.error(`${what}: ${error?.name ?? 'Error'} ${error?.status ?? ''}`)

/** The most bytes of a recording. Five minutes are about 5 MB. As pieces they are 14.4 MB, and Try again sends them all at once. */
const most = 10_000_000, mostLive = 20_000_000
/** The longest socket: the five minutes of the element, and one more. */
const longest = 6 * 60_000
/** The most recordings of a person in ten minutes. Each one can cost money. */
const mostTimes = 30
const times = new Map()
setInterval(() => times.clear(), 10 * 60_000).unref()
/** Counts this recording. It says no when the person had too many. */
const mayAsk = (person) => {
  const count = (times.get(person) ?? 0) + 1
  times.set(person, count)
  return count <= mostTimes
}

// Put the sign-in of your app here, and check that the person is in this class. This stand-in believes any name, and proves nothing.
const personOf = ({ headers }) => /(?:^|; )person=([\w-]+)/.exec(headers.cookie ?? '')?.[1]

/** The whole post, or undefined when it is too long. */
async function read(request, most) {
  const parts = []
  let size = 0
  for await (const part of request) {
    if ((size += part.length) > most) return
    parts.push(part)
  }
  return new Response(Buffer.concat(parts), { headers: { 'content-type': request.headers['content-type'] ?? '' } }).formData()
}

const here = import.meta.dirname
const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
const files = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, join(assetsDir, name)]))
for (const name of ['speak.js', 'while.js', 'ask.js']) files.set(`/${name}`, join(here, name))
const pages = { '/': 'toolbar.html', '/after': 'toolbar.html', '/line': 'line.html', '/while': 'while.html' }
// Take this away when a service writes the words down.
const notice = `<p><strong>The words are made up.</strong> No service hears you, and nothing keeps your sound. Words <a href="/after">after you stop</a>, <a href="/line">on one line</a>, or <a href="/while">while you speak</a>.</p>`

const server = createServer(async (request, response) => {
  // The microphone is for this app only. The browser sends to this app only, and that is the socket too.
  response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
  response.setHeader('permissions-policy', 'microphone=(self)')
  const path = request.url.split('?')[0]
  const person = personOf(request)
  const answer = (status, kind = 'text/plain', body = '') => response.writeHead(status, { 'content-type': `${kind}; charset=utf-8` }).end(body)
  try {
    if (request.method === 'GET') {
      if (files.has(path)) return answer(200, kinds[extname(path)], readFileSync(files.get(path)))
      if (!(path in pages)) return answer(404)
      if (!person) response.setHeader('set-cookie', `person=${randomUUID()}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
      return answer(200, 'text/html', readFileSync(join(here, pages[path]), 'utf8').replace(/<div slot="top">/, (start) => `${start}${notice}`))
    }
    if (request.method !== 'POST') return answer(405)
    if (!person) return answer(401)
    if (request.headers['sec-fetch-site'] !== 'same-origin') return answer(403) // a page of another site sends it
    if (path === '/words') {
      if (!mayAsk(person)) return answer(429)
      const left = new AbortController()
      response.on('close', () => left.abort())
      const sound = (await read(request, most))?.get('sound')
      if (sound === undefined) {
        response.setHeader('connection', 'close') // the rest of a long post is not read
        return answer(413)
      }
      if (!(sound instanceof File) || !/^audio\/(mp4|webm|ogg)/.test(sound.type)) return answer(415)
      return answer(200, 'application/json', JSON.stringify(await writeDown(sound, left.signal)))
    }
    if (path === '/chat') { // a real chat is in the page "Chat server"
      const reply = startReply(response)
      reply.add('There is no AI here. It is only a place to send your words to.')
      return reply.end()
    }
    answer(404)
  } catch (error) {
    log('A request failed', error)
    if (response.headersSent) response.destroy()
    else answer(500)
  }
})

// While the person speaks. A page of any site can open a socket, and the browser sends the cookie too. So look at `origin`.
// A proxy before this server must keep the header Host, and pass Upgrade on.
const open = new Map()
server.on('upgrade', (request, line) => {
  line.on('error', () => line.destroy())
  const { origin, host } = request.headers
  const person = personOf(request)
  if (request.url !== '/words' || !request.headers['sec-websocket-key']) return refuse(line, 404, 'Not Found')
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return refuse(line, 403, 'Forbidden')
  if (!person) return refuse(line, 401, 'Unauthorized')
  if (!mayAsk(person)) return refuse(line, 429, 'Too Many Requests')
  // A person has one line. When a phone goes from wifi to its mobile network, the old one can stay for minutes, and nobody is there.
  open.get(person)?.close(1008)

  const left = new AbortController()
  /** One recording fails, and the others go on. Without this, an error here stops the whole server. */
  const fail = (error) => {
    log('The words did not come', error)
    socket.close(1011)
  }
  const end = setTimeout(() => socket.close(1008), longest)
  const socket = accept(request, line, {
    most: 10_000, // a piece has 4,800 bytes
    all: mostLive,
    async heard(message) {
      try {
        const service = await words
        if (typeof message !== 'string') return await service.hear(message)
        if (message !== 'end') return
        await service.end()
        socket.close()
      } catch (error) {
        fail(error)
      }
    },
    gone() {
      clearTimeout(end)
      left.abort()
      if (open.get(person) === socket) open.delete(person)
    },
  })
  open.set(person, socket)
  const words = (async () => writeDownLive(socket.send, left.signal))()
  words.catch(fail)
})

// Only this computer can open it. Your proxy gives the app to the others, with https: without it, a browser gives no microphone.
server.listen(process.env.PORT ?? 3000, '127.0.0.1', () => console.log(`http://localhost:${server.address().port}`))
