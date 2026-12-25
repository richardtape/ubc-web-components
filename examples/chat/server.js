import express from 'express'
import { assetsDir, quoteIsIn, startReply, turnsToHtml } from 'ubc-web-components'
import { askModel } from './model.js' // your own: it gives the words of the AI to a function, piece by piece
import { findNotes } from './notes.js' // your own: it finds the pages of the course notes for a question
import { page } from './page.js' // your own: the page around the messages

const app = express()
app.use((request, response, next) => {
  response.set('Content-Security-Policy', "default-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.static('pages'))
app.use(express.urlencoded({ extended: false }))

// Keep the messages of a real app in a database, and give each person only their own.
const turns = []
const settings = { by: 'Climate tutor', links: ['/notes'] }
const show = (response) => response.send(page(turnsToHtml(turns, settings)))

app.get('/chat', (request, response) => show(response))

app.post('/chat', async (request, response) => {
  // A browser can send anything, so the server checks the length too.
  const text = String(request.body?.message ?? '').trim()
  if (!text) return response.redirect(303, '/chat')
  if (text.length > 4000) return response.sendStatus(413)

  // After "Try again", the server has the question already. It keeps one question.
  let mine = turns.find(({ id, from }) => from === 'me' && String(id) === request.body.again)
  if (!mine) turns.push(mine = { id: crypto.randomUUID(), from: 'me', text })
  const id = crypto.randomUUID()
  mine.answer = id // the newest try

  // Without the script, the answer is a whole page.
  const isPage = request.get('accept') !== 'application/x-ndjson'
  const reply = isPage ? undefined : startReply(response, { ids: { sent: mine.id, reply: id } })
  let words = ''
  let state = 'done'
  let sources = []
  try {
    // `known` is true because the app found these notes itself. Never take it from the words of the AI.
    const notes = await findNotes(text)
    sources = notes.map(({ id, title, page, quote, words }) =>
      ({ id, title, known: true, places: [{ page, quote, checked: quoteIsIn(quote, words) }] }))
    for (const source of sources) reply?.source(source)
    // When the person presses Stop or leaves, the signal stops the model, and reply.add throws.
    const { isCut } = await askModel(text, notes, (piece) => { reply?.add(piece); words += piece }, reply?.signal)
    state = !words.trim() ? 'failed' : isCut ? 'cut' : 'done'
  } catch {
    state = reply?.signal.aborted ? 'stopped' : 'failed'
  }
  if (state === 'failed') reply?.fail()
  else if (state !== 'stopped') state = reply?.end(state) ?? state

  // A newer try can be faster than this one. Only the newest reply counts, and it takes the place of the old one.
  if (mine.answer === id) {
    const at = turns.indexOf(mine) + 1
    turns.splice(at, turns[at]?.from === 'model' ? 1 : 0, { id, from: 'model', by: settings.by, text: words, state, sources })
  }
  // The browser asks for the page again, so a person who loads it again sends nothing.
  if (isPage) response.redirect(303, '/chat')
})

app.listen(process.env.PORT ?? 3000)
