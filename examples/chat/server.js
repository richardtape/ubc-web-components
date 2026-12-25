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

  // After "Try again", the server has the question already. It keeps one question, and takes the old reply away.
  let mine = turns.find(({ id, from }) => from === 'me' && id === request.body.again)
  if (!mine) turns.push(mine = { id: crypto.randomUUID(), from: 'me', text })
  else if (turns[turns.indexOf(mine) + 1]?.from === 'model') turns.splice(turns.indexOf(mine) + 1, 1)

  // Without the script, the answer is a whole page.
  const isPage = request.get('accept') !== 'application/x-ndjson'
  const id = crypto.randomUUID()
  const reply = isPage ? undefined : startReply(response, { ids: { sent: mine.id, reply: id } })

  // `known` is true because the app found these notes itself. Never take it from the words of the AI.
  const notes = await findNotes(text)
  const sources = notes.map(({ id, title, page, quote, words }) =>
    ({ id, title, known: true, places: [{ page, quote, checked: quoteIsIn(quote, words) }] }))
  for (const source of sources) reply?.source(source)

  let words = ''
  let state = 'done'
  try {
    // reply.add throws when the person presses Stop or leaves. Then the model stops too.
    const { isCut } = await askModel(text, notes, (piece) => { words += piece; reply?.add(piece) })
    state = reply ? reply.end(isCut ? 'cut' : 'done') : isCut ? 'cut' : 'done'
  } catch {
    state = reply?.signal.aborted ? 'stopped' : 'failed'
    if (state === 'failed') reply?.fail()
  }
  turns.splice(turns.indexOf(mine) + 1, 0, { id, from: 'model', by: settings.by, text: words, state, sources })
  if (isPage) show(response)
})

app.listen(process.env.PORT ?? 3000)
