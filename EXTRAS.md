# Extras

What not each page needs. Read this after `SKILL.md`. There are two kinds:

- **Extras:** elements with a script of their own, so other pages do not load it.
- **Patterns**, at the end: only HTML, and `theme.css` gives it the look.

This version has `ubc-cards`, `ubc-chart`, `ubc-chat`, `ubc-cite`, `ubc-flashcards`, `ubc-menu`, `ubc-message`, `ubc-notes`, `ubc-pick`, `ubc-plot`, `ubc-prose`, `ubc-question`, `ubc-record`, `ubc-sources`, `ubc-speak`, `ubc-timer`, `ubc-turn`, `ubc-upload`.

Maths (`ubc-formula`), molecules (`ubc-molecule`) and diagrams (`ubc-diagram`) are in a second package, `ubc-web-components-content`. Its `README.md` says how.

When nothing here is right for your need, use ordinary HTML. `theme.css` gives it the look.

To use an extra, write its tag in the page. Write nothing more:

- `ubc.js` finds the tag and loads the script. It also finds a tag that a script adds later.
- Serve the whole folder that `assetsDir` gives. The script of the extra is in it.
- Until the script is there, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them until its script is there.
- Before you call a method, write `await customElements.whenDefined(tag)`. If the script does not load, that line waits for ever. So do nothing after it that the page needs without the element.
- `ubc.js` does not find a tag in the shadow root of an element that you made. Then your page loads that script itself.
- After an update of the package, a browser can still have the old `ubc.js`. Then only the words inside a new extra show, until the person loads the page again.

## ubc-chart
Bars that compare how many people gave each answer. Do not use it for a change over time, or for numbers below zero: `ubc-plot`. The server can write a table in it:

```html
<ubc-chart>
<table>
<tr><th scope="row">Water vapour</th><td>12</td></tr>

</table>
</ubc-chart>
```

Or leave it empty, and set `rows` in a script: `chart.rows = [{ label: 'Methane', count: 2 }]`. Give all rows each time.

- `count` is a number of zero or more. When a row is wrong, the chart does not change.
- `lang` in a row is the language of its `label`.
- `total`: the count of a full bar. The default is the sum. If people choose several answers, set the number of people.
- `unit`: what the bars count, in the plural. The default is "answers".

Bars that change by themselves need a Pause button.

## ubc-cards
What people wrote, as a list. Do not use it for cards that a person turns: `ubc-flashcards`. Set `items` in a script: all cards each time, first card first.

```html
<ubc-cards></ubc-cards>
```

```js
document.querySelector('ubc-cards').items = [
{ id: 'a1', text: 'Dark roads and roofs hold the heat.', by: 'Priya' },
{ id: 'a2', text: 'There are fewer trees.' },
]
```

- `id`: a string or a number, its own for each card. Optional: `by`, a name, and `lang`, their language.
- `unit`: what people wrote, in the plural. The default is "answers".
- `slot="empty"`: what shows when there are no cards.

For a projector, send the newest 8. Cards that change by themselves need a Pause button.

To hide cards, write `<ubc-cards moderate>` on the presenter's page only. On `ubc-moderate`, save its `event.detail`, `{ id, hidden }`, on your server. Then set `items`: the card changes only then. The presenter's list keeps it, with `hidden: true`. Never send a hidden card to the class.

## ubc-message
What the page says to a person. Do not use it for an answer that is missing: the form says that. Write the words inside.

```html
<ubc-message kind="failed" hidden>We could not send your answer. It is still here, so send it again.</ubc-message>
```

- `kind="failed"`: say what happened and what to do.
- `kind="saved"`: say what is saved. After 6 seconds, it goes at the next key or press, unless it has a link or button.
- `kind="empty"`: a heading, one sentence, and the button that starts.
- `kind="info"`: the default.

Write it in the page from the start, with `hidden`. Then its script is there when the network is not. Set `message.hidden = true` before each try, and `false` to show and announce it. For other words, change its text first.

## ubc-upload
Takes files. Do not use it for files that stay in the browser.

```html
<form method="post" action="/files" enctype="multipart/form-data">
<ubc-upload max-files="5" max-mb="9" next="stored.html">
<label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
<input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
</ubc-upload>
<button>Send files</button>
</form>
```

- Server: first read "What your server must do" in the docs. Person: from the sign-in. Refuse posts from other sites. Check time and number.
- The server checks kind and size itself, and never uses the file's name as a path.
- 201: stored. 204: removed. Else 4xx, `{ "error": "words" }`. Same upload-id from the same person: 201, no copy. Look up ids only in that person's files.
- Give files only to their person and staff, as attachments, nosniff.
- Stored: `<ul>` of `<li>`, data-file="upload-id", button named "remove".
- `max-files`: stored ones count. `max-mb`: each. `next`: next page.
- `layout`: "list", "sheets", "line", or "places" with a `<div>` per input.
- `to`: files of a larger form. `at-once`: sends when chosen. `clean-photos`: no hidden details.
- `files`: chosen, not stored. `words`: your own.
- `ubc-files` `{ files }`, `ubc-uploaded` `{ stored }`.

## ubc-menu
A button with a list of actions about one thing. Do not use it for the page's menu, a choice or one action.

```html
<form method="post" action="/files/f2">
<ubc-menu about="Ice core data">
<details>
<summary>Actions</summary>
<ul>

<li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
</ul>
</details>
</ubc-menu>
</form>
```

- `<li>`: link or submit button. `about`: the thing.
- `layout`: "sheet", "card" or "strip" (in the page). `button="dots"`.
- After a yes, the post has asked=yes. That is no proof: check the person and their rights. Without it, answer with a page that asks.
- Script: on submit, read new FormData(form, event.submitter) before any await. Say what happened, move the focus.
- `disabled`: say why in `<small>`.
- Words: `close`, `again`. French: `aria-label` on `<summary>`.
- Own dialog: `ubc-menu-ask`, preventDefault(), detail.go().

## ubc-plot
Line, scatter, histogram, box plots. Do not use it for counts of words, such as answers or grades A to F: `ubc-chart`.

```html
<ubc-plot unit="°C">
<table>
<caption>Mean temperature of each month. Rounded, for this example.</caption>
<thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Halifax</th><th scope="col">Winnipeg</th></tr></thead>
<tbody>
<tr><th scope="row">Jan</th><td>4</td><td>-6</td><td>-16</td></tr>

</tbody>
</table>
</ubc-plot>
```

- `kind`: "line". "scatter": x, y, group. "histogram": a column for each group, or rows "40 to 49" with counts. One number: "2-2", in `<th scope="row">`. "box": such columns, or `<th>` and five numbers.
- `layout`: "plain", "reader" (slider) or "panels" (one plot each).
- `x-label`, `y-label`, `unit`. `min`, `max`: make the value axis longer, never shorter; not on a histogram. `bins`: how many. Without it, few whole numbers have a bar each. `whiskers="1.5"`: Tukey.
- Script: all of `data` each time. Line, scatter: points, each [x, y]. Histogram, box: values, each a number. Local time "2026-03-02 18:55", not UTC from toISOString().
- One row of headings, no merged cells. Empty cell, null: a gap. Heading: the finding.

```js
plot.data = { series: [{ name: 'Hours of sleep', values }] }
```

## ubc-question
Order, match, blanks, or a number with its unit. Do not use it to choose from your answers: `ubc-choice`.

```html
<ubc-question kind="order" required>
<fieldset>
<legend><h1>Water leaves the sea and comes back to it. Put the steps in order.</h1> <small>Start at the sea.</small></legend>
<ol>
<li><label for="condensation">Condensation</label>
<select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
```

- More lines, then close all, in your form. `required`: a whole answer.
- `kind`: "order". "match": `<ul>`, each `<select>` has all partners. "blank": `<p>` with `<select>` or `<input>`, with aria-label. "number": `<p>` with `<input>`, then its unit.
- `layout`: "turns", "lines" (exams, long texts) or "pieces" (short). `shared`: one partner twice.
- Formulas, pictures: data-name="Graph A" on `<li>`. Partners: also `<ul>` with data-partners, `<li>` with data-value="2" (the option's).
- Never put the right answer in the page or an id. The server shuffles, checks, marks. readNumber reads numbers.
- Sent: `<fieldset disabled>`. Then marks: `<p data-mark="partly">` after the legend; after a field `<small data-mark="wrong">`, then `<small>` with data-answer="4".

## ubc-pick
Chooses one or several from a long list. Do not use it for up to 10 choices: use `ubc-choice`.

```html
<ubc-pick name="objective" max="5" required unit="objectives">
<fieldset>
<legend>Learning objectives of this activity</legend>
<fieldset>
<legend>Week 1. Energy</legend>
<label><input type="checkbox" name="objective" value="w1-1"> Balance the energy that Earth takes in and gives out</label>

<label><input type="checkbox" name="objective" value="w6-5"> Tell weather from climate</label>
</fieldset>
</fieldset>
</ubc-pick>
```

- Radio buttons mean one. `unit`: a plural. `name`: of each input.
- `layout`: "sheet", "list", "field".
- `max`, `required`. The element writes `slot="error"`.
- Same words: add `<small>`.
- Script: `choices()`, `chosen()`, `set(input, true)`.
- `checked disabled`: locked. It does not post: the server adds it.
- Over 300: write only the chosen. The server searches. On `ubc-pick-find`, call `detail.answer(…)` before any await, with a promise of [{value, label, note}] for detail.words. It must fail if the response is not ok. Several in a page: read target.name first.
- No script: a search field and button in a part with the slot find.
- Server: check the sign-in, then `max`. One rule says who may be found, for the search and each posted value.

## ubc-record
A spoken answer. Do not use it for large files or bad networks: `ubc-upload`.

```html
<form method="post" action="/answers" enctype="multipart/form-data">
<ubc-record max-seconds="60" required>
<label for="morning">Describe your morning in French</label>
<input id="morning" type="file" name="morning" accept="audio/*">
</ubc-record>
<button>Send answer</button>
</form>
```

- Needs HTTPS. Allow microphone in Permissions-Policy. Frame: allow="microphone".
- `layout`: "line", "button" (one task) or "takes". `max-seconds`, `max-takes`, `required`.
- Server: gets the file, morning-seconds. Check first bytes (mp4, webm, ogg), size. Refuse posts from other sites. Only for person and staff. Answer Range.
- Say how long you keep it. Ask before others get it.
- Sent: `<audio>` with controls, no input. Words: `<div>` with data-heard, `<mark>` with data-unsure.
- On `ubc-recorded` `{ file, seconds }`, read the file from the form. Stored: form.reset().
- When sending fails, a plain form can lose the recording. Copy send.js of the example server in the page ubc-record.
- Time is up: `form.noValidate = true`, then `form.requestSubmit()`. Never `form.submit()`: it posts an old recording or none.
- `words`: your own. Slots `heard`, `error`, `wrong`: ours.

## ubc-flashcards
Cards that a person turns: a question, then its answer. Do not use it for an exam: the answer is in the page.

```html
<ubc-flashcards>
<ol>
<li data-card="osmosis">
<div><p>What is osmosis?</p></div>
<details>
<summary>Show the answer</summary>
<div><p><strong>Water moves through a membrane</strong> to the side with more dissolved in it.</p></div>
</details>
</li>

</ol>
</ubc-flashcards>
```

- `data-card`: its own name. With no `<details>`: one side.
- After the list: `<div data-choices>` with a `<button value="…">` for each choice.
- `ubc-flip` `{ id, side }`: "front" or "back". `ubc-card` `{ id }`: another card. `ubc-choose` `{ id, value }`: then the next card comes. `ubc-end` `{ choices }`: a choice or Next on the last card.
- `current`: the `data-card` that shows. Your app chooses the next: `preventDefault()` on `ubc-choose`, then set `data-choice` and `current`.
- `layout`: "turn". "beside": the answer comes beside the question. "strip": a row to swipe, as steps. "piles": each choice is a pile with its number, and only cards without one come. `ubc-end`: none left. `ubc-round` `{ ids }`: they come again: take their `data-choice` away. With `preventDefault()` each time, no `ubc-end`.
- `words`: your own.
- No answer in the `alt` of a question.

## ubc-prose
Shows Markdown from an AI or a person, safely. Do not use it for your own text: write HTML. Always put `ubc-sources` after it.

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- `text`: the Markdown. For a text that arrives, set `writing`, call `add` for each piece, then remove `writing`.
- `links`: the addresses that a link can start with, with spaces between. Your own pages too. The default is none.
- `heading`: the level of `#`. The default is 3. `from="person"`: a person wrote it.
- At most 50,000 characters, about 8,000 words, with the sources. Put a longer reading in an ordinary page.
- `sources`: `[{ id, title, by, href, known, places: [{ page, quote, checked }] }]`. The text names one with `[^week3]`, or `[^week3:2]` for its second place. Your app sets `known`.
- On a server, `markdownToHtml(text, { links, heading, from, sources, key })` gives what is inside. `key` is unique on the page.

## ubc-sources
Shows what your app says about a text: its sources with what you checked, and that it was cut. Do not use it for words of the AI, and never put it in `ubc-prose`.

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- It fills itself from the `ubc-prose` before it. When it stands elsewhere, `for` is the `id` of that `ubc-prose`.
- On a server, `notesToHtml` gives what is inside. Give it the same text and options as `markdownToHtml`.

## ubc-cite
The number of a source in a text. A press opens a card with the source and what you checked. Do not use it by hand: `ubc-prose` and `markdownToHtml` write it for `[^week3]`.

```html
<ubc-prose links="/notes" heading="2"><p>The answer comes here. It needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- `source`: the id. `place`: which place in the source, from 1. The text sets both.
- Send `sources` before the text. Until a source is there, its mark is a plain number.
- On your server, `quoteIsIn(quote, sourceText)` says whether a quotation is in the source. Set `checked` only then.

## ubc-timer
Shows the time that is left. Do not use it to close work: your server does.

```html
<ubc-timer slot="timer" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:05:00Z" total="300"><p>Talk until 11:05 am.</p></ubc-timer>
```

- `now`: server time. `ends`: the end. `total`: all of it, in seconds. Paused: `left`, no `ends`.
- `look`: "clock", "line" or "sentence". `finish="quiet"`: a small end.
- Often, at `ubc-time-ask` and at `ubc-time-up`, set `time` = `{ now, ends, total, round }` from your server, and the words inside. Another `round`: a new time, not more time.
- Something closes? Add a button with `data-ubc-more`. Nothing closes: `exception="open"`.
- `slot="up" hidden`: words after the end. Never write `slot="words"`.
- Show extra time to that student only.

## ubc-chat
A conversation with an AI or between people. Do not use it for one text: use `ubc-prose`.

```html
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
```

- In `<ubc-chat name="…" by="Climate tutor">`: messages, and the slots `top` (heading), `starters`, `box` (forms), `note` (who reads it), `earlier` (link).
- `layout`: "transcript" (numbers), "study" (question as heading, long answers), "round" (group), "facing" (one exchange, large words). `sources="open"`, `history="last"`, `enter="line"`, `start`, `links`, `heading`.
- `ubc-send`: at once, `detail.answer(fetch('/chat', detail.request))`. Else the form posts.
- Stop and Try again are there. Read Chat server.
- `turns` = `[{ id, from, by, text, lang, state, sources }]`: all of them. `stop()`; `ubc-stop`.

## ubc-turn
One message of `ubc-chat`. On your server, `turnsToHtml(turns, { by, links })` writes it, and makes the words safe. Do not use it alone.

```html
<ubc-turn id="m1" from="me"><p>What is albedo?</p></ubc-turn>
```

- `from`: "me", "person" or "model". `by`: the name. After an AI stands “AI”. `heading`: the level.
- `state`: "done", "writing", "stopped", "cut" or "failed". `ubc-chat` listens for `ubc-again`.
- `prose` is its `ubc-prose`, or `null`. The slot `sources` fills itself. Put your buttons in `slot="actions"`.

## ubc-speak
Dictation in `ubc-writing`. Do not use it for a recording to hand in.

```js
const writeDown = async ({ recording, signal }) => {
const { file } = await recording // after Stop
const body = new FormData()
body.append('sound', file)
const response = await fetch('/words', { method: 'POST', body, signal })
if (!response.ok) throw new Error('no words')
return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

- Put it after the textarea, in the slot “tools-end”. `look="word"` shows “Speak”.
- `ubc-speak`: listen on the document, and `event.target` is the element. Call `answer` at once, with a promise of `{ text, unsure }`. `unsure` lists doubtful words.
- Live: give `answer` an async list. End it after Stop. `text` has all words until now. Read `pieces` before any `await`: 16-bit, mono, 24,000 Hz.
- Tell the person who gets the voice, in one sentence in the slot “below”. Live sound goes out while the person speaks.
- A `type="button"` that sends with your script must wait: send nothing while the textarea is read-only.
- Your server checks the sender and the size, and asks the service. Never put its key in a page.
- Ask which service your data level allows. Serve HTTPS.

## ubc-notes
Notes on exact words of a text. Do not use it for a comment on a whole piece of work.

```html
<li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
<blockquote>store heat</blockquote>
<p><b>Question</b> from Dr. Okafor</p>
<p>Which property of the material matters here? Name it.</p>
</li>
```

- `<ubc-notes>` has an `<article>` with the text, then an `<ol>`.
- `layout`: "margin", "between" (many notes) or "one".
- `data-before`, `data-after`: 32 characters beside the words. `data-at`: their place.
- To add: `<form slot="write">` with a field `quote`. It also posts `before`, `after`, `at`. Store all.
- Server: send only what this person may see. `quote` must be in the text. Writer: from the sign-in.
- Script: `notes` = `[{ id, quote, before, after, at, by, kind, text, lang }]`: all. Do not draw the `<li>` with a framework: a layout moves it.
- When a script sends: say that it saves, and take no second press. On the answer, call `form.reset()` only if the form still holds what you sent. Else words that a person wrote meanwhile are gone.
- `ubc-note-open` `{ id }`. `words`: your own.
- Save your own text, not its HTML.

## Chat server
What your server does for `ubc-chat`. Import `startReply`, `turnsToHtml` and `quoteIsIn` from the package.

```js
const isPage = request.get('accept') !== 'application/x-ndjson'
const reply = isPage ? undefined : startReply(response, { ids: { sent: mine.id, reply: id } })
```

- The body is an ordinary form: `message`, and after Try again `again`, the `id` of the question. Keep one question, and replace its reply.
- Save the message first. With no `accept: application/x-ndjson` there is no script: save the reply, then redirect to the page (303).
- `reply.source(source)`, then `reply.add('words')` for each piece, then `reply.end()`, or `reply.end('cut')` at a limit. `reply.fail('Words for the person')` when it goes wrong. At Stop, `reply.signal` aborts and `add` throws.
- 401, 403, 413 and 429 have words of ours. Between people, answer 204 and set `turns` on each page.
- Put `turnsToHtml(turns, { by, links })` in `ubc-chat`. It writes `ubc-sources` too.

## Join code
A room joins from phones. Your server draws `joinCode(address, label)`, from `ubc-web-components`. In `<div class="join">`, put that `<svg>`, then `<div class="join-words">` with the address in `.join-address` and the code in `.join-code`.
- Add `join-letters` when people type, or `join-both` in a small room.
- During a question: `<div slot="aside" class="join">`, with the picture and two paragraphs. For a column at the side: `slot="side" class="join join-side"`.
- Phone: `<main class="join-large">`, with a form that posts `code`.
- A code is not a secret: give nothing private for a code alone. The server checks that it is open, and limits wrong codes for each browser.

```html
<div slot="side" class="join join-side">

<p>Join at <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
<p>Code <strong class="join-code">KMPT</strong></p>
</div>
```

## Steps
Where a person is in a form of 3 to 7 pages, or in something sent. Not for one page or instructions.

```html
<div class="steps-page">
<nav aria-label="Steps">
<ol class="steps">
<li><a href="line.html">Your report</a> <small>Done</small></li>
<li aria-current="step">Your files</li>
<li>Check and hand in</li>
</ol>
</nav>
```

- Next, a `<div>` with the page. Its `h1` and `<title>` say “Step 2 of 3”.
- Link only steps that a person can open. A problem is `<strong>2 problems</strong>`.
- `data-ubc-layout` on the `ol`: `side`, `sentence` or `place`.
- `sentence`: the `nav` in `<details class="steps-fold">`, after `<summary>Next: Money. <u>See all 6 steps</u></summary>`.
- `place`: no `nav`. Each `li` has an `h2`, then a `<p>` and a Change link, or the form in the current one. Its `h2` says “Step 2 of 3”, and the `h1` names the task.
- Answers: `<dl class="answers">`, with `<div><dt>Title</dt><dd>…</dd><dd><a href="…" aria-label="Change title">Change</a></dd></div>`.
