# Chat server
What your server does for `ubc-chat`. Import `startReply`, `turnsToHtml` and `quoteIsIn` from the package.

This is the part that answers a question. `askModel` and `findNotes` are your own:

<!-- part chat/server.js | const isPage = | const reply = | let words = | state = reply?.end(state) | const at = turns.indexOf(mine) | turns.splice( -->


- The body is an ordinary form: `message`, and after Try again `again`, the `id` of the question. Keep one question, and replace its reply.
- Save the message first. With no `accept: application/x-ndjson` there is no script: save the reply, then redirect to the page (303).
- `reply.source(source)`, then `reply.add('words')` for each piece, then `reply.end()`, or `reply.end('cut')` at a limit. `reply.fail('Words for the person')` when it goes wrong. At Stop, `reply.signal` aborts and `add` throws.
- 401, 403, 413 and 429 have words of ours. Between people, answer 204 and set `turns` on each page.
- Put `turnsToHtml(turns, { by, links })` in `ubc-chat`. It writes `ubc-sources` too.
- Each thing in `turns` is `{ id, from: 'me', text }` or `{ id, from: 'model', by, text, state, sources }`.
- The whole server: `docs/code/chat/server.js.txt`.
