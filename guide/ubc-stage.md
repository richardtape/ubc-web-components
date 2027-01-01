# ubc-stage
A page for a projector, with words as large as the window allows. Put it alone in the page, never in `ubc-app`.

```html
<ubc-stage>
<h1 slot="title">What helps you learn?</h1>
<ubc-chart unit="answers">
<p>The answers show here.</p>
</ubc-chart>
<p slot="aside">Join at <strong>poll.example.ca</strong></p>
<p slot="aside"><button class="quiet" id="pause">Pause</button></p>
<ubc-message slot="aside" kind="failed" hidden>New answers do not arrive now. We keep trying.</ubc-message>
</ubc-stage>
```

Answers that arrive need a Pause button. Your server sends `/results` as `text/event-stream`:

```js
import { results } from './results.js' // in your app: const results = new EventSource('/results')

const chart = document.querySelector('ubc-chart')
const message = document.querySelector('ubc-message')
const pause = document.querySelector('#pause')
let latest = [] // all rows, as your server sent them last
let isPaused = false

results.addEventListener('message', (event) => {
  latest = JSON.parse(event.data)
  if (!isPaused) chart.rows = latest
  message.hidden = true
})

// The browser connects again by itself. A message that still shows is not read aloud again.
results.addEventListener('error', () => {
  message.hidden = false
})

pause.addEventListener('click', () => {
  isPaused = !isPaused
  pause.textContent = isPaused ? 'Continue' : 'Pause'
  if (!isPaused) chart.rows = latest
})
```

- `scheme="dark"`: for a dark room. `slot="title"`: the question, in a heading.
- `slot="aside"`: lines at the bottom, such as how to join, the Pause button and a message.
- `slot="side"`: beside the question, such as a join code. `guide/join-code.md` has it. `slot="timer"`: a timer. Pause does not stop it. All slots work together.
- With no slot: one main thing, such as a chart.

Do not set a height or a font size. Write the public join address, not `location`. Other controls go on another page.
