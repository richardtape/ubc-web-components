# Timer: build with it `ubc-timer`

## The smallest example {#smallest}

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

### First ask: does anything close? {#closes}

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

Off a stage, a timer with no form, no `data-ubc-more` button and no `exception` warns in the console. Write `exception="open"` when nothing closes.

## Layouts {#layouts}

<a id="looks"></a>

The timer has three looks. Choose with `look`. The HTML inside stays the same.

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

### Where it goes on a page {#page}

- Put the timer directly in `body`, in [ubc-app](ubc-app.md) or in a form there. Do not make it an item of a flex or grid box.
- Only the first timer of a page stays at the top.
- In a low window, no timer stays at the top. So it never covers more than a quarter of the page.
- The page keeps room for the strip with `scroll-padding`. If your page sets its own, add `var(--ubc-timer-room, 0px)` to it.
- In a page that scrolls inside a box, nothing keeps that room. What gets the focus can be under the strip.

### Where it goes on a stage {#stage}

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

[ask.js](code/timer/ask.js.txt): the whole file, 2,943 characters.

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

[join.html](code/timer/join.html.txt): the whole file, 4,380 characters.

[ask.js](code/timer/ask.js.txt): the whole file, 2,943 characters.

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

### Change how it looks {#styling}

Set these named values in your own stylesheet.

- `--ubc-timer-size` and `--ubc-timer-weight`: the figures.
- `--ubc-timer-background` and `--ubc-timer-text`: the ground and the words.
- `--ubc-timer-line` and `--ubc-timer-line-size`: the line. A size of `0px` leaves only the figures.

On a stage the sizes follow the window, so `--ubc-timer-size`, `--ubc-timer-weight` and `--ubc-timer-line-size` do nothing for a clock there. A clock takes its colours from the theme.

To change its colours, set `--ubc-color-brand`. Or set `--ubc-color-action` and `--ubc-color-on-action` together. If you set `--ubc-color-text` or `--ubc-color-page`, look at the clock too.

## Data and events {#data}

The server writes the time in the attributes, or a script sets `time`. The timer has three events.

- `ubc-time-ask` asks your script for the time of the server. [Pages that are open](#open) says when it comes.
- `ubc-time-up` comes when the time ends while the page is open.
- `ubc-stage` uses `ubc-refit`.

### Pause, and add a minute {#pause}

The buttons are yours. Each one posts a form, and the server changes the time. The timer cannot pause itself.

For a paused time, the server writes `left`, the seconds that are left, and no `ends`. Leave out `now`, or give a whole one.

A script can set all of the time at once, with the property `time`. When the new end is later, the timer says so for 4 seconds.

After the page is open, change the attributes or `time`, and not both. When you give more time, send the new `total` too.

For a new time, such as the next question, set `time` with another `round`: `{ now, ends, total, round: 2 }`. Then the timer does not say that time was added. Send the same `round` until the next start.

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

[presenter.html](code/timer/presenter.html.txt): the whole file, 2,190 characters.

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

### Pages that are open {#open}

Your app must bring each change to the pages that are open: the projector, and the page of each student. The timer cannot know that you paused the clock or gave more time.

You can set properties and add listeners at any time. Before you call a method, write `await customElements.whenDefined('ubc-timer')`.

These lines ask your server every five seconds, while a person sees the page. When your server fails, they ask less and less often.

With many students in a long quiz, ask less often: change `every`.

[ask.js](code/timer/ask.js.txt): the whole file, 2,943 characters.

The timer sends `ubc-time-ask` when the page shows again, the computer wakes, the network is back, or its script came late. With no answer, it goes on alone.

Write the address in `data-time` on the timer. Without it, the lines ask nothing.

The words with the end must change with the end. So the answer has them in `words`, and the lines write them in the part with `data-words`.

If you have live updates, set `time` from them, and keep these lines. After a sleep, drop the messages that waited: they hold an old time.

Load `ubc.js`, and not `timer.js` alone. Only `ubc.js` notes when the timer came into the page, so that a late script gives no time back.

When a person has no limit now, answer `{ "limit": null }`. Then the lines take the timer away.

The address must answer with the time that the timer shows. For a quiz, that is the person’s own end, such as `/quiz/3/time`.

### A time limit, and more time {#more}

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

A paragraph in the timer shows while the time runs. After that it keeps its room, so no button moves. A part with a link, a button or a field always shows.

The timer puts `slot="words"` on those paragraphs itself. Do not write it.

Words with `slot="up"` and `hidden` show only after the end. At the end, the timer sends nothing and locks nothing.

### A quiz with a limit of 30 minutes

[Example: A quiz with a limit of 30 minutes](examples/timer/quiz.html)

[quiz.html](code/timer/quiz.html.txt): the whole file, 2,554 characters.

[ask.js](code/timer/ask.js.txt): the whole file, 2,943 characters.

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

## What your server does {#server}

This element sends nothing. Your forms post to the server, and the server changes the time and decides what still counts.

Send each page that has `now` in it with `Cache-Control: no-store`. A kept copy shows an old time.

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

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

[server.js](code/timer/server.js.txt): the whole file, 9,663 characters.

### What the server checks {#checks}

- The end for this person, at each post. It never trusts a time from the page.
- Answers that arrive up to 15 seconds late are on time. Later ones are kept and marked late.
- A post with no words never replaces saved words. Each version is kept, and staff see words that were never sent.
- Staff also see that a blank quiz was sent.
- The person’s page says what arrived on time, and that a later send is marked late.
- Whether this app gives more time. Two presses in one second count once.
- A press that changes nothing says why.
- Extra time goes only to a student who exists. A clock for the class takes 1 to 600 minutes.
- Only staff pause, add, end and set extra time.

### Extra time for one person {#extra}

This is the work of your app. Staff set it on a page that is never on the projector.

- Work out that person’s own `ends`. Send it to that person only.
- Write no badge, no reason and no word about other people.
- The projector and the presenter’s page show the clock for the class, and nothing else.
- Never write how many people are still working.
- Show answers at one hour for all, after the last end.

## When things go wrong {#wrong}

- **The clock of the computer is wrong.** Nothing changes, because the timer counts from `now`.
- **The page, the script or an answer is slow.** It gives no time back. Only a new `ends` gives more time.
- **The computer wakes, or the network is back.** The timer sends `ubc-time-ask`. With no answer, it goes on alone.
- **Your server fails.** The lines of [Pages that are open](#open) ask less and less often.
- **A time is wrong.** The console warns, and the timer keeps the last good time.
- **The timer has no time at all.** The console warns, and only what is inside the timer shows.
- **`look`, `finish` or `exception` has another word.** The console warns.
- **A limit has no button for more time, no form and no `exception`.** Off a stage, the console warns. [First ask: does anything close?](#closes) says what to write.
- **The page opens after the end.** A page that opens after the end can move once, when the script arrives. The page cannot know the end before that.

### When total is missing {#total}

- The `line` look shows no line. The figures and the end are still right.
- A limit counts as the time that was left when the page opened. So a warning can be missing.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A screen reader finds the words of the app, then the time, then the buttons.
- No press of a keyboard or of a screen reader on the button for more time is lost.
- The focus stays on a button when its part of the timer moves, and at the end.
- On a page, nothing that gets the focus is under the strip. [Where it goes on a page](#page) says where that is not so.
- When time is added, the timer says how much, also to a screen reader.
- What a person presses is at least 44 px high.
- At 320 px nothing is cut, also with text of 200% and with more space in the text.
- Nothing moves with an animation, for a person who asks for less motion and for all others.
- In forced colours, the line is solid, or hollow when the time is paused.

Nothing in the timer flashes, and there is no sound.

### Who hears what {#hears}

- A screen reader hears the time at 5 minutes, at 1 minute and at the end. It does not hear each second.
- Only a warning that is shorter than the whole time counts.
- A limit of 60 seconds or less has one warning at half time, never under 20 seconds.
- A limit of 20 seconds or less has no warning.
- With a `data-ubc-more` button, a warning ends with “To get more time, press” and the words of the button.
- A person can hide the time. The warnings stay.
- After a pause, a screen reader hears that the time goes on, and how much is left.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The words and the forms inside the timer are ordinary HTML. So a person reads the end in words when the script does not load.

- The button for more time is there too, in its form.
- Words with `slot="up"` and `hidden` stay hidden.
- The server checks the end at each post, as with the script.
- The page does not jump when the script arrives. A page that opens after the end is different: it can move once.

## Limits {#limits}

- Do not set a limit that the activity does not need. A limit is hard for many people.
- Do not use it for a closing date some days away. Write the date in words.
- Do not use it as a stopwatch. It only counts down.
- Do not use it to close work. The server does that, and the timer only says that the time is up.
- The timer cannot pause itself, and it cannot know that your server changed the time. [Pages that are open](#open) says what your app does.
- Only the first timer of a page stays at the top.
- The words that the element adds are in English.
