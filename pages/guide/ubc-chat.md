# ubc-chat
A conversation with an AI or between people. Do not use it for one text: use `ubc-prose`.

<!-- part chat/smallest.html | <form slot="box" | </form> -->

- In `<ubc-chat name="…" by="Climate tutor">`: messages; slots `top` (heading), `starters`, `box` (forms), `note` (who reads it), `earlier` (link).
- `layout`: "transcript" (numbers), "study" (question as heading, sources open beside the answer), "round" (group), "facing" (one exchange, large words). "study" under 56rem: sources below. `sources="open"`, `history="last"`, `enter="line"`, `start`, `links`, `heading`.
- `ubc-send`: `chat.addEventListener('ubc-send', ({ detail }) => detail.answer(fetch('/chat', detail.request)))`. No other script. Call `answer` at once, or the form posts.
- Stop and Try again are there. Server: `guide/chat-server.md`.
- It draws maths and diagrams: load `/ui/content/content.css` too.
- `turns` = `[{ id, from, by, text, lang, state, sources }]`: all of them. `stop()`; `ubc-stop`.
