# Cards `ubc-cards`

What people wrote, as a list of cards. Use it for questions, comments and short answers, on a projector or on a page.

## When not to use it

- Do not use it for boxes with a title and a link. A card has only words and the name of the person.
- For the number of people that chose each answer, use [ubc-chart](ubc-chart.md).
- For records with columns, use [ubc-table](ubc-table.md).

## The smallest example

### Two answers

[Example: Two answers](examples/cards/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What people wrote, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="smallest.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>Why are cities hotter than the land around them?</h1>
    <ubc-cards></ubc-cards>
  </ubc-app>
</body>
</html>
```

smallest.js:

```js
// In your app, this list comes from your server.
document.querySelector('ubc-cards').items = [
  { id: 'a1', text: 'Dark roads and roofs hold the heat.', by: 'Priya' },
  { id: 'a2', text: 'There are fewer trees.' },
]
```

An `id` is a string or a number. Give each card its own, and keep it the same each time. `1` and `"1"` are the same id.

When you know the language of the words, write it in `lang`, such as `lang: 'ar'`. A screen reader then reads them with the right voice.

## Hide a card

Write `moderate` only on the page of the presenter. Each card then has a Hide or a Show button.

1. Listen for `ubc-moderate`. Its `event.detail` has the `id` of the card, as you gave it, and `hidden`.
2. Send the change to your server.
3. Set `items` to the new list from your server. The card changes only then.

Keep a hidden card in the list of the presenter, with `hidden: true`. If you remove it, the presenter cannot show it again.

- A card shows when `hidden` is `false`, `0`, `null` or not there. Any other value hides it, also the text `"false"`.
- When items have the same id and one of them is hidden, all of them are hidden.

### The page of the presenter

[Example: The page of the presenter](examples/cards/presenter.html)

presenter.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reading the answers, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="presenter.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-out="#signed-out">
    <a slot="nav" href="#sets">Question sets</a>
    <a slot="nav" href="#reports">Reports</a>

    <h1>What did you find hard this week?</h1>
    <p>7 of 24 people have answered. The class sees every answer here that is not hidden.</p>
    <p><button>Close the question</button> <button class="quiet">Next question</button></p>

    <h2>Answers</h2>
    <ubc-cards moderate>
      <p>We could not show the answers. Load the page again.</p>
    </ubc-cards>
  </ubc-app>
</body>
</html>
```

presenter.js:

```js
const cards = document.querySelector('ubc-cards')

let answers = [
  { id: 'a1', text: 'The ice melts, so less light is reflected, so it gets warmer, so more ice melts. I follow each step but I lose track of what started it.', by: 'Sam Okafor' },
  { id: 'a2', text: 'Why clouds can cool and warm at the same time', by: 'Priya Raman' },
  { id: 'a3', text: 'The units on the forcing graph' },
  { id: 'a4', text: 'This class is a waste of time', by: 'Jordan Ellis', hidden: true },
  { id: 'a5', text: 'I can say what positive feedback is, but not why it does not run away for ever.', by: 'Mei-Ling Chen' },
  { id: 'a6', text: 'لماذا يستغرق المحيط كل هذا الوقت ليسخن؟', by: 'ليلى حداد', lang: 'ar' },
  { id: 'a7', text: 'Nothing yet 🎉', by: 'Tomás García' },
]
cards.items = answers

// Pressing Hide or Show changes nothing by itself. Tell your server, then set `items` to what it answers.
// This page has no server, so it makes the change here.
cards.addEventListener('ubc-moderate', ({ detail }) => {
  answers = answers.map((answer) => (answer.id === detail.id ? { ...answer, hidden: detail.hidden } : answer))
  cards.items = answers
})
```

## On a projector

- Never send a hidden card to the projector page. Remove it on the server, because people can read the data of a page.
- Leave out `by`, unless the class expects to see names.
- Refuse very long answers on the server. For a card, 500 characters is enough. A very long text of strange signs can stop the page of everyone who sees it.
- Send about six to eight short cards, with the newest first. More cards do not fit, and nobody can scroll a projector from a seat.
- Say in the aside how many answers there are, so that people know that theirs arrived.

A page whose cards change by themselves needs a Pause button. The live example below has one. People can then read at their own speed.

### The page for the room

[Example: The page for the room](examples/cards/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What did you find hard this week? Projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="projector.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">What did you find hard this week?</h1>

    <ubc-cards>
      <!-- Your server can write the answers here too. It must escape the words of people. They show until the script sets `items`. -->
      <ul>
        <li>Why clouds can cool and warm at the same time <small>Priya</small></li>
        <li>The units on the forcing graph</li>
        <li>I can say what positive feedback is, but not why it does not run away for ever. <small>Mei-Ling</small></li>
        <li lang="ar" dir="auto">لماذا يستغرق المحيط كل هذا الوقت ليسخن؟ <small>ليلى</small></li>
        <li>Which feedbacks are fast and which are slow <small>Sam</small></li>
        <li>Nothing yet 🎉 <small>Tomás</small></li>
      </ul>
    </ubc-cards>

    <p slot="aside">6 answers</p>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

projector.js:

```js
// Send this page only the answers that the class may see. A hidden answer must stay on the server.
document.querySelector('ubc-cards').items = [
  { id: 'a1', text: 'Why clouds can cool and warm at the same time', by: 'Priya' },
  { id: 'a2', text: 'The units on the forcing graph' },
  { id: 'a3', text: 'I can say what positive feedback is, but not why it does not run away for ever.', by: 'Mei-Ling' },
  { id: 'a4', text: 'لماذا يستغرق المحيط كل هذا الوقت ليسخن؟', by: 'ليلى', lang: 'ar' },
  { id: 'a5', text: 'Which feedbacks are fast and which are slow', by: 'Sam' },
  { id: 'a6', text: 'Nothing yet 🎉', by: 'Tomás' },
]
```

### The first answers arrive

[Example: The first answers arrive](examples/cards/live.html)

live.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What would you ask a climate scientist? Projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="live.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">What would you ask a climate scientist?</h1>

    <ubc-cards unit="questions">
      <ubc-message slot="empty" kind="empty">
        <p>Yours can be first</p>
        <p>Take out your phone and write one question. It shows here for everyone.</p>
      </ubc-message>
    </ubc-cards>

    <p slot="aside" id="count">No questions yet</p>
    <p slot="aside"><button class="quiet" id="pause">Pause</button></p>
    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

live.js:

```js
const cards = document.querySelector('ubc-cards')
const count = document.querySelector('#count')
const pause = document.querySelector('#pause')
let answers = []

// Set `items` when your server has answered, and not before. The first list that has something in it is not
// announced to a screen reader. Each card after that is. Until then, the words in slot="empty" show.

// Your app gets each answer from its server. This page has no server, so one arrives every two seconds.
const written = [
  ['How sure are you?', 'Priya'],
  ['What would change your mind?', 'Mei-Ling'],
  ['Which number do you look at first in the morning?'],
  ['Is it too late to plant trees?', 'Tomás'],
  ['What do we still get wrong about clouds?', 'Sam'],
  ['How do you talk to people who do not believe you?', 'Noor'],
  ['Do you still fly?', 'Jordan'],
  ['What should I study next?'],
]
let next = 0
const timer = setInterval(() => {
  if (pause.textContent === 'Continue') return
  const [text, by] = written[next]
  next += 1
  // The newest is first. Eight short cards fit on a projector, so an app with more sends only the newest eight.
  answers = [{ id: `q${next}`, text, by }, ...answers].slice(0, 8)
  cards.items = answers
  count.textContent = next === 1 ? '1 question' : `${next} questions`
  if (next === written.length) clearInterval(timer)
}, 2000)

// People can stop anything that moves by itself.
pause.addEventListener('click', () => {
  pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})
```

## More examples

### What the class wrote, Weekly quiz

[Example: What the class wrote, Weekly quiz](examples/cards/phone.html)

phone.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What the class wrote, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="phone.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Sam Okafor" sign-out="#signed-out">
    <h1>What the class wrote</h1>
    <p>You wrote about clouds. Read what other people found hard, then choose one to discuss on Friday.</p>

    <ubc-cards>
      <ul>
        <li>Why clouds can cool and warm at the same time <small>Priya</small></li>
        <li>The units on the forcing graph</li>
        <li>I can say what positive feedback is, but not why it does not run away for ever. <small>Mei-Ling</small></li>
        <li lang="ar" dir="auto">لماذا يستغرق المحيط كل هذا الوقت ليسخن؟ <small>ليلى</small></li>
        <li>Which feedbacks are fast and which are slow <small>Sam</small></li>
        <li>Nothing yet 🎉 <small>Tomás</small></li>
      </ul>
    </ubc-cards>

    <p><a href="#discuss">Choose one to discuss</a></p>
  </ubc-app>
</body>
</html>
```

phone.js:

```js
document.querySelector('ubc-cards').items = [
  { id: 'a1', text: 'Why clouds can cool and warm at the same time', by: 'Priya' },
  { id: 'a2', text: 'The units on the forcing graph' },
  { id: 'a3', text: 'I can say what positive feedback is, but not why it does not run away for ever.', by: 'Mei-Ling' },
  { id: 'a4', text: 'لماذا يستغرق المحيط كل هذا الوقت ليسخن؟', by: 'ليلى', lang: 'ar' },
  { id: 'a5', text: 'Which feedbacks are fast and which are slow', by: 'Sam' },
  { id: 'a6', text: 'Nothing yet 🎉', by: 'Tomás' },
]
```

## How it works

What people wrote, as a list. It fills a `<ubc-stage>`.

The words can be in any language. They are always shown as words, never as HTML.

The content of the element shows until `items` is set, and when the script does not load. Put a `<ul>` there, with each name in `<small>`.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.moderate = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `moderate` | `boolean` | Adds a button to hide or show each card, and shows the hidden ones. Use it only on a page that the class does not see. |
| `unit` | `string` | What people wrote, in the plural. The default is "answers". It changes "New answers" and "No answers yet.", and it is the name of the list. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `items` | `{ id: string \| number; text: string; by?: string \| null; hidden?: boolean \| 0 \| 1 \| null; lang?: string \| null }[]` | The cards, in the order to show them. Send a page that the class sees only the cards that the class may see. `id` is a string or a number, and each card has its own. 1 and "1" are the same id. A card with `hidden` shows only with the attribute `moderate`. `false`, 0, `null` and no value mean that it is not hidden. Any other value hides it. `lang` is the language of the words in `text`, such as "ar". A screen reader then reads them with the right voice. When items have the same id and one of them is hidden, all of them are hidden, also when that one is not right. An item that is not right is left out, and the others are drawn. A value that is not a list draws no cards. The first list that has something in it is not announced. The cards that come after it are. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-moderate` | `CustomEvent<{ id: string \| number, hidden: boolean }>` | A person pressed Hide or Show. `id` is as the app gave it last: a number stays a number. The card does not change until `items` says so. A double-click on one card, or a held key, sends one event. A second tap on Hide before `items` changes sends the same again. |
| `ubc-refit` | `CustomEvent<null>` | The list needs more or less space. `<ubc-stage>` uses it. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | What shows until `items` is set. |
| `empty` | What shows when there are no cards. The default is "No answers yet." |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-cards

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-cards-column` | The least width of a column of ubc-cards. 100% always gives one column. | `17em` |
| `--ubc-cards-weight` | The weight of what people wrote. | `600` |
| `--ubc-cards-line` | The line above each card. | `var(--ubc-color-line)` |
| `--ubc-cards-background` | The background of each card. | `transparent` |
| `--ubc-cards-padding` | The space between the words of a card and its two sides. Write the unit. | `0px` |
| `--ubc-cards-radius` | The corners of a card. | `0px` |
| `--ubc-cards-gap` | The space between two cards: first above, then beside. | `0px 2em` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts

Use a part only when no named value does what you need. Write `ubc-cards::part(list)` in your stylesheet.

| Part | What it is |
|---|---|
| `list` | The list. |
| `card` | One card. |
