# A quiz and its server

A whole server for a quiz or an exam with [ubc-question](ubc-question.md). It shuffles the lines, checks each post, marks the answers, and ends an exam on time.

It needs Node and this package, and nothing more. Copy [both files](#code) into one folder of your app, and start it with `node server.js`. It prints the address of the quiz.

The right answers are only in `server.js`. A page has a mark or a right answer only after the person sent the quiz.

## Change these before you use it {#own}

- **The sign-in.** The example believes any name in a cookie, and proves nothing. Put your own in place of `anyone`, and check that the person is in this class.
- **The memory.** All answers are gone when the server stops. Keep the order, the answers and the time of sending in your database.
- **Two posts at once.** In a database, lock the row of the person first. Else both posts can be the first one.
- **The questions.** Write your own in `week3`. The comment above it says how. A question that nobody can answer stops the server at its start, with the reason.

## 1. Shuffle {#shuffle}

- The server makes an order for each person, and keeps it. After a reload the order is the same.
- Each order is as likely as the others, also the right one. If the right one never came, the page would tell something.
- Each line gets a name that comes from chance. A name such as `line-1` can tell the place.
- The choices of a blank and the units keep the order that you wrote. So do not always write the right one first.

## 2. Check {#check}

Anyone can send a post without the page. So the server checks everything again:

- The person comes from the sign-in, and never from a field.
- The post comes from a page of this app, and it is not too long.
- Each field belongs to this person and comes once. Its value is one that the page offered.
- No part is missing, no two lines have one place, and `readNumber` can read each number.
- The person did not send the quiz before.

When a part is missing, the page comes back with status 422. It has the answers of the person and says what to do. It never says that an answer is wrong, because the person can still change it.

## 3. Mark {#mark}

`mark.js` compares the answers, one part at a time. Change its rules when your course has others.

- **Typed words:** capitals and more spaces do not count, and an accent counts. Write each other right spelling in the list `right`.
- **A number:** it must be equal. `near: 0.01` also takes what is up to 1% away.
- **A number with its unit:** write each true pair, such as 3.2 km and 3200 m. Then a right number with a wrong unit has one right mark and one wrong mark.
- **A typed unit:** `m2` and `m²` are the same, and capitals count. Write each other spelling, such as J and joules.

After a good post, the server answers 303 and the browser opens the page again. So a reload sends nothing twice.

## 4. An exam with an end {#exam}

Start the server with the end, and with the zone of that time: `EXAM_ENDS=2027-04-12T15:00:00-07:00 node server.js`. In your app, give `endsAt` to `makeQuiz`.

- Before the end, a person who sent the exam sees their answers and no marks. Else they could tell the result to a person who still writes.
- After the end, nobody can send. Each person who sent the exam sees the marks.
- The clock of the server decides, at the moment when the whole post is there. A clock on the page only informs.
- Without an end, each person sees the marks at once. Use that for practice.

Decide two more things for your exam. This server is strict in both:

- **A late post.** The server refuses it, and shows the person what they wrote. If your page sends the answers when the time is up, that post comes after the end. Then take posts for some seconds more.
- **Half an exam.** The server keeps the answers, but it does not count them as sent. If you want to mark them at the end, change `take`.

Some students have the right to more time. This server has one end for all, so give each person their own end in your app. [ubc-timer](ubc-timer.md) shows the time that is left.

## The whole code {#code}

server.js:

```js
// A quiz with the four kinds of question. It shuffles, checks and marks, and it needs only Node: `node server.js`.
// It needs mark.js beside it, which compares the answers. The right answers are in this file only. A page has a mark and a right answer after the person sent the quiz, and never before.
// For an exam, start it with its end: EXAM_ENDS=<a time in ISO form with its zone> node server.js. Before the end nobody sees a result, and after it
// nobody can send. Without EXAM_ENDS each person sees the result at once, and can tell it to a person who did not send yet.
// It holds everything in memory, so it is gone when the server stops. Your app keeps it in its database.
import { randomInt, randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir, readNumber } from 'ubc-web-components'
import { check, mark } from './mark.js'

/**
 * The questions, with their right answers. `right` can also be a list, and the page shows the first one.
 * - order: `lines` in the right order. match: each of `lines` with its partner, and `others` that are left over.
 * - blank: `blanks` go between the parts of `text`. `{ from, right }` is a list to choose from. `{ right: ['sommes allés', 'sommes allées'] }` is
 *   typed, and capitals do not count. `{ right: 2 }` is a number.
 * - number: `right` is a number, or a number as people write it, such as '3 × 10⁸'. `unit` is a unit that the page gives.
 *   With `units` a person gives the unit too: a list to choose from, or 'typed'. Then `right` has each true pair, such as [[3.2, 'km'], [3200, 'm']].
 * `near` is how far a number can be off: 0.01 is 1%. `\u00a0` is a space that keeps a number and its unit on one line.
 */
const week3 = [
  { id: 'water', kind: 'order', ask: 'Water leaves the sea and comes back to it. Put the steps in order.', hint: 'Start at the sea.',
    lines: ['Evaporation', 'Condensation', 'Precipitation', 'Runoff'],
    why: 'Water rises as vapour, becomes cloud, falls as rain or snow, and runs back to the sea.' },
  { id: 'cell', kind: 'match', ask: 'Match each part of a cell to its main job.', hint: 'One job is left over.',
    lines: [['Ribosome', 'Builds proteins'], ['Nucleus', 'Stores the DNA'], ['Chloroplast', 'Captures light'], ['Mitochondrion', 'Releases energy from sugar']],
    others: ['Breaks down waste'],
    why: 'The lysosome breaks down waste.' },
  { id: 'price', kind: 'blank', ask: 'Complete the sentence.',
    text: ['When the price of coffee rises and nothing else changes, people usually buy ', ' coffee, and the demand for tea, a substitute, usually ', '.'],
    blanks: [{ from: ['the same amount of', 'less', 'more'], right: 'less' }, { from: ['falls', 'stays the same', 'rises'], right: 'rises' }],
    why: 'Some people change from coffee to tea.' },
  { id: 'path', kind: 'number', ask: 'On a map at 1\u00a0:\u00a050\u00a0000, a path is 6.4\u00a0cm long. How long is the real path?',
    right: [[3.2, 'km'], [3200, 'm'], [320000, 'cm']], near: 0.01, units: ['cm', 'm', 'km'],
    why: '6.4\u00a0cm ×\u00a050\u00a0000 =\u00a0320\u00a0000\u00a0cm, and that is 3.2\u00a0km.' },
]

/** Words for a person, with a status. `answers` are what the page shows, when they are not the ones that we keep. */
class Refused extends Error {
  constructor(status, words, answers) {
    super(words)
    this.status = status
    this.answers = answers
  }
}
const old = 'Your answers did not arrive, because the page was old. This is a new page. Answer the questions here.'

// A person can type a tag. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** A new order by chance. Each order is as likely as the others, also the right one. If that one never came, the page would say that the order in it is wrong. */
function shuffle(list) {
  const all = [...list]
  for (let i = all.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return all
}

/**
 * The parts of a question for one person. Each part is a field: { name, words, choices, right, near, reads }.
 * `right` is a list. `reads` says how to compare a typed answer: as a 'number' or as 'words'. A number with its unit has `pairs` in place of `right`.
 * The name of a line is new for each person and comes from chance. A name such as "line-1" can give the order away. And with a
 * name of its own, an old page never puts an answer on another line.
 */
function partsOf({ id, kind, lines, others = [], blanks, right, near, units, unit }) {
  const name = () => `${id}-${randomUUID().slice(0, 8)}`
  if (kind === 'order') {
    const places = lines.map((_, i) => String(i + 1))
    return shuffle(lines.map((words, i) => ({ name: name(), words, choices: places, right: [places[i]] })))
  }
  if (kind === 'match') {
    // Two lines can have one partner, when the question has `shared`. The list has it once.
    const partners = shuffle(new Set([...lines.map(([, right]) => right), ...others]))
    return shuffle(lines.map(([words, right]) => ({ name: name(), words, choices: partners, right: [right] })))
  }
  // The choices of a blank and the units stay in the order that you wrote, for everyone. So do not always write the right one first.
  if (kind === 'blank') return blanks.map(({ from, right, near }, i) => {
    const all = [right].flat()
    return { name: `${id}-${i + 1}`, words: `Blank ${i + 1} of ${blanks.length}`, choices: from, right: all, near, reads: typeof all[0] === 'number' ? 'number' : 'words' }
  })
  const number = { name: id, words: `Your number${unit ? `, in ${unit}` : ''}`, near, reads: 'number' }
  if (!units) return [{ ...number, right: [right].flat() }]
  return [{ ...number, pairs: [right].flat() }, { name: `${id}-unit`, words: 'Unit', choices: units === 'typed' ? undefined : units, right: [right].flat().map((pair) => pair?.[1]) }]
}

/** "12,500" can be two numbers. This asks with both: the comma taken out, and the comma as a point with no zeros at the end. */
function askWhich(typed) {
  const [, before, after, rest] = /^([^,]*),(\d+)(.*)$/.exec(typed)
  return `Do you mean ${before}${after}${rest} or ${before}${`.${after}`.replace(/\.?0+$/, '')}${rest}? Write it without a comma.`
}

/** What is wrong with a typed number, in words. Undefined when it is a number. */
function numberProblem(typed) {
  const { problem } = readNumber(typed)
  return problem && (problem === 'unclear' ? askWhich(typed) : 'Write only the number.')
}

/** What stops the form, in the words of the element. Undefined when all is well. */
function problemOf({ kind, shared }, parts, answers) {
  const given = parts.map(({ name }) => answers[name])
  const left = given.filter((value) => !value).length
  const more = left === 1 ? '1 is left.' : `${left} are left.`
  const twice = given.find((value, i) => value && given.indexOf(value) !== i)
  if (kind === 'order') return left ? `Put all ${parts.length} lines in order. ${more}` : twice && `Two lines have place ${twice}.`
  if (kind === 'match') return left ? `Choose an answer for each line. ${more}` : !shared && twice ? `You chose “${twice}” for two lines. Choose another for one of them.` : undefined
  if (kind === 'blank') {
    if (left) return `Fill each blank. ${more}`
    const wrong = parts.findIndex(({ reads }, i) => reads === 'number' && numberProblem(given[i]))
    return wrong < 0 ? undefined : `${parts[wrong].words}: ${numberProblem(given[wrong])}`
  }
  if (!given[0]) return 'Write a number.'
  return numberProblem(given[0]) ?? (left ? (parts[1].choices ? 'Choose a unit.' : 'Write the unit.') : undefined)
}

/** The HTML of one question. `result` is true only when the person sent the quiz and can see the marks. */
function questionHtml(question, parts, answers, { isSent, result }) {
  const { id, kind, ask, hint, shared, text, why, units, unit } = question
  const given = unit ? `\u00a0${unit}` : ''
  const marks = result ? mark(parts, parts.map(({ name }) => answers[name])) : []
  const field = ({ name, choices, reads }, label) => {
    const value = answers[name] ?? ''
    const named = `${label ? `aria-label="${escape(label)}"` : `id="${name}"`} name="${name}"`
    // The keys for a number have no letters and no ×. So a number with a typed unit, which is often very small or large, gets all keys.
    const keys = reads === 'number' && units !== 'typed' ? 'inputmode="decimal"' : 'autocapitalize="off" spellcheck="false"'
    if (!choices) return `<input ${named} ${keys} value="${escape(value)}">`
    const first = kind === 'order' ? 'Place' : kind === 'number' ? 'Unit' : 'Choose'
    return `<select ${named}><option value="">${first}</option>${choices.map((each) => `<option${each === value ? ' selected' : ''}>${escape(each)}</option>`).join('')}</select>`
  }
  const markOf = (i) => {
    if (!result) return ''
    const { isRight, answer } = marks[i]
    if (isRight) return ' <small data-mark="right">Right.</small>'
    return ` <small data-mark="wrong">Not right.</small> <small data-answer="${escape(answer)}">${kind === 'order' ? 'Its place is' : 'The answer is'} ${escape(answer + given)}.</small>`
  }
  const whole = () => {
    const good = marks.filter(({ isRight }) => isRight).length
    if (good === parts.length) return '<p data-mark="right">Right.</p>'
    if (!good) return '<p data-mark="wrong">Not right.</p>'
    const unit = { blank: 'blanks', number: 'parts' }[kind] ?? 'lines'
    return `<p data-mark="partly">Partly right. ${good} of ${parts.length} ${unit} ${good === 1 ? 'is' : 'are'} right.</p>`
  }
  const lines = () => parts.map((part, i) => `<li><label for="${part.name}">${escape(part.words)}</label> ${field(part)}${markOf(i)}</li>`).join('\n')
  const body = kind === 'order' ? `<ol>\n${lines()}\n</ol>`
    : kind === 'match' ? `<ul>\n${lines()}\n</ul>`
      : kind === 'blank' ? `<p>${text.map((words, i) => escape(words) + (parts[i] ? field(parts[i], parts[i].words) + markOf(i) : '')).join('')}</p>`
        : `<p>${parts.map((part, i) => field(part, part.words) + escape(given) + markOf(i)).join(' ')}</p>`
  return `<ubc-question id="${id}" kind="${kind}"${shared ? ' shared' : ''}${isSent ? '' : ' required'}>
<fieldset${isSent ? ' disabled' : ''}>
<legend><h2>${escape(ask)}</h2>${hint ? ` <small>${escape(hint)}</small>` : ''}</legend>
${result ? whole() : ''}
${body}
${result && why ? `<div data-explains="question"><p>${escape(why)}</p></div>` : ''}
</fieldset>
</ubc-question>`
}

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
const isFromHere = ({ 'sec-fetch-site': site, origin, host }) =>
  site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app

/** The fields of an ordinary form. Four questions need much less than 20 KB. */
async function readForm(request) {
  let body = ''
  let size = 0
  // A browser shows our answer only after it sent everything. So read a post that is too long to its end, and keep nothing of it.
  // Limit: after 10 MB the connection breaks, and the browser shows a page of its own.
  for await (const piece of request.setEncoding('utf8')) {
    if ((size += piece.length) <= 20_000) body += piece
    else if (size > 10_000_000) break
  }
  if (size > 20_000) throw new Refused(413, 'This is too long, so we did not take it. Write shorter answers.')
  return new URLSearchParams(body)
}

/** The end of an exam in ms. A time with no zone would be another time on another server, and a wrong one would show each result at once. */
function endOf(endsAt) {
  const end = endsAt instanceof Date || typeof endsAt === 'number' ? Number(endsAt) : Date.parse(endsAt)
  const day = /^(\d{4}-\d\d-\d\d)T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.exec(endsAt)?.[1]
  // JavaScript reads 30 February as 2 March. So write the day again, and compare.
  const isDay = typeof endsAt !== 'string' || (day && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day))
  if (!Number.isFinite(end) || !isDay || !['string', 'number', 'object'].includes(typeof endsAt)) throw new Error('endsAt or EXAM_ENDS needs a full time with its zone, as toISOString() writes it.')
  return end
}

/** "Monday, April 12 at 3:00 pm, Vancouver time" */
function timeInWords(ms, timeZone) {
  const write = (options) => new Intl.DateTimeFormat('en-US', { timeZone, ...options }).format(ms)
  const time = write({ hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP])M/, (_, half) => ` ${half.toLowerCase()}m`)
  return `${write({ weekday: 'long', month: 'long', day: 'numeric' })} at ${time}, ${timeZone.split('/').at(-1).replaceAll('_', ' ')} time`
}

/** Something failed that is not the fault of the person. This page reads nothing that can fail too. */
function fail(request, response, fault) {
  // A person who closes the page breaks the request, and that is no fault. An error of a database can have the same code, so compare the error itself.
  if (fault !== request.errored) console.error(fault)
  if (response.headersSent) return response.destroy()
  response.writeHead(500, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store' }).end(whole('<h1>Weekly quiz</h1>', '<p>We could not do this. Try again.</p>'))
}

/** With `endsAt` it is an exam. `timeZone` is that of the class, for the words of the page. `now` gives the time in ms. */
export function makeQuiz({ questions = week3, endsAt, timeZone = 'America/Vancouver', now = Date.now } = {}) {
  for (const question of questions) check(question, partsOf(question))
  const end = endsAt === undefined ? undefined : endOf(endsAt)
  const examWords = end === undefined ? '' : `<p>This is an exam. It ends on <time datetime="${new Date(end).toISOString()}">${timeInWords(end, timeZone)}</time>. Send your answers before that.</p>\n`
  const isOver = () => end !== undefined && now() >= end
  const sheets = new Map() // person → { parts, answers, isSent }. The order stays the same after a reload.
  const sheetOf = (person) => {
    if (!sheets.has(person)) sheets.set(person, { parts: questions.map(partsOf), answers: {}, isSent: false })
    return sheets.get(person)
  }

  /** Checks the whole post, then keeps it. In a database, lock the row of the person first. Then two posts at once are not both the first. */
  function take(sheet, form) {
    const all = new Map(sheet.parts.flat().map((part) => [part.name, part]))
    // Only a field of this person, once, and with a value that this page offered. What a person types is any words here.
    const isOurs = [...form].every(([name, value]) => all.has(name) && form.getAll(name).length === 1 && (!value || (all.get(name).choices?.includes(value) ?? true)))
    const answers = Object.fromEntries([...all.keys()].map((name) => [name, (form.get(name) ?? '').trim()]))
    // The whole post is here now. One that started before the end and arrives after it is late, or a person could hold it open.
    if (isOver()) {
      if (sheet.isSent) throw new Refused(409, 'The exam is closed. You sent your answers before.')
      // The page shows the late words once, and we do not keep them. So nobody can take them for an answer that was in time.
      const late = 'The exam is closed. Your answers came too late, and they were not sent.'
      throw isOurs ? new Refused(409, `${late} This page shows what you wrote.`, answers) : new Refused(409, late)
    }
    if (sheet.isSent) throw new Refused(409, 'You already sent your answers.')
    if (!isOurs) throw new Refused(400, old)
    // Keep what the person wrote, also when a part is missing. Else the page would lose it.
    sheet.answers = answers
    const problems = questions.map((question, i) => problemOf(question, sheet.parts[i], sheet.answers))
    if (problems.some(Boolean)) return problems
    sheet.isSent = true
  }

  function page(person, failed, shown) {
    const { parts, isSent, answers: kept } = sheetOf(person)
    const answers = shown ?? kept
    const isClosed = isOver()
    const result = isSent && (isClosed || end === undefined)
    const all = questions.map((question, i) => questionHtml(question, parts[i], answers, { isSent: isSent || isClosed, result })).join('\n')
    if (result) return whole(`<h1>Your results</h1>\n${all}`, failed)
    if (isSent) return whole(`<h1>We have your answers</h1>\n<p>You get your result when the exam is over for everyone.</p>\n${all}`, failed)
    if (isClosed) return whole(`<h1>The exam is over</h1>\n<p>You did not send your answers, so you have no result.</p>\n${all}`, failed)
    const isOne = questions.length === 1
    return whole(`<h1>Week 3</h1>
${examWords}<p>${isOne ? 'Answer the question. You can send it once.' : `Answer all ${questions.length} questions. You can send them once.`}</p>
<form method="post" action="/quiz">
${all}
<button>${isOne ? 'Send answer' : 'Send answers'}</button>
</form>`, failed)
  }

  /** Answers one request. `person` is who your sign-in says, and never a field of the form. It never rejects: that would stop Node, and all answers would be gone. */
  async function answer(request, response, person) {
    // Students share computers, so a browser must not store a page with results or sent answers. A page that still asks is `no-cache`:
    // with `no-store`, Firefox forgets what a person typed after a reload.
    const cache = () => `private, ${sheets.get(person)?.isSent || isOver() ? 'no-store' : 'no-cache'}`
    const send = (status, body = '', headers = {}) => response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache(), ...headers }).end(body)
    try {
      if (!person) throw new Refused(401, 'You are signed out. Sign in again in a new tab. Then try again.')
      if (request.url.split('?')[0] !== '/quiz' || !['GET', 'POST'].includes(request.method)) throw new Refused(404, 'There is no such page.')
      if (request.method === 'GET') return send(200, page(person))
      if (!isFromHere(request.headers)) throw new Refused(403, 'This did not come from our page, so we did not take it. Answer the questions here.')
      const problems = take(sheetOf(person), await readForm(request))
      if (!problems) return send(303, '', { location: '/quiz' }) // so a reload sends nothing twice
      // The page says for each question what is wrong. It never says that an answer is not right.
      send(422, page(person, `<p>Your answers are not sent yet.</p>
<ul>
${problems.map((words, i) => words && `<li><a href="#${questions[i].id}">Question ${i + 1}</a>: ${escape(words)}</li>`).filter(Boolean).join('\n')}
</ul>`))
    } catch (error) {
      try {
        if (!(error instanceof Refused)) throw error
        const { status, message, answers } = error
        const failed = `<p>${escape(message)}</p>`
        send(status, person && status !== 404 ? page(person, failed, answers) : whole('<h1>Weekly quiz</h1>', failed)) // this page can fail too
      } catch (fault) {
        fail(request, response, fault)
      }
    }
  }
  return { answer }
}

const whole = (main, failed) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Week 3, Weekly quiz</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<ubc-app name="Weekly quiz">
${failed ? `<ubc-message kind="failed">${failed}</ubc-message>` : ''}
${main}
</ubc-app>`

/**
 * Put the sign-in of your app here. This stand-in believes any name, and proves nothing. Only a page makes a new person.
 * It can be async. When it fails, that person gets a page that says so, and the server goes on.
 */
function anyone(request, response) {
  const known = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
  if (known || request.method !== 'GET') return known
  const person = randomUUID()
  response.setHeader('set-cookie', `person=${person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
  return person
}

/** Starts the server. The other options are those of `makeQuiz`. */
export function serve({ signIn = anyone, ...options } = {}) {
  const quiz = makeQuiz(options)

  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))

  const server = createServer(async (request, response) => {
    // All of it is in this `try`: one error that nobody catches stops Node, and all answers would be gone.
    try {
      // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
      // No page of another address can show this one in a frame. If your app opens inside Canvas, add its address to frame-ancestors.
      response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
      const path = request.url.split('?')[0]
      if (ui.has(path)) return response.writeHead(200, { 'content-type': `${kinds[extname(path)]}; charset=utf-8` }).end(ui.get(path))
      await quiz.answer(request, response, await signIn(request, response))
    } catch (fault) {
      fail(request, response, fault)
    }
  })
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/quiz`))
}

// This part runs only with `node server.js`, and not when your app imports `makeQuiz`.
if (process.argv[1] === import.meta.filename) serve({ endsAt: process.env.EXAM_ENDS })
```

mark.js:

```js
// Compares what a person sent with the right answers. server.js uses it. Each part is one field: see `partsOf` there.
import { readNumber } from 'ubc-web-components'

/** Typed words. Capitals, the kind of apostrophe, and more spaces do not count. An accent counts, and 10² is not 102. CO2 is CO₂, because keyboards have no ₂. */
const tidyWords = (words) => words.normalize('NFC').replace(/[₀-₉]/g, (digit) => digit.normalize('NFKC')).replace(/['‘’`´ʼ]/g, '’').replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * Typed units. m², m2 and m^2 are the same, and so are the dots of N·m. Capitals count, because mW is not MW.
 * The author lists each other spelling, such as J and joules, or m/s and m s⁻¹.
 */
const tidyUnit = (unit) => unit.replace(/[º˚]/g, '°').normalize('NFKC').replace(/° +/g, '°').replace(/ *\^ */g, '').replace(/[−–‐‑]/g, '-').replace(/\s*[·⋅•∙*]\s*/g, '·').replace(/\s*[/∕⁄]\s*/g, '/').replace(/\s+/g, ' ').trim()

/** Whether a number is equal, or near enough. A computer has 3.232 - 3.2 a little over 0.032. So with `near`, the smallest part more is right too. */
function isNear(typed, right, near = 0) {
  const [given, wanted] = [readNumber(typed).number, readNumber(String(right)).number]
  return given === wanted || (near > 0 && Math.abs(given - wanted) <= Math.abs(wanted) * (near + 4 * Number.EPSILON))
}

/** Marks the parts of one question: { isRight, answer } for each part. `answer` is the right one to show. */
export function mark(parts, values) {
  const { pairs, near } = parts[0]
  if (!pairs) return parts.map(({ reads, right, near }, i) => ({
    isRight: right.some((each) => reads === 'number' ? isNear(values[i], each, near) : reads === 'words' ? tidyWords(each) === tidyWords(values[i]) : each === values[i]),
    answer: right[0],
  }))
  // A number and its unit belong together. Take the pair where both are right, else the one with this number, else the one with this unit.
  const fits = pairs.map(([number, unit]) => ({ number, unit, hasNumber: isNear(values[0], number, near), hasUnit: tidyUnit(unit) === tidyUnit(values[1]) }))
  const best = fits.find(({ hasNumber, hasUnit }) => hasNumber && hasUnit) ?? fits.find(({ hasNumber }) => hasNumber) ?? fits.find(({ hasUnit }) => hasUnit) ?? fits[0]
  return [{ isRight: best.hasNumber, answer: best.number }, { isRight: best.hasUnit, answer: best.unit }]
}

/** Stops the server at its start when nobody can give a right answer, or send the quiz. Else each person would find it, and you would not. */
export function check({ id, kind, shared }, parts) {
  const stop = (value, why) => { throw new Error(`The question "${id}" has ${why}: ${JSON.stringify(value)}.`) }
  // A browser takes spaces away: it sends "less" for "less ".
  const isWords = (value) => typeof value === 'string' && value !== '' && value === value.trim() && !/[\t\n\f\r]| {2}/.test(value)
  const checkNumber = (value, near) => {
    if (readNumber(String(value)).problem) stop(value, 'a right answer that is not one clear number')
    if (near && !readNumber(String(value)).number) stop(value, '`near` with this right number, and a part of 0 is 0. Leave `near` out')
  }
  const checkWords = (value, choices) => {
    if (choices && !choices.includes(value)) stop(value, 'a right answer that is not one of its choices')
    if (!isWords(value)) stop(value, 'a right answer that is not words, or has a space too many')
  }
  for (const { pairs, right, choices, reads, near = 0 } of parts) {
    for (const each of choices ?? []) if (!isWords(each)) stop(each, 'a choice that is not words, or has a space too many')
    if (!(Number.isFinite(near) && near >= 0)) stop(near, '`near` that is not a number from 0')
    const all = pairs ?? right
    if (!all.length) stop(all, 'no right answer')
    for (const each of all) {
      if (!pairs) reads === 'number' && !choices ? checkNumber(each, near) : checkWords(each, choices)
      else if (!Array.isArray(each) || each.length !== 2) stop(each, 'a right answer that is not a pair of a number and its unit')
      else {
        checkNumber(each[0], near)
        checkWords(each[1], parts[1].choices)
      }
    }
  }
  const partners = parts.map(({ right }) => right?.[0])
  const twice = partners.find((each, i) => partners.indexOf(each) !== i)
  if (kind === 'match' && !shared && twice) stop(twice, 'one partner for two lines, and no `shared`')
}
```
