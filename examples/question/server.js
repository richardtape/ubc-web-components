// A quiz with the four kinds of question. It shuffles, checks and marks, and it needs only Node: `node server.js`.
// The right answers are in this file only. A page has a mark and a right answer after the person sent the quiz, and never before.
// It holds everything in memory, so it is gone when the server stops. Your app keeps it in its database.
import { randomInt, randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir, readNumber } from 'ubc-web-components'

/** `lines` of an order are in the right order here, and `lines` of a match have their partner. `near` is how far a number can be off: 0.01 is 1%. */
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
  { id: 'path', kind: 'number', ask: 'On a map at 1 : 50 000, a path is 6.4 cm long. How long is the real path?',
    right: 3.2, near: 0.01, units: ['cm', 'm', 'km'], unit: 'km',
    why: '6.4 cm × 50 000 = 320 000 cm, and that is 3.2 km.' },
]

/** Words for a person, with a status. */
class Refused extends Error {
  constructor(status, words) {
    super(words)
    this.status = status
  }
}
const old = 'This page is not the one that we sent. Load the page again.'

// A person can type a tag. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** A new order by chance. It tries again while `givesAway` says that this order is the answer. */
function shuffle(list, givesAway) {
  const all = [...list]
  do {
    for (let i = all.length - 1; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[all[i], all[j]] = [all[j], all[i]]
    }
  } while (givesAway(all))
  return all
}

/**
 * The parts of a question for one person. Each part is a field: { name, words, choices, right }.
 * The name of a line is new for each person and comes from chance. A name such as "line-1" can give the order away. And with a
 * name of its own, an old page never puts an answer on another line.
 */
function partsOf({ id, kind, lines, others = [], blanks, right, units, unit }) {
  const name = () => `${id}-${randomUUID().slice(0, 8)}`
  // In a list of two, the order that is not right gives the right one.
  if (lines && lines.length < 3) throw new Error(`The question "${id}" needs at least 3 lines.`)
  if (kind === 'order') {
    const places = lines.map((_, i) => String(i + 1))
    const parts = lines.map((words, i) => ({ name: name(), words, choices: places, right: places[i] }))
    return shuffle(parts, (all) => all.every((part, i) => part === parts[i]))
  }
  if (kind === 'match') {
    const parts = shuffle(lines.map(([words, right]) => ({ name: name(), words, right })), () => false)
    // Two lines can have one partner, when the question has `shared`. The list has it once.
    const partners = shuffle(new Set([...lines.map(([, right]) => right), ...others]), (all) => parts.every(({ right }, i) => right === all[i]))
    return parts.map((part) => ({ ...part, choices: partners }))
  }
  // The choices of a blank and the units stay in the order that you wrote, for everyone. So do not always write the right one first.
  if (kind === 'blank') return blanks.map(({ from, right }, i) => ({ name: `${id}-${i + 1}`, words: `Blank ${i + 1} of ${blanks.length}`, choices: from, right }))
  return [{ name: id, words: 'Your number', right }, { name: `${id}-unit`, words: 'Unit', choices: units, right: unit }]
}

/** What stops the form, in the words of the element. Undefined when all is well. */
function problemOf({ kind, shared }, parts, answers) {
  const given = parts.map(({ name }) => answers[name])
  const left = given.filter((value) => !value).length
  const more = left === 1 ? '1 is left.' : `${left} are left.`
  const twice = given.find((value, i) => value && given.indexOf(value) !== i)
  if (kind === 'order') return left ? `Put all ${parts.length} lines in order. ${more}` : twice && `Two lines have place ${twice}.`
  if (kind === 'match') return left ? `Choose an answer for each line. ${more}` : !shared && twice ? `“${twice}” is the answer for two lines.` : undefined
  if (kind === 'blank') return left ? `Fill each blank. ${more}` : undefined
  if (!given[0]) return 'Write a number.'
  const { problem } = readNumber(given[0])
  if (problem) return problem === 'unclear' ? 'Write 1000 or 1.000, so that we read it right.' : 'Write only the number.'
  return given[1] ? undefined : 'Choose a unit.'
}

const isRight = ({ near = 0 }, { right }, value) =>
  typeof right === 'number' ? Math.abs(readNumber(value).number - right) <= Math.abs(right) * near : value === right

/** The HTML of one question. `result` is true only when the person sent the quiz and can see the marks. */
function questionHtml(question, parts, answers, { isSent, result }) {
  const { id, kind, ask, hint, shared, text, why } = question
  const field = ({ name, choices }, label) => {
    const value = answers[name] ?? ''
    const named = `${label ? `aria-label="${escape(label)}"` : `id="${name}"`} name="${name}"`
    if (!choices) return `<input ${named} inputmode="decimal" autocomplete="off" value="${escape(value)}">`
    const first = kind === 'order' ? 'Place' : kind === 'number' ? 'Unit' : 'Choose'
    return `<select ${named}><option value="">${first}</option>${choices.map((each) => `<option${each === value ? ' selected' : ''}>${escape(each)}</option>`).join('')}</select>`
  }
  const markOf = (part) => {
    if (!result) return ''
    if (isRight(question, part, answers[part.name])) return ' <small data-mark="right">Right.</small>'
    return ` <small data-mark="wrong">Not right.</small> <small data-answer="${escape(part.right)}">${kind === 'order' ? 'Its place is' : 'The answer is'} ${escape(part.right)}.</small>`
  }
  const whole = () => {
    const good = parts.filter((part) => isRight(question, part, answers[part.name])).length
    if (good === parts.length) return '<p data-mark="right">Right.</p>'
    if (!good) return '<p data-mark="wrong">Not right.</p>'
    const unit = { blank: 'blanks', number: 'parts' }[kind] ?? 'lines'
    return `<p data-mark="partly">Partly right. ${good} of ${parts.length} ${unit} ${good === 1 ? 'is' : 'are'} right.</p>`
  }
  const lines = () => parts.map((part) => `<li><label for="${part.name}">${escape(part.words)}</label> ${field(part)}${markOf(part)}</li>`).join('\n')
  const body = kind === 'order' ? `<ol>\n${lines()}\n</ol>`
    : kind === 'match' ? `<ul>\n${lines()}\n</ul>`
      : kind === 'blank' ? `<p>${text.map((words, i) => escape(words) + (parts[i] ? field(parts[i], parts[i].words) + markOf(parts[i]) : '')).join('')}</p>`
        : `<p>${parts.map((part) => field(part, part.words) + markOf(part)).join(' ')}</p>`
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
  for await (const piece of request.setEncoding('utf8')) if ((body += piece).length > 20_000) throw new Refused(413, 'This is too long. Write shorter answers.')
  return new URLSearchParams(body)
}

/** `isExam` is asked for each page. While it gives true, a page has no result. Give false when the exam is over for everyone. */
export function makeQuiz({ questions = week3, isExam = () => false } = {}) {
  questions.forEach(partsOf) // a question with a fault stops the server at its start, and not in the middle of the quiz
  const sheets = new Map() // person → { parts, answers, isSent }. The order stays the same after a reload.
  const sheetOf = (person) => {
    if (!sheets.has(person)) sheets.set(person, { parts: questions.map(partsOf), answers: {}, isSent: false })
    return sheets.get(person)
  }

  /** Checks the whole post, then keeps it. In a database, lock the row of the person first. Then two posts at once are not both the first. */
  function take(sheet, form) {
    if (sheet.isSent) throw new Refused(409, 'You already sent your answers.')
    const all = new Map(sheet.parts.flat().map((part) => [part.name, part]))
    for (const [name, value] of form) {
      const part = all.get(name)
      // Only a field of this person, once, and with a value that this page offered. A number is any words here.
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
    const result = isSent && !isExam()
    const all = questions.map((question, i) => questionHtml(question, parts[i], answers, { isSent, result })).join('\n')
    return whole(isSent ? `<h1>${result ? 'Your results' : 'We have your answers'}</h1>
${result ? '' : '<p>You get your result when the exam is over for everyone.</p>'}
${all}` : `<h1>Week 3</h1>
<p>Answer all ${questions.length} questions. You can send them once.</p>
<form method="post" action="/quiz">
${all}
<button>Send answers</button>
</form>`, failed)
  }

  /** Answers one request. `person` is who your sign-in says, and never a field of the form. */
  async function answer(request, response, person) {
    const send = (status, body = '', headers = {}) => response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', ...headers }).end(body)
    try {
      if (!person) throw new Refused(401, 'You are signed out. Sign in again in a new tab. Then try again.')
      if (request.url.split('?')[0] !== '/quiz' || !['GET', 'POST'].includes(request.method)) throw new Refused(404, 'There is no such page.')
      if (request.method === 'GET') return send(200, page(person))
      if (!isFromHere(request.headers)) throw new Refused(403, 'This did not come from our page. Load the page again.')
      const problems = take(sheetOf(person), await readForm(request))
      if (!problems) return send(303, '', { location: '/quiz' }) // so a reload sends nothing twice
      // The page says for each question what is wrong. It never says that an answer is not right.
      send(422, page(person, `<p>Your answers are not sent yet.</p>
<ul>
${problems.map((words, i) => words && `<li><a href="#${questions[i].id}">Question ${i + 1}</a>: ${escape(words)}</li>`).filter(Boolean).join('\n')}
</ul>`))
    } catch (error) {
      if (!(error instanceof Refused)) console.error(error.message)
      const [status, words] = error instanceof Refused ? [error.status, error.message] : [500, 'We could not do this. Try again.']
      if (status === 413) response.setHeader('connection', 'close') // the rest of the post does not come
      const failed = `<p>${escape(words)}</p>`
      send(status, person && status !== 404 ? page(person, failed) : whole('<h1>Weekly quiz</h1>', failed))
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

// This part runs only with `node server.js`, and not when your app imports `makeQuiz`.
if (process.argv[1] === import.meta.filename) {
  const quiz = makeQuiz({ isExam: () => process.env.EXAM === '1' }) // the switch: EXAM=1 node server.js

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
