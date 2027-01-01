# ubc-choice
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
