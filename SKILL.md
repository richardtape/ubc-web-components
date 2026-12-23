---
name: ubc-web-components
description: Use when you build or change a page of a class app, such as a poll, quiz, sign-up, gradebook or projector page.
---
`theme.css` styles ordinary HTML.

```js
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

| Need | Element |
|---|---|
| Phone or laptop page | `ubc-app`; many pages: `layout="side"` |
| Projector page | `ubc-stage` |
| Count for each answer | `ubc-chart`: `rows` = `[{label, count}]` |
| What people wrote | `ubc-cards`: `items` = `[{id, text, by, hidden}]`. Projector: the newest 8 only |
| Records to sort | `ubc-table` around a `<table>`. For text and numbers alone: `columns`, `rows` |
| Saved, failed, nothing yet | `ubc-message kind="saved\|failed\|empty"` around the words. Set `hidden = true` before each try, `false` to show it |
| Choose; show a marked quiz | `ubc-choice kind="one\|many\|rating"`. Marks: read `ubc-choice.html` |
| Write an answer | `ubc-writing name="…" max="500"` around `<label>` and `<textarea>` |

`node_modules/ubc-web-components/docs/` has a page for each element. `app.html` is a whole app.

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
Laptop, after the same head:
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
const answer = await fetch('results.json').catch(() => ({}))
if (answer.ok) table.rows = await answer.json()
else document.querySelector('ubc-message').hidden = false
```
Projector, after the same head. Its script sets `rows` every two seconds:
```html
<script type="module" src="projector.js"></script>
<ubc-stage>
  <h1 slot="title">What helps you learn?</h1>
  <ubc-chart></ubc-chart>
  <p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```
To hide cards: `<ubc-cards moderate>` on the presenter's page only. On `ubc-hide`, save `event.detail` (`{id, hidden}`). Set `items` again.

Department colour: after `theme.css`, load `own.css` with `:root { --ubc-color-brand: #00703c }`. Run `npx ubc-check-theme own.css`.

## Mistakes
1. A full bar is the sum. For 24 places in each row, set `total="24"`. When people can choose several, set the number of people.
2. Data as an attribute. Set the property: the whole list, each time.
3. `ubc-stage` in `ubc-app`. It is alone. Write the public address to join. Do not read it from `location`.
4. Secrets. Never send a right answer to a page that asks, or a hidden card to the class.
5. Unsafe HTML. On the server, escape people's words.
6. New HTML around a form while a person types. The words are lost.
