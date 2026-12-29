# Dictation `ubc-speak`

A button in the box of ubc-writing: a person speaks, and your app writes the words down. It never sends anything by itself.

## When not to use it

- For a recording that the person hands in, use something else. This sound is only for the words.
- For a live conversation by voice with an AI, use a tool of your own. Its button can stand in the same box.
- Do not use it without a service that writes the words down. The element has none.

## The smallest example

### A longer answer, with the word on the button

[Example: A longer answer, with the word on the button](examples/speak/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="speak.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Explain the greenhouse effect in your own words</h1>
    <form method="post" action="/answers">
      <ubc-writing name="explain" max="600">
        <label for="explain">Your answer</label>
        <textarea id="explain" name="explain" required></textarea>
        <ubc-speak slot="tools" look="word"></ubc-speak>
        <p slot="below">No service hears you here. The words are made up.</p>
      </ubc-writing>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

speak.js:

```js
// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

Write it in [ubc-writing](ubc-writing.md), after the textarea. The examples on this page have no server. A script answers in its place, and the sound goes nowhere.

- `slot="tools-end"` puts it beside Send. `slot="tools"` puts it at the start.
- With no `look`, the button is a microphone. `look="word"` also shows the word “Speak”. Use it where people meet the box for the first time.
- With no script, the element shows nothing, and the box works as before.

## In a conversation

### The microphone in the toolbar of ubc-chat

[Example: The microphone in the toolbar of ubc-chat](examples/speak/toolbar.html)

toolbar.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="speak.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="toolbar">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<select slot="tools" name="notes" aria-label="Which notes to use">
<option value="3">Week 3 notes</option>
<option value="all">All weeks</option>
</select>
<ubc-speak slot="tools-end"></ubc-speak>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<p slot="below">No service hears you here. The words are made up.</p>
</ubc-writing>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

speak.js:

```js
// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

### The microphone in one line

[Example: The microphone in one line](examples/speak/line.html)

line.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="speak.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="line">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<ubc-speak slot="tools-end"></ubc-speak>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<p slot="below">No service hears you here. The words are made up.</p>
</ubc-writing>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

speak.js:

```js
// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

In the second one, the first answer fails, so that you see “Try again”. In `layout="line"`, the level of the sound takes the place of the box while the person speaks.

## What your app does

The element sends the sound nowhere. When a person starts, your app gets the event `ubc-speak`. Your app sends the sound to your own server, and gives the words back:

```
const writeDown = async ({ recording, signal }) => {
const { file } = await recording // after Stop
const body = new FormData()
body.append('sound', file)
const response = await fetch('/words', { method: 'POST', body, signal })
if (!response.ok) throw new Error('no words')
return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

1. Listen for `ubc-speak` on the element, or on the page.
2. Call `detail.answer(…)` in the listener at once, before any `await`. Give it a promise of `{ text, unsure }`, or [a list that goes on](#while).
3. `unsure` is a list of the words that your service is not sure of. The person reads them below the box. You can leave it out.
4. Wait for `detail.recording`. It gives `{ file, seconds }` after the person stops.
5. Give `detail.signal` to `fetch`. It aborts when the person drops the sound or leaves, and when the element waits no more.

The form waits for the words. A `type="button"` that sends with your own script does not. So in its listener, send nothing while the textarea is `readOnly`.

When nobody calls `answer`, the console says so, and the microphone goes off.

## More than one box

Listen on the `document`, as the examples do. Then one listener answers each `ubc-speak` of the page. `event.target` says which one it is.

A person speaks in one box at a time. When a person starts in another box, the first recording ends as with Stop, and its words come into the first box.

## Words while a person speaks

### The words come while the person speaks

[Example: The words come while the person speaks](examples/speak/while.html)

while.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="while.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="toolbar">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<ubc-speak slot="tools-end"></ubc-speak>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<p slot="below">No service hears you here. The words are made up.</p>
</ubc-writing>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

while.js:

```js
// Words while the person speaks. Your own server sends the pieces to the service. It answers with { "text": "…", "unsure": ["…"] }: the whole text until now.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
async function* listen({ pieces, signal }) {
  const socket = new WebSocket('/words')
  const answers = new ReadableStream({
    start(list) {
      const lost = () => {
        socket.onclose = socket.onmessage = null // this is the end of it
        socket.close()
        list.error(new Error('the connection is lost'))
      }
      socket.onmessage = ({ data }) => list.enqueue(JSON.parse(data))
      socket.onclose = ({ code }) => (code === 1000 ? list.close() : lost()) // your server closes with 1000 after the last words
      socket.onopen = () => pieces.pipeTo(new WritableStream({
        write: (piece) => socket.send(piece),
        close: () => socket.send('end'), // the person stopped
      })).catch(lost)
    },
  }).getReader()
  signal.addEventListener('abort', () => socket.close()) // also when the server is silent for too long
  for (;;) {
    const { done, value } = await answers.read()
    if (done) return
    yield value
  }
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(listen(detail)))
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

Some services write the words down as they hear them. Then give `answer` a list that goes on, such as an async generator. The words show in the box as they come, and the service can still change the last ones.

while.js:

```js
// Words while the person speaks. Your own server sends the pieces to the service. It answers with { "text": "…", "unsure": ["…"] }: the whole text until now.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
async function* listen({ pieces, signal }) {
  const socket = new WebSocket('/words')
  const answers = new ReadableStream({
    start(list) {
      const lost = () => {
        socket.onclose = socket.onmessage = null // this is the end of it
        socket.close()
        list.error(new Error('the connection is lost'))
      }
      socket.onmessage = ({ data }) => list.enqueue(JSON.parse(data))
      socket.onclose = ({ code }) => (code === 1000 ? list.close() : lost()) // your server closes with 1000 after the last words
      socket.onopen = () => pieces.pipeTo(new WritableStream({
        write: (piece) => socket.send(piece),
        close: () => socket.send('end'), // the person stopped
      })).catch(lost)
    },
  }).getReader()
  signal.addEventListener('abort', () => socket.close()) // also when the server is silent for too long
  for (;;) {
    const { done, value } = await answers.read()
    if (done) return
    yield value
  }
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(listen(detail)))
```

- `detail.pieces` is the sound while the person speaks. It is a `ReadableStream` of `ArrayBuffer`.
- A piece has 100 ms of sound: 16-bit little endian, one channel, 24,000 samples a second. It has no header. The last piece can be shorter.
- Read `pieces` in the listener at once, before any `await`. Or the first words are not in it. It waits until your socket is open.
- Each text in your list is the whole text until now, and not only the new words.
- After Stop, `pieces` closes. Send the last words, and then end the list. The box waits for the end.
- The person cannot type before the end of the list. After 15 silent seconds, the element waits no more, and `signal` aborts. The words that came stay, with “Try again”. Then the whole sound goes to your server first, so the element waits 60 seconds.
- So send the words as they come. When your service gives all of them at the end, answer with a promise: that has no limit.
- Read `pieces` with `pipeTo` or `getReader`. Not every Safari can read it with `for await`.
- The textarea sends one `input` event, at the end. So the count and the draft do not change while the words come.
- A screen reader says “Listening” at the start and “Check the words” at the end. It does not say the words as they come.
- In `layout="line"`, the newest words take the place of the box.

When the connection goes, throw an error. The words that came stay, and the sound is kept. A list that ends before the person stops counts as an error too. “Try again” sends `ubc-speak` again. Then `pieces` has the whole kept sound at once, and the new words take the place of the old ones.

The browser loads `speak-pieces.js` for this, from the folder of `ubc.js`. So serve the whole folder. An app that does not read `pieces` does not load it.

The page connects to your own server, and your server connects to the service. Never put the key of the service in a page. On your server, check who opens the socket, and set a limit for its time.

## The server

This server takes the sound in both ways. It needs only Node and this package. Its words are made up, so you can try your page before you have a service.

1. Put `server.js` and `socket.js` in one folder, with the pages and scripts of the examples above.
2. Start it with `node server.js`. It prints its address, and only your computer can open it.
3. Put your service in `writeDown` or `writeDownLive`. Take away the notice that the words are made up.
4. Put your sign-in in `personOf`. The stand-in there proves nothing.

- It keeps the sound only in memory, until the words are there.
- It refuses a person who is not signed in, a page of another site, a sound that is too large, and too many recordings.
- A page of any site can open a socket, and the browser sends the cookie too. So the server looks at `origin`.

server.js:

```js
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
```

socket.js:

```js
// A small WebSocket for one use: a browser sends short messages, and the server answers with JSON. It needs only Node.
// Your framework or its library, such as `ws`, can do this in place of this file. Keep the rules that server.js has.
import { createHash } from 'node:crypto'

/** Says no to a request for a socket. */
export function refuse(line, status, words) {
  line.end(`HTTP/1.1 ${status} ${words}\r\nconnection: close\r\ncontent-length: 0\r\n\r\n`)
  setTimeout(() => line.destroy(), 1000).unref() // one that never closes its side
}

/**
 * Takes the request, and calls `heard` with each message: a Buffer for sound, a string for text.
 * It gives back `send` and `close`. `heard` must not throw. A message with more than `most` bytes ends the socket, and so do more than `all` bytes together. `gone` runs once, at each end.
 */
export function accept(request, line, { most, all, heard, gone }) {
  const key = request.headers['sec-websocket-key']
  const answer = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
  line.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${answer}\r\n\r\n`)

  const write = (kind, data) => {
    if (!line.writable) return
    const head = data.length < 126 ? [data.length] : [126, data.length >> 8, data.length & 255] // our answers are short
    line.write(Buffer.concat([Buffer.from([0x80 | kind, ...head]), data]))
  }
  let isOver = false
  /** 1000: all is well. 1002: this is no right message. 1009: it is too long. */
  const close = (code = 1000) => {
    if (isOver) return
    isOver = true
    write(8, Buffer.from([code >> 8, code & 255]))
    line.end()
    setTimeout(() => line.destroy(), 1000).unref() // a browser that never closes its side
  }

  let rest = Buffer.alloc(0)
  line.on('data', (data) => {
    if (isOver) return
    if ((all -= data.length) < 0) return close(1009)
    rest = Buffer.concat([rest, data])
    while (!isOver && rest.length >= 2) {
      const [first, second] = rest
      const kind = first & 15
      const short = second & 127
      // A browser sends each short message in one part, and always with a mask.
      if (!(first & 128) || !(second & 128) || ![1, 2, 8, 9, 10].includes(kind)) return close(1002)
      if (short === 127) return close(1009)
      const at = short === 126 ? 4 : 2
      if (rest.length < at) return
      const length = short === 126 ? rest.readUInt16BE(2) : short
      if (length > most) return close(1009)
      if (rest.length < at + 4 + length) return
      const mask = rest.subarray(at, at + 4)
      const message = Buffer.from(rest.subarray(at + 4, at + 4 + length)).map((byte, i) => byte ^ mask[i & 3])
      rest = rest.subarray(at + 4 + length)
      if (kind === 8) close()
      else if (kind === 9) write(10, message)
      else if (kind !== 10) heard(kind === 1 ? message.toString() : message)
    }
  })
  line.on('error', () => line.destroy()) // the person is gone
  line.on('end', () => line.destroy()) // the same, with no last message
  line.on('close', () => {
    isOver = true
    gone()
  })
  return { send: (value) => { if (!isOver) write(1, Buffer.from(JSON.stringify(value))) }, close }
}
```

## Where the words go

- They go in where the caret was, with a space where it is needed. After selected words, they go behind them. Nothing that was typed goes.
- The textarea sends an `input` event, so the count, the draft and your app know the words.
- With more words than `max`, all of them stay. The count says how many characters are too many.
- The element changes no words. It adds no capital letters and no full stops.
- When your app makes the box `readonly` or `disabled` while a person speaks, it stays closed. Then no words go in, and a sentence says so.

## When it fails

When your promise rejects, what the person typed stays. The sound stays too, only in the memory of the page. The person can try again, drop the sound, or type.

- “Try again” sends `ubc-speak` again. Its `recording` is there at once, and its `signal` is new. Your listener needs nothing more.
- The sound goes when the person sends the form, resets it, speaks again or leaves the page.
- When your script stops the form with `preventDefault`, the sound stays. After your server has the words, call `clear()` of `ubc-writing`, and the sound goes.
- When words come after a dialog closed, they do not go in. The sound stays, with “Try again”.
- When a person signs out and no page loads, call `clearAll` of [ubc-writing](ubc-writing.md#keep). Then the sound and the words on their way go too.
- So reject the promise when your server fails. Do not answer with a text such as “Error”: it goes into the box.

## The voice of a person is private

Tell the person where the voice goes, before the first press. Write one short sentence near the box, with `slot="below"`:

- Name who gets the sound, such as “UBC sends your voice to Example Speech, which writes it down.”
- When the words come while the person speaks, say that the sound goes out at once: “Your voice goes out while you speak.” To drop it later does not call it back.
- In the examples here, no service hears the person, and that is what they say.

Also look after the sound:

- Ask which service your data level allows, before you send a voice to it.
- The element does not use the speech recognition of the browser. That can send the voice to a company that UBC did not choose.
- On your server, check who sends the sound, and set a limit for its size. Do not keep the sound longer than you need it.
- Serve the page over HTTPS. Without it, the browser gives no microphone.
- Do not refuse `microphone` in the header `Permissions-Policy`. Write `microphone=(self)`, or leave it out.
- In a frame of another site, such as a course page, the frame needs `allow="microphone"`.

## What a person sees

- One button starts and stops. Another button drops the sound. Escape drops nothing.
- In a `<dialog>`, Escape closes the dialog. While it listens, the sound is then gone.
- While it listens, the person sees the time and the level of the sound. Nobody can type in the box until the words are there.
- Send waits for that time. Then the words are in the box, and the person is in it too.
- A line below asks the person to check the words, and names the ones that are not sure. “Take out what I said” gives back the text from before.
- A recording ends after 5 minutes. It also ends when the phone is locked, or when the microphone goes away. The sound is kept, and a sentence says why it ended.
- When there is no microphone, a sentence says why, and what to do. The person can always type.
- The microphone goes off when the person leaves the page, and when your app hides the box or takes it away.

## What we tested, and what not

A program tested it in Chromium, Firefox and WebKit, with a pretend microphone and made-up words. One person tried it with a real microphone on a laptop. We did not test it with a real service, a real voice on a phone, or a real screen reader. [Accessibility](accessibility.md) says more.

## How it works

A tool for the box of `ubc-writing`: a person speaks, and your app writes the words down. The person starts it and stops it.

The element sends the sound nowhere. When a person starts, your app gets the event `ubc-speak`. Call `detail.answer(…)` in its listener at once, with a promise of `{ text }`, or with a list that goes on. With no answer, the element warns, and the microphone goes off.

| What the person does | The sound | The microphone |
|---|---|---|
| presses Stop | goes to your app | goes off |
| presses the button that drops it | is gone, and `signal` aborts | goes off |
| speaks for 5 minutes | goes to your app | goes off, and a sentence says so |
| locks the phone, or the microphone goes away | goes to your app | goes off, and a sentence says so |
| leaves the page, or your app takes the box away | is gone, and `signal` aborts | goes off |
| speaks, and your app hides the box | is gone, and `signal` aborts | goes off |
| resets the form, or your app calls `clearAll` of `ubc-writing` at sign-out | is gone, and `signal` aborts | goes off |
| presses Escape | stays | stays on |
| sends the form, speaks again or presses "Drop it" after a failure | is gone | is off already |

While it listens and while the words are on their way, nobody can type in the box, and Send waits. Nothing is ever sent by itself.

**The words** go in where the caret was, after selected words, with a space where it is needed. The textarea sends `input`. More words than `max` all stay. Then the focus is in the box, and a line below asks the person to check the words. It names the ones in `unsure`. "Take out what I said" gives back the text from before. It goes when the person changes the text, sends the form or speaks again.

**While the person speaks:** give `answer` an async list, such as an async generator. Each `{ text }` has the whole text until now, and your service can change its last words. The words show at their place in the box as they come. The textarea sends one `input`, when the list ends. So end the list after the last words. After Stop, the box waits for that. A drop takes away all the words of the recording.

`detail.pieces` is the sound for such a service: a `ReadableStream` of `ArrayBuffer`. A piece has 100 ms: 16-bit little endian, one channel, 24,000 samples a second. Read it at once, before any `await`, or the first words are not in it. It closes at Stop, and fails at a drop.

**When it fails,** because your promise rejects or your list throws, the typed words stay, and so do the words that came. A list that ends before the person stops counts as a lost connection. The sound stays too, only in the memory of the page. "Try again" sends `ubc-speak` again, with the same sound and a new `signal`, so your listener needs nothing more.

When your app makes the box `readonly` or `disabled` while a person speaks, the box stays closed, and no words go in.

It does not use the speech recognition of the browser. That can send the voice to a company that UBC did not choose.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.look = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `look` | `"icon" \| "word"` | What the button shows: a microphone, or a microphone and the word "Speak". The default is "icon". |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-speak` | `CustomEvent<{ recording: Promise<{ file: File, seconds: number }>, pieces: ReadableStream<ArrayBuffer>, signal: AbortSignal, answer: (words: Promise<{ text: string, unsure?: string[] }> \| AsyncIterable<{ text: string, unsure?: string[] }>) => void }>` | A person started to speak. `recording` is a promise of the sound, `{ file, seconds }`. `pieces` is the sound while the person speaks. Give a promise of the words to `answer`, or a list that goes on. Give `signal` to `fetch`. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`
