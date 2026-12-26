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
