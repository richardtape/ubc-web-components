# Timer `ubc-timer`

A clock for a class activity or a quiz, with the same rules for everyone. It shows the time that the server gives it.

## When not to use it

- Do not set a limit that the activity does not need. A limit is hard for many people.
- Do not use it for a closing date some days away. Write the date in words.
- Do not use it as a stopwatch. It only counts down.
- Do not use it to close work. The server does that, and the timer only says that the time is up.

## First ask: does anything close?

A clock for the room that ends in “Time is up”, while the page still takes answers, sets no time limit. Use this first.

When something does close, one of these six must be true. They come from [WCAG 2.2, Timing Adjustable](https://www.w3.org/TR/WCAG22/#timing-adjustable).

| Case | When it is true | What you do |
|---|---|---|
| Turn off | The person can turn the limit off before they meet it. | Give a form on the page before: “No time limit”. |
| Adjust | Before they meet it, the person can make it ten times longer, or more. | Give the same form, with a number. |
| Extend (use this one) | The page warns. The person has 20 seconds or more to get more time with one action, ten times or more. | Put a button for more time inside the timer. |
| Real time | The limit is a required part of a live event, and no other way is possible. | Write `exception="live"`. |
| Essential | The limit is essential, and a longer one would make the activity invalid. | Write `exception="essential"`. Give staff a page for extra time. |
| 20 hours | The limit is longer than 20 hours. | Nothing. |

“It is simpler” and “it is fairer” are not reasons for an exception. A weekly quiz at home is not a live event.

Off a stage, a timer with no form, no `data-ubc-more` button and no `exception` warns you in the console. Write `exception="open"` when nothing closes.

## The smallest example

### Five minutes to talk

[Example: Five minutes to talk](examples/timer/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Talk in pairs, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:05:00Z" total="300"><p>Talk until 11:05 am.</p></ubc-timer>
    <h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
  </ubc-stage>
</body>
</html>
```

Write `ends`, the end of the time, and `now`, the server’s time when it made the page. So a wrong clock on a laptop changes nothing.

Give both times with a zone: `2027-01-14T18:05:00Z`, or the same moment on the clock of Vancouver, `2027-01-14T11:05:00-07:00`.

Take `now` from one clock, at the moment when the server makes the answer. An answer that is older than the last one is ignored.

A slow page, a late script or a slow answer gives no time back. The timer counts from `now`, and only a new `ends` gives more time.

Write `total`, the whole time in seconds. Inside the element, write the end in words. People see those words before the script loads.

Send each page that has `now` in it with `Cache-Control: no-store`. A kept copy shows an old time.

## The three looks

Choose with `look`. The HTML inside stays the same.

- `clock`: large figures. It is the default on a stage, and it suits a loud room.
- `line`: a line that gets shorter, with the figures. It is the default off a stage.
- `sentence`: the time in a sentence, such as “4:12 left.” It is the quietest look.

On a page, `clock` is large at first. When the person scrolls past it, a thin strip stays at the top.

### A line across the top

[Example: A line across the top](examples/timer/line.html)

line.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Talk in pairs, the time as a line</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" look="line" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:05:00Z" total="300"><p>Talk until 11:05 am.</p></ubc-timer>
    <h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
    <ol>
      <li>What happens to the gas in a warm bottle of soda?</li>
      <li>What does that mean for the air above a warmer ocean?</li>
      <li>Does this make the warming larger or smaller?</li>
    </ol>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### A sentence below the question

[Example: A sentence below the question](examples/timer/sentence.html)

sentence.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Talk in pairs, the time as a sentence</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" look="sentence" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:05:00Z" total="300"><p>Talk until 11:05 am.</p></ubc-timer>
    <h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
    <ol>
      <li>What happens to the gas in a warm bottle of soda?</li>
      <li>What does that mean for the air above a warmer ocean?</li>
      <li>Does this make the warming larger or smaller?</li>
    </ol>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

## Where it goes on a page

- Put the timer directly in `body`, in [ubc-app](ubc-app.md) or in a form there. Do not make it an item of a flex or grid box.
- Only the first timer of a page stays at the top.
- In a low window, no timer stays at the top. So it never covers more than a quarter of the page.
- The page keeps room for the strip with `scroll-padding`. If your page sets its own, add `var(--ubc-timer-room, 0px)` to it.
- In a page that scrolls inside a box, nothing keeps that room. What gets the focus can be under the strip.

## Where it goes on a stage

Write `slot="timer"` on the timer, inside [ubc-stage](ubc-stage.md). The look sets the place.

- `clock` stands in a column at the side, above what is in `slot="side"`.
- `line` goes across the top, over the full width.
- `sentence` goes below the question.

At the end, a stage shows large words. Write `finish="quiet"` to keep them small, where the clock was.

With a long question and many bars, the large words leave less room, and the chart scrolls in its part. With `finish="quiet"` the bars stay.

A clock closes nothing. The server decides what still counts.

### A question, three prompts and the way to join

[Example: A question, three prompts and the way to join](examples/timer/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Talk in pairs, projector with the way to join</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" data-time="/time" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:05:00Z" total="300"><p data-words>Talk until 11:05 am.</p></ubc-timer>
    <h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
    <ol>
      <li>What happens to the gas in a warm bottle of soda?</li>
      <li>What does that mean for the air above a warmer ocean?</li>
      <li>Does this make the warming larger or smaller?</li>
    </ol>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

ask.js:

```js
// Keeps each timer of the page on the time of your server. Name an address of your app on the timer, such as data-time="/time".
// It asks every few seconds while a person sees the page. So a pause or more time reaches each open page.
// It also asks at the end, and when the timer asks: after a sleep, or when the network is back.
const every = 5000
const most = 30_000 // between two questions, while your server gives no good answer

/** For each timer: the question that is open, how many failed one after the other, and when the next one goes. */
const states = new WeakMap()
function stateOf(timer) {
  if (!states.has(timer)) states.set(timer, { open: undefined, failed: 0, next: performance.now() + every })
  return states.get(timer)
}

/** `waits` has the time before each try, in ms. */
async function ask(timer, waits) {
  const state = stateOf(timer)
  // An answer to an older question can be from before a sleep.
  state.open?.abort()
  const question = state.open = new AbortController()
  let isRight = false
  for (const wait of waits) {
    if (isRight) break
    await new Promise((done) => setTimeout(done, wait))
    if (question.signal.aborted) return
    // A page that nobody sees asks as soon as it shows again.
    if (document.hidden) {
      state.open = undefined
      state.next = 0
      return
    }
    const from = timer.dataset.time
    if (!from || !timer.isConnected) break
    try {
      const answer = await fetch(from, { cache: 'no-store', signal: AbortSignal.any([question.signal, AbortSignal.timeout(10_000)]) })
      if (answer.ok) {
        show(timer, await answer.json())
        isRight = true
      }
    } catch {} // with no answer, the timer goes on alone
  }
  if (question.signal.aborted) return
  state.open = undefined
  // While your server fails, each page waits longer. No two pages wait equally long, so they do not all ask in one moment.
  state.failed = isRight ? 0 : state.failed + 1
  state.next = performance.now() + Math.min(most, every * 2 ** state.failed) * (0.9 + Math.random() / 5)
}

/** `words` is the end in words. `finish` is what the presenter chose. `limit: null` says that this person has no limit now. */
function show(timer, { words, finish, limit, ...time }) {
  if (limit === null) return timer.remove()
  const place = timer.querySelector('[data-words]')
  if (place && words && place.textContent !== words) place.textContent = words
  if (finish) timer.finish = finish
  timer.time = time
}

addEventListener('ubc-time-ask', ({ target }) => ask(target, [0, 1000, 3000]))
// The time of a whole class ends in one moment.
addEventListener('ubc-time-up', ({ target }) => ask(target, [Math.random() * 2000, 1000, 3000]))
setInterval(() => {
  if (document.hidden) return
  for (const timer of document.querySelectorAll('ubc-timer[data-time]')) {
    const { open, next } = stateOf(timer)
    if (!open && performance.now() >= next) ask(timer, [0])
  }
}, 1000)
```

### Time to talk, beside the answers

[Example: Time to talk, beside the answers](examples/timer/chart.html)

chart.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Time to talk beside the answers, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:02:00Z" total="120"><p>Talk until 11:02 am.</p></ubc-timer>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">Talk with your neighbour, then vote again</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>11</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
        <tr><th scope="row">Methane</th><td>3</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### A clock above the join code

[Example: A clock above the join code](examples/timer/join.html)

join.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A question with a clock above the code</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" data-time="/time" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:02:00Z" total="120"><p data-words>Answer until 11:02 am.</p></ubc-timer>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">43 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>22</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>13</td></tr>
        <tr><th scope="row">Methane</th><td>5</td></tr>
        <tr><th scope="row">Ozone</th><td>2</td></tr>
        <tr><th scope="row">Nitrogen</th><td>1</td></tr>
      </table>
    </ubc-chart>

    <div slot="side" class="join join-side">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <p>Join at <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
      <p>Code <strong class="join-code">KMPT</strong></p>
    </div>
  </ubc-stage>
</body>
</html>
```

ask.js:

```js
// Keeps each timer of the page on the time of your server. Name an address of your app on the timer, such as data-time="/time".
// It asks every few seconds while a person sees the page. So a pause or more time reaches each open page.
// It also asks at the end, and when the timer asks: after a sleep, or when the network is back.
const every = 5000
const most = 30_000 // between two questions, while your server gives no good answer

/** For each timer: the question that is open, how many failed one after the other, and when the next one goes. */
const states = new WeakMap()
function stateOf(timer) {
  if (!states.has(timer)) states.set(timer, { open: undefined, failed: 0, next: performance.now() + every })
  return states.get(timer)
}

/** `waits` has the time before each try, in ms. */
async function ask(timer, waits) {
  const state = stateOf(timer)
  // An answer to an older question can be from before a sleep.
  state.open?.abort()
  const question = state.open = new AbortController()
  let isRight = false
  for (const wait of waits) {
    if (isRight) break
    await new Promise((done) => setTimeout(done, wait))
    if (question.signal.aborted) return
    // A page that nobody sees asks as soon as it shows again.
    if (document.hidden) {
      state.open = undefined
      state.next = 0
      return
    }
    const from = timer.dataset.time
    if (!from || !timer.isConnected) break
    try {
      const answer = await fetch(from, { cache: 'no-store', signal: AbortSignal.any([question.signal, AbortSignal.timeout(10_000)]) })
      if (answer.ok) {
        show(timer, await answer.json())
        isRight = true
      }
    } catch {} // with no answer, the timer goes on alone
  }
  if (question.signal.aborted) return
  state.open = undefined
  // While your server fails, each page waits longer. No two pages wait equally long, so they do not all ask in one moment.
  state.failed = isRight ? 0 : state.failed + 1
  state.next = performance.now() + Math.min(most, every * 2 ** state.failed) * (0.9 + Math.random() / 5)
}

/** `words` is the end in words. `finish` is what the presenter chose. `limit: null` says that this person has no limit now. */
function show(timer, { words, finish, limit, ...time }) {
  if (limit === null) return timer.remove()
  const place = timer.querySelector('[data-words]')
  if (place && words && place.textContent !== words) place.textContent = words
  if (finish) timer.finish = finish
  timer.time = time
}

addEventListener('ubc-time-ask', ({ target }) => ask(target, [0, 1000, 3000]))
// The time of a whole class ends in one moment.
addEventListener('ubc-time-up', ({ target }) => ask(target, [Math.random() * 2000, 1000, 3000]))
setInterval(() => {
  if (document.hidden) return
  for (const timer of document.querySelectorAll('ubc-timer[data-time]')) {
    const { open, next } = stateOf(timer)
    if (!open && performance.now() >= next) ask(timer, [0])
  }
}, 1000)
```

### A break

[Example: A break](examples/timer/alone.html)

alone.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A break, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Break</h1>
    <ubc-timer slot="timer" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:10:00Z" total="600"><p>We start again at 11:10 am.</p></ubc-timer>
  </ubc-stage>
</body>
</html>
```

## Pause, and add a minute

The buttons are yours. Each one posts a form, and the server changes the time. The timer cannot pause itself.

For a paused time, the server writes `left`, the seconds that are left, and no `ends`. Leave out `now`, or give a whole one.

### A paused time

[Example: A paused time](examples/timer/paused.html)

paused.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Talk in pairs, the time paused</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <ubc-timer slot="timer" left="252" total="300"><p>Paused, with 4:12 left.</p></ubc-timer>
    <h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
    <ol>
      <li>What happens to the gas in a warm bottle of soda?</li>
      <li>What does that mean for the air above a warmer ocean?</li>
      <li>Does this make the warming larger or smaller?</li>
    </ol>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### The presenter’s page

[Example: The presenter’s page](examples/timer/presenter.html)

presenter.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A clock for the class, the presenter’s page</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="presenter.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-out="presenter.html">
    <a slot="nav" href="presenter.html" aria-current="page">This class</a>
    <a slot="nav" href="presenter.html?page=question-sets">Question sets</a>

    <h1>Why can a warmer ocean hold less carbon dioxide?</h1>
    <p>Talk in pairs. 14 of 24 people have answered.</p>

    <!-- /room/clock is the route in server.js. -->
    <form id="start" method="post" action="/room/clock">
      <p><label>Minutes to talk <input name="minutes" type="number" min="1" max="60" value="5" required></label></p>
      <ubc-choice name="finish">
        <fieldset>
          <legend>When the time is up, the class sees</legend>
          <label><input type="radio" name="finish" value="large" checked> Large words <small>The question gets smaller</small></label>
          <label><input type="radio" name="finish" value="quiet"> Quiet words <small>Where the clock was</small></label>
        </fieldset>
      </ubc-choice>
      <button name="do" value="start">Start the timer</button>
    </form>

    <!-- Your server writes this in place of the form, after the start, with `now`, `ends` and `total`. This page has no server,
         so its clock waits with `left` until the script starts it. A clock for the class closes nothing. -->
    <ubc-timer exception="open" left="300" total="300" hidden>
      <p>The class sees this clock on the projector.</p>
      <!-- While the clock is paused, your server writes value="go" and “Go on” on the first button. -->
      <form method="post" action="/room/clock">
        <button name="do" value="pause">Pause</button>
        <button class="quiet" name="do" value="add">Add a minute</button>
        <button class="quiet" name="do" value="end">End now</button>
      </form>
    </ubc-timer>
  </ubc-app>
</body>
</html>
```

presenter.js:

```js
// This page has no server, so this script does what a server does. In your app each form posts, the server changes
// the clock for the class, and the page comes back, or a script sets `time` to what the server answers.
const start = document.querySelector('#start')
const timer = document.querySelector('ubc-timer')
const pause = timer.querySelector('[value="pause"]')
/** In ms. `left` is set while the clock is paused, and `end` while it runs. */
let total, end, left
/** Another number for each start, so the timer does not say that time was added. */
let round = 0

const rest = () => left ?? Math.max(0, end - Date.now())

function show() {
  pause.textContent = left === undefined ? 'Pause' : 'Go on'
  pause.value = left === undefined ? 'pause' : 'go'
  total = Math.max(total, rest())
  timer.time = {
    now: new Date().toISOString(),
    ...(left === undefined ? { ends: new Date(end).toISOString() } : { left: left / 1000 }),
    total: total / 1000,
    round,
  }
}

start.addEventListener('submit', (event) => {
  event.preventDefault()
  total = start.elements.minutes.value * 60_000
  end = Date.now() + total
  left = undefined
  round++
  // Your server also gives `start.elements.finish.value` to the projector page, as the `finish` of its timer.
  start.hidden = true
  timer.hidden = false
  show()
  pause.focus()
})

timer.addEventListener('submit', (event) => {
  event.preventDefault()
  const action = event.submitter.value
  if (action === 'add') {
    if (left === undefined) end = Date.now() + rest() + 60_000
    else left += 60_000
  } else if (action === 'end') {
    end = Date.now()
    left = undefined
  } else if (action === 'go') {
    end = Date.now() + left
    left = undefined
  } else if (rest()) {
    left = rest()
  }
  show()
})
```

A script can set all of the time at once, with the property `time`. When the new end is later, the timer says so for 4 seconds.

After the page is open, change the attributes or `time`, and not both. When you give more time, send the new `total` too.

For a new time, such as the next question, set `time` with another `round`: `{ now, ends, total, round: 2 }`. Then the timer does not say that time was added. Send the same `round` until the next start.

## Pages that are open

Your app must bring each change to the pages that are open: the projector, and the page of each student. The timer cannot know that you paused the clock or gave more time.

You can set properties and add listeners at any time. Before you call a method, write `await customElements.whenDefined('ubc-timer')`.

These lines ask your server every five seconds, while a person sees the page. When your server fails, they ask less and less often.

With many students in a long quiz, ask less often: change `every`.

ask.js:

```js
// Keeps each timer of the page on the time of your server. Name an address of your app on the timer, such as data-time="/time".
// It asks every few seconds while a person sees the page. So a pause or more time reaches each open page.
// It also asks at the end, and when the timer asks: after a sleep, or when the network is back.
const every = 5000
const most = 30_000 // between two questions, while your server gives no good answer

/** For each timer: the question that is open, how many failed one after the other, and when the next one goes. */
const states = new WeakMap()
function stateOf(timer) {
  if (!states.has(timer)) states.set(timer, { open: undefined, failed: 0, next: performance.now() + every })
  return states.get(timer)
}

/** `waits` has the time before each try, in ms. */
async function ask(timer, waits) {
  const state = stateOf(timer)
  // An answer to an older question can be from before a sleep.
  state.open?.abort()
  const question = state.open = new AbortController()
  let isRight = false
  for (const wait of waits) {
    if (isRight) break
    await new Promise((done) => setTimeout(done, wait))
    if (question.signal.aborted) return
    // A page that nobody sees asks as soon as it shows again.
    if (document.hidden) {
      state.open = undefined
      state.next = 0
      return
    }
    const from = timer.dataset.time
    if (!from || !timer.isConnected) break
    try {
      const answer = await fetch(from, { cache: 'no-store', signal: AbortSignal.any([question.signal, AbortSignal.timeout(10_000)]) })
      if (answer.ok) {
        show(timer, await answer.json())
        isRight = true
      }
    } catch {} // with no answer, the timer goes on alone
  }
  if (question.signal.aborted) return
  state.open = undefined
  // While your server fails, each page waits longer. No two pages wait equally long, so they do not all ask in one moment.
  state.failed = isRight ? 0 : state.failed + 1
  state.next = performance.now() + Math.min(most, every * 2 ** state.failed) * (0.9 + Math.random() / 5)
}

/** `words` is the end in words. `finish` is what the presenter chose. `limit: null` says that this person has no limit now. */
function show(timer, { words, finish, limit, ...time }) {
  if (limit === null) return timer.remove()
  const place = timer.querySelector('[data-words]')
  if (place && words && place.textContent !== words) place.textContent = words
  if (finish) timer.finish = finish
  timer.time = time
}

addEventListener('ubc-time-ask', ({ target }) => ask(target, [0, 1000, 3000]))
// The time of a whole class ends in one moment.
addEventListener('ubc-time-up', ({ target }) => ask(target, [Math.random() * 2000, 1000, 3000]))
setInterval(() => {
  if (document.hidden) return
  for (const timer of document.querySelectorAll('ubc-timer[data-time]')) {
    const { open, next } = stateOf(timer)
    if (!open && performance.now() >= next) ask(timer, [0])
  }
}, 1000)
```

The timer sends `ubc-time-ask` when the page shows again, the computer wakes, the network is back, or its script came late. With no answer, it goes on alone.

Write the address in `data-time` on the timer. Without it, the lines ask nothing.

The words with the end must change with the end. So the answer has them in `words`, and the lines write them in the part with `data-words`.

If you have live updates, set `time` from them, and keep these lines. After a sleep, drop the messages that waited: they hold an old time.

Load `ubc.js`, and not `timer.js` alone. Only `ubc.js` notes when the timer came into the page, so that a late script gives no time back.

When a person has no limit now, answer `{ "limit": null }`. Then the lines take the timer away.

The address must answer with the time that the timer shows. For a quiz, that is the person’s own end, such as `/quiz/3/time`.

## A time limit, and more time

Put the button for more time inside the timer. Write `data-ubc-more` on it. Show it from the start, not only at a warning.

The words that a person wrote must still be there after the press. So the button sends the form of the answers:

1. Put the timer inside the form of the answers.
2. Write `formaction` on the button, with the address for more time.
3. Write `formnovalidate` on it, so a missing answer does not stop it.
4. Make `<button hidden></button>` the first thing in the form. Then Enter in a field sends the answers.
5. On the server, keep the answers from that post.
6. Write them into the page again.

The page loads again after the press. These lines bring the person back to where they were. When your server gives no time, write the reason in a part with `data-why`. Then the page stays at its top, where the reason is.

stay.js:

```js
// A press for more time loads the page again. This brings the person back to where they were, and to the button.
// When the server gave no time, the page says why at its top, in a part with data-why. Then the person stays there.
const key = 'quiz-place'
addEventListener('submit', ({ submitter }) => {
  if (submitter?.matches('[data-ubc-more]')) sessionStorage.setItem(key, scrollY)
})
const place = sessionStorage.getItem(key)
if (place !== null) {
  sessionStorage.removeItem(key)
  // The elements draw in the next frame, such as the header of ubc-app. Until then the page has another height.
  if (!document.querySelector('[data-why]')) requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelector('[data-ubc-more]')?.focus({ preventScroll: true })
    scrollTo({ top: Number(place), behavior: 'instant' })
  }))
}
```

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

A paragraph in the timer shows while the time runs. After that it keeps its room, so no button moves. A part with a link, a button or a field always shows.

The timer puts `slot="words"` on those paragraphs itself. Do not write it.

Words with `slot="up"` and `hidden` show only after the end. At the end, the timer sends nothing and locks nothing.

### A quiz with a limit of 30 minutes

[Example: A quiz with a limit of 30 minutes](examples/timer/quiz.html)

quiz.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Week 3, Weekly quiz with a time limit</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="ask.js"></script>
  <script type="module" src="stay.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Sam Ortiz">
    <h1>Week 3: Climate feedbacks</h1>
    <!-- In your app, post the answers to /quiz/3, and the button for more time to /quiz/3/more-time. -->
    <form method="post" action="quiz.html">
      <!-- Enter in a field presses the first button of the form. This one sends the answers, and not “more time”. -->
      <button hidden></button>
      <ubc-timer data-time="/quiz/3/time" now="2027-01-14T17:35:00Z" ends="2027-01-14T18:05:00Z" total="1800">
        <p data-words>Your time ends at 11:05 am.</p>
        <!-- The button is in the form of the answers, so the words that the person wrote go with it. -->
        <button class="quiet" formaction="quiz.html" formnovalidate data-ubc-more>Get 10 more minutes</button>
        <p slot="up" hidden>Send your answers now. Everything you wrote is still here.</p>
      </ubc-timer>
      <ubc-choice name="gas" required>
        <fieldset>
          <legend>Which gas contributes most to Earth’s natural greenhouse effect?</legend>
          <label><input type="radio" name="gas" value="water"> Water vapour</label>
          <label><input type="radio" name="gas" value="carbon-dioxide"> Carbon dioxide</label>
          <label><input type="radio" name="gas" value="methane"> Methane</label>
          <label><input type="radio" name="gas" value="ozone"> Ozone</label>
        </fieldset>
      </ubc-choice>
      <ubc-choice name="ice" required>
        <fieldset>
          <legend>What happens when sea ice melts?</legend>
          <label><input type="radio" name="ice" value="more"> The sea takes in more sunlight</label>
          <label><input type="radio" name="ice" value="less"> The sea takes in less sunlight</label>
          <label><input type="radio" name="ice" value="same"> Nothing changes</label>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="example" max="300">
        <label>
          Describe one feedback that you can see in British Columbia.
          <textarea name="example" required></textarea>
        </label>
      </ubc-writing>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

ask.js:

```js
// Keeps each timer of the page on the time of your server. Name an address of your app on the timer, such as data-time="/time".
// It asks every few seconds while a person sees the page. So a pause or more time reaches each open page.
// It also asks at the end, and when the timer asks: after a sleep, or when the network is back.
const every = 5000
const most = 30_000 // between two questions, while your server gives no good answer

/** For each timer: the question that is open, how many failed one after the other, and when the next one goes. */
const states = new WeakMap()
function stateOf(timer) {
  if (!states.has(timer)) states.set(timer, { open: undefined, failed: 0, next: performance.now() + every })
  return states.get(timer)
}

/** `waits` has the time before each try, in ms. */
async function ask(timer, waits) {
  const state = stateOf(timer)
  // An answer to an older question can be from before a sleep.
  state.open?.abort()
  const question = state.open = new AbortController()
  let isRight = false
  for (const wait of waits) {
    if (isRight) break
    await new Promise((done) => setTimeout(done, wait))
    if (question.signal.aborted) return
    // A page that nobody sees asks as soon as it shows again.
    if (document.hidden) {
      state.open = undefined
      state.next = 0
      return
    }
    const from = timer.dataset.time
    if (!from || !timer.isConnected) break
    try {
      const answer = await fetch(from, { cache: 'no-store', signal: AbortSignal.any([question.signal, AbortSignal.timeout(10_000)]) })
      if (answer.ok) {
        show(timer, await answer.json())
        isRight = true
      }
    } catch {} // with no answer, the timer goes on alone
  }
  if (question.signal.aborted) return
  state.open = undefined
  // While your server fails, each page waits longer. No two pages wait equally long, so they do not all ask in one moment.
  state.failed = isRight ? 0 : state.failed + 1
  state.next = performance.now() + Math.min(most, every * 2 ** state.failed) * (0.9 + Math.random() / 5)
}

/** `words` is the end in words. `finish` is what the presenter chose. `limit: null` says that this person has no limit now. */
function show(timer, { words, finish, limit, ...time }) {
  if (limit === null) return timer.remove()
  const place = timer.querySelector('[data-words]')
  if (place && words && place.textContent !== words) place.textContent = words
  if (finish) timer.finish = finish
  timer.time = time
}

addEventListener('ubc-time-ask', ({ target }) => ask(target, [0, 1000, 3000]))
// The time of a whole class ends in one moment.
addEventListener('ubc-time-up', ({ target }) => ask(target, [Math.random() * 2000, 1000, 3000]))
setInterval(() => {
  if (document.hidden) return
  for (const timer of document.querySelectorAll('ubc-timer[data-time]')) {
    const { open, next } = stateOf(timer)
    if (!open && performance.now() >= next) ask(timer, [0])
  }
}, 1000)
```

stay.js:

```js
// A press for more time loads the page again. This brings the person back to where they were, and to the button.
// When the server gave no time, the page says why at its top, in a part with data-why. Then the person stays there.
const key = 'quiz-place'
addEventListener('submit', ({ submitter }) => {
  if (submitter?.matches('[data-ubc-more]')) sessionStorage.setItem(key, scrollY)
})
const place = sessionStorage.getItem(key)
if (place !== null) {
  sessionStorage.removeItem(key)
  // The elements draw in the next frame, such as the header of ubc-app. Until then the page has another height.
  if (!document.querySelector('[data-why]')) requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelector('[data-ubc-more]')?.focus({ preventScroll: true })
    scrollTo({ top: Number(place), behavior: 'instant' })
  }))
}
```

### 90 seconds for one question

[Example: 90 seconds for one question](examples/timer/question.html)

question.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Question 3 of 8, Class quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Class quiz" person="Sam Ortiz">
    <h1>Question 3 of 8</h1>
    <!-- `exception` is "live" only because both are true: the question is a required part of a live event, and no alternative
         is possible. Do not stretch it. If a person could answer later or with more time, give a button for more time. -->
    <ubc-timer now="2027-01-14T18:18:30Z" ends="2027-01-14T18:20:00Z" total="90" exception="live">
      <p>This question closes at 11:20 am.</p>
    </ubc-timer>
    <form method="post" action="question.html">
      <ubc-choice name="ice" required>
        <fieldset>
          <legend>What happens when sea ice melts?</legend>
          <label><input type="radio" name="ice" value="more"> The sea takes in more sunlight</label>
          <label><input type="radio" name="ice" value="less"> The sea takes in less sunlight</label>
          <label><input type="radio" name="ice" value="same"> Nothing changes</label>
        </fieldset>
      </ubc-choice>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

## What the server does

These Express routes follow each rule. They keep everything in memory, so use your database in their place.

- Use `express.urlencoded({ extended: false })` before them.
- Set `request.person` from your sign-in, with `id`, `name` and `isStaff`.
- Keep what you save by `id`, because two people can have one name.
- Give the routes `isStudent(id)`, so extra time goes to a real person. It can be async.
- Let staff choose the student from a list. If they type an `id`, it must match exactly.
- Give them `fields`. The list must hold each field of the quiz. Do not put a form token in it, because the list says what is saved.
- A field that is not in the list is not saved, and the console names it.
- Where a quiz has a fixed time, give them `moreTime: false`.
- Write the views `quiz`, `projector` and `presenter`.
- In each view, escape the words of people.
- Protect each post as you protect your other forms.

server.js:

```js
// The server's part of a timed quiz and of a clock for the class, for Express. Use `express.urlencoded({ extended: false })`
// before these routes, and set `request.person` from your sign-in: { id, name, isStaff }. All that is kept has the `id` as
// its key, as text, because two people can have one name. `isStudent(id)` gets the id as text, and it can be async. It says
// whether your app has a student with that id. `fields` must hold the name of each field of the quiz. Only those are saved,
// so do not put a form token in it.
// It keeps everything in memory. Keep it in your database, and make each change there one atomic update.

const minute = 60_000
/** Answers that arrive this long after the end are still on time. */
const grace = 15_000

const clockTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', minute: '2-digit' })
/** "11:05 am", on the clock of the class. */
const timeInWords = (ms) => clockTime.format(ms).replace(/\s?([AP])M/, (_, half) => ` ${half.toLowerCase()}m`)
const iso = (ms) => new Date(ms).toISOString()

export function timerRoutes(app, { isStudent, fields, limit = 30 * minute, moreTime = true, clock = Date.now }) {
  if (!Array.isArray(fields) || !fields.length) {
    throw new Error('timerRoutes needs `fields`, the names of your quiz\u2019s own fields, such as [\'gas\', \'ice\', \'example\'].')
  }
  /** Fields that came in a post and are not in `fields`. Each is said once, so that you see it at the first try. */
  const unknown = new Set()
  /** The quiz of each person, by id. */
  const quizzes = new Map()
  /** The extra time of each person: 1.5 or 2 times the limit, or 0 for no limit. It is never sent to another person. */
  const factors = new Map()
  /** The clock for the class. It has `end` while it runs, and `left` while it is paused. */
  let room = { round: 0, total: 5 * minute, left: 5 * minute, finish: 'large' }

  const quizOf = (person) => {
    const id = String(person.id)
    const { name } = person
    if (!quizzes.has(id)) quizzes.set(id, { name, opened: clock(), presses: 0, pressed: 0, saved: [] })
    return quizzes.get(id)
  }
  /** This person's own time. The end is worked out each time, so a change of extra time counts at once. */
  const timeOf = (person) => {
    const { opened, presses } = quizOf(person)
    const factor = factors.get(String(person.id)) ?? 1
    if (!factor) return undefined // no limit
    const total = limit * factor + presses * 10 * minute
    return { total, end: opened + total }
  }
  const isLate = (time) => !!time && clock() > time.end + grace
  const hasWords = ({ answers }) => Object.values(answers).flat().some((words) => words.trim())
  /** Each version with words is kept, and each quiz that is sent, also a blank one. A blank one takes no words away.
   *  `late` is fixed when the words are saved: extra time that is given later does not change it. */
  const save = (quiz, body, sent, late) => {
    for (const name of Object.keys(body)) {
      if (fields.includes(name) || unknown.has(name) || unknown.size >= 20) continue
      unknown.add(name)
      console.error(`timerRoutes: a post has the field ${JSON.stringify(name)}, which is not in \`fields\`. It is not saved.`)
    }
    const answers = Object.fromEntries(fields.filter((name) => Object.hasOwn(body, name)).map((name) => [name, body[name]]))
    if (sent || hasWords({ answers })) quiz.saved.push({ answers, sent, late })
  }
  /** A person's own time, as `ubc-timer` takes it, and the end in words. The page and `data-time` both use it, so the two always agree. */
  const ownTime = ({ end, total }) => ({ now: iso(clock()), ends: iso(end), total: total / 1000, words: `Your time ends at ${timeInWords(end)}.` })
  /** What the class's clock says now. `round` is another number after each start, so nobody hears that time was added. */
  const roomTime = () => ({
    now: iso(clock()),
    ...(room.left === undefined ? { ends: iso(room.end) } : { left: room.left / 1000 }),
    total: room.total / 1000,
    round: room.round,
    finish: room.finish,
    words: room.left === undefined ? `Talk until ${timeInWords(room.end)}.` : 'The time is paused.',
  })

  const signedIn = (request, response) => [undefined, null, ''].includes(request.person?.id) ? void response.sendStatus(401) : true
  const staff = (request, response) => request.person?.isStaff ? true : void response.sendStatus(403)
  // A page with `now` in it is old the moment it is sent. No browser or proxy may keep it.
  const fresh = (response) => response.set('Cache-Control', 'no-store')
  const json = (response, data) => fresh(response).json(data)

  /** The view gets `onTime`, the last answers that arrived on time, and `late`, true when a send was late.
   *  `why` says why a press changed nothing. */
  const showQuiz = (request, response, why) => {
    const time = timeOf(request.person)
    const { saved } = quizOf(request.person)
    const onTime = saved.filter((version) => version.sent && !version.late)
    fresh(response).render('quiz', {
      why,
      moreTime,
      answers: saved.findLast(hasWords)?.answers ?? {},
      onTime: (onTime.findLast(hasWords) ?? onTime.at(-1))?.answers,
      late: saved.some((version) => version.sent && version.late),
      ...(time && ownTime(time)),
    })
  }

  app.get('/quiz/3', (request, response) => {
    if (signedIn(request, response)) showQuiz(request, response)
  })

  // For `data-time` on the timer of the quiz. A person gets their own end, never the class's clock.
  app.get('/quiz/3/time', (request, response) => {
    if (!signedIn(request, response)) return
    const time = timeOf(request.person)
    json(response, time ? ownTime(time) : { limit: null })
  })

  // A person who opens the address of a press again goes to the quiz.
  app.get('/quiz/3/more-time', (request, response) => response.redirect(303, '/quiz/3'))

  // Rule: 10 minutes more for each press, ten times or more. Two presses in one second count once. The words are kept.
  app.post('/quiz/3/more-time', (request, response) => {
    if (!signedIn(request, response)) return
    const quiz = quizOf(request.person)
    const time = timeOf(request.person)
    save(quiz, request.body, false, isLate(time))
    if (time) {
      const why = !moreTime ? 'This quiz has a fixed time, so no time was added.'
        : isLate(time) ? 'The time had ended, so no time was added.' : undefined
      if (why) return showQuiz(request, response.status(409), why)
      if (clock() - quiz.pressed >= 1000) {
        quiz.presses++
        quiz.pressed = clock()
      }
    }
    response.redirect(303, '/quiz/3')
  })

  // Rule: the server's clock decides. Late answers are kept and marked, never thrown away.
  app.post('/quiz/3', (request, response) => {
    if (!signedIn(request, response)) return
    save(quizOf(request.person), request.body, true, isLate(timeOf(request.person)))
    response.redirect(303, '/quiz/3')
  })

  app.get('/quiz/3/answers', (request, response) => {
    if (!staff(request, response)) return
    // Words that were saved and never sent have `sent: false`.
    json(response, Object.fromEntries([...quizzes].map(([id, { name, saved }]) => [id, { name, saved }])))
  })

  // Rule: only staff give extra time, on a page that is never on the projector.
  app.post('/quiz/3/extra-time', async (request, response, next) => {
    if (!staff(request, response)) return
    const factor = new Map([['1', 1], ['1.5', 1.5], ['2', 2], ['none', 0]]).get(request.body.time)
    if (factor === undefined) return response.sendStatus(400)
    const person = String(request.body.person)
    // Express 4 does not catch a rejected promise, and Node then stops the whole app.
    try {
      if (!await isStudent(person)) return response.status(400).send('There is no student with that id. Nothing changed.')
      factors.set(person, factor)
      response.redirect(303, '/presenter')
    } catch (error) {
      next(error)
    }
  })

  // The projector and the presenter see the class's time only: nothing about any one person.
  app.get('/room', (request, response) => fresh(response).render('projector', roomTime()))

  app.get('/presenter', (request, response) => {
    if (!staff(request, response)) return
    fresh(response).render('presenter', roomTime())
  })

  // The class's clock, for `data-time` on the projector's timer.
  app.get('/time', (request, response) => json(response, roomTime()))

  // Rule: only staff start, pause, add and end.
  app.post('/room/clock', (request, response) => {
    if (!staff(request, response)) return
    const { do: action, minutes, finish } = request.body
    const now = clock()
    const isPaused = room.left !== undefined
    const left = isPaused ? room.left : Math.max(0, room.end - now)
    if (action === 'start') {
      const length = Number(minutes)
      if (!(length >= 1 && length <= 600)) return response.status(400).send('Write 1 to 600 minutes. Nothing changed.')
      room = { round: room.round + 1, total: length * minute, end: now + length * minute, finish: finish === 'quiet' ? 'quiet' : 'large' }
    } else if (action === 'pause' && !isPaused && left) {
      room = { ...room, end: undefined, left }
    } else if (action === 'go' && isPaused) {
      room = { ...room, end: now + left, left: undefined }
    } else if (action === 'add') {
      const more = left + minute
      room = { ...room, total: Math.max(room.total, more), ...(isPaused ? { left: more } : { end: now + more }) }
    } else if (action === 'end') {
      room = { ...room, end: now, left: undefined }
    }
    response.redirect(303, '/presenter')
  })
}
```

## What the server checks

- The end for this person, at each post. It never trusts a time from the page.
- Answers that arrive up to 15 seconds late are on time. Later ones are kept and marked late.
- A post with no words never replaces saved words. Each version is kept, and staff see words that were never sent.
- Staff also see that a blank quiz was sent.
- The person’s page says what arrived on time, and that a later send is marked late.
- Whether this app gives more time. Two presses in one second count once.
- A press that changes nothing says why.
- Extra time goes only to a student who exists. A clock for the class takes 1 to 600 minutes.
- Only staff pause, add, end and set extra time.

## When total is missing

- The `line` look shows no line. The figures and the end are still right.
- A limit counts as the time that was left when the page opened. So a warning can be missing.

## Extra time for one person

This is the work of your app. Staff set it on a page that is never on the projector.

- Work out that person’s own `ends`. Send it to that person only.
- Write no badge, no reason and no word about other people.
- The projector and the presenter’s page show the clock for the class, and nothing else.
- Never write how many people are still working.
- Show answers at one hour for all, after the last end.

## Who hears what

- A screen reader hears the time at 5 minutes, at 1 minute and at the end. It does not hear each second.
- Only a warning that is shorter than the whole time counts.
- A limit of 60 seconds or less has one warning at half time, never under 20 seconds.
- A limit of 20 seconds or less has no warning.
- With a `data-ubc-more` button, a warning ends with “To get more time, press” and the words of the button.
- A person can hide the time. The warnings stay.
- After a pause, a screen reader hears that the time goes on, and how much is left.

## Change how it looks

Set these named values in your own stylesheet.

- `--ubc-timer-size` and `--ubc-timer-weight`: the figures.
- `--ubc-timer-background` and `--ubc-timer-text`: the ground and the words.
- `--ubc-timer-line` and `--ubc-timer-line-size`: the line. A size of `0px` leaves only the figures.

On a stage the sizes follow the window, so `--ubc-timer-size`, `--ubc-timer-weight` and `--ubc-timer-line-size` do nothing for a clock there. A clock takes its colours from the theme.

To change its colours, set `--ubc-color-brand`. Or set `--ubc-color-action` and `--ubc-color-on-action` together. If you set `--ubc-color-text` or `--ubc-color-page`, look at the clock too.

A page that opens after the end can move once, when the script arrives. The page cannot know the end before that.

Nothing in the timer flashes, and there is no sound.

## How it works

The time that is left, for a class activity or a quiz. The clock of the server decides, so a wrong clock on the computer changes nothing.

At the end it only says so. It sends no form, and locks no field: the app decides what closes. A paragraph inside it, such as "Your time ends at 11:05 am.", shows while the time runs, and before the script loads. A form always shows. Put `data-ubc-more` on the button of the app for more time. The warnings then name it, and it becomes the main button in the last minute.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.ends = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `ends` | `string` | When the time ends, with a zone: "2027-01-14T19:05:00Z". |
| `now` | `string` | The time of the server when it made the page. Give it with `ends`. |
| `left` | `number` | The seconds that are left, for a timer that is paused. Then leave out `ends`. |
| `total` | `number` | The whole time, in seconds. The line needs it. |
| `look` | `"clock" \| "line" \| "sentence"` | The default is "clock" in a `<ubc-stage>`, and "line" on other pages. |
| `finish` | `"large" \| "quiet"` | How large "Time is up" is on a stage. The default is "large". |
| `exception` | `"live" \| "essential" \| "open"` | Why there is no form for more time. "open": nothing closes at the end. "live" and "essential" are the exceptions of WCAG 2.2.1: a real-time event, or a limit that the activity cannot be without. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `time` | `TimerTime \| undefined` | Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added", when there was still time left, or in a pause. Give a time for something else, such as the next question, another `round`. Then nothing was added. Each answer has the `round` of its time. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-time-ask` | `CustomEvent<{}>` | The page shows again, the computer slept, the network is back, or the script came late. Get the time from your server, and set `time`. |
| `ubc-time-up` | `CustomEvent<{}>` | The time ended while the page was open. |
| `ubc-refit` | `CustomEvent<null>` | The timer needs more or less space than before. `<ubc-stage>` uses this. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The end in words, and forms. |
| `words` | Do not use it. The timer puts your paragraphs here itself, and each other part without a link, button or field. |
| `up` | Words for after the end. Write them with `hidden`: the timer shows them at the end. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-timer

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-timer-size` | The size of the figures of ubc-timer, and of "Time is up". With the look clock, the large figures on a page are 4.8 times this. A sentence on a page is a little smaller than this. On a stage this does nothing: a clock and a line follow the window, and a sentence follows the size of the words there. | `1.875rem` |
| `--ubc-timer-weight` | The weight of the figures, as a number. In the last minute it is 100 more. The large figures of the look clock are lighter until then. On a stage this does nothing for a clock. | `750` |
| `--ubc-timer-background` | The background of the strip. With the look clock on a page it is the colour of the header, until you set this. A clock on a stage takes its colours from the theme. | `var(--ubc-color-page)` |
| `--ubc-timer-text` | The figures, the words, the button and the focus ring in the strip. With the look clock on a page they are light, until you set this. | `var(--ubc-color-text)` |
| `--ubc-timer-line` | The line that is as long as the time that is left. | `var(--ubc-color-action)` |
| `--ubc-timer-line-size` | The thickness of that line. On a stage it follows the window. In the last minute it is 1.5 times this. Use 0px for no line. Write the unit. | `0.5rem` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |
| `--ubc-timer-room` | Read only. The height at the top of the page that the strip of ubc-timer covers, and a little more. The page keeps it free for what gets the focus. | `auto` |
