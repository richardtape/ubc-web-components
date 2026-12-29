# Conversation: build with it `ubc-chat`

## The smallest example {#smallest}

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

- The form with `slot="box"` is the box to write in. Its box must have the name `message`.
- The form with `slot="starters"` has first questions. It goes when there is a message.
- `by` is the name of the AI that answers.
- Each message is a [ubc-turn](ubc-turn.md) with an `id`. The reply of an AI is a [ubc-prose](ubc-prose.md) in it.

[The reference](ubc-chat-reference.md#slots) has each slot and each setting.

### For your page {#access}

- Say in the slot `note` who can read the conversation. Say too that AI can be wrong. Your words take the place of ours.
- The word “AI” always stands after the name of an AI. You cannot remove it, also not in a role-play.
- Give a message in another language its `lang`.
- Write `enter="line"` when people write long messages. Then only the button sends.
- To open a page at its newest message, make a link to its `id`, such as `/chat#m12`.

## Layouts {#layouts}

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

### Change a part of a layout {#change}

- `sources="open"` shows the sources of each reply, and `sources="folded"` makes them one line.
- `history="last"` shows only the last exchange, with a button for the others. `history="all"` shows all messages.
- `ubc-chat { --ubc-chat-width: 48rem }` changes the width.
- `ubc-chat { --ubc-chat-height: 0px }` is for a chat that is one part of a page. Then it is only as high as its messages.
- `ubc-turn { --ubc-turn-me-background: … }` changes the background of the person's own messages. [Check your colours](themes.md).
- `ubc-turn::part(number) { display: none }` takes away the numbers of a transcript.

### Tools beside the words {#tools}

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

[Files with a message](#files) has the script of the tool that adds a file.

### A conversation to read {#read}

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

## Data and events {#data}

A press on Send gives your app the event `ubc-send`. Call `answer` at once in its listener, as this script does. When nobody calls `answer`, the form posts as usual.

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

- In `ubc-send`, `text` is the message. `again` is true after “Try again”.
- `ubc-stop` comes when a person stopped a reply. Its `text` has the words that came.

[The reference](ubc-chat-reference.md#events) has the data of each event.

### Give the messages from a script {#turns}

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

[A message](ubc-turn-build.md#data) says what each one has.

### Files with a message {#files}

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

## What your server does {#server}

[Conversations](chat.md#server) has a server to copy, and says what it must save, limit and check.

- It writes the messages into the page with `turnsToHtml`. [The server of ubc-turn](ubc-turn-build.md#server) has the steps.
- It takes the post of each form. The post has the field `message`, and the other fields of the form.
- After “Try again”, the post also has the field `again`, with the `id` of the question, when the server has that question already.
- When no AI answers, it answers with status 204. Then no AI writes.
- Without the script, the form posts as usual. So the server answers such a post with a page.

## When things go wrong {#wrong}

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

- **A person presses Stop.** The words stay, the request stops, and your app gets `ubc-stop`.
- **The connection breaks.** The page says that the reply is not complete.
- **The server answers with a status such as 401, 413, 429 or 500.** The words about it stand on the message of the person.
- **No word comes for 60 s.** The reply is cut. With no words at all, it failed.
- **The page opens again before the server has the words.** With `keep` on the `ubc-writing` in the box, the words stayed in this browser, and the page offers them. A plain textarea keeps nothing. [Keep a draft](ubc-writing-build.md#keep) says what to do after a person signs out.
- **A setting is wrong.** The console warns, and the layout is the default.
- **`turns` gets wrong data.** The console warns, and the last good list stays.

“Try again” is there only when this person asked, and only with a box. [How a reply ends](chat.md#ends) has the words of each case.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- Enter sends once. Shift and Enter makes a new line. An Enter that ends a word, as an input method needs it, does not send.
- With `enter="line"`, Enter makes a new line, and the page says nothing of Enter.
- Two presses of Send send once, and an empty box sends nothing.
- When a reply ends while the focus is on Stop, the focus goes to the box.
- The focus is never behind the bar with the box.
- A link to a folded message shows that message.
- In each layout, each thing that a person presses is 44 px high, and nothing scrolls sideways at 320 px.
- In each layout, text of 200% and wide text spacing fit at 320 px.
- At 400% zoom, the bar is an ordinary part of the page.
- In forced colours, a person still sees whose message it is.

### What a screen reader hears {#hears}

- No message is in a live region, and no piece of a reply is said before its end.
- It says that the message is sent, that the reply still comes, and how the reply ended.
- It reads out a short reply, of 40 words or fewer. For a longer reply, it says the length.
- A person hears that a reply is not complete, and that others wrote.
- The messages that the page opens with are not said.

### What stays in its place {#stays}

- After Send, the message is at the top, and the first line of the reply does not move.
- A person who scrolled up stays there, when a reply arrives and when it ends.
- Selected words stay, in an earlier message and in the one that grows.
- When others write, the new messages are in view only if the end was in view. Else a button goes to the first new one.
- While a reply arrives, a person writes the next message and loses nothing.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

Your server writes the messages with `turnsToHtml`, and each form posts. So a person can read and send when the script does not load.

- The forms are there, and each field and button is in one that posts.
- The answer to a post is a whole page, so the reply does not show while it arrives.
- The page says that a reply is not complete.

## Limits {#limits}

- It sends only text. [Files with a message](#files) says how a file goes.
- You cannot remove the word “AI” after the name of an AI.
- On a phone, Enter always makes a new line.
- A program tests 500 messages: one more takes under 50 ms of work.
- It is not for one text of an AI, or for a form with more than one question.
- The words that the element adds are in English.
