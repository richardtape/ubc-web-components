---
name: ubc-web-components
description: Use when you build or change a page of a class app, such as a poll, a quiz, a sign-up, grades, or results on a projector.
---
Write ordinary HTML. `theme.css` styles it, and these elements improve it.

```js
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

| Need | Element |
|---|---|
| Frame of a phone or laptop page | `ubc-app` |
| Projector page | `ubc-stage` |
| Count for each answer | `ubc-chart`: `rows` = `[{label, count}]` |
| What people wrote | `ubc-cards`: `items` = `[{id, text, by}]` |
| Records to sort | `ubc-table`: around a `<table>`, or `columns` and `rows` |
| Saved, failed, or nothing yet | `ubc-message kind="saved\|failed\|empty"` |
| Choose: `one`, `many`, `rating` | `ubc-choice name="…" kind="…"` around a `<fieldset>` |
| Write an answer | `ubc-writing name="…" max="500"` around a `<label>` and a `<textarea>` |

Use plain `<button>`, `<input>`, `<select>` and `<dialog>` for other things.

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
    <button>Send answer</button>
  </form>
</ubc-app>
```
Laptop:
```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Results</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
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
Projector:
```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Projector</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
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
1. Data as an attribute. Set data as a property in a script, and set the whole list again after a change.
2. `ubc-stage` in `ubc-app`. A stage is alone in the page.
3. Secrets in a page. Never send a right answer to a page that asks, or hidden words to a projector.
4. New HTML around a form while a person types. The person loses the words.
5. Inline styles and fixed colours. In your own stylesheet, set values such as `--ubc-color-action: light-dark(#00703c, #9adbb8)` in `:root`.

Read `node_modules/ubc-web-components/docs/ubc-table.html` before you use `ubc-table`. Each element has such a page. `docs/look.html` has the look, and `docs/app.html` a whole app.
