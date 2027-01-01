# Chat server
What your server does for `ubc-chat`. Import `startReply`, `turnsToHtml` and `quoteIsIn` from the package.

This is the part that answers a question. `askModel` and `findNotes` are your own:

```js
const isPage = request.get('accept') !== 'application/x-ndjson'
const reply = isPage ? undefined : startReply(response, { ids: { sent: mine.id, reply: id } })
…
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
…
const at = turns.indexOf(mine) + 1
turns.splice(at, turns[at]?.from === 'model' ? 1 : 0, { id, from: 'model', by: settings.by, text: words, state, sources })
```


- The body is an ordinary form: `message`, and after Try again `again`, the `id` of the question. Keep one question, and replace its reply.
- Save the message first. With no `accept: application/x-ndjson` there is no script: save the reply, then redirect to the page (303).
- `reply.source(source)`, then `reply.add('words')` for each piece, then `reply.end()`, or `reply.end('cut')` at a limit. `reply.fail('Words for the person')` when it goes wrong. At Stop, `reply.signal` aborts and `add` throws.
- 401, 403, 413 and 429 have words of ours. Between people, answer 204 and set `turns` on each page.
- Put `turnsToHtml(turns, { by, links })` in `ubc-chat`. It writes `ubc-sources` too.
- Each thing in `turns` is `{ id, from: 'me', text }` or `{ id, from: 'model', by, text, state, sources }`.
- The whole server: `docs/code/chat/server.js.txt`.
