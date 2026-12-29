# Bar chart: build with it `ubc-chart`

## The smallest example {#smallest}

### Three answers

[Example: Three answers](examples/chart/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Results, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>Which gas has the largest effect?</h1>
    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>12</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
        <tr><th scope="row">Methane</th><td>2</td></tr>
      </table>
    </ubc-chart>
  </ubc-app>
</body>
</html>
```

Write a table inside the chart, with a label and a number in each row. A caption of the table stays above the bars.

## Layouts {#layouts}

This element has one layout. These examples show it on a phone, on the page of a presenter, and on a projector.

### On a phone

[Example: On a phone](examples/chart/phone.html)

phone.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p>You chose <strong>Carbon dioxide</strong>. This is what the class chose.</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p>Keep this page open. The next question appears here.</p>
  </ubc-app>
</body>
</html>
```

### On the page of the presenter

[Example: On the page of the presenter](examples/chart/presenter.html)

presenter.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, the presenter’s page</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-out="/auth/logout">
    <a slot="nav" href="presenter.html">This class</a>
    <a slot="nav" href="/question-sets">Question sets</a>

    <h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p>Voting is open. 10 of 24 people have answered.</p>
    <p><button>Close voting</button> <button class="quiet">Next question</button></p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p>Students join at <strong>poll.example.ca</strong> with the code <strong>KMPT</strong>. <a href="../stage/light.html">Open the projector page</a></p>
  </ubc-app>
</body>
</html>
```

On a [ubc-stage](ubc-stage.md), the chart fills the space, and its words are as large as the space allows. Rows that cannot fit scroll alone, and words say how many there are.

### On a projector, before the first answer

[Example: On a projector, before the first answer](examples/chart/none-yet.html)

none-yet.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector before the first answer</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">Voting is open</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>0</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>0</td></tr>
        <tr><th scope="row">Methane</th><td>0</td></tr>
        <tr><th scope="row">Ozone</th><td>0</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### Another look {#line}

Named values alone put a thin line below the words. [The reference](ubc-chart-reference.md#own-values) lists them, and [The look](look.md) shows how to set them.

### A thin line below the words

[Example: A thin line below the words](examples/chart/line-below.html)

line-below.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector with a line below each answer</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="line-below.css">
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

line-below.css:

```css
/* Each bar is a line below its words, and the question is beside its answers. Only named values change. */
:root {
  --ubc-stage-columns: minmax(0, 5fr) minmax(0, 6fr);
  --ubc-heading-weight: 400;
  --ubc-heading-letter-spacing: -0.022em;
  --ubc-radius: 0;

  --ubc-chart-bar: var(--ubc-color-action);
  --ubc-chart-track: light-dark(#d5dde7, #0c3059);
  --ubc-chart-edge: transparent;
  --ubc-chart-bar-size: 0.3em;
  --ubc-chart-bar-room: 0.4em;
  --ubc-chart-words-align: end;
  --ubc-chart-words-inset: 0;
  --ubc-chart-label-weight: 400;
  --ubc-chart-count-weight: 400;
}
```

## Data and events {#data}

Give the chart its rows, and say what a full bar is. The chart has one event, `ubc-refit`, and `ubc-stage` uses it.

### Two ways to give the data {#rows}

- The server writes a table inside the chart. The table shows when the script does not load.
- A script sets `rows`, a list of `{ label, count }`. After that, the chart does not read the table.

Each `count` is a number of zero or more, or text with only digits, such as `"3"`. A `label` is text. It can also be a number, or `null`, which shows as “(no label)”.

A row can also have `lang`, the language of its label, such as `lang: 'ar'`. A screen reader then reads it with the right voice. In a table, write `lang` on the heading of the row.

Give all of the rows each time. When no row has a count above zero, the chart says that there are no answers yet.

A page whose bars change by themselves needs a Pause button. The example below has one. People can then read at their own speed.

### New answers arrive

[Example: New answers arrive](examples/chart/live.html)

live.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector while people answer</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="live.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title" id="count">No answers yet</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>0</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>0</td></tr>
        <tr><th scope="row">Methane</th><td>0</td></tr>
        <tr><th scope="row">Ozone</th><td>0</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside"><button class="quiet" id="pause">Pause</button></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

live.js:

```js
// Shows new results as they arrive. Give the chart all of its rows each time: it moves only what changed.
const chart = document.querySelector('ubc-chart')
const count = document.querySelector('#count')
const pause = document.querySelector('#pause')

function show(rows) {
  const answers = rows.reduce((sum, row) => sum + row.count, 0)
  chart.rows = rows
  count.textContent = answers === 1 ? '1 answer so far' : `${answers} answers so far`
}

// This example makes up its answers. In your app they come from the server:
//   new EventSource('/results').onmessage = (event) => show(JSON.parse(event.data))
const rows = ['Water vapour', 'Carbon dioxide', 'Methane', 'Ozone', 'Nitrogen'].map((label) => ({ label, count: 0 }))
const order = [0, 1, 0, 2, 0, 1, 3, 0, 1, 0, 0, 2, 1, 0]
let next = 0

function answer() {
  if (pause.textContent === 'Continue') return
  rows[order[next % order.length]].count += 1
  next += 1
  show(rows)
  if (next === 60) clearInterval(timer)
}
const timer = setInterval(answer, 700)

// People can stop anything that moves by itself.
pause.addEventListener('click', () => {
  pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})
```

### What a full bar is {#total}

With no `total`, a full bar is all of the answers together. This is right when each person gives one answer.

Set `total` in these cases, or the bars mislead:

- Each row has a number of places: `total` is that number. With `total="24"`, 24 people fill the bar.
- A person can choose more than one answer: `total` is the number of people.

All of the bars have the same `total`. When rows have different numbers of places, use a [table](ubc-table.md).

`unit` says what is counted, in the plural, such as `unit="people"`. Without it, the chart says “answers”.

### Places: a full bar is 24 people

[Example: Places: a full bar is 24 people](examples/chart/places.html)

places.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Places, Lab workshops</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab workshops">
    <h1>Places in each workshop</h1>
    <p>Each workshop has 24 places. A full bar is a full workshop.</p>
    <ubc-chart total="24" unit="people">
      <table>
        <tr><th scope="row">Microscopes (full)</th><td>24</td></tr>
        <tr><th scope="row">Soil samples</th><td>15</td></tr>
        <tr><th scope="row">Field notes</th><td>6</td></tr>
      </table>
    </ubc-chart>
  </ubc-app>
</body>
</html>
```

### People chose one or more

[Example: People chose one or more](examples/chart/long-answers.html)

long-answers.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Which steps would you support?, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee" sign-out="/auth/logout">
    <h1>Which steps would you support to cut the campus’s winter heating?</h1>
    <p>31 people chose one or more. A full bar is all 31 of them.</p>

    <ubc-chart total="31" unit="choices">
      <table>
        <tr><th scope="row">Lower the thermostat in every building to 19 degrees from November until March</th><td>19</td></tr>
        <tr><th scope="row">Replace the oldest gas boilers with heat pumps before the next heating season</th><td>17</td></tr>
        <tr><th scope="row">Close the buildings that few people use between the two winter terms</th><td>15</td></tr>
        <tr><th scope="row">Seal the windows and doors of the residences that were built before 1980</th><td>14</td></tr>
        <tr><th scope="row">Run the ventilation of each lecture hall only when a class is booked in it</th><td>12</td></tr>
        <tr><th scope="row">Move evening classes together, so that fewer buildings stay warm after 18:00</th><td>11</td></tr>
        <tr><th scope="row">Buy electricity from a wind farm in the interior of the province</th><td>9</td></tr>
        <tr><th scope="row">Put solar panels on the roofs of the car parks and the recreation centre</th><td>8</td></tr>
        <tr><th scope="row">Give each department its own energy bill, and let it keep half of what it saves</th><td>6</td></tr>
        <tr><th scope="row">Teach every new student how to use the heating controls in their room</th><td>4</td></tr>
        <tr><th scope="row">Ask staff to work from home on the two coldest days of each month</th><td>2</td></tr>
        <tr><th scope="row">Wait for the campus plan of 2030, because small steps cost more than they save</th><td>0</td></tr>
      </table>
    </ubc-chart>
  </ubc-app>
</body>
</html>
```

## What your server does {#server}

The chart sends nothing. Your server gives the numbers, in one of the [two ways](#rows).

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

## When things go wrong {#wrong}

- **A row is wrong.** The chart keeps its last good rows. The console names the first wrong row.
- **The chart cannot read its table.** The console says so. When the chart has no good rows yet, the table itself shows.
- **A count is above the `total`.** The chart draws a full bar, and the console says so once.
- **The `total` is not a number, or is below zero.** The console says so, and a full bar is all of the answers together.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A screen reader gets a list, with each label and its number. With a `total`, it gets each count as “5 of 24”.
- The chart says nothing when the page loads. After that, it says the latest numbers, at most every 5 seconds.
- It says who is first, when there is a tie, and when the answers are gone. It uses your `unit`.
- In a tab that nobody sees, it waits. It says the latest numbers when a person sees the tab again.
- A new count moves its bar in 200 ms. Nothing moves for a person who asks for less motion.
- In forced colours, a bar still shows, and is not behind its words.
- A person who sets larger text gets a larger chart.
- Twelve rows with labels of 80 characters are readable at 320 px, also with more space in the text.
- Words from right to left start beside the bar.
- On paper, the bars stay, also when the browser leaves out backgrounds.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The table inside the chart is ordinary HTML. So a person can read each label and its number when the script does not load.

## Limits {#limits}

- A chart has one number for each label. It is not for a change over time.
- It is not for numbers below zero.
- All of the bars have the same `total`.
- The chart has no Pause button. A page whose bars change by themselves needs one.
- The words that the element adds are in English.
