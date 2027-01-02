# Chat server
What your server does for `ubc-chat`. Import `startReply`, `turnsToHtml` and `quoteIsIn` from the package.

This is the body of `app.post('/chat')`. `askModel` and `findNotes` are your own, `turns` is the conversation of this person, and `settings` is `{ by, links }`:

<!-- part chat/server.js | const text = String( | if (isPage) response.redirect( -->

- The body is a URL-encoded form: `message`, and after Try again `again`, the `id` of the question. Keep one question, and replace its reply.
- Each person gets only their own messages. Find them by your sign-in.
- Save the message first. With no `accept: application/x-ndjson` there is no script: save the reply, then redirect to the page (303).
- `reply.source(source)`, then `reply.add('words')` for each piece, then `reply.end()`, or `reply.end('cut')` at a limit. `reply.fail('Words for the person')` when it goes wrong. At Stop, `reply.signal` aborts and `add` throws.
- 401, 403, 413 and 429 have words of ours. Between people, answer 204 and set `turns` on each page.
- Put `turnsToHtml(turns, { by, links })` in `ubc-chat`. It writes `ubc-sources` too.
- Maths, diagrams and molecules in a reply of the AI are drawn. The page needs `<link rel="stylesheet" href="/ui/content/content.css">`. `guide/ubc-prose.md` says how the AI writes them.
- `await drawIn(turnsToHtml(turns, settings))` draws them on your server. Else the browser does, and a page with no script shows the LaTeX. Import `drawIn` from `ubc-web-components/content`. In a long conversation, give each message a call of its own: one call stops after about 20,000 tags, and the browser draws the rest.
- Each thing in `turns` is `{ id, from: 'me', text }` or `{ id, from: 'model', by, text, state, sources }`.
