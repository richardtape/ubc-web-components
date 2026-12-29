# Conversations

A tutor that answers from the course notes, from the page to the server.

### The tutor. There is no AI behind it here

[Example: The tutor. There is no AI behind it here](examples/chat/tutor.html)

tutor.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<ubc-turn id="m1" from="me"><p>Why does losing sea ice make the Arctic warm faster?</p></ubc-turn>
<ubc-turn id="m2" from="model" by="Climate tutor"><ubc-prose heading="3"><p dir="ltr">Ice is bright and the sea is dark. That difference starts a loop, and the loop has a name: the <strong>ice-albedo feedback</strong>. <em>Albedo</em> is the share of sunlight that a surface sends back.</p><p dir="ltr">It goes round like this:</p><ol dir="ltr"><li>Warm air melts some of the sea ice.</li><li>Dark water opens where the bright ice was.</li><li>The water takes in sunlight that the ice sent back.</li><li>The water warms, and more ice melts.</li></ol><p dir="ltr">The numbers show how large the difference is.<ubc-cite source="week3"><a id="cite-m2-1" href="#source-m2-1">[1]</a></ubc-cite><ubc-cite source="week3" place="2"><a id="cite-m2-2" href="#source-m2-1">[1]</a></ubc-cite></p><div dir="ltr" class="table-scroll ubc-simple" role="region" tabindex="0" aria-label="Table"><table><thead><tr><th scope="col">Surface</th><th scope="col">Sunlight sent back</th></tr></thead><tbody><tr><td>Fresh snow on ice</td><td>80 to 90%</td></tr><tr><td>Bare sea ice</td><td>50 to 70%</td></tr><tr><td>Open sea</td><td>about 6%</td></tr></tbody></table></div><p dir="ltr">The loop needs sunlight. So it is strong in early summer, and weak in the dark winter.<ubc-cite source="reading4"><a id="cite-m2-3" href="#source-m2-2">[2]</a></ubc-cite> It is not the only reason that the Arctic warms fast. Since 1979 the Arctic has warmed nearly four times faster than the world as a whole.<ubc-cite source="rantanen2022"><a id="cite-m2-4" href="#source-m2-3">[3]</a></ubc-cite></p></ubc-prose><ubc-sources><section class="ubc-notes" aria-label="About this text, from this app"><h3 lang="en">Sources</h3><ol><li id="source-m2-1" data-source="week3"><p dir="ltr">“<bdi dir="ltr">Week 3 notes: Ice and light</bdi>”</p><p><span lang="en">By</span> “<bdi dir="ltr">Dr. Lee</bdi>”</p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">14</bdi></p><blockquote dir="ltr">Fresh snow reflects 80 to 90% of the light that reaches it.</blockquote><p class="ubc-trust" lang="en">This quotation is in the source. Check that it supports the sentence.</p><p><a href="#cite-m2-1" aria-label="Back to mark 1, first" lang="en">Back</a></p></div><div class="ubc-place" data-place="2"><p><span lang="en">Page</span> <bdi dir="ltr">15</bdi></p><blockquote dir="ltr">Open water reflects about 6% of sunlight, and takes in the rest.</blockquote><p class="ubc-trust" lang="en">This quotation is in the source. Check that it supports the sentence.</p><p><a href="#cite-m2-2" aria-label="Back to mark 1, second" lang="en">Back</a></p></div></li><li id="source-m2-2" data-source="reading4"><p dir="ltr">“<bdi dir="ltr">Reading 4: Loops in the climate</bdi>”</p><p><span lang="en">By</span> “<bdi dir="ltr">Mei Tanaka and Sam Okafor</bdi>”</p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">2 to 3</bdi></p><p class="ubc-trust" lang="en">From this app&#39;s own sources. We have not checked that it says this.</p><p><a href="#cite-m2-3" aria-label="Back to mark 2" lang="en">Back</a></p></div></li><li id="source-m2-3" data-source="rantanen2022"><p dir="ltr">“<bdi dir="ltr">The Arctic has warmed nearly four times faster than the globe since 1979</bdi>”</p><p><span lang="en">By</span> “<bdi dir="ltr">Mika Rantanen and others, 2022</bdi>”</p><div class="ubc-place" data-place="1"><p class="ubc-trust" lang="en">The AI named this source. Nobody has checked it.</p><p><a href="#cite-m2-4" aria-label="Back to mark 3" lang="en">Back</a></p></div></li></ol></section></ubc-sources></ubc-turn>
<ubc-turn id="m3" from="me"><p>So is it the same as the greenhouse effect?</p></ubc-turn>
<ubc-turn id="m4" from="model" by="Climate tutor"><ubc-prose heading="3"><p dir="ltr">No. The greenhouse effect is about heat on its way <strong>out</strong>: some gases hold it back. The ice-albedo feedback is about sunlight on its way <strong>in</strong>: a darker surface keeps more of it.</p><p dir="ltr">They work together. Greenhouse gases start the warming, and the lost ice adds to it.<ubc-cite source="week3"><a id="cite-m4-1" href="#source-m4-1">[1]</a></ubc-cite></p></ubc-prose><ubc-sources><section class="ubc-notes" aria-label="About this text, from this app"><h3 lang="en">Sources</h3><ol><li id="source-m4-1" data-source="week3"><p dir="ltr">“<bdi dir="ltr">Week 3 notes: Ice and light</bdi>”</p><p><span lang="en">By</span> “<bdi dir="ltr">Dr. Lee</bdi>”</p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">17</bdi></p><p class="ubc-trust" lang="en">From this app&#39;s own sources. We have not checked that it says this.</p><p><a href="#cite-m4-1" aria-label="Back to mark 1" lang="en">Back</a></p></div></li></ol></section></ubc-sources></ubc-turn>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

## 1. The page {#page}

1. Copy the example above, or one of the [other layouts](ubc-chat-build.md#layouts).
2. Keep the name `message` on the box. Your server reads it.
3. Change the words below the box. Say who can read the conversation.

## 2. The script of the page {#script}

Call `answer` at once in the listener. Do not write `await` before it.

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

When this script does not load, the form posts, and your server answers with the whole page.

## 3. The server {#server}

The server saves the message, and then sends the reply piece by piece with `startReply`.

server.js:

```js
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
```

- Save the message before `startReply`. The browser then forgets the draft of the person.
- Give the `ids`. Then a list from your server and the messages in the page are the same ones.
- Send the sources before the words.
- Set `known` only for a source that your app found itself. Set `checked` only when `quoteIsIn` says yes.
- Limit the length of a message on the server. A browser can send anything.
- Give each person only their own conversation. An `id` from the browser is not a proof.

## How a reply ends {#ends}

| What happens | What the person reads |
|---|---|
| The person presses Stop | This reply was stopped. It is not complete. |
| `reply.end('cut')`, or the connection breaks | This reply was cut off. It is not complete. |
| `reply.fail()`, status 500, or no network | We could not get a reply. Your message is still here. |
| Status 401 or 403 | You are signed out, or you may not use this. Sign in, and try again. |
| Status 413 | Your message is too long. Make it shorter. |
| Status 429 | Many people are asking now. Wait a minute, then try again. |

After each of these stands “Try again”. It posts the message again. When your server has the message already, the form also has `again`, with the `id` of that message. Keep one question, and not two.

## A conversation between people {#people}

When no AI answers, save the message and answer with status 204. Then give the new list to `turns`, on each page that shows the conversation.

seminar.js:

```js
const chat = document.querySelector('ubc-chat')
let latest = 0
const load = async () => {
  const number = ++latest
  const answer = await fetch('turns.json').catch(() => {})
  const turns = answer?.ok && await answer.json()
  // An older answer can come after a newer one. It does not count.
  if (turns && number === latest) chat.turns = turns
}
// The server answers 204: it has the message, and no AI answers it.
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/messages', detail.request))
})
load()
// Call load() again when your server says that there is something new.
```

## What we cannot do for you {#own}

- We cannot say if a reply is true. Tell people to check what matters.
- A person who has heavy thoughts can write them to an AI. Decide with your faculty what the app says then.
- Nobody has tried a conversation with a real screen reader yet. [Accessibility](accessibility.md) says what we tested.
