# Cards: build with it `ubc-cards`

## The smallest example {#smallest}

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

## Layouts {#layouts}

This element has one layout: a list of cards. It is the same list on a phone, on a page and on a projector.

### On a phone

[Example: On a phone](examples/cards/phone.html)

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

### On a projector {#projector}

On a [ubc-stage](ubc-stage.md), the list fills the space.

- Leave out `by`, unless the class expects to see names.
- Send about six to eight short cards, with the newest first. More cards do not fit, and nobody can scroll a projector from a seat.
- Say in the aside how many answers there are, so that people know that theirs arrived.
- [Your server](#server) keeps hidden cards and very long answers away from this page.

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

## Data and events {#data}

Set `items` to the cards, in the order to show them. Each one has `id` and `text`, and can have `by`, `lang` and `hidden`.

`ubc-moderate` comes when a person pressed Hide or Show. `ubc-refit` is for `ubc-stage`.

### Hide a card {#hide}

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

### When there are no cards {#none}

The element then says “No answers yet.” `unit` changes the word “answers”, such as `unit="questions"`. For your own words, write them in `slot="empty"`.

[The live example](#projector) has both.

## What your server does {#server}

The element sends nothing. Your server gives the list of the cards, and takes each change that your script sends.

- Never send a hidden card to the projector page. Remove it on the server, because people can read the data of a page.
- Refuse very long answers on the server. For a card, 500 characters is enough. A very long text of strange signs can stop the page of everyone who sees it.
- Your server can also write the cards in the HTML, inside the element. It must escape the words of people.

## When things go wrong {#wrong}

- **An item is not right.** The element leaves it out, and draws the others. The console says so.
- **`items` is not a list.** The element draws no cards, and the console says so.
- **A hidden card comes to a page without `moderate`.** The element does not draw it, and the console tells the developer.
- **Your server is slow to answer a Hide.** The card does not change until `items` says so. A later tap then sends the same event again.
- **A person presses two times by mistake.** A quick double-click on one card, or a held key, sends one event.
- **A card has no words.** The card says so.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- The cards are a list, in the order of `items`, with each name after its words.
- Each Hide and Show button works by keyboard, and is 44 px high. Its name begins with its word, and says which card.
- With `moderate`, a hidden card says so in words.
- The focus stays on the button of the same card after a press, and when new cards come in front.
- When a card goes, the focus goes to the next card, or else to the one before.
- The element says nothing when the page loads. After that, it says a count of what arrives, at most every 5 seconds.
- It says what a press did, when `items` says so.
- In a tab in the background, it waits until a person sees the tab.
- A person who reads keeps their place, and their selected words, while cards arrive.
- Words in a language from the right go from the right, with their name.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The content of the element shows until `items` is set, and when the script does not load. Put a `<ul>` there, with each name in `<small>`.

The list from the server looks the same as the cards. The Hide and Show buttons need the script.

## Limits {#limits}

- A card has only words and the name of the person. The words are always shown as words, never as HTML.
- A projector has room for about six to eight short cards.
- The element does not hide a card by itself. The card changes only when `items` says so.
- The element does not keep a hidden card secret. Your server does that.
- The words that the element adds are in English.
