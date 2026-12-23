---
name: ubc-web-components
description: Use when you build or change a page of a class app, such as a poll, quiz, sign-up, grades, or results on a projector.
---
`theme.css` styles ordinary HTML, and these elements improve it.

```js
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

| Need | Element |
|---|---|
| Phone or laptop page | `ubc-app`; many pages: `layout="side"` |
| Projector page | `ubc-stage` |
| Count for each answer | `ubc-chart`: `rows` = `[{label, count}]` |
| What people wrote | `ubc-cards`: `items` = `[{id, text, by}]` |
| Records to sort | `ubc-table`: around a `<table>`, or `columns` and `rows` |
| Saved, failed, nothing yet | `ubc-message kind="saved\|failed\|empty"` around the words. Remove `hidden` to show and announce it |
| Choose: `one`, `many`, `rating` | `ubc-choice` |
| Write an answer | `ubc-writing name="…" max="500"` around `<label>` and `<textarea>` |

Inputs stay ordinary: the form posts them. For a choice that is full, write `disabled` on its input, and why in `<small>`.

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
<ubc-app name="Class poll" person="Ada Lee" sign-out="/auth/logout">
  <a slot="nav" href="laptop.html">Results</a>
  <a slot="nav" href="projector.html">Projector</a>
  <h1>Results</h1>
  <ubc-table sortable></ubc-table>
</ubc-app>
```
```js
const table = document.querySelector('ubc-table')
table.columns = [
  { key: 'label', label: 'Answer', name: true },
  { key: 'count', label: 'People', number: true },
]
table.rows = await (await fetch('results.json')).json()
```
Projector, after the same head:
```html
<script type="module" src="projector.js"></script>
<ubc-stage>
  <h1 slot="title">What helps you learn?</h1>
  <ubc-chart></ubc-chart>
  <p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```
```js
const chart = document.querySelector('ubc-chart')
async function update() {
  const answer = await fetch('results.json')
  if (answer.ok) chart.rows = await answer.json()
}
update()
setInterval(update, 2000)
```

## Mistakes
1. Bars that mislead. A full bar is the sum. For 24 places in each row, write `total="24"`. When people choose several, it is the number of people.
2. Data as an attribute. Set the property, and the whole list again after a change.
3. `ubc-stage` in `ubc-app`. A stage is alone in the page. Its join address is public, not `location`.
4. Secrets in a page: a right answer before the person answers, or words that a presenter hid.
5. New HTML around a form while a person types, or after a failed send. The words are lost.

Colours: load `own.css` after `theme.css`: `:root { --ubc-color-action: light-dark(#00703c, #9adbb8) }`. Then run `npx ubc-check-theme own.css`.

Read the page of an element in `node_modules/ubc-web-components/docs/`, such as `ubc-table.html`. `app.html` is a whole app.
