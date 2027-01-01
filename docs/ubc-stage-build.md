# Projector page: build with it `ubc-stage`

## The smallest example {#smallest}

### A question and its answers

[Example: A question and its answers](examples/stage/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Results for the class</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas has the largest effect?</h1>
    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>12</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
        <tr><th scope="row">Methane</th><td>2</td></tr>
      </table>
    </ubc-chart>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
  </ubc-stage>
</body>
</html>
```

- Put the question in `slot="title"`, in a heading. A paragraph there is a smaller line below the question.
- Put the answers in the stage with no slot. A chart or a table fills the space.
- `slot="aside"` is a line at the bottom, such as how to join.
- Do not put it inside [ubc-app](ubc-app.md). It is a whole page, so put it alone in the `body`.

## Layouts {#layouts}

A stage has the question above its answers, and a line at the bottom. The parts below change that, and say what fits.

### A question, its answers and how to join

[Example: A question, its answers and how to join](examples/stage/light.html)

light.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">10 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### What fits {#fits}

Show one main thing: one question, and one chart, table or list. Each new thing makes all of the words smaller.

- On a projector, the words are never smaller than 24 px.
- A long question and eight short answers fit on a screen of 1024 by 768.
- When the content cannot fit, the content scrolls, and the page says how much more there is.
- Do not set a height or a font size. The stage finds the size again when the content changes.

In a small window, the page is an ordinary page that scrolls, and the words follow the width of the window. This is also so when a person zooms in, so their words become larger.

### A table with three columns

[Example: A table with three columns](examples/stage/table.html)

table.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tutorial rooms, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Your tutorial moves to a new room this week</h1>

    <table>
      <thead>
        <tr><th scope="col">Section</th><th scope="col">Tuesday</th><th scope="col">Room</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">101</th><td>10:00</td><td>214</td></tr>
        <tr><th scope="row">102</th><td>11:30</td><td>118</td></tr>
        <tr><th scope="row">103</th><td>13:00</td><td>305</td></tr>
        <tr><th scope="row">104</th><td>14:30</td><td>214</td></tr>
        <tr><th scope="row">105</th><td>16:00</td><td>118</td></tr>
        <tr><th scope="row">106</th><td>17:30</td><td>Online</td></tr>
      </tbody>
    </table>

    <p slot="aside">Questions? Ask at <strong>class.example.ca</strong></p>
  </ubc-stage>
</body>
</html>
```

### A list that cannot fit

[Example: A list that cannot fit](examples/stage/long-list.html)

long-list.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Where each group meets, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Find your group, then go to its room</h1>
    <p slot="title">We meet here again at 11:20</p>

    <table>
      <tr><th scope="row">Group 1: Sea ice</th><td>Room 201</td></tr>
      <tr><th scope="row">Group 2: Permafrost</th><td>Room 202</td></tr>
      <tr><th scope="row">Group 3: Low clouds</th><td>Room 203</td></tr>
      <tr><th scope="row">Group 4: Water vapour</th><td>Room 204</td></tr>
      <tr><th scope="row">Group 5: Boreal forest</th><td>Room 205</td></tr>
      <tr><th scope="row">Group 6: Ocean carbon</th><td>Room 206</td></tr>
      <tr><th scope="row">Group 7: Sea ice</th><td>Room 207</td></tr>
      <tr><th scope="row">Group 8: Permafrost</th><td>Room 208</td></tr>
      <tr><th scope="row">Group 9: Low clouds</th><td>Room 209</td></tr>
      <tr><th scope="row">Group 10: Water vapour</th><td>Room 210</td></tr>
      <tr><th scope="row">Group 11: Boreal forest</th><td>Room 211</td></tr>
      <tr><th scope="row">Group 12: Ocean carbon</th><td>Room 212</td></tr>
      <tr><th scope="row">Group 13: Sea ice</th><td>Room 201</td></tr>
      <tr><th scope="row">Group 14: Permafrost</th><td>Room 202</td></tr>
      <tr><th scope="row">Group 15: Low clouds</th><td>Room 203</td></tr>
      <tr><th scope="row">Group 16: Water vapour</th><td>Room 204</td></tr>
      <tr><th scope="row">Group 17: Boreal forest</th><td>Room 205</td></tr>
      <tr><th scope="row">Group 18: Ocean carbon</th><td>Room 206</td></tr>
      <tr><th scope="row">Group 19: Sea ice</th><td>Room 207</td></tr>
      <tr><th scope="row">Group 20: Permafrost</th><td>Room 208</td></tr>
      <tr><th scope="row">Group 21: Low clouds</th><td>Room 209</td></tr>
      <tr><th scope="row">Group 22: Water vapour</th><td>Room 210</td></tr>
      <tr><th scope="row">Group 23: Boreal forest</th><td>Room 211</td></tr>
      <tr><th scope="row">Group 24: Ocean carbon</th><td>Room 212</td></tr>
    </table>

    <p slot="aside">Slides at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### Light or dark {#scheme}

A stage is light, also when the computer uses dark colours. Write `scheme="dark"` for a dark room.

### A dark page with a long question

[Example: A dark page with a long question](examples/stage/dark.html)

dark.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector in a dark room</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage scheme="dark">
    <h1 slot="title">After a volcano cools the planet for two years, which of these feedbacks do you expect to change the temperature most in the ten years that follow?</h1>
    <p slot="title">166 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour rises as the air warms</th><td>41</td></tr>
        <tr><th scope="row">Sea ice melts and uncovers dark water</th><td>38</td></tr>
        <tr><th scope="row">Snow on land melts earlier in spring</th><td>27</td></tr>
        <tr><th scope="row">Low clouds become thinner</th><td>19</td></tr>
        <tr><th scope="row">Frozen ground thaws and releases methane</th><td>16</td></tr>
        <tr><th scope="row">Forests dry out and burn more often</th><td>12</td></tr>
        <tr><th scope="row">Oceans take up less carbon dioxide</th><td>9</td></tr>
        <tr><th scope="row">Plants grow faster in warmer air</th><td>4</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### The question beside its answers {#beside}

One named value makes two columns.

### Two columns

[Example: Two columns](examples/stage/beside.html)

beside.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector with the question beside its answers</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="beside.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">10 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

beside.css:

```css
/* The question beside its answers, on every projector page that has this stylesheet. */
:root { --ubc-stage-columns: minmax(0, 5fr) minmax(0, 6fr) }
```

### Something beside the question {#side}

Put what late people need, such as the address and the code, in `slot="side"`. It stands in a column at the side.

### A join code beside the question

[Example: A join code beside the question](examples/stage/side.html)

side.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector with the join code beside the question</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">10 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <div slot="side">
      <p>Late? Join at <strong>poll.example.ca</strong></p>
      <p>Code <strong>KMPT</strong></p>
    </div>
  </ubc-stage>
</body>
</html>
```

- The column takes 23% of the window, so the question and its answers become smaller. Keep the words in it short.
- When its words do not fit, they become smaller, to 24 px and no less.
- When they still do not fit, the stage has the state `side-full`. Then your stylesheet can hide a picture there.
- When that is not enough, the column scrolls, and it says how much more there is.

### A timer {#timer}

Put one timer in `slot="timer"`. The stage finds the place for it.

- A clock stands in the column at the side, above what is in `slot="side"`. The column is then 33% of the window.
- A line goes across the top. A sentence stands below the question.
- A timer that is alone on the stage gets the whole window.

When the time is up, a clock can grow to the left. What is below it does not move, because people may be scanning it.

## Data and events {#data}

This element has no data and no event of its own. Its content is the HTML in its slots, and the stage fits again when that content changes.

The stage gives its size to its content as `--ubc-stage-size`. An element of yours with a shadow root reads that value, and asks for a new fit with the event `ubc-refit`. [The reference](ubc-stage-reference.md#how) says how.

### Answers that arrive {#live}

Your server sends the answers while people answer. The page shows them, and has a Pause button. Continue shows the latest answers.

### Answers that arrive, with a Pause button

[Example: Answers that arrive, with a Pause button](examples/stage/live.html)

live.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, answers that arrive</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="live.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">What helps you learn?</h1>
    <ubc-chart unit="answers">
      <p>The answers show here.</p>
    </ubc-chart>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside"><button class="quiet" id="pause">Pause</button></p>
    <ubc-message slot="aside" kind="failed" hidden>New answers do not arrive now. We keep trying.</ubc-message>
  </ubc-stage>
</body>
</html>
```

live.js:

```js
import { connect } from './results.js' // in your app: const connect = () => new EventSource('/results')

const chart = document.querySelector('ubc-chart')
const message = document.querySelector('ubc-message')
const pause = document.querySelector('#pause')
let latest = [] // all rows, as your server sent them last
let isPaused = false

function listen() {
  const results = connect()
  results.addEventListener('message', (event) => {
    latest = JSON.parse(event.data)
    if (!isPaused) chart.rows = latest
    message.hidden = true
  })
  results.addEventListener('error', () => {
    message.hidden = false // a message that still shows is not read aloud again
    // After a lost connection the browser connects again. After an error of the server it stops, so we do it.
    if (results.readyState === EventSource.CLOSED) setTimeout(listen, 5000)
  })
}
listen()

pause.addEventListener('click', () => {
  isPaused = !isPaused
  pause.textContent = isPaused ? 'Continue' : 'Pause'
  if (!isPaused) chart.rows = latest
})
```

- When the connection is lost, a message says so. It is read aloud once, and goes when answers arrive again.
- Pause holds only the answers. A [timer](ubc-timer.md) beside them goes on, because its time is real.

## What your server does {#server}

This element sends nothing. Your server writes one thing for it: the address to join.

### The address to join {#join}

Write the public address of the app, the one that a phone can open. Do not read it from `location`: the presenter can have another address, such as `localhost`.

[Join code](join.md) adds a QR picture and a page for phones.

## When things go wrong {#wrong}

- **The stage is inside `ubc-app`.** It does not work there. The console warns.
- **`scheme` is not `light` or `dark`.** The console warns.
- **The content cannot fit at 24 px.** The content scrolls alone, and words say how much more there is.
- **The question is very long.** It scrolls in its own part, and its answers stay.
- **The line at the bottom is too long.** It scrolls in its own part.
- **The column at the side is too full.** Its words become smaller, and then it scrolls. [Something beside the question](#side) says how.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- The question is the largest thing. At 1920 by 1080 px its words are at least 90 px high, and the other words at least 48 px. Nobody measured this in a real room.
- Content that cannot fit scrolls by keyboard too. A part that scrolls has a name, and a part that does not scroll has none.
- When the line at the bottom scrolls, a keyboard can reach the code in it.
- A person who zooms in, or has a small window, scrolls the page as usual.
- One zoom of up to 500% makes all words at least two times as large.
- In a small window, the parts are in the right order, and nothing scrolls sideways.
- The stage still fits when a person sets more space in the text.
- In forced colours, the parts are readable.
- The focus stays on a button in the timer when the timer moves.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The question, the answers and the line at the bottom are ordinary HTML. Without the script, all of them are readable, in light and dark, also at 320 px.

## Limits {#limits}

- It is a whole page. It does not work inside [ubc-app](ubc-app.md).
- It is not for a page that people read on a phone or a laptop.
- It has no place for the controls of the presenter. A Pause button for data that changes by itself is different: [the live chart](ubc-chart-build.md#rows) has one in `slot="aside"`.
- It shows one main thing. A long question and eight short answers fit on a screen of 1024 by 768.
- `slot="timer"` takes one timer.
