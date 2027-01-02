---
name: ubc-web-components
description: Use when you build or change a page of a class app, such as a poll, marked answers, records or projector page.
---
Each page loads `theme.css` and `ubc.js`, and no other script. `theme.css` also styles ordinary HTML. `ubc.js` loads the script of each other element when the page has its tag.

```js
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

| Need | Element |
|---|---|
| Phone, laptop | `ubc-app`; many pages: `layout="side"` |
| Projector | `ubc-stage` |
| Counts | `ubc-chart`: `rows` = `[{label, count}]` |
| What people wrote | `ubc-cards`: `items` = `[{id, text, by, lang, hidden}]` |
| Records | `ubc-table`. Only text: set `columns`, `rows`. Links or buttons in cells: the server writes the `<table>` inside |
| Saved, failed, empty | `ubc-message kind="saved\|failed\|empty"`. `hidden = true` before a try, then `false` |
| Choose; book a time; marked answers | `ubc-choice kind="one\|many\|rating"` |
| Write an answer | `ubc-writing name="…" max="500"` around label and `<textarea>` |

More elements: chat `ubc-chat`, `ubc-turn`; AI text `ubc-prose`, `ubc-sources`, `ubc-cite`. Files `ubc-upload`; timer `ubc-timer`; order, match, blank, number `ubc-question`; actions `ubc-menu`. Notes `ubc-notes`; long list `ubc-pick`; plot `ubc-plot`; `ubc-flashcards`. Spoken answer `ubc-record`; dictation `ubc-speak`. Maths `ubc-formula`, molecule `ubc-molecule`, diagram `ubc-diagram`: these three need `<link rel="stylesheet" href="/ui/content/content.css">` too. Nothing fits? Use ordinary HTML.

## Where to read next
| You need | Read |
|---|---|
| An element | `guide/<tag>.md`, such as `guide/ubc-app.md`: one for each that you use |
| Your own look, more than a colour | `guide/look.md` for the page; `guide/look/<tag>.md` for one element |
| A join code; steps of a form | `guide/join-code.md`; `guide/steps.md` |
| A server: chat; files; questions; maths, molecules, diagrams | `guide/chat-server.md`; `guide/upload-server.md`; `guide/question-server.md`; `guide/content-server.md` |

The guides are enough for most pages. Each names a long page: read only the part that you need, by its heading, such as `{#layouts}`. Do not read `custom-elements.json` or `dist/`.

## Scripts
- Serve the whole folder that `assetsDir` gives. A script can add a tag later.
- Until a script comes, or when it does not load, the words inside the element show. Write words that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them. The setting `sign-in` is `signIn` in a script.
- Before you call a method, write `await customElements.whenDefined('ubc-chat')`, with its tag. If the script does not load, that line waits for ever. So do nothing after it that the page needs.
- In the shadow root of an element of your own, load the script yourself. The guide gives its name.

## Three pages
Phone:
```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Class poll</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<ubc-app name="Class poll">
  <form method="post" action="/answers">
    <p>Answer both questions.</p>
    <ubc-choice name="help" required>
      <fieldset>
        <legend><h1>What helps you learn?</h1></legend>
        <label><input type="radio" name="help" value="talk"> Discussion</label>
        <label><input type="radio" name="help" value="practice"> Practice</label>
      </fieldset>
    </ubc-choice>
    <ubc-choice name="sure" kind="rating" required>
      <fieldset>
        <legend>How sure are you?</legend>
        <label><input type="radio" name="sure" value="1"> 1 <small>Not sure</small></label>
        <label><input type="radio" name="sure" value="2"> 2</label>
        <label><input type="radio" name="sure" value="3"> 3 <small>Very sure</small></label>
      </fieldset>
    </ubc-choice>
    <button>Send answer</button>
  </form>
</ubc-app>
```
Laptop, same head:
```html
<script type="module" src="laptop.js"></script>
<ubc-app name="Class poll" person="Ada Lee">
  <a slot="nav" href="laptop.html">Results</a>
  <h1>Results</h1>
  <ubc-message kind="failed" hidden>No results. Load the page again.</ubc-message>
  <ubc-table sortable></ubc-table>
</ubc-app>
```
```js
const table = document.querySelector('ubc-table')
table.columns = [
  { key: 'label', label: 'Answer', name: true },
  { key: 'count', label: 'People', number: true },
]
const rows = await fetch('results.json').then((r) => r.ok && r.json()).catch(() => {})
if (rows) table.rows = rows
else document.querySelector('ubc-message').hidden = false
```
Projector, same head. A script sets `rows`:
```html
<script type="module" src="projector.js"></script>
<ubc-stage>
  <h1 slot="title">What helps you learn?</h1>
  <ubc-chart></ubc-chart>
  <p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```
Colour: after `theme.css`, load `own.css` with `:root { --ubc-color-brand: #00703c }`.

A page that updates itself needs a Pause button (projector: `slot="aside"`).

## Mistakes
1. A full bar is the sum. One limit for each row: set `total` to it. Several choices: the number of people.
2. Data as an attribute. Set the property: the whole list.
3. `ubc-stage` in `ubc-app`. Write the public join address, not `location`.
4. Never send a right answer to a page that asks, or a hidden card to the class.
5. The server escapes people's words in HTML. No data in a `<script>`.
6. New HTML around a form in use.
7. CSS inside an element. Set its `--ubc-` values.
