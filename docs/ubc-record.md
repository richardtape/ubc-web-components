# Spoken answer `ubc-record`

A spoken answer: a student records, listens, records again, and sends it with your form. Use it for a language class, an oral answer or a spoken reflection.

The recording goes into an ordinary file field. So your form posts it as a file that a person chose, and without the script a person can still choose one.

## When not to use it

- When words are enough, use [ubc-writing](ubc-writing.md). Not each person can speak in the place where they are.
- For large files, or a bad connection, use [ubc-upload](ubc-upload.md). Here, the recording goes with the form, so there is no progress bar and no *Try again* for sending.
- It records no video, and cannot cut a recording.

## The smallest example

### A question with a spoken answer

[Example: A question with a spoken answer](examples/record/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Speaking 3, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your morning</h1>
    <p>Say when you get up, what you eat and how you come to campus.</p>
    <form method="post" action="/answers" enctype="multipart/form-data">
      <ubc-record max-seconds="60" required>
        <label for="morning">Describe your morning in French</label>
        <input id="morning" type="file" name="morning" accept="audio/*">
      </ubc-record>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

- Write the form, the label, the input and the button yourself.
- Write `enctype="multipart/form-data"` on the form. Without it, the form posts only the name of the file.
- Give the input a `name`. The form posts the recording under it.
- `max-seconds` is the longest recording. It stops there, and keeps what it has. The default is 300.
- Write `required` when the form needs a recording. An empty form then does not go. The words beside the button say why.

You can record in the examples on this page when its address begins with https. They have no server, so nothing is sent.

## What your page needs

- **HTTPS.** Without it, no browser gives the microphone. On your own computer, `http://localhost` works too.
- **The policy.** If your server sends `Permissions-Policy`, it must not refuse `microphone`. Write `microphone=(self)`.
- **A frame**, such as in Canvas, needs `allow="microphone"`. The page around the frame writes it, and your app cannot. Give people a link that opens your page in its own tab.

## Choose a layout

Write `layout` on `ubc-record`. The HTML inside stays the same, so you can change your mind with one word. Do not change it after a person has recorded, because only the chosen take stays.

- `layout="line"`: one line of a form. This is the default. Use it beside other questions.
- `layout="button"`: one large button in the middle. Use it when the page has only this task.
- `layout="takes"`: a list of recordings. Use it when people practise, and send the best one.

### One large button

[Example: One large button](examples/record/button.html)

button.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Speaking test, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your morning</h1>
    <p>Say when you get up, what you eat and how you come to campus.</p>
    <form method="post" action="/answers" enctype="multipart/form-data">
      <ubc-record layout="button" max-seconds="60" required>
        <label for="morning">Describe your morning in French</label>
        <input id="morning" type="file" name="morning" accept="audio/*">
      </ubc-record>
      <button>Send the recording</button>
    </form>
  </ubc-app>
</body>
</html>
```

### Several takes

[Example: Several takes](examples/record/takes.html)

takes.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Speaking 3, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your morning</h1>
    <p>Say when you get up, what you eat and how you come to campus.</p>
    <form method="post" action="/answers" enctype="multipart/form-data">
      <ubc-record layout="takes" max-seconds="60" required>
        <label for="morning">Describe your morning in French</label>
        <input id="morning" type="file" name="morning" accept="audio/*">
      </ubc-record>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

With `button`, your own buttons after the element are in the middle too. An ordinary rule in your stylesheet undoes it, such as `form button { display: inline-block; margin: 0 }`.

With `takes`, the form posts only the take that is chosen. A new take is chosen by itself, unless the person chose one while it recorded. `max-takes` is the most that a person can keep, and the default is 5. A take that a person removed can come back until the next recording.

## What a person sees

- **Before:** the button *Record*, and the longest time.
- **While it records:** the word “Recording”, the time, *Stop*, and bars that move with the voice. After 4 seconds with no sound, it asks if the microphone is on. It also says when 10 seconds are left.
- **After:** *Listen*, the length, and “Nothing is sent yet.” In `line` and `button`, *Record again* keeps the old recording until the new one is there.
- **Less than 1 second:** the page says that it was too short, and does not keep it.
- **No microphone:** the page says why, and what to do. For example, the person refused it, or another app uses it.

With no microphone, a wide button *Choose a file* also shows. So a person can record with another app or a phone. The page then shows the name of the file, with *Listen* and *Remove*. *Listen* is not there for a file of more than 20 MB, or when the browser cannot play it. The next good recording takes the place of the file.

### When a recording stops by itself

What is recorded is kept, in each of these cases:

- The time is at `max-seconds`.
- The microphone goes away, or a phone call takes it.
- On a phone, the person locks it, or the page is hidden. On a laptop, the recording goes on in another tab.
- The person presses the button of your form. The recording stops, and then goes with the form.
- Another `ubc-record` on the page starts to record or play. Only one does so at a time.
- Your app disables the field, or the `<fieldset>` around it. A form does not post a disabled field, so enable it again before you send.

### When a person leaves the page

The browser asks before the page closes with a recording that is not sent. We think that an iPhone does not ask, and we did not test it.

A recording is not kept over a reload. A voice on a shared computer is private.

## What the form posts

- **The file**, under the name of the input. For `name="morning"`, it is `morning.m4a`, `morning.webm` or `morning.ogg`. The browser decides which.
- **Its length in seconds**, in `<name>-seconds`, such as `morning-seconds` with `47.2`. Some browsers write no length in the file.

A file that a person chose has no length. It can also be longer than `max-seconds`, and of another kind.

### When your script sends the form

1. Listen for `submit`, call `preventDefault()`, and send `new FormData(form)`.
2. When your server has the answer, call `form.reset()`. That takes the recording away. Until then, the page asks before it closes. To go to another page after it, use `setTimeout`, as the script below does.
3. When it fails, do not reset. The recording is still there, and the person can send it again.

### When the time is up

Your script can send the form when a quiz ends. Call `form.requestSubmit()`, and never `form.submit()`. `form.submit()` sends no `submit` event, so the element does not hear of it. A recording that goes on is then not in the form: it posts the old one, or none.

- `requestSubmit()` stops the recording, puts it in the form, and then sends.
- When a `required` answer is missing, the browser holds the form. So first write `form.noValidate = true`. Then the form goes with what there is, and your server must take a form with no recording.
- Do not disable the field before you send. A disabled field is not posted.
- Your server closes the work itself. A page can be closed, or have no connection, at the end.

### When sending fails

An ordinary form can lose the recording when the connection breaks or your server fails. This script of the example prevents that. It works with the [server below](#example), and the form also works without it.

send.js:

```js
// Sends the answer without leaving the page. So a line that breaks, or a server that refuses, never loses the recording.
// Without this script, the browser sends the same form itself.
const form = document.querySelector('form')
const message = document.getElementById('said')
const recorder = document.querySelector('ubc-record')
let isSending = false

function say(kind, words) {
  message.kind = kind
  message.textContent = words
  message.hidden = false
}

// While it records, ubc-record holds the form first. It sends it again when the recording is in it.
form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (isSending) return // a second press must not send it twice
  isSending = true
  // After a success, the reset would take away a new recording too. So nobody can record while this one goes.
  // Only the recorder is inert, and not the form: the focus stays on the button, and a screen reader reads the message.
  recorder.inert = true
  say('info', 'Sending your answer…')
  // The server sees `accept`, and answers with `{ page }` or `{ problem }`, and not with a page.
  // When the line breaks after the server took the answer, the next press sends it a second time.
  // An app that counts answers gives each form an id, and keeps one answer for each id.
  const answer = await fetch(form.action, {
    method: 'POST',
    headers: { accept: 'application/json' },
    body: new FormData(form, event.submitter),
    signal: AbortSignal.timeout(3 * 60_000), // a dead line must not hold the person for ever
  }).catch(() => undefined)
  const { page, problem } = await answer?.json().catch(() => undefined) ?? {} // something before your server can answer with a page
  isSending = recorder.inert = false
  if (answer?.ok && page) {
    message.hidden = true // the Back button can show this page again
    form.reset() // it takes the recording away, so the browser does not ask before the page closes
    setTimeout(() => location.assign(page)) // after the reset
    return
  }
  const words = problem ?? `We could not send your answer. ${answer ? 'Try again.' : 'Look at your connection, and send it again.'}`
  // With another status, the server does not take this recording, so its own words say what to do.
  const canSendAgain = !answer || answer.ok || answer.status === 401 || answer.status >= 500
  say('failed', canSendAgain ? `${words} Your recording is still here.` : words)
})
```

`ubc-recorded` says that there is a new recording, before it is sent. With `takes`, the form can have another one. So read the file from the form, and not from the event. For a file that a person chose, listen for `change` on the input.

## What your server does

The page helps the person. It protects nothing, because anyone can send a post without it. So the server checks again.

- **The person** is signed in. Take the person from your sign-in, and never from a field. Refuse a post from another site.
- **The kind.** Take `audio/mp4`, `audio/webm` and `audio/ogg`. Look at the first bytes, because the name and the type are only words. Take WAV and MP3 too, for files from other apps.
- **The size.** Stop at a limit while the file arrives. One minute is about 1 MB.
- **The length** is only a number that the page sends. Show it, and never use it for a mark.
- **Who hears it.** Give the file only to its person and the staff of this class. For all others, answer 404, as for a file that does not exist.
- **Range requests.** Safari asks for parts of a sound, and plays nothing without them. Answer 206 with that part.
- Send `X-Content-Type-Options: nosniff` with the file, and the type that you found.

An ordinary form can lose the recording: when the connection breaks, or when your server refuses it or fails. The person must then record again. [The script of the example](#script) keeps it. Also say your limits before they record.

### A server to copy

This one needs only Node. It has a page for each layout, and gives the recording back. Change three things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there, and let in the staff of the class.
- **The memory.** The recordings are gone when the server stops. Use your database.
- **The words.** `transcribe` always gives the same sample. Put your own service there, or take it out.

server.js:

```js
// Spoken answers: three pages that take a recording, and one that gives it back. It needs only Node: `node server.js`.
// It holds the recordings in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'

const MB = 1024 * 1024
/** `post` is for the whole form. One minute of a browser is about 1 MB, and one of a WAV file can be 10 MB. */
const most = { post: 10 * MB, count: 5, words: 1000 }
const hour = 60 * 60_000

/** The pages with a form, by their address. `name` is the name of the file field. */
const tasks = {
  '/line': { layout: 'line', link: 'One line of a form', title: 'Your morning', name: 'morning', seconds: 60, ask: 'Describe your morning in French',
    help: 'Say when you get up, what you eat and how you come to campus.', hard: true },
  '/button': { layout: 'button', link: 'One large button', title: 'Say hello', name: 'hello', seconds: 30, ask: 'Introduce yourself in French',
    help: 'Say your name, where you live and what you study.' },
  '/takes': { layout: 'takes', link: 'Several tries', title: 'Read aloud', name: 'reading', seconds: 20, ask: 'Read the sentence aloud',
    help: '<span lang="fr">« Un chasseur sachant chasser doit savoir chasser sans son chien. »</span> Try it a few times. Then send the one that you like best.' },
}

/**
 * Makes the words of a recording. Put your own service here. `recording` has `bytes`, `type`, and `seconds` when we know it.
 * It gives `{ lang, words: [{ text, isUnsure }] }`, or nothing (`undefined`) when there are no words.
 * This one listens to nothing, and always gives the same words. `isSample` makes the page say so. Leave it out of yours.
 * A voice names a person. Before a voice goes to another service, a real app needs the agreement of that person.
 */
async function transcribe(recording) {
  return {
    isSample: true,
    lang: 'fr',
    words: [
      { text: 'Le matin, je me lève à sept heures. Je prends mon petit déjeuner avec ma sœur. Ensuite, je ' },
      { text: 'prends', isUnsure: true }, // the page marks a word that the service is not sure of
      { text: ' le bus pour aller à l’université.' },
    ],
  }
}

/** What the first bytes say. The name and the type that a browser sends are only words, and anyone can write them. */
function typeOf(bytes) {
  const text = (from, to) => bytes.toString('latin1', from, to)
  // A photo of an iPhone also begins with `ftyp`, so look at the name after it.
  if (text(4, 8) === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(text(8, 12))) return 'audio/mp4'
  if (bytes.toString('hex', 0, 4) === '1a45dfa3' && text(0, 64).includes('webm')) return 'audio/webm'
  if (text(0, 4) === 'OggS') return 'audio/ogg'
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return 'audio/wav'
  if (text(0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2)) return 'audio/mpeg'
}

/** An answer that is not the page that the person asked for. The person sees the words. */
class Refused extends Error {
  constructor(status, words, written) {
    super(words)
    Object.assign(this, { status, written })
  }
}

// Words that a person or a service wrote can have a tag in them. Put each one through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
const isFromHere = ({ 'sec-fetch-site': site, origin, host }) =>
  site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app

/** Reads the body. It fails as soon as the body is too large, so the person gets the answer early. */
const readBody = (request) => new Promise((done, fail) => {
  let pieces = []
  let size = 0
  request.on('data', (piece) => {
    size += piece.length
    if (size <= most.post) return pieces.push(piece)
    // A browser shows our answer only after it sent everything. So go on reading, and keep nothing of it.
    pieces = []
    fail(new Refused(413, `This recording is too large. Send one of less than ${most.post / MB} MB. A shorter one is smaller.`))
    if (size > 20 * most.post) request.destroy() // this is no mistake of a person
  }).on('end', () => done(Buffer.concat(pieces))).on('error', fail)
})

/** Checks the form of a task, and gives what to keep. */
async function readAnswer(request, task) {
  const body = await readBody(request)
  // Node reads the form itself. It holds all of it in memory, so the size comes first.
  const form = await new Response(body, { headers: { 'content-type': request.headers['content-type'] ?? '' } }).formData()
    .catch(() => { throw new Refused(400, 'We could not read this form. Load the page again.') })
  const text = (name) => (typeof form.get(name) === 'string' ? form.get(name) : '')
  const written = task.hard ? text('hard').replaceAll('\r\n', '\n').slice(0, most.words) : ''
  const file = form.get(task.name)
  // A browser that sends a form with no file sends an empty file with no name.
  if (!file || typeof file === 'string' || (!file.size && !file.name)) throw new Refused(422, 'There is no recording yet. Record your answer, or choose a file.', written)
  if (!file.size) throw new Refused(422, 'This recording is empty. Record it again.', written)
  const bytes = Buffer.from(await file.arrayBuffer())
  const type = typeOf(bytes)
  if (!type) throw new Refused(415, 'This file is not a recording that we can play. Send MP4, M4A, WebM, Ogg, WAV or MP3.', written)
  // The page of the person sends this number, so it can be anything. Use it only to show it, and never for a mark.
  const seconds = Math.floor(Number(text(`${task.name}-seconds`)))
  return { bytes, type, written, seconds: seconds >= 1 && seconds <= task.seconds + 1 ? seconds : undefined }
}

/** Sends the audio, or the part of it that `Range` asks for. Safari plays no audio without this. */
function sendAudio(request, response, { bytes, type }) {
  const headers = { 'content-type': type, 'cache-control': 'private, no-store', 'accept-ranges': 'bytes' }
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '') ?? []
  if (!from && !to) return response.writeHead(200, { ...headers, 'content-length': bytes.length }).end(bytes)
  // `bytes=-10` is the last 10 bytes.
  const start = from ? Number(from) : Math.max(0, bytes.length - Number(to))
  const end = from && to ? Math.min(Number(to), bytes.length - 1) : bytes.length - 1
  if (start > end) return response.writeHead(416, { ...headers, 'content-range': `bytes */${bytes.length}` }).end()
  response.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${bytes.length}`, 'content-length': end - start + 1 }).end(bytes.subarray(start, end + 1))
}

const whole = (title, main, failed) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}, French 101</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<ubc-app name="French 101">
${failed ? `<ubc-message kind="failed"><p>${escape(failed)}</p></ubc-message>` : ''}
${main}
</ubc-app>`

// Each page that takes a voice says who can hear it, and how long you keep it. Write what is true in your app: name the staff too.
const taskPage = (path, { layout, title, name, seconds, ask, help, hard }, failed, written = '') => whole(title, `<h1>${title}</h1>
<p>${help}</p>
<form method="post" action="${path}" enctype="multipart/form-data">
<ubc-record layout="${layout}" max-seconds="${seconds}" required>
  <label for="${name}">${ask}</label>
  <input id="${name}" type="file" name="${name}" accept="audio/*">
</ubc-record>
${hard ? `<p><label for="hard">What was hard to say?</label>
<textarea id="hard" name="hard" rows="3" maxlength="${most.words}">
${escape(written)}</textarea></p>` : ''}
<button>Send answer</button>
<ubc-message id="said" hidden></ubc-message>
</form>
<script type="module" src="/send.js"></script>
<p>Only you can hear your recording. We keep your last ${most.count}, each for 1 hour.</p>
<p><a href="/">All tasks</a></p>`, failed)

const answerPage = ({ id, task, written, seconds, heard, isWaiting }) => whole('Sent', `<h1>Your recording is sent</h1>
<ubc-record>
  <p>${task.ask}</p>
  <audio controls src="/answers/${id}/audio"></audio>
  ${heard ? `<div data-heard lang="${escape(heard.lang)}">${heard.words.map(({ text, isUnsure }) => (isUnsure ? `<mark data-unsure>${escape(text)}</mark>` : escape(text))).join('')}</div>` : ''}
</ubc-record>
${isWaiting ? '<p>The words come soon. Load the page again to see them.</p>' : ''}
${heard?.isSample ? '<p>This is a sample. Each recording gets the same words.</p>' : ''}
${seconds ? `<p>Its length is ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.</p>` : ''}
${written ? `<h2>What was hard to say?</h2>\n<p>${escape(written)}</p>` : ''}
<p><a href="/">All tasks</a></p>`)

const startPage = (answers) => whole('Speaking', `<h1>Speaking</h1>
<ul>
${Object.entries(tasks).map(([path, { link, title }]) => `<li><a href="${path}">${link}</a>: ${title}</li>`).join('\n')}
</ul>
<h2>Your answers</h2>
${answers.length ? `<ul>
${answers.map(({ id, task, at }) => `<li><a href="/answers/${id}">${task.ask}</a>, sent at ${at.toLocaleTimeString('en-US', { timeStyle: 'short' })}</li>`).join('\n')}
</ul>` : '<p>You sent nothing yet.</p>'}
<p>Your recordings stay on this computer. We keep your last ${most.count}, each for 1 hour. All of them go away when the server stops.</p>`)

/**
 * Put the sign-in of your app here. This stand-in believes any name, and proves nothing.
 * Only a page makes a new person. A post with no person is refused, so no recording goes to the wrong one.
 */
function personOf(request, response) {
  const known = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
  if (known || request.method !== 'GET') return known
  const person = randomUUID()
  response.setHeader('set-cookie', `person=${person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
  return person
}

/** Makes the server. `keptFor` is in ms, and the start page says it in words. A test can give its own `makeWords`. */
export function makeServer({ makeWords = transcribe, keptFor = hour } = {}) {
  const answers = new Map() // id → { id, person, task, at, bytes, type, seconds, written, heard, isWaiting }
  const answersOf = (person) => [...answers.values()].filter((answer) => answer.person === person)

  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))
  ui.set('/send.js', readFileSync(join(import.meta.dirname, 'send.js'))) // the script of our own pages

  /** The recording is safe before this starts. So a service that is slow or fails loses nothing. The page has the words when they are there. */
  async function hear(answer) {
    const { bytes, type, seconds } = answer // the service does not learn whose voice it is
    answer.isWaiting = true
    try {
      answer.heard = await makeWords({ bytes, type, seconds })
    } catch (error) {
      console.error('There are no words for a recording.', error) // a service can fail with no value, so read nothing of it
    }
    answer.isWaiting = false
  }

  function keep(person, task, found) {
    const answer = { id: randomUUID(), person, task, at: new Date(), ...found } // nobody can guess this id
    answers.set(answer.id, answer)
    // The memory must not fill. The oldest one goes first.
    for (const { id } of answersOf(person).slice(0, -most.count)) answers.delete(id)
    setTimeout(() => answers.delete(answer.id), keptFor).unref()
    hear(answer)
    return answer
  }

  async function answerRequest(request, response) {
    const { method, headers } = request
    const path = request.url.split('?')[0]
    if (ui.has(path)) return response.writeHead(200, { 'content-type': `${kinds[extname(path)]}; charset=utf-8` }).end(ui.get(path))

    // Students share computers, so a browser must not store a page with an answer.
    const send = (status, body = '', more = {}) => response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', ...more }).end(body)
    // Our script asks for JSON: `{ page }` is where to go, and `{ problem }` is why not. A form with no script gets a page.
    const isScript = headers.accept === 'application/json'
    const tell = (status, words) => send(status, JSON.stringify(words), { 'content-type': 'application/json' })
    const task = tasks[path]
    const person = personOf(request, response)
    try {
      if (!person) throw new Refused(401, 'You are signed out. Sign in again in a new tab. Then try again.')
      if (method === 'POST' && task) {
        if (!isFromHere(headers)) throw new Refused(403, 'This did not come from our page, so we did not take it. Record your answer here.')
        const { id } = keep(person, task, await readAnswer(request, task))
        if (isScript) return tell(201, { page: `/answers/${id}` })
        return send(303, '', { location: `/answers/${id}` }) // so a reload sends nothing twice
      }
      if (method === 'GET' && path === '/') return send(200, startPage(answersOf(person)))
      // With `no-store`, a browser can forget a recording when a person goes back to the form. This page has nothing private.
      if (method === 'GET' && task) return send(200, taskPage(path, task), { 'cache-control': 'private, no-cache' })

      const [, id, audio] = /^\/answers\/([\w-]+)(\/audio)?$/.exec(path) ?? []
      const answer = method === 'GET' && answers.get(id)
      // The same words for an answer that is not there and for one of another person. So a stranger learns nothing.
      // Your app also lets in the staff of this class. That check goes here.
      if (!answer || answer.person !== person) throw new Refused(404, 'There is no such page.')
      return audio ? sendAudio(request, response, answer) : send(200, answerPage(answer))
    } catch (error) {
      if (request.errored) return // the person closed the page, or the line broke
      if (!(error instanceof Refused)) console.error(error)
      const { status, message, written } = error instanceof Refused ? error : { status: 500, message: 'We could not do this. Try again.' }
      if (isScript) return tell(status, { problem: message })
      send(status, task && person ? taskPage(path, task, message, written) : whole('Speaking', '<h1>Speaking</h1>\n<p><a href="/">All tasks</a></p>', message))
    }
  }

  return createServer((request, response) => {
    // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
    // No page of another address can show this one in a frame. If your app opens inside Canvas, add its address to frame-ancestors.
    response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
    response.setHeader('permissions-policy', 'microphone=(self)') // only our own pages can ask for the microphone
    response.setHeader('x-content-type-options', 'nosniff') // the browser believes our type, and never makes a page of a recording
    // An error that nobody catches stops Node, and all recordings would be gone.
    answerRequest(request, response).catch((error) => {
      console.error(error)
      response.destroy()
    })
  })
}

// This part runs only with `node server.js`, and not when your app imports `makeServer`.
// A browser gives the microphone only to https and to this computer. So it listens on 127.0.0.1, and nobody else can open it.
if (process.argv[1] === import.meta.filename) {
  const server = makeServer()
  server.listen(process.env.PORT ?? 3000, '127.0.0.1', () => console.log(`http://127.0.0.1:${server.address().port}/`))
}
```

## After it is sent

Your server writes the page again, with `<audio controls>` in place of the input:

### A recording that is sent, with its words

[Example: A recording that is sent, with its words](examples/record/heard.html)

heard.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sent, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your recording is sent</h1>
    <ubc-record>
      <p>Describe your morning in French</p>
      <audio controls preload="none" src="/answers/7/audio"></audio>
      <div data-heard lang="fr">Le matin, je me lève à sept heures. Je prends mon petit déjeuner avec ma sœur. Ensuite, je <mark data-unsure>prends</mark> le bus pour aller à l’université.</div>
    </ubc-record>
  </ubc-app>
</body>
</html>
```

- `data-heard` is for the words of the recording. You can leave it out, or add it later. Write it on a `<div>` that is a child of the element, with its `lang`.
- The element adds the heading “What we heard”. It also says that a computer wrote the words, and that they can be wrong.
- `<mark data-unsure>` is for a word that the computer was not sure of. It gets a line of dots.
- Escape the words, as you do for [the words of people](app.md#escape).

This example has no sound, because it has no server.

## A voice names a person

- Say on the page who hears the recording, and how long you keep it. Then remove it on that day.
- Ask for agreement when the course needs that.
- Always ask before a voice goes to another service, such as one that writes the words. Do not send the name of the person with it.
- Give another way to answer to a person who cannot speak, or does not want to be recorded.

## Your own words

Set `words` in a script to change what the element says, also in another language. Write only the ones that you change, such as `record.words = { record: 'Enregistrer', stop: 'Arrêter' }`.

These parts are filled in:

- `{time}` is a length. In your words it is figures, such as 1:05, so it is right in each language.
- `{number}` is the number of a take, or the most takes.
- `{button}` is what the button there says, such as “Try again”.

A name that does not exist gives a warning in the console. These are all the names:

- `record`, `stop`, `again`, `listen`, `pause` and `retry` are the buttons.
- `limit` and `none` show before the first recording, and `recording` shows while it records.
- `start`, `left`, `silent` and `back` are said while it records. `back` comes when it hears the person again.
- `stopped`, `full`, `lost`, `short` and `kept` are said after it. `noSound` is for a browser that cannot play the recording.
- `missing` and `missingFile` hold a form that needs an answer. The second one is for when there is no microphone.
- `chooseFile`, `anotherFile`, `noFile`, `notSent` and `remove` are for a file that a person chooses.
- `takes` has `noTakes`, `takes`, `take`, `another`, `most`, `remove`, `removed`, `chosen`, `putBack` and `isBack`. A screen reader hears `listenTake`, `pauseTake` and `removeTake`.
- `button` has `of`, `recordHelp` and `stopHelp`.
- `heardTitle`, `computer` and `unsure` are for the page after it is sent.
- `refused`, `noMicrophone`, `busy`, `cannot`, `insecure` and `frame` say why there is no microphone. Each has a second name that says what to do: `refusedHelp`, `noMicrophoneHelp`, `busyHelp`, `cannotHelp`, `insecureHelp` and `frameHelp`. `file` comes after them.

## What we tested, and what not

A program tested the three layouts in Chromium, Firefox and WebKit, with a pretend microphone. It used the keyboard, light and dark, large text, and the window of a phone and a laptop. It ran the axe checker on each state.

One person tried it with a real microphone on a laptop. We did not test a real voice on a phone, the real Safari, or a real screen reader. A locked phone and a phone call were only pretend too. Try your page on a phone before a class depends on it. [Accessibility](accessibility.md) says more.

## How it works

A spoken answer. A student records, listens, records again, and sends it with your form.

Put a label and an `<input type="file" accept="audio/*">` inside. The recording goes into that input, so the form posts it as a chosen file. It also posts its length in seconds, in `<name>-seconds`. When the browser cannot record, a button to choose a file shows in its place.

The page needs HTTPS, and must not refuse `microphone` in `Permissions-Policy`. A frame needs `allow="microphone"`.

A script that sends the form itself calls `form.reset()` when its server has the answer. Until then, the page asks before it closes.

**After it is sent**, write `<audio controls>` in place of the input. For the words of the recording, add `<div data-heard lang="fr">` as a child of the element. Put a word that the computer was not sure of in `<mark data-unsure>`.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `layout` | `"line" \| "button" \| "takes"` | `line` is one line of a form. It is the default. `button` is one large button, for a page with one task. `takes` keeps several recordings, and the student chooses which one to send. |
| `max-seconds`, in a script `maxSeconds` | `number` | It stops there, and keeps what it has. The default is 300. |
| `max-takes`, in a script `maxTakes` | `number` | The most recordings that `takes` keeps at one time. The default is 5. |
| `required` | `boolean` | The form needs a recording. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `words` | `RecordWords` | The app's own words, by name. Without a name, the English words stay. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-recorded` | `CustomEvent<{ file: File, seconds: number }>` | There is a new recording. With `takes`, the form can have another one: read the file from the form. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The label and its input. After it is sent, the audio and the words. |
| `error` | Do not use it. The element puts the error of the form here itself. |
| `file` | Do not use it. The element puts the error of the form here itself, when a person chooses a file. |
| `wrong` | Do not use it. The element puts the error of the form here itself, when there is a recording. |
| `heard` | Do not use it. The element puts your `data-heard` here itself. |

### Words

Set `words` in a script, with only the names that you change. These are the names, and what we say.

Our words. `{time}` is a length, such as "1 minute", `{number}` is a number, and `{button}` is what the button there says. A name with `Help` says what to do.

| Name | Our words |
|---|---|
| `record` | Record |
| `stop` | Stop |
| `again` | Record again |
| `listen` | Listen |
| `pause` | Pause |
| `retry` | Try again |
| `limit` | Up to {time} |
| `none` | Nothing recorded yet |
| `recording` | Recording |
| `start` | Speak now, for up to {time}. Nothing is sent yet. |
| `left` | {time} left. |
| `silent` | We hear nothing. Is the microphone on? |
| `back` | We hear you now. |
| `stopped` | Recorded: {time}. Nothing is sent yet. |
| `full` | It stopped at {time}, the longest that you can record. Nothing is sent yet. |
| `lost` | The recording stopped, because the microphone went away or the page was hidden. We kept {time}. Nothing is sent yet. |
| `short` | That was too short. Speak for at least 1 second. |
| `kept` | Your last recording is still here. |
| `noSound` | This browser cannot play your recording. You can still send it. |
| `missing` | Record your answer first. |
| `missingFile` | Choose a recording first. |
| `noTakes` | No takes yet. Record up to {number}, and send the best one. |
| `takes` | Your takes. Choose the one to send. |
| `take` | Take {number} |
| `listenTake` | Listen to take {number} |
| `pauseTake` | Pause take {number} |
| `another` | Record another |
| `most` | You can keep {number} at most. Remove one to record another. |
| `removeTake` | Remove take {number} |
| `removed` | Take {number} is removed. |
| `chosen` | Take {number} is chosen now. |
| `putBack` | Put it back |
| `isBack` | Take {number} is back. |
| `of` | of {time} |
| `recordHelp` | Press to record. Nothing is sent until you say so. |
| `stopHelp` | Press to stop |
| `chooseFile` | Choose a file |
| `anotherFile` | Choose another file |
| `noFile` | No file chosen yet. |
| `notSent` | Not sent yet |
| `remove` | Remove |
| `heardTitle` | What we heard |
| `computer` | A computer wrote this, and it can be wrong. |
| `unsure` | It is not sure of the underlined words. |
| `refused` | The microphone is off for this page. |
| `refusedHelp` | Allow it in the settings of your browser, then press {button}. |
| `noMicrophone` | We found no microphone. |
| `noMicrophoneHelp` | Connect one, then press {button}. |
| `busy` | Another app uses the microphone. |
| `busyHelp` | Close that app, then press {button}. |
| `cannot` | This browser cannot record. |
| `cannotHelp` | Try another browser. |
| `insecure` | This page cannot use the microphone, because its address does not begin with https. |
| `insecureHelp` | Tell the person who runs this page. |
| `frame` | The microphone is off for this part of the page. |
| `frameHelp` | Allow it in the settings of your browser, then press {button}. If it stays off, open this page in its own tab. |
| `file` | Or record with another app or your phone, and choose the file below. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-warn`, `--ubc-color-bad`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-2`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`
