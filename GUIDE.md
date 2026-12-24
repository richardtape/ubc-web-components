# Guide to the elements

Each page loads `/ui/theme.css` and `/ui/ubc.js`. A setting is an attribute in HTML, and a property in a script: `sign-in` is `signIn`. On the server, escape people's words in HTML. Send data for a script as JSON from its own address, never written into the page.

## ubc-app
The frame of a page for a phone or a laptop.

```html
<ubc-app name="Class poll" person="Ada Lee">
<a slot="nav" href="laptop.html">Results</a>
<h1>Results</h1>

</ubc-app>
```

- `name`: the name of the app.
- `person`: who is signed in. Leave it out when nobody is.
- `sign-in`, `sign-out`: the addresses for these links. With a `person`, only `sign-out` shows. Without one, only `sign-in` shows.
- `layout="side"`: the links are in a column on the left, for many pages.
- `aside-name`: the name of the aside for a screen reader.

Put `slot="nav"` on each main link, `slot="aside"` on things beside the content, and `slot="footer"` on the footer. The frame marks the link to the open page.

## ubc-stage
A page for a projector. It makes its words as large as the window allows. Put it alone in the page, never in `ubc-app`.

```html
<ubc-stage>
<h1 slot="title">What helps you learn?</h1>
<ubc-chart></ubc-chart>
<p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```

- `scheme="dark"`: for a dark room.
- `slot="title"`: the question, in a heading.
- `slot="aside"`: a line at the bottom, such as how to join.
- `slot="side"`: what stands beside the question, such as a join code.
- `slot="timer"`: a timer. The stage puts it where its look needs to be.
- With no slot: one main thing, such as a chart. Set its `rows` in a script: `[{ label: 'Practice', count: 2 }]`.

Do not set a height or a font size. Write the public join address, not `location`. If the data changes by itself, put a Pause button in the aside. Put other controls on another page.

A join code: your server draws `joinCode(address, label)`, from `ubc-web-components`. Put that `<svg>` in `<div class="join">`, then `<div class="join-words">` with the address in `.join-address` and the code in `.join-code`.
- Add `join-letters` when people type, or `join-both` in a small room.
- During a question: `<div slot="aside" class="join">`, with the picture and two paragraphs. For a column at the side: `slot="side" class="join join-side"`.
- Phone: `<main class="join-large">`, with a form that posts `code`.
- A code is not a secret: do not give anything private for a code alone. The server checks that it is open, and limits wrong codes for each browser.

## ubc-chart
Bars that compare how many people gave each answer. The server can write a table in it:

```html
<ubc-chart>
<table>
<tr><th scope="row">Water vapour</th><td>12</td></tr>
<tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
<tr><th scope="row">Methane</th><td>2</td></tr>
</table>
</ubc-chart>
```

Or leave it empty, and set `rows` in a script: `chart.rows = [{ label: 'Methane', count: 2 }]`. Give all rows each time.

- `count` is a number of zero or more. When a row is wrong, the chart does not change.
- `lang` in a row is the language of its `label`.
- `total`: the count of a full bar. The default is the sum. If people choose several answers, set the number of people.
- `unit`: what the chart counts, in the plural. The default is "answers".

If the bars change by themselves, add a Pause button.

## ubc-cards
What people wrote, as a list. In a script, set `items` to all of the cards each time, first card first.

```html
<ubc-cards></ubc-cards>
```

```js
document.querySelector('ubc-cards').items = [
{ id: 'a1', text: 'Dark roads and roofs hold the heat.', by: 'Priya' },
{ id: 'a2', text: 'There are fewer trees.' },
]
```

- `id`: a string or a number. Each card has its own.
- `by`: a name. `lang`: the language of the words. Both are optional.
- `unit`: what people wrote, in the plural. The default is "answers".
- `slot="empty"`: what shows when there are no cards.

For a projector, send the newest 8. If the cards change by themselves, add a Pause button.

To hide cards:

1. Write `<ubc-cards moderate>` on the presenter's page only.
2. Listen for `ubc-moderate`. Its `event.detail` is `{ id, hidden }`.
3. Send that to your server, and save it.
4. Set `items` to the new list. The card changes only then.

The presenter's list keeps a hidden card, with `hidden: true`. Never send a hidden card to the class.

## ubc-table
Records that people sort, search and read on a phone. When a script has the data, set `columns` and `rows`:

```html
<ubc-table sortable></ubc-table>
```

```js
const table = document.querySelector('ubc-table')

table.columns = [
{ key: 'station', label: 'Station', name: true },
{ key: 'rain', label: 'Rain (mm)', number: true },
{ key: 'measured', label: 'Measured', sort: 'measuredDate' },
]

table.rows = [
{ id: 's1', station: 'Harbour', rain: 12, measured: 'January 9', measuredDate: '2027-01-09' },

]
```

- Each row has its own `id`, and a value for each `key` and `sort`.
- A value is text, a number, `true`, `false`, a `Date` or `null`.
- `name` marks the column that names the row, and `number` marks numbers.
- `sort` names another value to sort by. Values such as "2nd" and dates in words need it. In HTML, write `data-sort` on the cell.

When a cell needs a link or a button, the server writes the `<table>` inside. It has a `<thead>`, and `<th scope="row">` for the name of each row.

- `sortable`: a heading sorts when its column has a clear order. `filter`: a search box.
- `download`: the address of a file that your server makes.
- `wide`: keeps many columns, and scrolls sideways.

## ubc-message
What the page says to a person. Write the words inside.

```html
<ubc-message kind="failed" hidden>We could not send your answer. It is still here, so send it again.</ubc-message>
```

- `kind="failed"`: say what happened and what to do.
- `kind="saved"`: say what is saved. After 6 seconds, it goes at the next key or press. With a link or button in it, it stays.
- `kind="empty"`: a heading, one sentence, and the button that starts.
- `kind="info"`: the default.

Set `message.hidden = true` before each try. Set `message.hidden = false` to show and announce it. For other words, change its text first.

## ubc-choice
A question that people answer with a choice. Put it in a `<form method="post">` with a button.

```html
<ubc-choice name="gas" required>
<fieldset>
<legend><h1>Which gas has the largest effect?</h1></legend>
<label><input type="radio" name="gas" value="water"> Water vapour</label>
<label><input type="radio" name="gas" value="methane"> Methane</label>
</fieldset>
</ubc-choice>
```

- `name`: the same on the element and on each input. Each input has its own `value`.
- `kind`: `one` is the default. `many` needs checkboxes. `rating` is up to ten numbers, as radio buttons.
- `required`: write it on the element only. Before the first question, say in words what is required.

Never put the right answer in a page that still asks: people can read its source. After the person answers, the server sends the question again, with all choices and this in the element:

```html
<fieldset disabled>
<legend><h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1></legend>
<p data-mark="wrong">Not right.</p>
<label><input type="radio" name="gas" value="water"> Water vapour <small data-mark="right">Right, and you did not choose it.</small></label>
<label><input type="radio" name="gas" value="carbon-dioxide" checked> Carbon dioxide <small data-mark="wrong">You chose this. It is not right.</small></label>

</fieldset>
```

- `<fieldset disabled>` closes the question. Write `checked` on what the person chose.
- `data-mark` is `right`, `partly` or `wrong`. Put it on the result, after the legend.
- Also mark what the person chose, and each right choice, in its label. Write the words yourself.
- A rating has no marks.

Times to book: write one `<fieldset>` with a `<legend>` for each day, inside the fieldset of the question.
- `layout`: `tiles` shows every day: try it first. `days` opens one day, for very many times. `sheet` is one line for each time, with its place or person.
- Write every day, time and zone in words. Write taken times in `<details>`, not as choices. Write `autocomplete="off"` on each input.
- `max="2"` with `kind="many"`: the most choices, for any question. Say the limit before the first choice.
- `unavailable = [{ value: 's72', why: 'Just taken.' }]` marks choices that go while the page is open. Give the whole list each time.
- The server checks the time and takes the place in one write. It refuses a time that is gone.

## ubc-writing
An answer in the words of the person. Put it in a `<form method="post">` with a button.

```html
<ubc-writing name="explain" max="200">
<h1><label for="explain">Explain the greenhouse effect in one sentence.</label></h1>
<textarea id="explain" name="explain" required></textarea>
</ubc-writing>
```

- `name`: the same on the element and on the textarea.
- `max`: the most characters. Do not write `maxlength`. Write `required` on the textarea only.
- `keep="answer-1"`: keeps a draft in this browser until the form is sent. Use another value for each question. Write `autocomplete="off"` on the textarea too.

When a script sends the words, call `clear()` on the element after the server has them. That removes the draft.

On a shared computer, put the person in `keep`. On the page after sign-out, remove all drafts: `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`.
