// The server of "Join code". A room joins from their phones with a QR picture, an address and a short code.
// It keeps everything in memory, so all of it is gone when the server starts again.
import { randomInt, randomUUID } from 'node:crypto'
import express from 'express'
import { assetsDir, joinCode } from 'ubc-web-components'

// The address that a phone can open, with no path. Set it, and never take it from a request.
const ADDRESS = new URL(process.env.PUBLIC_ADDRESS ?? 'http://localhost:3000')
// The letters of a code. O, I and L are not here, so no person mistakes them. There are no digits, so there is no 0 and no 1.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE_LENGTH = 4 // 4, 5 or 6
const CLASS_LASTS = 3 * 60 * 60 * 1000 // then the code ends, also when the presenter forgets
const MOST_WRONG = 8 // wrong codes from one browser in one minute
const BEFORE = '' // the join page on the wall: '' or 'join-letters'
const DURING = '' // the code during the question: '' or 'join-corner'
const QUESTION = 'Which gas contributes most to Earth’s natural greenhouse effect?'

// Words that a person wrote, or an address, can have a tag in them. Put them through this before they go in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

// The class that is open. `people` holds one random name for each browser, and no name of a person.
let room
const current = () => (room && Date.now() < room.endsAt ? room : undefined)
const newCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('')

const COOKIE = { httpOnly: true, sameSite: 'lax', secure: ADDRESS.protocol === 'https:' }
const cookie = (request, name) => new RegExp(`(?:^|; *)${name}=([^;]*)`).exec(request.headers.cookie ?? '')?.[1]
function browserOf(request, response) {
  let id = cookie(request, 'browser')
  if (!id) response.cookie('browser', (id = randomUUID()), COOKIE)
  return id
}
const hasJoined = (request) => current()?.people.has(cookie(request, 'browser')) === true

// The wall shows the code, so only staff may see it. Replace these lines with the sign-in of your app.
const staffKey = randomUUID()
const isStaff = (request) => cookie(request, 'staff') === staffKey
const staff = (request, response, next) =>
  isStaff(request) ? next() : response.status(403).send(html('Presenter only', '<h1>Presenter only</h1>\n<p>Open the presenter link that the server printed.</p>'))

// Wrong codes, for each browser. Never count by network address: a whole room can share one.
const wrong = new Map()
const mustWait = (id) => wrong.get(id)?.count >= MOST_WRONG && Date.now() < wrong.get(id).until
function countWrong(id) {
  let each = wrong.get(id)
  if (!each || Date.now() >= each.until) wrong.set(id, (each = { count: 0, until: Date.now() + 60_000 }))
  each.count++
}

const html = (title, body, script) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>${script ? `\n  <script type="module" src="${script}"></script>` : ''}
</head>
<body>
${body}
</body>
</html>`

/** The phone page where a person types the code, with a message after a code that did not work. */
const typePage = (typed = '', message = '') => html(message ? 'Wrong code, Join the poll' : 'Join the poll', `<main class="join-large">
  <form method="post" action="/join">
    <h1><label for="code">Type the code on the wall</label></h1>${message ? `\n    <p id="wrong" class="join-wrong">${escape(message)}</p>` : ''}
    <input id="code" name="code" value="${escape(typed)}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${CODE_LENGTH}" required${message ? ' aria-invalid="true" aria-describedby="wrong"' : ''}>
    <button>Join</button>
  </form>
</main>`, message && 'wrong.js')

function join(request, response, typed) {
  const id = browserOf(request, response)
  const code = String(typed ?? '').replace(/\s/g, '').toUpperCase()
  const shown = code.slice(0, 6)
  if (mustWait(id)) return response.status(429).send(typePage(shown, 'Too many wrong codes. Wait one minute, then try again.'))
  if (code !== current()?.code) {
    countWrong(id)
    return response.status(422).send(typePage(shown, `No open poll has the code ${shown}. Check the letters on the wall. If they are right, the class may have ended.`))
  }
  room.people.add(id)
  response.redirect(303, '/in')
}

/** What the wall shows now. It changes when the presenter opens, starts or ends a class. */
const stateOfWall = () => (current() ? `${room.code} ${room.started}` : 'closed')

function wall() {
  if (!current()) return '<h1>No class is open</h1>'
  const { code, started, people } = room
  // The picture and the words say the same address. A long address can break after a dot or a hyphen.
  const picture = joinCode(`${ADDRESS.origin}/${code}`, `QR code for ${ADDRESS.host}, code ${code}`)
  const address = `<strong class="join-address">${escape(ADDRESS.host).replace(/[.-]/g, '$&<wbr>')}</strong>`
  if (started) return `<h1 slot="title">${escape(QUESTION)}</h1>
<p>Answer on your phone.</p>
<div slot="aside" class="join ${DURING}">
  ${picture}
  <p>Join at ${address}</p>
  <p>Code <strong class="join-code">${code}</strong></p>
</div>`
  return `<div class="join ${BEFORE}">
  ${picture}
  <div class="join-words">
    <h1>Scan, or go to ${address}</h1>
    <p>and type the code <strong class="join-code">${code}</strong></p>
    <p class="join-count"><strong>${people.size}</strong> have joined</p>
    <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
  </div>
</div>`
}

const app = express()
app.use((request, response, next) => {
  // The browser loads files from this app only, and runs no script or style that is written in the HTML.
  response.set('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.static('pages'))
app.use(express.urlencoded({ extended: false }))

// The phone.
app.get('/', (request, response) => response.send(typePage()))
app.post('/join', (request, response) => join(request, response, request.body?.code))
app.get('/in', (request, response) => {
  if (!hasJoined(request)) return response.redirect(303, '/')
  response.send(html('You are in', `<main class="join-large join-in">
  <h1>You are in</h1>
  <p>Wait for the question. It appears here by itself.</p>
  <p id="now"><a href="/question">Look for the question</a></p>
</main>`, 'in.js'))
})
app.get('/question.json', (request, response) => response.json({ open: hasJoined(request) && room.started }))
app.get('/question', (request, response) => {
  if (!hasJoined(request) || !room.started) return response.redirect(303, '/in')
  // Put the form of your question here.
  response.send(html('The question', `<ubc-app name="Class poll">
  <h1>${escape(QUESTION)}</h1>
  <p>The form of your question goes here.</p>
</ubc-app>`))
})

// The presenter. The link with the key sets a cookie, and then the key leaves the address bar.
app.get('/host', (request, response, next) => {
  if (request.query.key !== staffKey) return next()
  response.cookie('staff', staffKey, COOKIE)
  response.redirect(303, '/host')
}, staff, (request, response) => {
  const button = (action, words) => `<form method="post" action="/host/${action}"><button>${words}</button></form>`
  response.send(html('Presenter', `<ubc-app name="Class poll">
  <h1>Presenter</h1>
  ${current() ? `<p>The code is <strong>${room.code}</strong>. People who joined: ${room.people.size}.</p>
  <p><a href="/wall" target="_blank">Open the wall page for the projector</a></p>
  ${room.started ? '' : button('start', 'Start the question')}
  ${button('end', 'End the class')}` : button('open', 'Open a class')}
</ubc-app>`))
})
app.post('/host/open', staff, (request, response) => {
  room = { code: newCode(), endsAt: Date.now() + CLASS_LASTS, started: false, people: new Set() }
  wrong.clear()
  response.redirect(303, '/host')
})
app.post('/host/start', staff, (request, response) => {
  if (current()) room.started = true
  response.redirect(303, '/host')
})
app.post('/host/end', staff, (request, response) => {
  room = undefined
  response.redirect(303, '/host')
})

// The wall. It gets a count of people, and never names.
app.get('/wall', staff, (request, response) =>
  response.send(html('Join the poll, projector', `<ubc-stage data-page="${stateOfWall()}">\n${wall()}\n</ubc-stage>`, 'wall.js')))
app.get('/wall.json', staff, (request, response) => response.json({ count: current()?.people.size ?? 0, page: stateOfWall() }))

// The address in the picture, such as /KMPT. It is last, so that no other page is read as a code.
app.get('/:code', (request, response, next) =>
  /^[a-z]{4,6}$/i.test(request.params.code) ? join(request, response, request.params.code) : next())

app.listen(process.env.PORT ?? 3000, () => console.log(`Presenter: ${new URL(`/host?key=${staffKey}`, ADDRESS)}`))
