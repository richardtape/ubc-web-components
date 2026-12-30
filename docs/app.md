# A whole app

This is a small class poll with one server and four pages. Copy it, then change the words and the data.

- A phone page asks a question, and how sure the person is.
- A projector page shows the results to the room.
- A laptop page shows the results to the instructor.
- A last page tells the person that the answer arrived.

## Where the files go {#files}

1. Install Express and this package: `npm install express ubc-web-components`.
2. Write `"type": "module"` in `package.json`.
3. Put `server.js` in the folder of the app.
4. Put the pages and their scripts in a folder with the name `pages`.
5. Start the server: `node server.js`.
6. Open `http://localhost:3000/phone.html`.

## The server {#server}

The server sends files, takes answers and gives the results as data. The pages show the words of people as data, and the elements never read data as HTML.

server.js:

```js
import express from 'express'
import { assetsDir } from 'ubc-web-components'

// Words that a person wrote, or an address, can have a tag in them. Put them through this before they go in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

const app = express()
app.use((request, response, next) => {
  // The browser loads files from this app only, and runs no script that is written in the HTML.
  response.set('Content-Security-Policy', "default-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.static('pages'))
app.use(express.urlencoded({ extended: false }))

// This list is empty again when the server starts.
// Keep the answers of a real app in a database.
const answers = []
const labels = { talk: 'Discussion', practice: 'Practice' }

app.post('/answers', (request, response) => {
  const { help, sure } = request.body ?? {}
  // A browser can send anything, so check each answer here.
  const isGood = Object.hasOwn(labels, help) && ['1', '2', '3'].includes(sure)
  if (!isGood) return response.redirect(303, '/phone.html')
  answers.push({ help, sure })
  response.redirect(303, '/sent.html')
})

app.get('/results.json', (request, response) => {
  const rows = Object.entries(labels).map(([value, label]) => {
    const count = answers.filter(({ help }) => help === value).length
    return { label, count }
  })
  response.json(rows)
})

// A wrong address comes here. The page shows it, so it is escaped.
app.use((request, response) => {
  response.status(404).send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>No such page</title>
<link rel="stylesheet" href="/ui/theme.css">
<h1>There is no such page</h1>
<p>We looked for ${escape(request.originalUrl)}</p>`)
})

app.listen(process.env.PORT ?? 3000)
```

This example has no sign-in, so anyone can open each page. In your app, check on the server who can see the laptop page and its data.

This server takes the fields of a plain form. A form with files is another kind of post: [the server of ubc-upload](ubc-upload-build.md#example) reads it.

### Words of people in HTML {#escape}

When the server puts words in HTML itself, a person can write a tag there. Another person's browser then runs it. So put all such words through `escape`, as the page for a wrong address does.

- Do this for names, answers, addresses and all that came from a browser.
- Put the escaped words between tags, or in an attribute with quotes.
- Keep the policy header too. It stops a script from another site, and a script in the HTML.

## The phone {#phone}

A phone page has one form and one button. The form is an ordinary form, so it also works when the script does not load.

### A question and a rating

[Example: A question and a rating](examples/whole/phone.html)

phone.html:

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

### The answer arrived

[Example: The answer arrived](examples/whole/sent.html)

sent.html:

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Sent</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<ubc-app name="Class poll">
  <h1>We have your answer</h1>
  <p>Look at the screen in the room. The results show there.</p>
</ubc-app>
```

## When a send fails {#fails}

An ordinary form leaves the page when the server does not answer, and the person can lose the answer. A script can keep the person on the page.

1. Write a `ubc-message kind="failed"` with `hidden`, above the button.
2. Before each try, hide the message.
3. Send the form with `fetch`.
4. When that fails, show the message. Do not empty the form.

Choose two answers and press the button. This example has no server, so the send fails.

### The answers stay when the send fails

[Example: The answers stay when the send fails](examples/whole/stay.html)

stay.html:

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Class poll</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="stay.js"></script>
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
    <ubc-message kind="failed" hidden>We could not send your answer. It is still here, so send it again.</ubc-message>
    <button>Send answer</button>
  </form>
</ubc-app>
```

stay.js:

```js
// Sends the form without leaving the page. When that fails, the answers stay, and a message shows.
const form = document.querySelector('form')
const message = document.querySelector('ubc-message')
let isSending = false

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (isSending) return
  isSending = true
  message.hidden = true
  try {
    const answer = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)) })
    if (!answer.ok) throw new Error(`The server answered ${answer.status}`)
    location.assign(answer.url) // the page that the server sends the person to
  } catch {
    message.hidden = false
  }
  isSending = false
})
```

The server takes these answers with no change. When the form has a `ubc-writing` with `keep`, call its `clear()` after a good send.

## The projector {#projector}

A projector page is a `ubc-stage` alone in the page. It fits the screen when it shows one main thing.

### Results for the room

[Example: Results for the room](examples/whole/projector.html)

projector.html:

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

projector.js:

```js
const chart = document.querySelector('ubc-chart')
async function update() {
  // When a request fails, the chart keeps its last results, and the next request comes in two seconds.
  const rows = await fetch('results.json').then((r) => r.ok && r.json()).catch(() => {})
  if (rows) chart.rows = rows
}
update()
setInterval(update, 2000)
```

The script asks for new results every two seconds, and sets `rows` each time. The chart moves only the bars that changed.

Replace `poll.example.ca` with the public address of your app.

A page whose data changes by itself needs a Pause button. This page has none, because it is a short example. [The live chart](ubc-chart-build.md#rows) has one to copy.

## The laptop {#laptop}

A laptop page can show more, and can have links to other pages. Put the most important thing first.

### Results for the instructor

[Example: Results for the instructor](examples/whole/laptop.html)

laptop.html:

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Results</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="laptop.js"></script>
<ubc-app name="Class poll" person="Ada Lee">
  <a slot="nav" href="laptop.html">Results</a>
  <h1>Results</h1>
  <ubc-message kind="failed" hidden>No results. Load the page again.</ubc-message>
  <ubc-table sortable></ubc-table>
</ubc-app>
```

laptop.js:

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

## When an app updates often {#updates}

- Set the property again: `rows` or `items`. The focus, the selection and the scroll position stay.
- Do not replace the HTML around a form while a person types. The person loses the words and the focus.
- Do not load the whole page again on a timer.
- Put a form above the data that changes. A list that grows above the form pushes the form down while a person types.

## What a page must never have {#secrets}

A student can read everything that the server sends to a page, also what the page does not show.

- Do not send the right answer to a page that still asks. The server marks the answer later.
- Do not send hidden words to the projector page or to a phone.
- Do not send names to a projector, unless the class expects to see them.

## Computers that people share {#shared}

A browser keeps the drafts of `ubc-writing`. When a person signs out, remove them on the page that shows next.

### The page after sign-out

[Example: The page after sign-out](examples/writing/signed-out.html)

signed-out.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Signed out, Weekly reflection</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="signed-out.js"></script>
</head>
<body>
  <ubc-app name="Weekly reflection" sign-in="reflection.html">
    <h1>You are signed out</h1>
    <p>We removed your drafts from this browser.</p>
  </ubc-app>
</body>
</html>
```

signed-out.js:

```js
// Removes every draft of ubc-writing from this browser, for the next person who uses it.
customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())
```
