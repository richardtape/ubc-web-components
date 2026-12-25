# Guide to the elements

Each page loads `/ui/theme.css` and `/ui/ubc.js`. A setting is an attribute in HTML, and a property in a script: `sign-in` is `signIn`. On the server, escape people's words in HTML. Send data for a script as JSON from its own address, never written into the page.

## ubc-app
The frame of a page for a phone or a laptop.

<!-- part whole/laptop.html | <ubc-app | <h1> | </ubc-app> | </ubc-app> -->

- `name`: the app's name. `person`: who is signed in. Leave it out when nobody is.
- `sign-in`, `sign-out`: the addresses. With a `person`, only `sign-out` shows, and without one only `sign-in`.
- `layout="side"`: the links in a column on the left, for many pages.
- `aside-name`: names the aside for a screen reader.

Put `slot="nav"` on each main link, `slot="aside"` on things beside the content, `slot="footer"` on the footer. The frame marks the link to the open page.

- `slot="bar"`: one short thing in the bar, such as a code. Never one that a person can regret pressing.
- `bar-place`, in a wide window: `"name"` for words about the app, `"person"` for the person's work, `"end"` for what people look for.
- `bar-look`: `"plain"` for quiet facts, `"filled"` for what changes, `"block"` for what a room reads. Colours: `--ubc-bar-background`, `--ubc-bar-text`.
- A header link with its own background needs `--ubc-header-text` too. On a phone, its own text colour does not count.
- `menu`, in a narrow window: `"over"` for most apps, `"push"` for many short links, `"full"` for apps used on phones.
- `data-ubc-band` on a part of the content: its colour reaches both edges. `data-ubc-band="wide"` suits a wide table or chart. Set `--ubc-band-background` and `--ubc-band-text` together.

## ubc-stage
A page for a projector, with words as large as the window allows. Put it alone in the page, never in `ubc-app`.

<!-- part whole/projector.html | <ubc-stage> | </ubc-stage> -->

- `scheme="dark"`: for a dark room. `slot="title"`: the question, in a heading.
- `slot="aside"`: a line at the bottom, such as how to join.
- `slot="side"`: beside the question, such as a join code. `slot="timer"`: a timer.
- With no slot: one main thing, such as a chart.

Do not set a height or a font size. Write the public join address, not `location`. If the data changes by itself, put a Pause button in the aside. Other controls go on another page.

A join code: your server draws `joinCode(address, label)`, from `ubc-web-components`. In `<div class="join">`, put that `<svg>`, then `<div class="join-words">` with the address in `.join-address` and the code in `.join-code`.
- Add `join-letters` when people type, or `join-both` in a small room.
- During a question: `<div slot="aside" class="join">`, with the picture and two paragraphs. For a column at the side: `slot="side" class="join join-side"`.
- Phone: `<main class="join-large">`, with a form that posts `code`.
- A code is not a secret: give nothing private for a code alone. The server checks that it is open, and limits wrong codes for each browser.

## ubc-chart
Bars that compare how many people gave each answer. The server can write a table in it:

<!-- part chart/smallest.html | <ubc-chart> | Water vapour | </table> | </ubc-chart> -->

Or leave it empty, and set `rows` in a script: `chart.rows = [{ label: 'Methane', count: 2 }]`. Give all rows each time.

- `count` is a number of zero or more. When a row is wrong, the chart does not change.
- `lang` in a row is the language of its `label`.
- `total`: the count of a full bar. The default is the sum. If people choose several answers, set the number of people.
- `unit`: what the bars count, in the plural. The default is "answers".

Bars that change by themselves need a Pause button.

## ubc-cards
What people wrote, as a list. Set `items` in a script: all of the cards each time, first card first.

<!-- part cards/smallest.html | <ubc-cards | </ubc-cards> -->

<!-- part cards/smallest.js | document | ] -->

- `id`: a string or a number, its own for each card. Optional: `by`, a name, and `lang`, the language of the words.
- `unit`: what people wrote, in the plural. The default is "answers".
- `slot="empty"`: what shows when there are no cards.

For a projector, send the newest 8. Cards that change by themselves need a Pause button.

To hide cards, write `<ubc-cards moderate>` on the presenter's page only. On `ubc-moderate`, save its `event.detail`, `{ id, hidden }`, on your server. Then set `items` to the new list: the card changes only then. The presenter's list keeps it, with `hidden: true`. Never send a hidden card to the class.

## ubc-table
Records that people sort, search and read on a phone. When a script has the data, set `columns` and `rows`:

<!-- part whole/laptop.html | <ubc-table | </ubc-table> -->

<!-- part table/data.js | const table | const table | table.columns | ] | table.rows = [ | 's1' | ] | ] -->

- Each row has its own `id`, and a value for each `key` and `sort`: text, a number, `true`, `false`, a `Date` or `null`.
- `name` marks the column that names the row, and `number` marks numbers.
- `sort` names another value to sort by, for "2nd" or a date in words. In HTML, write `data-sort` on the cell.

When a cell needs a link or a button, the server writes the `<table>` inside. It has a `<thead>`, and `<th scope="row">` names each row.

- `sortable`: a heading sorts when its column has a clear order. `filter`: a search box.
- `download`: the address of a file that your server makes.
- `wide`: keeps many columns, and scrolls sideways.

## ubc-message
What the page says to a person. Write the words inside.

<!-- part whole/stay.html | <ubc-message | </ubc-message> -->

- `kind="failed"`: say what happened and what to do.
- `kind="saved"`: say what is saved. After 6 seconds, it goes at the next key or press, unless it has a link or button.
- `kind="empty"`: a heading, one sentence, and the button that starts.
- `kind="info"`: the default.

Set `message.hidden = true` before each try, and `false` to show and announce it. For other words, change its text first.

## ubc-choice
A question that people answer with a choice. Put it in a `<form method="post">` with a button.

<!-- part choice/smallest.html | <ubc-choice | </ubc-choice> -->

- `name`: the same on the element and on each input. Each input has its own `value`.
- `kind`: `one` is the default. `many` needs checkboxes. `rating` is up to ten numbers, as radio buttons.
- `required`: write it on the element only. Before the first question, say in words what is required.

Never put the right answer in a page that still asks: people can read its source. After the answer, the server sends the question again, with all choices and this in the element:

<!-- part choice/marked-one.html | <fieldset disabled | value="carbon-dioxide" | </fieldset> | </fieldset> -->

- `<fieldset disabled>` closes the question. Write `checked` on what the person chose.
- `data-mark` is `right`, `partly` or `wrong`. Put it on the result, after the legend. Mark what the person chose, and each right choice, in its label too. Write the words yourself. A rating has no marks.

Times to book: write one `<fieldset>` with a `<legend>` for each day, inside the fieldset of the question.
- `layout`: `tiles` shows every day: try it first. `days` opens one day, for very many times. `sheet` has a line for each time, with its place or person.
- Write each day, time and zone in words, taken times in `<details>`, and `autocomplete="off"` on each input.
- `max="2"` with `kind="many"`: the most choices, in any question. Say it before the first choice.
- `unavailable = [{ value: 's72', why: 'Just taken.' }]` marks choices that go while the page is open. Give the whole list each time.
- The server checks and takes the time in one write, and refuses one that is gone.

## ubc-writing
An answer in the words of the person. Put it in a `<form method="post">` with a button.

<!-- part writing/smallest.html | <ubc-writing | </ubc-writing> -->

- `name`: the same on the element and on the textarea.
- `max`: the most characters. The server checks it too, and refuses a longer text. Do not write `maxlength`. Write `required` on the textarea only.
- `keep="answer-1"`: keeps a draft in this browser until the form is sent. Each question has its own value. Write `autocomplete="off"` on the textarea too.

When a script sends the words, call `clear()` after the server has them. That removes the draft.

On a shared computer, put the person in `keep`, and remove all drafts on the page after sign-out: `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`.
