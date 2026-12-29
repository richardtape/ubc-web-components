# Bar chart `ubc-chart`

Bars that compare how many people gave each answer. Each bar shows its label and its number.

## When not to use it

- Do not use it for a change over time, or for two numbers in a row: use [ubc-plot](ubc-plot.md). A chart has one number for each label.
- Do not use it for numbers below zero.
- For what people wrote, use [ubc-cards](ubc-cards.md). For many columns, use [ubc-table](ubc-table.md).

## The smallest example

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

## Two ways to give the data

- The server writes a table inside the chart. The table shows when the script does not load.
- A script sets `rows`, a list of `{ label, count }`. After that, the chart does not read the table.

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

Each `count` is a number of zero or more, or text with only digits, such as `"3"`. A `label` is text. It can also be a number, or `null`, which shows as “(no label)”.

A row can also have `lang`, the language of its label, such as `lang: 'ar'`. A screen reader then reads it with the right voice. In a table, write `lang` on the heading of the row.

When a row is wrong, the chart keeps its last good rows. The console names the first wrong row.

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

## What a full bar is

With no `total`, a full bar is all of the answers together. This is right when each person gives one answer.

Set `total` in these cases, or the bars mislead:

- Each row has a number of places: `total` is that number. With `total="24"`, 24 people fill the bar.
- A person can choose more than one answer: `total` is the number of people.

All of the bars have the same `total`. When rows have different numbers of places, use a [table](ubc-table.md).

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

## Another look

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

## More examples

### Live poll, projector before the first answer

[Example: Live poll, projector before the first answer](examples/chart/none-yet.html)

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

### Your answer, Live poll

[Example: Your answer, Live poll](examples/chart/phone.html)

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

### Live poll, the presenter’s page

[Example: Live poll, the presenter’s page](examples/chart/presenter.html)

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

## How it works

Bars that compare how many people gave each answer. Each bar has its label and its number in the open. On a `<ubc-stage>` the chart fills the space, and its words are as large as the space allows.

Give it `rows`, or put a table in it. Do not do both: the chart does not read its table after the app sets `rows`.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.total = 24`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `total` | `number` | The count that makes a full bar, such as the number of people. The default is the sum of the counts. With a total, a screen reader says each count as "5 of 24". |
| `unit` | `string` | What is counted, in the plural. The default is "answers". |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `rows` | `{ label: string; count: number; lang?: string }[]` | The bars, from top to bottom: a list of `{ label: string, count: number }`. Give all of them each time. A bar moves when its count is new. A row can also have `lang`, the language of its label, such as "ar". A screen reader then reads the label with the right voice. A count is a number of zero or more, or text with only digits, such as "3". The chart gives it back as a number. A label is text. It can also be a number, or `null`, which shows as "(no label)". With any other value, such as the count "1,250", "3.5" or `null`, the chart does not change. The console names the first wrong row. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The chart needs more or less space than before. `<ubc-stage>` uses this. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A table with a label and a number in each row, such as `<tr><th scope="row">Ozone</th><td>1</td></tr>`. It shows when the script does not load. The chart follows each change in it. A caption stays above the bars. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-chart

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-chart-bar` | The drawn part of a bar. It has the hue of the action colour, at a brightness that words are easy to read on. In xyz-d65, y is that brightness, so every hue is safe. | `light-dark(color(from oklch(from var(--ubc-color-action) 0.65 min(c * 0.85, 0.145) h) xyz-d65 calc(x * 0.2723 / y) 0.2723 calc(z * 0.2723 / y)), color(from oklch(from var(--ubc-color-action) 0.55 min(c * 1.5, 0.156) h) xyz-d65 calc(x * 0.164 / y) 0.164 calc(z * 0.164 / y)))` |
| `--ubc-chart-track` | The full length behind a bar. | `var(--ubc-color-page)` |
| `--ubc-chart-edge` | The thin edge of the track. | `var(--ubc-color-line)` |
| `--ubc-chart-bar-size` | The thickness of a bar, measured from the bottom of its row. 100% is a full band behind the words. | `100%` |
| `--ubc-chart-bar-room` | The height below the words that is kept for the bar. Make it more than the size to put a line below the words. | `0px` |
| `--ubc-chart-bar-radius` | The corners of the drawn part. | `0px` |
| `--ubc-chart-row-height` | The least height of a row. | `3rem` |
| `--ubc-chart-gap` | The space between two rows. | `max(0.3em, 0.5rem)` |
| `--ubc-chart-radius` | The corners of the track. | `var(--ubc-radius)` |
| `--ubc-chart-words-align` | Where the words are in a row that is taller than them. Use end for a line below the words. | `center` |
| `--ubc-chart-words-inset` | The space between the words and each end of the track. | `max(0.8em, 1rem)` |
| `--ubc-chart-label-weight` | The weight of a label. | `650` |
| `--ubc-chart-count-weight` | The weight of a number. | `800` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-2`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts

Use a part only when no named value does what you need. Write `ubc-chart::part(caption)` in your stylesheet.

| Part | What it is |
|---|---|
| `caption` | The caption of the table. |
| `row` | A row: a bar and its words. |
| `track` | The full length behind a bar. |
| `bar` | The drawn part of a bar. |
| `label` | The label of a row. |
| `count` | The number of a row. |
| `none` | The words that say that there are no answers yet. |
