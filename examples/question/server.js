// A quiz with the four kinds of question. It shuffles, checks and marks, and it needs only Node: `node server.js`.
// The right answers are in this file only. A page has a mark and a right answer after the person sent the quiz, and never before.
// For an exam, start it with its end: EXAM_ENDS=<a time in ISO form with its zone> node server.js. Before the end nobody sees a result, and after it
// nobody can send. Without EXAM_ENDS each person sees the result at once, and can tell it to a person who did not send yet.
// It holds everything in memory, so it is gone when the server stops. Your app keeps it in its database.
import { randomInt, randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir, readNumber } from 'ubc-web-components'

/**
 * The questions, with their right answers. `right` can also be a list, and the page shows the first one.
 * - order: `lines` in the right order. match: each of `lines` with its partner, and `others` that are left over.
 * - blank: `blanks` go between the parts of `text`. `{ from, right }` is a list to choose from. `{ right: ['sommes allés', 'sommes allées'] }` is
 *   typed, and capitals do not count. `{ right: 2 }` is a number.
 * - number: `right` is a number, or a number as people write it, such as '3 × 10⁸'. The unit is given (`unit`), chosen (`units` and `unit`) or
 *   typed (`typedUnit: ['J', 'joules']`). In a unit capitals count, because mW is not MW.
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
    right: 3.2, near: 0.01, units: ['cm', 'm', 'km'], unit: 'km',
    why: '6.4\u00a0cm ×\u00a050\u00a0000 =\u00a0320\u00a0000\u00a0cm, and that is 3.2\u00a0km.' },
]

/** Words for a person, with a status. */
class Refused extends Error {
  constructor(status, words) {
    super(words)
    this.status = status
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
 * `right` is a list. `reads` says how to compare a typed answer: as a 'number', as 'words' or as a 'unit'.
 * The name of a line is new for each person and comes from chance. A name such as "line-1" can give the order away. And with a
 * name of its own, an old page never puts an answer on another line.
 */
function partsOf({ id, kind, lines, others = [], blanks, right, near, units, unit, typedUnit }) {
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
  const number = { name: id, words: `Your number${unit && !units ? `, in ${unit}` : ''}`, right: [right].flat(), near, reads: 'number' }
  if (units) return [number, { name: `${id}-unit`, words: 'Unit', choices: units, right: [unit].flat() }]
  return typedUnit ? [number, { name: `${id}-unit`, words: 'Unit', right: [typedUnit].flat(), reads: 'unit' }] : [number]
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

/** One spelling for what looks the same: a letter with its accent in two signs, and m² or m2. */
const tidy = (words) => words.normalize('NFKC').trim()

/** Marks one part. */
const isRight = ({ right, near = 0, reads }, value) => right.some((each) => {
  if (reads === 'words') return tidy(each).toLowerCase() === tidy(value).toLowerCase()
  if (reads === 'unit') return tidy(each) === tidy(value)
  if (reads !== 'number') return each === value
  const wanted = readNumber(String(each)).number
  return Math.abs(readNumber(value).number - wanted) <= Math.abs(wanted) * near
})

/** The HTML of one question. `result` is true only when the person sent the quiz and can see the marks. */
function questionHtml(question, parts, answers, { isSent, result }) {
  const { id, kind, ask, hint, shared, text, why, units, unit, typedUnit } = question
  const given = unit && !units ? `\u00a0${unit}` : ''
  const field = ({ name, choices, reads }, label) => {
    const value = answers[name] ?? ''
    const named = `${label ? `aria-label="${escape(label)}"` : `id="${name}"`} name="${name}"`
    // The keys for a number have no letters and no ×. So a number with a typed unit, which is often very small or large, gets all keys.
    const keys = reads === 'number' && !typedUnit ? 'inputmode="decimal"' : 'autocapitalize="off" spellcheck="false"'
    if (!choices) return `<input ${named} ${keys} autocomplete="off" value="${escape(value)}">`
    const first = kind === 'order' ? 'Place' : kind === 'number' ? 'Unit' : 'Choose'
    return `<select ${named}><option value="">${first}</option>${choices.map((each) => `<option${each === value ? ' selected' : ''}>${escape(each)}</option>`).join('')}</select>`
  }
  const markOf = (part) => {
    if (!result) return ''
    if (isRight(part, answers[part.name])) return ' <small data-mark="right">Right.</small>'
    return ` <small data-mark="wrong">Not right.</small> <small data-answer="${escape(part.right[0])}">${kind === 'order' ? 'Its place is' : 'The answer is'} ${escape(part.right[0] + given)}.</small>`
  }
  const whole = () => {
    const good = parts.filter((part) => isRight(part, answers[part.name])).length
    if (good === parts.length) return '<p data-mark="right">Right.</p>'
    if (!good) return '<p data-mark="wrong">Not right.</p>'
    const unit = { blank: 'blanks', number: 'parts' }[kind] ?? 'lines'
    return `<p data-mark="partly">Partly right. ${good} of ${parts.length} ${unit} ${good === 1 ? 'is' : 'are'} right.</p>`
  }
  const lines = () => parts.map((part) => `<li><label for="${part.name}">${escape(part.words)}</label> ${field(part)}${markOf(part)}</li>`).join('\n')
  const body = kind === 'order' ? `<ol>\n${lines()}\n</ol>`
    : kind === 'match' ? `<ul>\n${lines()}\n</ul>`
      : kind === 'blank' ? `<p>${text.map((words, i) => escape(words) + (parts[i] ? field(parts[i], parts[i].words) + markOf(parts[i]) : '')).join('')}</p>`
        : `<p>${parts.map((part) => field(part, part.words) + escape(given) + markOf(part)).join(' ')}</p>`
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
  const end = typeof endsAt === 'string' && !/T.*(?:Z|[+-]\d\d:\d\d)$/.test(endsAt) ? NaN : new Date(endsAt).getTime()
  if (Number.isNaN(end)) throw new Error('endsAt or EXAM_ENDS needs a full time with its zone, as toISOString() writes it.')
  return end
}

/** With `endsAt` it is an exam. `now` gives the time in ms. */
export function makeQuiz({ questions = week3, endsAt, now = Date.now } = {}) {
  const end = endsAt === undefined ? undefined : endOf(endsAt)
  const isOver = () => end !== undefined && now() >= end
  const sheets = new Map() // person → { parts, answers, isSent }. The order stays the same after a reload.
  const sheetOf = (person) => {
    if (!sheets.has(person)) sheets.set(person, { parts: questions.map(partsOf), answers: {}, isSent: false })
    return sheets.get(person)
  }

  /** Checks the whole post, then keeps it. In a database, lock the row of the person first. Then two posts at once are not both the first. */
  function take(sheet, form) {
    // The whole post is here now. One that started before the end and arrives after it is late, or a person could hold it open.
    if (isOver()) throw new Refused(409, 'The exam is closed.')
    if (sheet.isSent) throw new Refused(409, 'You already sent your answers.')
    const all = new Map(sheet.parts.flat().map((part) => [part.name, part]))
    for (const [name, value] of form) {
      const part = all.get(name)
      // Only a field of this person, once, and with a value that this page offered. What a person types is any words here.
      if (!part || form.getAll(name).length > 1 || (value && part.choices && !part.choices.includes(value))) throw new Refused(400, old)
    }
    // Keep what the person wrote, also when a part is missing. Else the page would lose it.
    sheet.answers = Object.fromEntries([...all.keys()].map((name) => [name, (form.get(name) ?? '').trim()]))
    const problems = questions.map((question, i) => problemOf(question, sheet.parts[i], sheet.answers))
    if (problems.some(Boolean)) return problems
    sheet.isSent = true
  }

  function page(person, failed) {
    const { parts, answers, isSent } = sheetOf(person)
    const isClosed = isOver()
    const result = isSent && (isClosed || end === undefined)
    const all = questions.map((question, i) => questionHtml(question, parts[i], answers, { isSent: isSent || isClosed, result })).join('\n')
    if (result) return whole(`<h1>Your results</h1>\n${all}`, failed)
    if (isSent) return whole(`<h1>We have your answers</h1>\n<p>You get your result when the exam is over for everyone.</p>\n${all}`, failed)
    if (isClosed) return whole(`<h1>The exam is over</h1>\n<p>You did not send your answers, so you have no result.</p>\n${all}`, failed)
    const isOne = questions.length === 1
    return whole(`<h1>Week 3</h1>
<p>${isOne ? 'Answer the question. You can send it once.' : `Answer all ${questions.length} questions. You can send them once.`}</p>
<form method="post" action="/quiz">
${all}
<button>${isOne ? 'Send answer' : 'Send answers'}</button>
</form>`, failed)
  }

  /** Answers one request. `person` is who your sign-in says, and never a field of the form. It never rejects: that would stop Node, and all answers would be gone. */
  async function answer(request, response, person) {
    const send = (status, body = '', headers = {}) => response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', ...headers }).end(body)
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
        const { status, message } = error
        const failed = `<p>${escape(message)}</p>`
        send(status, person && status !== 404 ? page(person, failed) : whole('<h1>Weekly quiz</h1>', failed)) // this page can fail too
      } catch (fault) {
        if (fault?.code !== 'ECONNRESET') console.error(fault) // a person who closes the page is no fault
        if (response.headersSent) response.destroy()
        else send(500, whole('<h1>Weekly quiz</h1>', '<p>We could not do this. Try again.</p>')) // it reads nothing that can fail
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

/** Starts the server. `options` are those of `makeQuiz`. */
export function serve(options) {
  const quiz = makeQuiz(options)

  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))

  const server = createServer((request, response) => {
    // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
    // No page of another address can show this one in a frame. If your app opens inside Canvas, add its address to frame-ancestors.
    response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
    const path = request.url.split('?')[0]
    if (ui.has(path)) return response.writeHead(200, { 'content-type': `${kinds[extname(path)]}; charset=utf-8` }).end(ui.get(path))

    // Put the sign-in of your app here. This stand-in believes any name, and proves nothing. Only a page makes a new person.
    let person = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
    if (!person && request.method === 'GET') {
      person = randomUUID()
      response.setHeader('set-cookie', `person=${person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
    }
    quiz.answer(request, response, person)
  })
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/quiz`))
}

// This part runs only with `node server.js`, and not when your app imports `makeQuiz`.
if (process.argv[1] === import.meta.filename) serve({ endsAt: process.env.EXAM_ENDS })
