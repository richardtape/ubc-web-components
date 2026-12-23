---
name: ubc-web-components
description: Use when you build or change a page of a class app, such as a poll, marked answers, records or a projector page.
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
| What people wrote | `ubc-cards`: `items` = `[{id, text, by, lang, hidden}]`. Projector: send the newest 8 |
| Records to sort | `ubc-table` around a `<table>`. No links in cells: `columns`, `rows` |
| Saved, failed, nothing yet | `ubc-message kind="saved\|failed\|empty"` around the words. Set `hidden = true` before each try, `false` to show it |
| Choose; marked answers | `ubc-choice kind="one\|many\|rating"`. Marks: the guide's section on ubc-choice |
| Write an answer | `ubc-writing name="…" max="500"` around `<label>` and `<textarea>` |

The guide is `GUIDE.md`: a section for each element.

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
Projector, same head. Its script sets `rows` whenever there is new data:
```html
<script type="module" src="projector.js"></script>
<ubc-stage>
  <h1 slot="title">What helps you learn?</h1>
  <ubc-chart></ubc-chart>
  <p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```
To hide cards: `<ubc-cards moderate>` on the presenter's page only. On `ubc-moderate`, save its `detail` (`{id, hidden}`), then set `items`.

Department colour: after `theme.css`, load `own.css` with `:root { --ubc-color-brand: #00703c }`. Alone, it keeps words readable for any sRGB colour.

A page that updates by itself needs a Pause button.

## Mistakes
1. A full bar is the sum. For 24 places in each row, set `total="24"`. If people choose several: the number of people.
2. Data as an attribute. Set the property: the whole list. A setting (`total`) is both.
3. `ubc-stage` in `ubc-app`. Write the public address to join, not `location`.
4. Secrets. Never send a right answer to a page that asks, or a hidden card to the class.
5. On the server, escape people's words.
6. New HTML around a form while a person types.
