# Guide to the elements

Each page loads `/ui/theme.css` and `/ui/ubc.js`. A setting is an attribute in HTML, and a property in a script: `sign-in` is `signIn`. On the server, escape people's words in HTML.

## ubc-app
The frame of a page for a phone or a laptop. It makes the header.

```html
<ubc-app name="Class poll" person="Ada Lee">
<a slot="nav" href="laptop.html">Results</a>
<h1>Results</h1>

</ubc-app>
```

- `name`: the name of the app.
- `person`: who is signed in. Leave it out when nobody is.
- `sign-in`, `sign-out`: the addresses for these links. With a `person`, the link to sign out shows. Without one, the link to sign in shows.
- `layout="side"`: the links are in a column on the left, for many pages. The default is `top`.
- `aside-name`: the name of the aside for a screen reader.

Put `slot="nav"` on each main link, `slot="aside"` on things beside the content, and `slot="footer"` on the footer. The frame marks the link to the open page. For a large code to join, write `<code class="join-code">` in the aside.

Your server decides what each person can see.

## ubc-stage
A page for a projector. It makes its words as large as the window allows. Put it alone in the page, never in `ubc-app`.

```html
<ubc-stage>
<h1 slot="title">What helps you learn?</h1>
<ubc-chart></ubc-chart>
<p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```

- `scheme="dark"`: for a dark room. The default is `light`.
- `slot="title"`: the question, in a heading.
- `slot="aside"`: a line at the bottom, such as how to join.
- Inside, with no slot: one main thing, such as a chart.

Do not set a height or a font size. Write the public address to join, not `location`. Put the presenter's controls on another page.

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
What people wrote, as a list. In a script, set `items` to all of the cards each time.

```html
<ubc-cards unit="questions"></ubc-cards>
```

```js
document.querySelector('ubc-cards').items = [
{ id: 'q1', text: 'Why can clouds cool and warm at the same time?', by: 'Priya' },
{ id: 'q2', text: 'Which feedbacks are slow?' },
]
```

- `id`: a string or a number. Each card has its own.
- `by`: a name. `lang`: the language of the words. Both are optional.
- `unit`: what people wrote, in the plural. The default is "answers".
- `slot="empty"`: what shows when there are no cards.

For a projector, send the newest 8. If the cards change by themselves, add a Pause button.

To hide cards:

1. Write `<ubc-cards moderate>` on the presenter's page only. Each card gets a Hide or Show button.
2. Listen for `ubc-moderate`. Its `event.detail` is `{ id, hidden }`.
3. Send that to your server, and save it.
4. Set `items` to the new list. The card changes only then.

The presenter's list keeps a hidden card, with `hidden: true`. Never send a hidden card to the class: people can read the data of a page.

## ubc-table
Records that people sort, search and read on a phone. When a script has the data, set `columns` and `rows`:

```html
<ubc-table sortable></ubc-table>
```

```js
const table = document.querySelector('ubc-table')

table.columns = [
{ key: 'thing', label: 'Thing', name: true },
{ key: 'room', label: 'Place' },
{ key: 'due', label: 'Return by', sort: 'dueDate' },
{ key: 'left', label: 'Left to borrow', number: true },
]
```

- `rows` is a list of objects. Each has its own `id`, and a value for each `key` and each `sort`. Give all rows each time.
- A value is text, a number, `true`, `false`, a `Date` or `null`.
- `label` is the heading. `name` marks the column that names the row, and `number` marks numbers.
- `sort` names another value to sort by, such as a date. In HTML, write `data-sort` on the cell.

When a cell needs a link or a button, the server writes the `<table>` inside. It has a `<thead>`, and `<th scope="row">` for the name of each row.

- `sortable`: each heading sorts. `filter`: a search box.
- `download`: the address of a file that your server makes.
- `wide`: keeps many columns, and scrolls sideways.

## ubc-message
What the page says: it is saved, it failed, or there is nothing yet. Write the words inside.

```html
<ubc-message kind="failed" hidden>We could not send your answer. It is still here, so send it again.</ubc-message>
```

- `kind="failed"`: say what happened and what to do.
- `kind="saved"`: say what is saved. It goes when the person presses something, after 6 seconds. With a link or a button in it, it stays.
- `kind="empty"`: a heading, one sentence, and the button that starts.
- `kind="info"`: the default.

In a script, set `message.hidden = true` before each try. Set `message.hidden = false` to show and announce it. For other words, change its text first.

## ubc-choice
A question that a person answers with a choice. The form posts the answer.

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
- `kind`: `one` is the default. `many` needs checkboxes. `rating` has radio buttons, for at most ten numbers.
- `required`: write it on the element only. Before the first question, say in words what is required.

Never put the right answer in a page that still asks: people can read its source. After the person answers, the server marks the answer. It then sends the question again, with this in the element:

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

## ubc-writing
An answer in the words of the person. The form posts it.

```html
<ubc-writing name="question" max="200">
<h1><label for="question">What do you want to ask?</label></h1>
<textarea id="question" name="question" required></textarea>
</ubc-writing>
```

- `name`: the same on the element and on the textarea.
- `max`: the most characters. The person sees a count. Do not write `maxlength`.
- `keep="week-3"`: keeps a draft in this browser until the form is sent. Use another value for each question. Write `autocomplete="off"` on the textarea too.

When a script sends the words, call `writing.clear()` after the server has them, to remove the draft.

On a shared computer, put the person in `keep`. On the page after sign-out, remove all drafts: `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`.
