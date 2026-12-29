# Conversation `ubc-chat`

A conversation with an AI, between people, or both. It has four layouts, and the reply shows while it arrives.

## When not to use it

- Do not use it for answers that nobody replies to. Use [ubc-cards](ubc-cards.md).
- Do not use it for one text of an AI. Use [ubc-prose](ubc-prose.md).
- Do not use it for a form with more than one question. Use [ubc-writing](ubc-writing.md).

## The smallest example

There is no AI behind the examples on this page. Each reply is the same.

### An empty conversation, with first questions

[Example: An empty conversation, with first questions](examples/chat/smallest.html)

smallest.html:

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
<form slot="starters" method="post" action="/chat">
<p>Press a question to start, or write your own.</p>
<button name="message" value="What is albedo?" class="quiet">What is albedo?</button>
<button name="message" value="Why does sea ice matter so much?" class="quiet">Why does sea ice matter so much?</button>
<button name="message" value="Ask me three questions about week 3" class="quiet">Ask me three questions about week 3</button>
</form>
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

[Conversations](chat.md) has the server too, step by step.

## Choose a layout

Write `layout` on the element. All other HTML stays the same, so you can try each one with your own messages.

- With no `layout`, it is a transcript. Each message has a number, so a class can talk about “line 6”.
- `layout="study"` makes each question a large heading. The sources stand beside the answer. Use it for long answers.
- `layout="round"` gives each person a soft shape. The AI has a sheet across the page, so it does not look like one more person.
- `layout="facing"` shows one exchange at a time, in large words. Use it for a role-play, or on a projector.

### Transcript: a tutor

[Example: Transcript: a tutor](examples/chat/tutor.html)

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

### Study page: the same tutor

[Example: Study page: the same tutor](examples/chat/study.html)

study.html:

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
<ubc-chat name="Questions about climate" by="Climate tutor" layout="study">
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

### Round table: a seminar with an AI as a guide

[Example: Round table: a seminar with an AI as a guide](examples/chat/seminar.html)

seminar.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Eyes on the street, Planning 211</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="seminar.js"></script>
</head>
<body>
<ubc-app name="Planning 211" person="Sam Rivera">
<ubc-chat name="Eyes on the street" layout="round">
<div slot="top">
<h1>Eyes on the street</h1>
<p>Jane Jacobs says that a safe street has people who watch it. Is that true of your street?</p>
</div>
<ubc-turn id="m1" from="person" by="Priya"><p>My block has a hundred windows. At night nobody looks out of them.</p></ubc-turn>
<ubc-turn id="m2" from="person" by="Tomás"><p>I don’t think she only means windows. She wants shops, and people who stay late. My street has neither after six.</p></ubc-turn>
<ubc-turn id="m3" from="me"><p>So is it the people, or the shops that bring them?</p></ubc-turn>
<ubc-turn id="m4" from="person" by="Aisha"><p>The shops. My aunt has a corner store in Surrey. She knows which child belongs to whom.</p></ubc-turn>
<ubc-turn id="m5" from="model" by="Discussion guide"><ubc-prose heading="3"><p dir="ltr">Tomás and Aisha both name people with a reason to be there. Who is missing from that picture? Think of someone who is watched, but not looked after.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<form slot="box" method="post" action="/messages">
<ubc-writing name="message" keep="chat">
<label for="message">What you think</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
<span slot="note">The guide is an AI, and AI can be wrong. Check what matters. Your group and Dr. Roy can read this.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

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

### Face to face: an interview with a patient

[Example: Face to face: an interview with a patient](examples/chat/role-play.html)

role-play.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Interview with Harold Bell, Nursing practice</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Nursing practice" person="Sam Rivera">
<ubc-chat name="Interview with Harold Bell" by="Harold Bell" layout="facing">
<div slot="top">
<h1>Interview with Harold Bell</h1>
<p>He is 68. His daughter brought him in this morning. Find out why, and what changed at home.</p>
</div>
<ubc-turn id="m1" from="me"><p>Good morning, Mr. Bell. I’m Sam, a student nurse. What brought you in today?</p></ubc-turn>
<ubc-turn id="m2" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">My breathing. I get to the top of the stairs and I have to sit down. My daughter made me come.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m3" from="me"><p>When did that start?</p></ubc-turn>
<ubc-turn id="m4" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">Last week, maybe. No, before that. On Sunday I slept in my chair, because I couldn’t lie flat.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m5" from="me"><p>Are you taking your medicines as usual?</p></ubc-turn>
<ubc-turn id="m6" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">Most of them. I stopped the water pill. It had me up all night, and I was tired of it.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m7" from="me"><p>I understand. What time of day did you take it?</p></ubc-turn>
<ubc-turn id="m8" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">After supper. Nobody ever told me when.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat">
<label for="message">What you say</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
<span slot="note">AI can be wrong. Check what matters. Harold Bell is not a real person. Dr. Osei can read this talk.</span>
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

## Change a part of a layout

- `sources="open"` shows the sources of each reply, and `sources="folded"` makes them one line.
- `history="last"` shows only the last exchange, with a button for the others. `history="all"` shows all messages.
- `ubc-chat { --ubc-chat-width: 48rem }` changes the width.
- `ubc-chat { --ubc-chat-height: 0px }` is for a chat that is one part of a page. Then it is only as high as its messages.
- `ubc-turn { --ubc-turn-me-background: … }` changes the background of the person's own messages. [Check your colours](themes.md).
- `ubc-turn::part(number) { display: none }` takes away the numbers of a transcript.

## Tools beside the words

Send and the tools of your app can stand in one frame with the words. Put them in `ubc-writing`, with `slot="tools"` and `slot="tools-end"`. [Put tools in the box](ubc-writing-build.md#tools) says how.

### The tools stand below the words

[Example: The tools stand below the words](examples/chat/toolbar.html)

toolbar.html:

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
  <script type="module" src="add-file.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="toolbar">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<ul slot="added" aria-label="Files for this message"></ul>
<button slot="tools" type="button" id="add" aria-label="Add a file" title="Add a file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
<select slot="tools" name="notes" aria-label="Which notes to use">
<option value="3">Week 3 notes</option>
<option value="all">All weeks</option>
</select>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
</ubc-writing>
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

add-file.js:

```js
// The tool of this app: a person adds files to the message. Each file is a line in slot="added", with a button that removes it.
// ubc-chat sends the fields of the form as text. So your app uploads a file when a person chooses it, and a hidden field takes its id with the message.
const [chat, box, list] = ['ubc-chat', '#message', '[slot="added"]'].map((part) => document.querySelector(part))
let count = 0
/** Your app gets this id from its server, after the upload. This example has no server, so it uploads nothing. */
const idOf = (_file) => `example-${++count}`

const input = document.createElement('input')
input.type = 'file'
input.multiple = true
document.querySelector('#add').addEventListener('click', () => input.click())
input.addEventListener('change', () => {
  for (const file of input.files) {
    const [line, name, remove, id] = ['li', 'span', 'button', 'input'].map((tag) => document.createElement(tag))
    name.textContent = file.name
    remove.type = 'button'
    remove.ariaLabel = remove.title = `Remove ${file.name}`
    remove.addEventListener('click', () => {
      const next = line.nextElementSibling ?? line.previousElementSibling
      line.remove()
      ;(next?.querySelector('button') ?? box).focus() // or the focus is nowhere
    })
    Object.assign(id, { type: 'hidden', name: 'file', value: idOf(file) })
    line.append(name, remove, id)
    list.append(line)
  }
  input.value = '' // so a person can choose the same file again
  box.focus()
})
/** The ids of the files of each question, by its words. When the network loses a question, your server does not have them. */
const sent = new Map()
// `true`: this comes before the listener that sends the request, also when that one is in an earlier script.
chat.addEventListener('ubc-send', ({ detail }) => {
  const { body } = detail.request
  if (detail.again) {
    body.delete('file') // a file in the box now is for the next question
    if (!body.has('again')) for (const id of sent.get(detail.text) ?? []) body.append('file', id)
    return
  }
  sent.set(detail.text, body.getAll('file'))
  // The box is empty when the message is on its way. When your app refuses the message, the words and the files stay.
  setTimeout(() => { if (!box.value) list.replaceChildren() })
}, true)
```

### One row, for short messages

[Example: One row, for short messages](examples/chat/line.html)

line.html:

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
  <script type="module" src="add-file.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="line">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<ul slot="added" aria-label="Files for this message"></ul>
<button slot="tools" type="button" id="add" aria-label="Add a file" title="Add a file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
</ubc-writing>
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

add-file.js:

```js
// The tool of this app: a person adds files to the message. Each file is a line in slot="added", with a button that removes it.
// ubc-chat sends the fields of the form as text. So your app uploads a file when a person chooses it, and a hidden field takes its id with the message.
const [chat, box, list] = ['ubc-chat', '#message', '[slot="added"]'].map((part) => document.querySelector(part))
let count = 0
/** Your app gets this id from its server, after the upload. This example has no server, so it uploads nothing. */
const idOf = (_file) => `example-${++count}`

const input = document.createElement('input')
input.type = 'file'
input.multiple = true
document.querySelector('#add').addEventListener('click', () => input.click())
input.addEventListener('change', () => {
  for (const file of input.files) {
    const [line, name, remove, id] = ['li', 'span', 'button', 'input'].map((tag) => document.createElement(tag))
    name.textContent = file.name
    remove.type = 'button'
    remove.ariaLabel = remove.title = `Remove ${file.name}`
    remove.addEventListener('click', () => {
      const next = line.nextElementSibling ?? line.previousElementSibling
      line.remove()
      ;(next?.querySelector('button') ?? box).focus() // or the focus is nowhere
    })
    Object.assign(id, { type: 'hidden', name: 'file', value: idOf(file) })
    line.append(name, remove, id)
    list.append(line)
  }
  input.value = '' // so a person can choose the same file again
  box.focus()
})
/** The ids of the files of each question, by its words. When the network loses a question, your server does not have them. */
const sent = new Map()
// `true`: this comes before the listener that sends the request, also when that one is in an earlier script.
chat.addEventListener('ubc-send', ({ detail }) => {
  const { body } = detail.request
  if (detail.again) {
    body.delete('file') // a file in the box now is for the next question
    if (!body.has('again')) for (const id of sent.get(detail.text) ?? []) body.append('file', id)
    return
  }
  sent.set(detail.text, body.getAll('file'))
  // The box is empty when the message is on its way. When your app refuses the message, the words and the files stay.
  setTimeout(() => { if (!box.value) list.replaceChildren() })
}, true)
```

`ubc-chat` sends only text: the message, and the other fields of the form. It does not send a file. So files go in two steps:

1. When a person chooses a file, your app uploads it. Your server gives back an id.
2. A hidden field in the line of the file takes the id. It goes with the message.

add-file.js:

```js
// The tool of this app: a person adds files to the message. Each file is a line in slot="added", with a button that removes it.
// ubc-chat sends the fields of the form as text. So your app uploads a file when a person chooses it, and a hidden field takes its id with the message.
const [chat, box, list] = ['ubc-chat', '#message', '[slot="added"]'].map((part) => document.querySelector(part))
let count = 0
/** Your app gets this id from its server, after the upload. This example has no server, so it uploads nothing. */
const idOf = (_file) => `example-${++count}`

const input = document.createElement('input')
input.type = 'file'
input.multiple = true
document.querySelector('#add').addEventListener('click', () => input.click())
input.addEventListener('change', () => {
  for (const file of input.files) {
    const [line, name, remove, id] = ['li', 'span', 'button', 'input'].map((tag) => document.createElement(tag))
    name.textContent = file.name
    remove.type = 'button'
    remove.ariaLabel = remove.title = `Remove ${file.name}`
    remove.addEventListener('click', () => {
      const next = line.nextElementSibling ?? line.previousElementSibling
      line.remove()
      ;(next?.querySelector('button') ?? box).focus() // or the focus is nowhere
    })
    Object.assign(id, { type: 'hidden', name: 'file', value: idOf(file) })
    line.append(name, remove, id)
    list.append(line)
  }
  input.value = '' // so a person can choose the same file again
  box.focus()
})
/** The ids of the files of each question, by its words. When the network loses a question, your server does not have them. */
const sent = new Map()
// `true`: this comes before the listener that sends the request, also when that one is in an earlier script.
chat.addEventListener('ubc-send', ({ detail }) => {
  const { body } = detail.request
  if (detail.again) {
    body.delete('file') // a file in the box now is for the next question
    if (!body.has('again')) for (const id of sent.get(detail.text) ?? []) body.append('file', id)
    return
  }
  sent.set(detail.text, body.getAll('file'))
  // The box is empty when the message is on its way. When your app refuses the message, the words and the files stay.
  setTimeout(() => { if (!box.value) list.replaceChildren() })
}, true)
```

- Your server checks that the file belongs to this person.
- Until each upload has its id, set `disabled` on Send. Also call `preventDefault` in a `submit` listener of the form, because Enter sends too.
- After Send, the script empties the list. So your server saves the ids with the question.
- After “Try again”, the field `again` has the `id` of the question. Your server finds the files with it.
- When the message never reached your server, there is no `again`. Then this script puts the ids into the request, so no file is lost.

## A conversation to read

Leave out the form `slot="box"`. Then there is no box and no script of your own.

### A talk that is finished

[Example: A talk that is finished](examples/chat/finished.html)

finished.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Interview with Harold Bell, Nursing practice</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
<ubc-app name="Nursing practice" person="Sam Rivera">
<ubc-chat name="Interview with Harold Bell" by="Harold Bell">
<div slot="top">
<h1>Interview with Harold Bell</h1>
<p>Your talk of 14 January. In class, use the numbers: “What would you ask after line 6?”</p>
</div>
<ubc-turn id="m1" from="me"><p>Good morning, Mr. Bell. I’m Sam, a student nurse. What brought you in today?</p></ubc-turn>
<ubc-turn id="m2" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">My breathing. I get to the top of the stairs and I have to sit down. My daughter made me come.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m3" from="me"><p>When did that start?</p></ubc-turn>
<ubc-turn id="m4" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">Last week, maybe. No, before that. On Sunday I slept in my chair, because I couldn’t lie flat.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m5" from="me"><p>Are you taking your medicines as usual?</p></ubc-turn>
<ubc-turn id="m6" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">Most of them. I stopped the water pill. It had me up all night, and I was tired of it.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m7" from="me"><p>I understand. What time of day did you take it?</p></ubc-turn>
<ubc-turn id="m8" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">After supper. Nobody ever told me when.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
</ubc-chat>
</ubc-app>
</body>
</html>
```

## When a reply goes wrong

A half answer never looks whole. A sentence below the words says what happened, and the button “Try again” sends the message again.

### Stopped, cut off and failed

[Example: Stopped, cut off and failed](examples/chat/problems.html)

problems.html:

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
<ubc-turn id="m1" from="me"><p>What is albedo?</p></ubc-turn>
<ubc-turn id="m2" from="model" by="Climate tutor" state="stopped"><ubc-prose heading="3"><p dir="ltr">Albedo is the share of sunlight that a surface sends back. Fresh snow has a high albedo, and</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m3" from="me"><p>How much light does old ice send back?</p></ubc-turn>
<ubc-turn id="m4" from="model" by="Climate tutor" state="cut"><ubc-prose heading="3"><p dir="ltr">Bare sea ice sends back about 50 to 70% of the light. In summer, ponds of meltwater lie on the ice. They are darker, so</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m5" from="me"><p>Does soot on the snow change it?</p></ubc-turn>
<ubc-turn id="m6" from="model" by="Climate tutor" state="failed"><ubc-prose heading="3"></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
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

## Give the messages from a script

Set `turns` to the whole list, also after each change. Messages with the same `id` keep their place. A reply that arrives stays.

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

Take a message out of the list to remove it from the page. Let a teacher do that in a conversation between people.

## For your page

- Say in the slot `note` who can read the conversation. Say too that AI can be wrong. Your words take the place of ours.
- The word “AI” always stands after the name of an AI. You cannot remove it, also not in a role-play.
- Give a message in another language its `lang`.
- Write `enter="line"` when people write long messages. Then only the button sends.
- To open a page at its newest message, make a link to its `id`, such as `/chat#m12`.

## How it works

A conversation: with an AI, between people, or both. The messages, the box to write in, and the reply that arrives.

The page works before the script. Your server writes the messages with `turnsToHtml`, and the forms post. With the script, a press on Send gives your app the event `ubc-send`. Call `detail.answer(fetch('/chat', detail.request))` in its listener at once. When nobody calls `answer`, the form posts as usual. The box must have the name `message`.

**The layouts.** The HTML is the same in each one, so you can change the layout at any time.

| `layout` | What it looks like | Use it for |
|---|---|---|
| `transcript` | A number, a name in the margin, the words | Most conversations, and a talk that the class discusses later |
| `study` | The question is a large heading, and the sources stand beside the answer | A tutor with long answers |
| `round` | Each person has a soft shape, and the AI has a sheet across the page | A seminar with many people |
| `facing` | One exchange at a time, in large words | A role-play, and a projector |

**What stays in its place.** After Send, the message goes to the top of the window and the reply grows below it. Then nothing moves by itself. When something above the reader changes its height, the words that the reader looks at stay where they are.

**What a screen reader hears.** The reply is in no live region. A person hears that the message is sent, that the reply is still coming, and how it ended. A reply of 40 words or fewer is read out. For a longer one, the person hears its length.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.name = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | What the conversation is about. A screen reader says it. |
| `layout` | `"transcript" \| "study" \| "round" \| "facing"` | How it looks. The default is "transcript". |
| `by` | `string` | The name of the AI that answers. The default is "Assistant". |
| `links` | `string` | The addresses that a link in a reply can start with, as in `ubc-prose`. The default is none. |
| `heading` | `number` | The level of the heading of each message, from 1 to 5. The default is 2. |
| `enter` | `"send" \| "line"` | What Enter does in the box. With "send", Shift and Enter makes a new line. On a phone, Enter always makes a new line. The default is "send". |
| `sources` | `"open" \| "folded"` | Whether the sources of a reply show. A folded line says how many are not checked. The default is "open" in the layout "study", and "folded" in the others. |
| `history` | `"all" \| "last"` | With "last", only the last exchange shows, and one button shows the others. The default is "last" in the layout "facing", and "all" in the others. |
| `start` | `number` | The number of the first message, when a link leads to older ones. The default is 1. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `turns` | `{ id: string; from: 'me' \| 'person' \| 'model'; by?: string; text: string; lang?: string; state?: 'done' \| 'writing' \| 'stopped' \| 'cut' \| 'failed'; sources?: { id: string; title: string; by?: string; href?: string; known?: boolean; places?: { page?: string; quote?: string; checked?: boolean }[] }[] }[]` | All messages, in order. Set the whole list again when something changes, such as after a live update. Only what is new is drawn, and the reader keeps the place. A message that is not in the list goes. A message on its way, and a reply that arrives, stay. |

### Methods

| Name | What it does |
|---|---|
| `stop()` | Stops the reply that arrives, or the message that is on its way. The words that came stay. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-send` | `CustomEvent<Send>` | A person sends a message. `text` is the message. `again` is true after “Try again”. Give `request` to `fetch`, and give the result to `answer`. |
| `ubc-stop` | `CustomEvent<{ id: string, text: string }>` | A person stopped a reply. `text` has the words that came. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The messages, each a `ubc-turn` with an `id`. |
| `top` | The heading of the page and a sentence, in line with the messages. |
| `earlier` | A link to older messages. |
| `starters` | A form with first questions, each a button with the name `message`. It goes when there is a message. |
| `box` | The form to write in. Without it, the conversation is only for reading. |
| `note` | Your words below the box, such as who can read the conversation. They replace “AI can be wrong. Check what matters.” |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-chat

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-chat-width` | The widest that ubc-chat becomes. Without it, that is 60rem, 46rem for "round" and 64rem for "facing". | `var(--_chat-width, 60rem)` |
| `--ubc-chat-height` | The least height of ubc-chat with a box, so that the box is at the bottom of the window. Use 0px when it is one part of a page. Write the unit. | `calc(100dvh - 6.5rem)` |
| `--ubc-chat-bar-background` | The background of the bar with the box. Words of the page are on it. | `var(--ubc-color-page)` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-6`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Parts

Use a part only when no named value does what you need. Write `ubc-chat::part(bar)` in your stylesheet.

| Part | What it is |
|---|---|
| `bar` | The part at the bottom of the window, with the box. |
| `note` | The line below the box. |
| `stop` | The button “Stop”. |
| `latest` | The button that goes to the newest message. |
| `history` | The button that shows or hides the earlier messages. |
