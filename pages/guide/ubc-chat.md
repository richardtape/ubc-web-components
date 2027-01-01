# ubc-chat
A conversation with an AI or between people. Do not use it for one text: use `ubc-prose`.

<!-- part chat/smallest.html | <form slot="box" | </form> -->

- In `<ubc-chat name="…" by="Climate tutor">`: messages, and the slots `top` (heading), `starters`, `box` (forms), `note` (who reads it), `earlier` (link).
- `layout`: "transcript" (numbers), "study" (question as heading, sources open beside the answer), "round" (group), "facing" (one exchange, large words). `sources="open"`, `history="last"`, `enter="line"`, `start`, `links`, `heading`.
- In "study", a chat of less than 56rem has the sources under the answer.
- `ubc-send`: `chat.addEventListener('ubc-send', ({ detail }) => detail.answer(fetch('/chat', detail.request)))`. That is the whole script. Call `answer` at once. Else the form posts.
- Stop and Try again are there. Read `guide/chat-server.md`.
- `turns` = `[{ id, from, by, text, lang, state, sources }]`: all of them. `stop()`; `ubc-stop`.
