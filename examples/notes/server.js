// An essay, and the notes that people write on its words. Each page of this server works with no script.
// It holds the notes in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'

// The people of this class. Your app has them in its database.
const people = new Map([
  ['sam', { name: 'Sam', isInstructor: false }],
  ['priya', { name: 'Priya', isInstructor: false }],
  ['leo', { name: 'Leo', isInstructor: false }],
  ['okafor', { name: 'Dr. Okafor', isInstructor: true }],
])

const essay = {
  path: '/essays/7',
  writer: 'sam',
  title: 'Why do cities stay warm at night?',
  paragraphs: [
    'Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.',
    'After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.',
    'In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.',
  ],
}

const firstNotes = [
  { id: 'n1', by: 'okafor', kind: 'Question', quote: 'store heat', at: 39, before: 'stay warm at night because they ', after: '. During the day, roads and roof', text: 'Which property of the material matters here? Name it.' },
  { id: 'n2', by: 'okafor', kind: 'Well done', quote: 'Dark materials such as asphalt reflect only a small part of it, so they become very hot.', at: 101, before: 'ads and roofs take in sunlight. ', after: ' After sunset this heat comes ou', text: 'A clear link from cause to effect. This is your strongest sentence.' },
  { id: 'n3', by: 'priya', kind: 'Change', quote: 'reflect only a small part', at: 132, before: ' Dark materials such as asphalt ', after: ' of it, so they become very hot.', text: 'The word for this is albedo. Look up the number for fresh asphalt.' },
  { id: 'n4', by: 'okafor', kind: 'Change', quote: 'Everybody knows that trees fix this.', at: 310, before: 'they block the view of the sky. ', after: ' In the countryside the ground c', text: 'This needs a source. How much cooler is a street with trees?' },
]

/**
 * Who sees a note. This is the rule of this class: change it here for yours.
 * The writer of the essay and an instructor see all notes. Another student sees their own notes, and those of an instructor.
 * Use it before a note goes in a page. A note that you hide with a style or a script is still in the page.
 */
function maySee(person, note) {
  return person === essay.writer || person === note.by || !!people.get(person)?.isInstructor || !!people.get(note.by)?.isInstructor
}

/** A person deletes only their own note. */
const mayDelete = (person, note) => person === note.by

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

// Signs that nobody sees. A note of only these would be empty.
const unseen = /[\p{Default_Ignorable_Code_Point}\p{White_Space}\p{C}\u2800]/gu

/** Each run of white space is one space, as the element reads the text. So a new line in a copied quotation changes nothing. */
const inOneLine = (text) => text.replace(/\s+/g, ' ').trim()
const essayText = inOneLine(essay.paragraphs.join(' '))

const maxQuote = 1000
const maxNote = 500 // the `max` of the box says the same
const maxSide = 32 // the element keeps so many characters on each side of the words

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
function isFromHere({ 'sec-fetch-site': site, origin, host }) {
  return site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app
}

/**
 * The place of the words, from the three hidden fields that the element fills. With no script they are not there.
 * It leaves out what has another form: the note is still good, and the element looks for the only place with its words.
 * An empty side says that the text starts or ends there, so it is not the same as no side.
 */
function placeOf({ before, after, at }) {
  const place = {}
  if (/^\d{1,7}$/.test(at ?? '')) place.at = Number(at)
  if (before !== undefined && before.length <= maxSide) place.before = before
  if (after !== undefined && after.length <= maxSide) place.after = after
  return place
}

/** What is wrong with a note, for each field. The words say what to do. */
function problemsOf(quote, text) {
  const problems = {}
  if (!quote) problems.quote = 'Write the words that your note is about.'
  else if (quote.length > maxQuote) problems.quote = `Choose ${maxQuote.toLocaleString('en')} characters or fewer.`
  // Two computers can write one accent in two ways. NFC makes them equal.
  else if (!essayText.normalize('NFC').includes(quote.normalize('NFC'))) problems.quote = 'These words are not in the essay. Copy them from it, with each comma and full stop.'
  if (!text.replace(unseen, '')) problems.note = 'Write your note.'
  else if (text.length > maxNote) problems.note = `Shorten your note to ${maxNote} characters or fewer.`
  return problems
}

const page = (title, main) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>${title}</h1>
${main}
  </ubc-app>
</body>
</html>`

const back = `<p><a href="${essay.path}">Back to the essay</a></p>`
const problem = (status, title, words, more = back) => ({ status, html: page(title, `<p>${words}</p>\n${more}`) })

const deletePath = (note) => `${essay.path}/notes/${escape(note.id)}/delete`
const nameOf = (id) => escape(people.get(id)?.name ?? 'a person who left')
const linesOf = (note) => note.text.split('\n').filter((line) => line.trim()).map((line) => `<p>${escape(line)}</p>`).join('\n')

function noteItem(person, note) {
  const place = ['at', 'before', 'after'].filter((name) => note[name] !== undefined).map((name) => ` data-${name}="${escape(note[name])}"`).join('')
  return `<li data-note="${escape(note.id)}"${place}>
  <blockquote>${escape(note.quote)}</blockquote>
  <p><b>${escape(note.kind)}</b> from ${nameOf(note.by)}</p>
  ${linesOf(note)}${mayDelete(person, note) ? `\n  <div><a href="${deletePath(note)}" aria-label="Delete your note on: ${escape(note.quote)}">Delete your note</a></div>` : ''}
</li>`
}

/** The form. `typed` is a note that we refused: `{ quote, note, place, problems }`. The fields keep its words, so the person can mend them. */
function writeForm({ quote = '', note = '', place = {}, problems = {} } = {}) {
  const wrong = (name) => (problems[name] ? ` aria-invalid="true" aria-describedby="${name}-problem"` : '')
  const words = (name) => (problems[name] ? `\n  <p class="ubc-error" id="${name}-problem">${problems[name]}</p>` : '')
  const hidden = Object.entries(place).map(([name, value]) => `\n  <input type="hidden" name="${name}" value="${escape(value)}">`).join('')
  // A browser drops the first new line in a textarea. So we write one, and the person keeps theirs.
  return `<form slot="write" method="post" action="${essay.path}/notes">
  <label>The words that your note is about <input name="quote" value="${escape(quote)}" required${wrong('quote')}></label>${words('quote')}
  <ubc-writing name="note" max="${maxNote}"><label for="note">Your note</label><textarea id="note" name="note" required${wrong('note')}>\n${escape(note)}</textarea></ubc-writing>${words('note')}${hidden}
  <button>Save the note</button>
</form>`
}

/** The page of one person: the essay, the notes that this person may see, and the form. */
function essayPage(person, notes, typed) {
  return page(escape(essay.title), `<p>An essay by ${nameOf(essay.writer)}. You are ${nameOf(person)}. <a href="/">Be another person</a></p>
${typed ? '<ubc-message kind="failed">We did not save your note. Your words are still in the form.</ubc-message>\n' : ''}<ubc-notes layout="margin">
<article>
${essay.paragraphs.map((words) => `<p>${escape(words)}</p>`).join('\n')}
</article>
<ol>
${notes.filter((note) => maySee(person, note)).map((note) => noteItem(person, note)).join('\n')}
</ol>
${writeForm(typed)}
</ubc-notes>`)
}

/** The page that asks before a note is gone. */
const deletePage = (note) => page('Delete your note?', `<blockquote>${escape(note.quote)}</blockquote>
${linesOf(note)}
<form method="post" action="${deletePath(note)}">
  <button class="danger">Delete</button>
</form>
<form action="${essay.path}">
  <button class="quiet">Keep it</button>
</form>`)

/** The answer to a person who is not signed in. The sign-in can end while a person writes, so the page gives back the note, and the words that it is about. */
function signInFirst({ quote, note }) {
  const kept = (id, label, words) => (words ? `<label for="${id}">${label}</label>\n<textarea id="${id}" readonly>\n${escape(words)}</textarea>\n` : '')
  const typed = kept('kept-quote', 'The words that your note is about', quote) + kept('kept-note', 'Your note', note)
  return problem(401, 'Sign in first', 'Nothing has changed.', `${typed && '<p>Copy your words, and write the note again after you sign in.</p>\n'}${typed}<p><a href="/">Sign in</a></p>`)
}

/** `list` has the first notes. The person who wrote a note is `by`: it comes from the sign-in, and never from a field of the form. */
export function makeNotes(list = firstNotes) {
  const notes = new Map(list.map((note) => [note.id, { ...note }]))

  function add(person, fields) {
    const quote = inOneLine(fields.quote ?? '')
    const text = (fields.note ?? '').replace(/\r\n?/g, '\n') // a form sends each new line as two characters, and the page counts one
    const problems = problemsOf(quote, text)
    const place = placeOf(fields)
    if (Object.keys(problems).length) {
      // The place belongs to the words. When the words are wrong, the person chooses them again.
      return { status: 422, html: essayPage(person, [...notes.values()], { quote: fields.quote, note: text, place: problems.quote ? {} : place, problems }) }
    }
    const id = randomUUID()
    notes.set(id, { id, by: person, kind: 'Note', quote, text, ...place })
    return { status: 303, location: essay.path }
  }

  return {
    all: () => [...notes.values()],

    /** `person` is who is signed in. It gives `{ status, html, location }`. */
    answer(person, { method, path, headers, fields }) {
      // First where a post comes from, then who the person is, then what they may do.
      if (method === 'POST' && !isFromHere(headers)) return problem(403, 'This did not come from our page', 'Nothing has changed.')
      if (!people.has(person)) return signInFirst(fields)
      if (method !== 'GET' && method !== 'POST') return problem(405, 'We cannot do that here', 'Nothing has changed.')

      if (path === essay.path && method === 'GET') return { status: 200, html: essayPage(person, [...notes.values()]) }
      // A refused note has this address. So a person can come here with no post, as from the address bar.
      if (path === `${essay.path}/notes`) return method === 'POST' ? add(person, fields) : { status: 303, location: essay.path }

      const id = path.startsWith(`${essay.path}/notes/`) && /\/([\w-]+)\/delete$/.exec(path)?.[1]
      const note = notes.get(id)
      // The same answer for a note of another person as for no note. So nobody learns which notes there are.
      if (!note || !mayDelete(person, note)) return problem(404, 'There is no such page', 'Perhaps the note is already deleted.')
      if (method === 'GET') return { status: 200, html: deletePage(note) }
      notes.delete(id)
      return { status: 303, location: essay.path }
    },
  }
}

/** Reads an ordinary form. A form of this app is short, so a very long one is refused: then it gives undefined.
 * It reads a long one to its end, and keeps none of it, because a browser shows the answer only after it has sent everything. Node ends a request after 5 minutes. */
async function readForm(request) {
  let body = ''
  let isLong = false
  for await (const piece of request.setEncoding('utf8')) {
    if (!isLong) body += piece
    if (body.length > 100_000) [isLong, body] = [true, '']
  }
  return isLong ? undefined : Object.fromEntries(new URLSearchParams(body))
}

// Put the sign-in of your app in place of these two. This stand-in believes any name, and proves nothing.
const personOf = (request) => /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
const signInPage = page('Who are you?', `<form method="post" action="/sign-in">
${[...people].map(([id, { name }]) => `<button class="quiet" name="person" value="${escape(id)}">${escape(name)}</button>`).join('\n')}
</form>`)

/** The server, with the rules of `makeNotes`. */
export function makeServer(notes) {
  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))

  return createServer(async (request, response) => {
    // All of the work is in this `try`, the sign-in too. A fault outside it, as when the database is away, ends the server for everyone.
    try {
      // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
      // No page of another address can show this one in a frame, so nobody can lead a person to press Delete there.
      response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
      const url = URL.parse(request.url, 'http://localhost')
      if (!url) return response.writeHead(400).end()
      const { pathname: path } = url
      const { method, headers } = request
      if (ui.has(path)) return response.writeHead(200, { 'content-type': `${kinds[extname(path)]}; charset=utf-8` }).end(ui.get(path))

      let fields = {}
      try {
        if (method === 'POST') fields = await readForm(request)
      } catch {
        return response.destroy() // the browser went away while it sent the form
      }

      let answer
      if (!fields) answer = problem(413, 'This is too long', 'We did not save it. Go back, and make it shorter.')
      else if (path === '/' && method === 'GET') answer = { status: 200, html: signInPage }
      else if (path === '/sign-in' && method === 'POST' && isFromHere(headers)) {
        if (people.has(fields.person)) response.setHeader('set-cookie', `person=${fields.person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
        answer = { status: 303, location: people.has(fields.person) ? essay.path : '/' }
      } else answer = notes.answer(personOf(request), { method, path, headers, fields })

      const { status, html = '', location } = answer
      // `no-store`: the page is for one person, and Back must not show it to the next one.
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...(location && { location }) }).end(html)
    } catch (error) {
      // A fault of our own. The log has all of it, and the person learns only that it went wrong.
      console.error(error)
      if (response.headersSent) return response.destroy() // a part of the answer is on its way, so there can be no other
      const { status, html } = problem(500, 'Something went wrong', 'Go back, and look at the essay.')
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html)
    }
  })
}

function start() {
  const server = makeServer(makeNotes())
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}`))
}

// Only `node server.js` starts it. An import, as in a test, gets the rules alone.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) start()
