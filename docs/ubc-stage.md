# Projector page `ubc-stage`

A page for a projector. It fits the screen without scrolling, and it makes its words as large as the space allows.

## When not to use it

- Do not put it inside [ubc-app](ubc-app.md). It is a whole page, so put it alone in the `body`.
- Do not use it for a page that people read on a phone or a laptop.
- Do not put controls for the presenter on it. Put them on a laptop page.

## The smallest example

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

## What fits

Show one main thing: one question, and one chart, table or list. Each new thing makes all of the words smaller.

- On a projector, the words are never smaller than 24 px.
- A long question and eight short answers fit on a screen of 1024 by 768.
- When the content cannot fit, the content scrolls, and the page says how much more there is.
- Do not set a height or a font size. The stage finds the size again when the content changes.

In a small window, the page is an ordinary page that scrolls, and the words follow the width of the window. This is also so when a person zooms in, so their words become larger.

## The address to join

Write the public address of the app, the one that a phone can open. Do not read it from `location`: the presenter can have another address, such as `localhost`.

[Join code](join.md) adds a QR picture and a page for phones.

## Light or dark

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

## The question beside its answers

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

## Something beside the question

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

## A timer

Put one timer in `slot="timer"`. The stage finds the place for it.

- A clock stands in the column at the side, above what is in `slot="side"`. The column is then 33% of the window.
- A line goes across the top. A sentence stands below the question.
- A timer that is alone on the stage gets the whole window.

When the time is up, a clock can grow to the left. What is below it does not move, because people may be scanning it.

## More examples

### Live poll, projector

[Example: Live poll, projector](examples/stage/light.html)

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

### Where each group meets, projector

[Example: Where each group meets, projector](examples/stage/long-list.html)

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

### Tutorial rooms, projector

[Example: Tutorial rooms, projector](examples/stage/table.html)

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

## How it works

A page for a projector. It fits its window with no scrolling, and makes its words as large as the space allows.

It is a whole page, so it does not work inside `<ubc-app>`.

It gives its size to its content as `--ubc-stage-size`. An element with parts in its own shadow root reads `var(--ubc-stage-size, var(--ubc-text-m))`. When that element needs more or less space than before, it sends the event `ubc-refit`. A timer sends it too when it needs another place, and not when only its figures change.

The words in `side` become smaller when they do not fit, to 24 px and no less. Then the stage has the state `side-full`, so a page can hide a picture there: `ubc-stage:state(side-full) .picture { display: none }`. If the rest does not fit then, the column scrolls. Its content can read its room as `100cqh`.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.scheme = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `scheme` | `"light" \| "dark"` | The colours. The default is "light", also when the computer uses dark colours. |

### Slots

| Slot | What goes in it |
|---|---|
| `title` | The question, in a heading. A paragraph here is a smaller line below the question. |
| No name | The answers. A chart or a table fills the space. |
| `side` | What is beside the question, such as how to join late. It stands in a column at the side, over the whole height of the window. |
| `timer` | One `<ubc-timer>`. A clock is in the column at the side, above what is in `side`. A line is at the top, and a sentence is below the question. |
| `aside` | A line at the bottom, such as how to join. Put a code in `<code>`, or in an element with `class="join-code"`, as in the aside of ubc-app. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-stage

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-columns` | The columns of ubc-stage. One column puts the question above its answers. Two put it beside them. | `minmax(0, 1fr)` |
| `--ubc-stage-padding` | The space around the page of ubc-stage. In a small window it is always 1.5rem 1.25rem 0. | `4.5vh 4vw 0` |
| `--ubc-stage-gap` | The space between the question and its answers: first when it is above them, then when it is beside them. | `3.5vh 5vw` |
| `--ubc-stage-title-background` | A band behind the question, from the top of the window to 2.5vh below the words. Use it with one column, and with a gap of 4vh or more. | `transparent` |
| `--ubc-stage-title-text` | The words of the question. | `var(--ubc-color-text)` |
| `--ubc-stage-note-text` | The smaller line below the question. | `var(--ubc-color-muted)` |
| `--ubc-stage-side-width` | The width of the column at the side of ubc-stage, as a part of the window. With a clock in it, the column is 33% until you set this. | `23%` |
| `--ubc-stage-side-background` | The background of that column. | `var(--ubc-color-surface)` |
| `--ubc-stage-aside-align` | Where the parts of the line at the bottom are. Use start to put them together. | `space-between` |
| `--ubc-join-panel-background` | The panel behind the words of join-picture, on ubc-stage. | `light-dark(var(--ubc-color-text), var(--ubc-color-page))` |
| `--ubc-join-panel-text` | The words on that panel. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-join-code-text` | The large code of join-letters, on ubc-stage. | `light-dark(var(--ubc-color-action), var(--ubc-color-text))` |
| `--ubc-join-line-background` | The band of join-line, the code at the bottom of a question. It reaches the edges of the window. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-join-line-text` | The words on that band. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-heading-letter-spacing` | The letter spacing of h1. | `-0.028em` |
| `--ubc-timer-size` | The size of the figures of ubc-timer, and of "Time is up". With the look clock, the large figures on a page are 4.8 times this. A sentence on a page is a little smaller than this. On a stage this does nothing: a clock and a line follow the window, and a sentence follows the size of the words there. | `1.875rem` |
| `--ubc-timer-line-size` | The thickness of that line. On a stage it follows the window. In the last minute it is 1.5 times this. Use 0px for no line. Write the unit. | `0.5rem` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-text-xl`, `--ubc-text-stage`, `--ubc-space-4`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts

Use a part only when no named value does what you need. Write `ubc-stage::part(title)` in your stylesheet.

| Part | What it is |
|---|---|
| `title` | The area of the question. |
| `content` | The area of the answers. |
| `side` | The column at the side. |
| `aside` | The line at the bottom. |
