# Chat server
What your server does for `ubc-chat`. Import `startReply`, `turnsToHtml` and `quoteIsIn` from the package.

This is the body of `app.post('/chat')`. `askModel` and `findNotes` are your own, `turns` is the conversation of this person, and `settings` is `{ by, links }`:

```js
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
```

- The body is a URL-encoded form: `message`, and after Try again `again`, the `id` of the question. Keep one question, and replace its reply.
- Each person gets only their own messages. Find them by your sign-in.
- Save the message first. With no `accept: application/x-ndjson` there is no script: save the reply, then redirect to the page (303).
- `reply.source(source)`, then `reply.add('words')` for each piece, then `reply.end()`, or `reply.end('cut')` at a limit. `reply.fail('Words for the person')` when it goes wrong. At Stop, `reply.signal` aborts and `add` throws.
- 401, 403, 413 and 429 have words of ours. Between people, answer 204 and set `turns` on each page.
- Put `turnsToHtml(turns, { by, links })` in `ubc-chat`. It writes `ubc-sources` too.
- Maths, diagrams and molecules in a reply of the AI are drawn. The page needs `<link rel="stylesheet" href="/ui/content/content.css">`. `guide/ubc-prose.md` says how the AI writes them.
- `await drawIn(turnsToHtml(turns, settings))` draws them on your server. Else the browser does, and a page with no script shows the LaTeX. Import `drawIn` from `ubc-web-components/content`. In a long conversation, give each message a call of its own: one call stops after about 20,000 tags, and the browser draws the rest.
- Each thing in `turns` is `{ id, from: 'me', text }` or `{ id, from: 'model', by, text, state, sources }`.
